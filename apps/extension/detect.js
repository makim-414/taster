/*!
 * detect.js: dependency-free slop detector for a rendered page.
 *
 * It reads computed styles and the DOM of the page it runs in and reports which
 * slop rules (ids from rules.json) match which element. It never changes the page,
 * except for the optional outline highlight (see below).
 *
 * Usage with Playwright:
 *   await page.addScriptTag({ path: 'rules/detect.js' });
 *   const report = await page.evaluate(() => window.tasterDetect({ highlight: true }));
 *
 * Usage in DevTools: paste this file into the console, then run
 *   tasterDetect({ highlight: true })
 *
 * Options:
 *   highlight   boolean   outline every finding. The color comes from the CSS variable
 *                         --taster-outline (fallback #e5484d). Set it on :root to change it.
 *   clear       boolean   remove the outlines added by an earlier call and return.
 *   maxPerRule  number    cap on reported findings per rule (default 40, totals stay in `counts`).
 *   rules       string[]  only report these rule ids. A rule that reads others (COL-05, LAY-04) still runs them.
 *
 * Result:
 *   { url, viewport:{width,height,dpr}, findings:[{ruleId, selector, text, rect, evidence}],
 *     counts:{ruleId:n}, thirdParty:[finding + {thirdParty:'consent'}], notes:[], errors:[] }
 * rect is in document coordinates (x, y, w, h in CSS pixels). thirdParty holds what a consent manager's banner
 * (vendor ids) would add. It is not in findings or counts: the widget is not the site's design.
 *
 * Rules that need meaning (AC-18, AC-19, CMP-08) are manual and not run. CPY-01 and KO-07
 * report phrase candidates only. Thresholds mirror rules.json detect.css.
 */
(function () {
  'use strict';

  var VERSION = '0.2.0';
  var STATE_KEY = '__tasterHighlights';
  // Long dashes are built from char codes so this file stays free of the characters themselves.
  var EM = String.fromCharCode(8212);
  var EN = String.fromCharCode(8211);
  var DIGIT_RANGE_RE = new RegExp('\\d\\s?' + EN + '\\s?\\d', 'g');

  // ---------------------------------------------------------------- small helpers
  function px(v) {
    var n = parseFloat(v);
    return isNaN(n) ? 0 : n;
  }
  function rn(x, d) {
    var m = Math.pow(10, d === undefined ? 2 : d);
    return Math.round(x * m) / m;
  }
  function hueDiff(a, b) {
    var d = Math.abs(a - b) % 360;
    return d > 180 ? 360 - d : d;
  }
  function inRange(v, lo, hi) {
    return v >= lo && v <= hi;
  }

  // ---------------------------------------------------------------- color
  var cvs = document.createElement('canvas');
  cvs.width = cvs.height = 1;
  var c2d = cvs.getContext('2d', { willReadFrequently: true });
  var colorCache = {};

  function parseColor(s) {
    if (!s) return null;
    if (Object.prototype.hasOwnProperty.call(colorCache, s)) return colorCache[s];
    var out = null;
    var m = s.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,\/]\s*([\d.]+%?))?\s*\)$/);
    if (m) {
      var a = m[4] === undefined ? 1 : m[4].indexOf('%') > -1 ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      out = { r: +m[1], g: +m[2], b: +m[3], a: a };
    } else if (s === 'transparent') {
      out = { r: 0, g: 0, b: 0, a: 0 };
    } else {
      try {
        c2d.fillStyle = '#010203';
        c2d.fillStyle = s;
        if (c2d.fillStyle !== '#010203') {
          c2d.clearRect(0, 0, 1, 1);
          c2d.fillRect(0, 0, 1, 1);
          var d = c2d.getImageData(0, 0, 1, 1).data;
          out = { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
        }
      } catch (e) {
        out = null;
      }
    }
    colorCache[s] = out;
    return out;
  }
  function hsl(c) {
    var r = c.r / 255, g = c.g / 255, b = c.b / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    var l = (mx + mn) / 2, h = 0, s = 0;
    if (d > 0) {
      s = d / (1 - Math.abs(2 * l - 1) || 1);
      if (s > 1) s = 1;
      if (mx === r) h = ((g - b) / d) % 6;
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    return { h: h, s: s, l: l, chroma: d };
  }
  function luminance(c) {
    function ch(v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  }
  // A clearly colored (not gray) color.
  function strong(c, minS) {
    if (!c || c.a < 0.2) return false;
    var h = hsl(c);
    return h.s >= (minS || 0.3) && h.chroma >= 0.15 && h.l > 0.12 && h.l < 0.92;
  }
  // A pale or translucent tint of a color, used as a surface.
  function isTint(c) {
    if (!c || c.a < 0.04) return false;
    var h = hsl(c);
    if (c.a <= 0.3) return h.s >= 0.3 && h.chroma >= 0.2;
    return c.a >= 0.5 && h.l >= 0.85 && h.s >= 0.25 && h.chroma >= 0.035;
  }
  var COLOR_RE = /(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\([^)]*\)|#[0-9a-fA-F]{3,8}\b/;
  function colorsIn(str) {
    var re = new RegExp(COLOR_RE.source, 'g');
    var out = [], m;
    while ((m = re.exec(str || ''))) {
      var c = parseColor(m[0]);
      if (c) out.push(c);
    }
    return out;
  }
  function splitTop(v) {
    var parts = [], depth = 0, cur = '';
    for (var i = 0; i < v.length; i++) {
      var ch = v[i];
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) {
        parts.push(cur);
        cur = '';
      } else cur += ch;
    }
    if (cur.trim()) parts.push(cur);
    return parts;
  }
  function parseShadows(v) {
    if (!v || v === 'none') return [];
    return splitTop(v).map(function (p) {
      var cm = p.match(COLOR_RE);
      var color = cm ? parseColor(cm[0]) : null;
      var rest = cm ? p.replace(cm[0], ' ') : p;
      var nums = (rest.match(/-?[\d.]+(?=px)/g) || []).map(Number);
      return { color: color, x: nums[0] || 0, y: nums[1] || 0, blur: nums[2] || 0, spread: nums[3] || 0, inset: /\binset\b/.test(rest) };
    });
  }

  // ---------------------------------------------------------------- fonts
  var GENERIC = {
    serif: 1, 'sans-serif': 1, monospace: 1, cursive: 1, fantasy: 1, 'system-ui': 1, 'ui-serif': 1,
    'ui-sans-serif': 1, 'ui-monospace': 1, 'ui-rounded': 1, '-apple-system': 1, blinkmacsystemfont: 1,
    emoji: 1, math: 1, fangsong: 1
  };
  var MONO_RE = /mono|courier|consolas|menlo|monaco|andale|lucida console|fira code|^hack$|iosevka|inconsolata|cascadia|jetbrains|source code|code pro|commit mono|berkeley/i;
  var KOREAN_FONT_RE = /pretendard|noto (sans|serif) (cjk )?(kr|korean)|source han (sans|serif) (k|kr)|nanum|malgun|apple sd gothic|spoqa|ibm plex sans kr|gmarket|suit|wanted sans|gowun|black han sans|do hyeon|kopub|applegothic|applemyungjo|batang|dotum|gulim|gungsuh|noto sans cjk|\uB9D1\uC740 \uACE0\uB515|\uB098\uB214|\uACE0\uB515|\uBA85\uC870|\uB3CB\uC6C0|\uAD74\uB9BC|\uBCF8\uACE0\uB515/i;
  var DEFAULT_FONTS = {
    serif: 1, 'sans-serif': 1, times: 1, 'times new roman': 1, arial: 1, helvetica: 1, 'helvetica neue': 1,
    'system-ui': 1, '-apple-system': 1, blinkmacsystemfont: 1, 'ui-sans-serif': 1, 'ui-serif': 1,
    'segoe ui': 1, 'sf pro text': 1, 'sf pro display': 1
  };
  var FAVORITE_FONTS = {
    'space grotesk': 1, 'instrument serif': 1, geist: 1, 'geist mono': 1, 'dm sans': 1,
    'plus jakarta sans': 1, outfit: 1, manrope: 1, sora: 1, 'bricolage grotesque': 1
  };

  function stackNames(ff) {
    var out = [], cur = '', q = null;
    for (var i = 0; i < (ff || '').length; i++) {
      var ch = ff[i];
      if (q) {
        if (ch === q) q = null;
        else cur += ch;
      } else if (ch === '"' || ch === "'") q = ch;
      else if (ch === ',') {
        if (cur.trim()) out.push(cur.trim());
        cur = '';
      } else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  function loadedFaces() {
    var list = [];
    try {
      document.fonts.forEach(function (f) {
        list.push({
          family: String(f.family).replace(/^["']|["']$/g, '').toLowerCase(),
          status: f.status,
          style: f.style
        });
      });
    } catch (e) {}
    return list;
  }
  var FACES = loadedFaces();
  function hasLoadedFace(lower) {
    return FACES.some(function (f) { return f.family === lower && f.status === 'loaded'; });
  }
  var measureCtx = document.createElement('canvas').getContext('2d');
  function measure(font, text) {
    measureCtx.font = font;
    return measureCtx.measureText(text).width;
  }
  var installedCache = {};
  function installed(name) {
    if (Object.prototype.hasOwnProperty.call(installedCache, name)) return installedCache[name];
    var t = 'mmmmmmmmmmlliWWWW';
    var res = ['monospace', 'serif', 'sans-serif'].some(function (b) {
      return measure('72px "' + name + '", ' + b, t) !== measure('72px ' + b, t);
    });
    installedCache[name] = res;
    return res;
  }
  // A font without Hangul glyphs renders Hangul with the same system fallback as the generic sans-serif and
  // monospace families do, so an unchanged width means no Hangul glyphs. (A Hangul font whose metrics equal the system
  // fallback is missed here, which is why known Korean family names are matched first.)
  var hangulCache = {};
  function hangulMeasured(name) {
    if (Object.prototype.hasOwnProperty.call(hangulCache, name)) return hangulCache[name];
    var t = '\uD55C\uAE00\uD55C\uAE00\uD55C\uAE00';
    var w = measure('72px "' + name + '"', t);
    var res = w !== measure('72px sans-serif', t) && w !== measure('72px monospace', t);
    hangulCache[name] = res;
    return res;
  }
  function fontAvailable(name) {
    var l = name.toLowerCase();
    if (GENERIC[l]) return true;
    return hasLoadedFace(l) || installed(name);
  }
  var firstCache = {};
  function firstFont(ff) {
    if (Object.prototype.hasOwnProperty.call(firstCache, ff)) return firstCache[ff];
    var names = stackNames(ff), res = 'serif', declared = null;
    for (var i = 0; i < names.length; i++) {
      if (fontAvailable(names[i])) {
        res = names[i].toLowerCase();
        break;
      }
      // First family the author named on purpose that this browser cannot supply (web font blocked, not loaded, not installed).
      if (!declared) declared = names[i].toLowerCase();
    }
    // Only the generic fallback is left: judge the font the author asked for, not the fallback it degraded to.
    // A page that names Fraunces or Inter made a font choice (AC-15 is about not choosing); Inter is still Inter (TYP-01).
    if (declared && GENERIC[res]) res = declared;
    firstCache[ff] = res;
    return res;
  }
  function isMonoFont(name) {
    return name === 'monospace' || name === 'ui-monospace' || MONO_RE.test(name);
  }
  // Korean serif faces by name: Myeongjo, Batang and Gungsuh families, the Noto, Source Han and Nanum serifs, and the
  // generic serif. A Latin serif such as Georgia is not on the list: it has no Hangul, so the next family draws it.
  var SERIF_KO_RE = /myeongjo|myungjo|batang|gungsuh|noto serif|source han serif|serif (kr|jp|sc|tc|cjk|korean)|song myung|hahmlet|maruburi|\uBA85\uC870|\uBC14\uD0D5|\uAD81\uC11C|^(ui-)?serif$/i;
  // The family that draws Hangul for this stack, by what the author asked for: the first family that is named as a
  // Korean face (or measures as Hangul-capable), else the generic family the stack ends in. A known Korean name counts
  // whether or not this browser has the font, so the result does not depend on the fonts installed where it runs.
  // null when the stack gives no Hangul family at all.
  var faceCache = {};
  function hangulFace(ff) {
    if (Object.prototype.hasOwnProperty.call(faceCache, ff)) return faceCache[ff];
    var names = stackNames(ff), res = null;
    for (var i = 0; i < names.length && !res; i++) {
      var l = names[i].toLowerCase();
      if (GENERIC[l] || KOREAN_FONT_RE.test(l) || SERIF_KO_RE.test(l) || (fontAvailable(names[i]) && hangulMeasured(names[i]))) {
        res = { name: l, serif: SERIF_KO_RE.test(l) };
      }
    }
    faceCache[ff] = res;
    return res;
  }

  // ---------------------------------------------------------------- text
  var HANGUL_G = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uD7B0-\uD7FF]/g;
  var HANGUL_1 = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/;
  function hangulStats(t) {
    var h = (t.match(HANGUL_G) || []).length;
    var l = (t.match(/\p{L}/gu) || []).length;
    return { h: h, l: l, ratio: l ? h / l : 0 };
  }
  function norm(t) {
    return String(t || '').replace(/\s+/g, ' ').trim();
  }

  // ---------------------------------------------------------------- selectors
  function esc(s) {
    return window.CSS && CSS.escape ? CSS.escape(s) : s.replace(/[^\w-]/g, '\\$&');
  }
  function sel(el) {
    if (el === document.documentElement) return 'html';
    if (el === document.body) return 'body';
    var parts = [], cur = el;
    while (cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement) {
      if (cur.id && document.querySelectorAll('#' + esc(cur.id)).length === 1) {
        parts.unshift('#' + esc(cur.id));
        return parts.join(' > ');
      }
      var seg = cur.tagName.toLowerCase();
      var cls = (cur.getAttribute('class') || '').split(/\s+/).filter(function (c) {
        return c && /^[A-Za-z_][\w-]*$/.test(c);
      });
      if (cls.length) seg += '.' + esc(cls[0]);
      if (cur.parentElement) {
        var sibs = Array.prototype.filter.call(cur.parentElement.children, function (s) { return s.tagName === cur.tagName; });
        if (sibs.length > 1) seg += ':nth-of-type(' + (sibs.indexOf(cur) + 1) + ')';
      }
      parts.unshift(seg);
      cur = cur.parentElement;
    }
    parts.unshift('body');
    return parts.join(' > ');
  }

  // ---------------------------------------------------------------- highlight
  function clearHighlights() {
    var st = window[STATE_KEY];
    if (st) {
      st.forEach(function (e) {
        e.el.style.outline = e.outline;
        e.el.style.outlineOffset = e.offset;
      });
    }
    window[STATE_KEY] = [];
  }
  function highlight(els) {
    var seen = new Set();
    els.forEach(function (el) {
      if (seen.has(el)) return;
      seen.add(el);
      window[STATE_KEY].push({ el: el, outline: el.style.outline, offset: el.style.outlineOffset });
      el.style.outline = '2px solid var(--taster-outline, #e5484d)';
      el.style.outlineOffset = '-2px';
    });
  }

  // ---------------------------------------------------------------- main
  // Consent managers are third-party widgets a site embeds. Vendor ids only: a banner the site builds itself is its own design.
  // detect.js never presses their buttons.
  var CONSENT_SEL = '#onetrust-consent-sdk,#CybotCookiebotDialog,#usercentrics-root,.osano-cm-window,#truste-consent-track,' +
    '[id^="sp_message_container"],.qc-cmp2-container,#didomi-host';
  // Rules that read other rules' results: asked for alone, they need those to run first.
  var NEEDS = { 'COL-05': ['COL-01', 'COL-03', 'COL-07'], 'LAY-04': ['LAY-02'] };

  function run(options) {
    options = options || {};
    clearHighlights();
    var vw = window.innerWidth, vh = window.innerHeight;
    var viewport = { width: vw, height: vh, dpr: window.devicePixelRatio || 1 };
    if (options.clear) {
      return { url: location.href, viewport: viewport, page: { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }, cleared: true, findings: [], counts: {}, thirdParty: [], notes: [], errors: [] };
    }
    FACES = loadedFaces();

    var cap = options.maxPerRule || 40;
    var findings = [], notes = [], errors = [], counts = {}, hits = {}, seen = {}, toHL = [];
    // Rules run only because a requested rule reads their results: counted while the run lasts, never reported.
    var silent = {};
    // What a third-party widget draws is not the site's design: those findings go to thirdParty, outside counts.
    var thirdParty = [], partyCounts = {};

    function add(ruleId, el, evidence) {
      if (!el) return;
      seen[ruleId] = seen[ruleId] || new Set();
      if (seen[ruleId].has(el)) return;
      seen[ruleId].add(el);
      var party = el.closest && el.closest(CONSENT_SEL) ? 'consent' : null;
      if (party) {
        partyCounts[ruleId] = (partyCounts[ruleId] || 0) + 1;
        if (!silent[ruleId] && partyCounts[ruleId] <= cap) thirdParty.push(finding(ruleId, el, evidence, party));
        return;
      }
      counts[ruleId] = (counts[ruleId] || 0) + 1;
      (hits[ruleId] = hits[ruleId] || []).push(el);
      if (silent[ruleId] || counts[ruleId] > cap) return;
      findings.push(finding(ruleId, el, evidence));
      toHL.push(el);
    }
    function finding(ruleId, el, evidence, party) {
      var r = el.getBoundingClientRect();
      var f = {
        ruleId: ruleId,
        selector: sel(el),
        text: norm(el.innerText !== undefined ? el.innerText : el.textContent).slice(0, 60),
        rect: { x: Math.round(r.left + window.scrollX), y: Math.round(r.top + window.scrollY), w: Math.round(r.width), h: Math.round(r.height) },
        evidence: evidence || {}
      };
      if (party) f.thirdParty = party;
      return f;
    }

    // ------------------------------------------------ collect elements and text
    var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, HEAD: 1, META: 1, LINK: 1, TITLE: 1, BASE: 1 };
    var I = [], M = new Map();
    function makeItem(el) {
      var cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return null;
      if (parseFloat(cs.opacity) === 0) return null;
      var r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return null;
      // The visually-hidden pattern (1px box, clipped) is for screen readers: nothing on screen to judge.
      if (r.width <= 2 && r.height <= 2) return null;
      return { el: el, cs: cs, tag: el.tagName.toLowerCase(), r: { l: r.left, t: r.top, w: r.width, h: r.height, b: r.bottom, rt: r.right } };
    }
    [document.documentElement, document.body].forEach(function (el) {
      var it = makeItem(el);
      if (it) {
        I.push(it);
        M.set(el, it);
      }
    });
    var all = document.body.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (SKIP[el.tagName]) continue;
      if (el.namespaceURI === 'http://www.w3.org/2000/svg' && (el.tagName.toLowerCase() !== 'svg' || el.ownerSVGElement)) continue;
      var it = makeItem(el);
      if (it) {
        I.push(it);
        M.set(el, it);
      }
    }
    // A closed <details> keeps layout boxes for its content, but nobody sees it: only its own summary shows.
    function folded(el) {
      for (var d = el.closest && el.closest('details:not([open])'); d; d = d.parentElement && d.parentElement.closest('details:not([open])')) {
        var s = d.querySelector(':scope > summary');
        if (!s || !s.contains(el)) return true;
      }
      return false;
    }
    // Text in a closed <details> is left out here, so every text rule (ownText and TN) skips what nobody can read.
    var OWN = new Map(), TN = [];
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = walker.nextNode())) {
      var v = n.nodeValue;
      if (!v || !v.trim()) continue;
      var p = n.parentElement;
      if (!p || !M.has(p) || folded(p)) continue;
      TN.push({ node: n, el: p, text: v });
      OWN.set(p, ((OWN.get(p) || '') + ' ' + v).replace(/\s+/g, ' ').trim());
    }
    function ownText(el) {
      return OWN.get(el) || '';
    }

    // ------------------------------------------------ shared geometry helpers
    function cornerPx(it, k) {
      var tok = String(it.cs[k]).split(' ')[0];
      return tok.indexOf('%') > -1 ? (parseFloat(tok) * Math.min(it.r.w, it.r.h)) / 100 : px(tok);
    }
    var CORNERS = ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius'];
    function radiusPx(it) {
      return Math.min.apply(null, CORNERS.map(function (k) { return cornerPx(it, k); }));
    }
    function maxRadiusPx(it) {
      return Math.max.apply(null, CORNERS.map(function (k) { return cornerPx(it, k); }));
    }
    function isPill(it) {
      return radiusPx(it) >= Math.min(it.r.w, it.r.h) / 2 - 0.5 && radiusPx(it) > 0;
    }
    function sideW(cs, side) {
      var w = px(cs['border' + side + 'Width']);
      var st = cs['border' + side + 'Style'];
      if (st === 'none' || st === 'hidden') return 0;
      var c = parseColor(cs['border' + side + 'Color']);
      if (c && c.a === 0) return 0;
      return w;
    }
    function minBorder(cs) {
      return Math.min(sideW(cs, 'Top'), sideW(cs, 'Right'), sideW(cs, 'Bottom'), sideW(cs, 'Left'));
    }
    function bgOf(it) {
      return parseColor(it.cs.backgroundColor) || { r: 0, g: 0, b: 0, a: 0 };
    }
    // Chrome keeps a percentage as written ("-2%"), and a percentage is a share of the font size, so it is already em.
    function letterEm(cs) {
      var v = String(cs.letterSpacing);
      if (v === 'normal') return 0;
      if (/%$/.test(v)) return parseFloat(v) / 100 || 0;
      return px(v) / (px(cs.fontSize) || 16);
    }
    function words(el) {
      var t = norm(el.textContent);
      if (!t) return 0;
      return t.length <= 32 ? t.split(' ').length : 99;
    }
    function btnLike(el) {
      var t = el.tagName;
      if (t === 'BUTTON') return true;
      if (t === 'INPUT' && /^(submit|button)$/i.test(el.type)) return true;
      if (el.getAttribute('role') === 'button') return true;
      return t === 'A' && /(^|[\s_-])(btn|button|cta)([\s_-]|$)/i.test(el.getAttribute('class') || '');
    }
    function inNav(el) {
      return !!el.closest('nav,[role="navigation"]');
    }
    function effBg() {
      var els = [document.body, document.documentElement];
      for (var k = 0; k < els.length; k++) {
        var c = parseColor(getComputedStyle(els[k]).backgroundColor);
        if (c && c.a >= 0.9) return c;
      }
      return { r: 255, g: 255, b: 255, a: 1 };
    }
    function resolved(it) {
      return firstFont(it.cs.fontFamily);
    }
    function q(selector) {
      return Array.prototype.filter.call(document.querySelectorAll(selector), function (e) { return M.has(e); }).map(function (e) { return M.get(e); });
    }
    function tintPill(it) {
      if (it.r.h > 64 || it.r.h < 12 || it.r.w > 360) return null;
      if (!isPill(it)) return null;
      var w = words(it.el);
      if (w < 1 || w > 3) return null;
      // A badge is a label. A control drawn as a capsule (btn/button/cta class, role=button) is a button.
      if (it.tag === 'button' || btnLike(it.el)) return null;
      var bg = bgOf(it);
      if (!isTint(bg)) return null;
      var tc = parseColor(it.cs.color);
      if (!tc) return null;
      var hb = hsl(bg), ht = hsl(tc);
      if (ht.chroma < 0.08 || ht.s < 0.2) return null;
      if (hueDiff(hb.h, ht.h) > 40) return null;
      return { hue: hb.h, bg: it.cs.backgroundColor, color: it.cs.color };
    }

    // ------------------------------------------------ rules
    var R = {};

    R['AC-01'] = function () {
      I.forEach(function (it) {
        var t = ownText(it.el);
        if (t.length < 2 || inNav(it.el)) return;
        var latin = (t.match(/[A-Za-z]/g) || []).length;
        if (latin < 2) return;
        var up = it.cs.textTransform === 'uppercase' || (latin >= 3 && !/[a-z]/.test(t) && t === t.toUpperCase());
        if (!up) return;
        var ls = letterEm(it.cs);
        if (ls >= 0.05) add('AC-01', it.el, { textTransform: it.cs.textTransform, letterSpacingEm: rn(ls) });
      });
    };

    R['AC-02'] = function () {
      var byEl = new Map();
      TN.forEach(function (t) {
        if (t.el.closest('code,pre')) return;
        var s = t.text.replace(DIGIT_RANGE_RE, '');
        var em = s.split(EM).length - 1;
        var en = s.split(EN).length - 1;
        if (!em && !en) return;
        var rec = byEl.get(t.el) || { em: 0, en: 0 };
        rec.em += em;
        rec.en += en;
        byEl.set(t.el, rec);
      });
      byEl.forEach(function (rec, el) {
        var weighted = /^(H[1-6]|LABEL|BUTTON|A|SUMMARY|TH|DT|FIGCAPTION|CAPTION)$/.test(el.tagName) || ownText(el).length <= 40;
        add('AC-02', el, { emDash: rec.em, enDash: rec.en, weight: weighted ? 'high' : 'low' });
      });
    };

    // Fields and code editors hold what the visitor types or the code they read: not interface text the page set.
    // Covers form fields, contenteditable regions, role=textbox, and the containers common editor libraries draw
    // (CodeMirror 5 and 6, Monaco, Ace), whose gutters and lines sit outside the contenteditable area.
    var EDITOR_SEL = 'textarea,input,[contenteditable],[role="textbox"],' +
      '[class^="cm-"],[class*=" cm-"],[class*="CodeMirror"],[class*="monaco"],[class^="ace_"],[class*=" ace_"]';

    R['AC-03'] = function () {
      var skipSel = EDITOR_SEL + ',[data-user-content],.comment,.comments';
      TN.forEach(function (t) {
        if (t.el.closest(skipSel)) return;
        var s = t.text.replace(/[\u00A9\u00AE\u2122]/g, '');
        var m = s.match(/\p{Extended_Pictographic}|[\u2700-\u27BF]/u);
        if (m) add('AC-03', t.el, { codepoint: 'U+' + m[0].codePointAt(0).toString(16).toUpperCase() });
      });
    };

    R['AC-04'] = function () {
      I.forEach(function (it) {
        var p = tintPill(it);
        if (p) add('AC-04', it.el, { background: p.bg, color: p.color, hue: Math.round(p.hue), radiusPx: rn(radiusPx(it), 1), height: Math.round(it.r.h) });
      });
    };

    R['AC-05'] = function () {
      I.forEach(function (it) {
        if (/^(button|input|select|textarea)$/.test(it.tag) || btnLike(it.el)) return;
        if (it.r.h > 64 || it.r.h < 12 || it.r.w > 360 || !isPill(it)) return;
        var w = words(it.el);
        if (w < 1 || w > 3) return;
        var bg = bgOf(it);
        if (bg.a > 0.02 || it.cs.backgroundImage !== 'none') return;
        if (minBorder(it.cs) < 1) return;
        var bc = parseColor(it.cs.borderTopColor);
        if (!strong(bc, 0.3)) return;
        add('AC-05', it.el, { borderColor: it.cs.borderTopColor, borderPx: minBorder(it.cs) });
      });
    };

    R['AC-06'] = function () {
      I.forEach(function (it) {
        if (/^(html|body|section|main|header|footer|nav|article|li|td|th|tr|table)$/.test(it.tag)) return;
        var par = it.el.parentElement;
        if (!par || it.r.w < 200 || it.r.h < 24 || it.r.h > 160) return;
        var pw = par.getBoundingClientRect().width;
        if (it.r.w < pw * 0.8) return;
        if (!isTint(bgOf(it))) return;
        if (norm(it.el.textContent).length < 5) return;
        if (!it.el.querySelector('svg,img,i,[class*="icon"]')) return;
        add('AC-06', it.el, { background: it.cs.backgroundColor, widthRatio: rn(it.r.w / pw) });
      });
    };

    R['AC-07'] = function () {
      I.forEach(function (it) {
        var p = tintPill(it);
        if (!p || !inRange(p.hue, 20, 50)) return;
        var glow = parseShadows(it.cs.boxShadow).filter(function (s) {
          return !s.inset && s.blur >= 8 && s.color && s.color.a > 0.05 && hsl(s.color).chroma > 0.2;
        })[0];
        if (glow) add('AC-07', it.el, { hue: Math.round(p.hue), shadowBlurPx: glow.blur });
      });
    };

    function textFollows(el) {
      var nx = el.nextSibling;
      while (nx) {
        if (nx.nodeType === 3) {
          if (nx.nodeValue.trim()) return true;
        } else if (nx.nodeType === 1) {
          return !!norm(nx.textContent);
        }
        nx = nx.nextSibling;
      }
      return false;
    }
    // The page's own meaning colors: CSS variables for success and failure on :root, resolved the same way the
    // browser resolves a dot's background so the strings compare exactly. A dot painted with one of these is the
    // site saying a real outcome in its own palette (owner rule: flat meaning color only for real meaning).
    var SEMANTIC_VARS = ['--success', '--danger', '--destructive', '--error', '--delta-up', '--delta-down', '--positive', '--negative'];
    var semanticColors = null;
    function pageSemanticColors() {
      if (semanticColors) return semanticColors;
      semanticColors = {};
      var rootCs = getComputedStyle(document.documentElement);
      var probe = document.createElement('span');
      probe.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px';
      document.documentElement.appendChild(probe);
      SEMANTIC_VARS.forEach(function (v) {
        var raw = rootCs.getPropertyValue(v).trim();
        if (!raw) return;
        probe.style.backgroundColor = '';
        probe.style.backgroundColor = 'var(' + v + ')';
        var c = getComputedStyle(probe).backgroundColor;
        if (c && c !== 'rgba(0, 0, 0, 0)') semanticColors[c] = v;
      });
      probe.remove();
      return semanticColors;
    }

    R['AC-08'] = function () {
      I.forEach(function (it) {
        if (!inRange(it.r.w, 4, 12) || !inRange(it.r.h, 4, 12) || Math.abs(it.r.w - it.r.h) > 1) return;
        if (!isPill(it) || norm(it.el.textContent) || it.el.children.length) return;
        var bg = bgOf(it);
        if (bg.a < 0.5 || !strong(bg, 0.3)) return;
        if (!textFollows(it.el)) return;
        var animated = it.cs.animationName !== 'none' && px(it.cs.animationDuration) > 0;
        var glow = parseShadows(it.cs.boxShadow).some(function (s) { return !s.inset && s.blur > 0 && s.color && strong(s.color, 0.3); });
        // A flat, still dot in the page's own success or failure color is allowed; a glowing or pulsing one is not.
        if (!animated && !glow && pageSemanticColors()[it.cs.backgroundColor]) return;
        add('AC-08', it.el, { background: it.cs.backgroundColor, animated: animated, glow: glow, weight: animated || glow ? 'high' : 'normal' });
      });
    };

    R['AC-09'] = function () {
      I.forEach(function (it) {
        var t = ownText(it.el);
        if (!t || t.length > 80 || !/[\p{L}\p{N}]/u.test(t)) return;
        if (it.el.closest('code,pre,kbd,samp,var,tt')) return;
        if (it.el.closest(EDITOR_SEL)) return;
        var f = resolved(it);
        if (isMonoFont(f)) add('AC-09', it.el, { font: f, fontSizePx: px(it.cs.fontSize), chars: t.length });
      });
    };

    R['AC-10'] = function () {
      I.forEach(function (it) {
        if (it.tag === 'html' || it.tag === 'body') return;
        var cs = it.cs;
        var w = { Left: sideW(cs, 'Left'), Top: sideW(cs, 'Top'), Right: sideW(cs, 'Right'), Bottom: sideW(cs, 'Bottom') };
        ['Left', 'Top'].forEach(function (side) {
          var v = w[side];
          if (v < 2) return;
          var others = Object.keys(w).filter(function (k) { return k !== side; }).map(function (k) { return w[k]; });
          if (v <= Math.max.apply(null, others)) return;
          var c = parseColor(cs['border' + side + 'Color']);
          if (!strong(c, 0.3)) return;
          if (!(bgOf(it).a > 0.02 || maxRadiusPx(it) > 0)) return;
          add('AC-10', it.el, { side: side.toLowerCase(), widthPx: v, color: cs['border' + side + 'Color'], weight: it.tag === 'blockquote' ? 'low' : 'normal' });
        });
      });
    };

    R['AC-11'] = function () {
      I.forEach(function (it) {
        if (!inRange(it.r.w, 16, 48) || !inRange(it.r.h, 16, 48) || Math.abs(it.r.w - it.r.h) > 2) return;
        if (/^(button|a|input|img|select|textarea)$/.test(it.tag) || it.el.closest('button,a')) return;
        if (!isPill(it)) return;
        var bg = bgOf(it);
        if (bg.a < 0.5 || hsl(bg).l >= 0.97) return;
        var kids = it.el.children, t = norm(it.el.textContent);
        var svgOnly = kids.length === 1 && kids[0].tagName.toLowerCase() === 'svg' && !t;
        var symbol = kids.length === 0 && t.length === 1 && !/[\p{L}\p{N}]/u.test(t);
        if (svgOnly || symbol) add('AC-11', it.el, { background: it.cs.backgroundColor, content: svgOnly ? 'svg' : 'symbol' });
      });
    };

    R['AC-12'] = function () {
      if (/contact|inquiry|support|enquiry/i.test(location.pathname + ' ' + document.title)) return;
      Array.prototype.forEach.call(document.querySelectorAll('form'), function (f) {
        if (!M.has(f)) return;
        var inputs = Array.prototype.filter.call(
          f.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=checkbox]):not([type=radio]):not([type=search]),select'),
          function (e) { return M.has(e); }
        );
        var ta = Array.prototype.filter.call(f.querySelectorAll('textarea'), function (e) { return M.has(e); });
        if (inputs.length >= 3 && ta.length >= 1) add('AC-12', f, { inputs: inputs.length, textareas: ta.length });
      });
    };

    R['AC-13'] = function () {
      Array.prototype.forEach.call(document.querySelectorAll('svg'), function (svg) {
        var it = M.get(svg);
        if (!it || it.r.w < 150 || it.r.h < 80 || svg.ownerSVGElement) return;
        var buckets = {};
        Array.prototype.forEach.call(svg.querySelectorAll('rect,path,circle,ellipse,polygon,polyline,line'), function (s) {
          var cs = getComputedStyle(s);
          [cs.fill, cs.stroke].forEach(function (col) {
            var c = parseColor(col);
            if (!c || c.a < 0.3) return;
            var h = hsl(c);
            if (h.s >= 0.4 && h.chroma >= 0.2 && h.l > 0.15 && h.l < 0.85) buckets[Math.floor(h.h / 30)] = true;
          });
        });
        var nb = Object.keys(buckets).length;
        if (nb >= 4) add('AC-13', svg, { hueBuckets: nb });
      });
    };

    R['AC-14'] = function () {
      var list = [];
      I.forEach(function (it) {
        if (it.tag === 'html' || it.tag === 'body' || it.r.w < 120 || it.r.h < 60 || !it.el.children.length) return;
        var bg = bgOf(it);
        if (bg.a < 0.95) return;
        var h = hsl(bg);
        if (h.l < 0.95 || h.chroma > 0.03) return;
        var mb = minBorder(it.cs);
        if (mb < 1 || mb > 1.5) return;
        var bc = parseColor(it.cs.borderTopColor);
        if (!bc || hsl(bc).chroma > 0.06) return;
        if (parseShadows(it.cs.boxShadow).length) return;
        var r = radiusPx(it);
        if (r < 6 || r > 12) return;
        list.push(it);
      });
      if (list.length >= 4) list.forEach(function (it) { add('AC-14', it.el, { count: list.length, radiusPx: rn(radiusPx(it), 1) }); });
    };

    R['AC-15'] = function () {
      var tgt = q('h1,h2,h3');
      var b = M.get(document.body);
      if (b && norm(document.body.innerText).length > 30) tgt.push(b);
      tgt.forEach(function (it) {
        var f = resolved(it);
        if (DEFAULT_FONTS[f]) add('AC-15', it.el, { resolvedFont: f, stack: it.cs.fontFamily.slice(0, 80) });
      });
    };

    // A link drawn as a button without a btn/button/cta class: a block-level link with horizontal padding, a short label
    // and a fill or a border. Used by AC-16 only, so the other button rules keep their strict class based test.
    function linkButton(it) {
      if (it.tag !== 'a' || !/^(inline-block|inline-flex|flex|block|grid|inline-grid)$/.test(it.cs.display)) return false;
      if (px(it.cs.paddingLeft) < 12 && px(it.cs.paddingRight) < 12) return false;
      var t = norm(it.el.textContent);
      if (!t || t.length > 40 || t.split(' ').length > 5) return false;
      return minBorder(it.cs) >= 1 || bgOf(it).a > 0.04 || it.cs.backgroundImage !== 'none';
    }
    R['AC-16'] = function () {
      var cands = [];
      I.forEach(function (it) {
        if (it.r.t >= vh || it.r.b <= 0 || !(btnLike(it.el) || linkButton(it)) || inNav(it.el)) return;
        if (!norm(it.el.textContent || it.el.value)) return;
        cands.push(it);
      });
      var first = cands[0];
      if (!first) return;
      var bg = bgOf(first);
      if (bg.a <= 0.02 && first.cs.backgroundImage === 'none' && minBorder(first.cs) >= 1) {
        var filledExists = cands.some(function (c) { return bgOf(c).a > 0.5; });
        add('AC-16', first.el, { border: first.cs.borderTopColor, filledButtonInFirstScreen: filledExists });
      }
    };

    R['AC-17'] = function () {
      var imagery = false;
      I.forEach(function (it) {
        if (it.r.t >= vh || it.r.b <= 0) return;
        if (/^(img|video|canvas|picture|iframe|object)$/.test(it.tag) && it.r.w >= 120 && it.r.h >= 80) imagery = true;
        if (it.tag === 'svg' && it.r.w >= 200 && it.r.h >= 150) imagery = true;
        if (/url\(/.test(it.cs.backgroundImage) && it.r.w >= 150 && it.r.h >= 100) imagery = true;
      });
      if (imagery) return;
      var cands = [];
      I.forEach(function (it) {
        if (it.tag !== 'div' || it.r.t >= vh || it.r.b <= 0 || it.r.w < 240 || it.r.h < 140) return;
        var boxes = 0, maxDepth = 0;
        Array.prototype.forEach.call(it.el.querySelectorAll('div,span,i,b'), function (d) {
          var di = M.get(d);
          if (!di || norm(d.textContent)) return;
          var bg = bgOf(di);
          if (bg.a > 0.02 || minBorder(di.cs) >= 1) {
            boxes++;
            var depth = 0, c = d;
            while (c && c !== it.el) { depth++; c = c.parentElement; }
            if (depth > maxDepth) maxDepth = depth;
          }
        });
        if (boxes >= 6 && maxDepth >= 3) cands.push({ it: it, boxes: boxes, depth: maxDepth });
      });
      cands.filter(function (c) {
        return !cands.some(function (o) { return o !== c && c.it.el.contains(o.it.el); });
      }).forEach(function (c) { add('AC-17', c.it.el, { decorativeBoxes: c.boxes, maxDepth: c.depth }); });
    };

    // -------- colors
    R['COL-01'] = function () {
      I.forEach(function (it) {
        var bi = it.cs.backgroundImage;
        if (!bi || bi.indexOf('gradient') < 0) return;
        var stops = colorsIn(bi).filter(function (c) {
          var h = hsl(c);
          return c.a > 0.1 && inRange(h.h, 230, 290) && h.s >= 0.4 && h.chroma >= 0.2;
        });
        if (stops.length >= 2) {
          var area = (it.r.w * it.r.h) / (vw * vh);
          add('COL-01', it.el, { purpleStops: stops.length, viewportAreaRatio: rn(area) });
        }
      });
    };

    R['COL-02'] = function () {
      var bg = effBg();
      var h = hsl(bg);
      if (h.l < 0.9 || !inRange(h.h, 30, 60) || !inRange(h.chroma, 0.025, 0.15)) return;
      var accent = null;
      I.forEach(function (it) {
        if (accent) return;
        var c = null;
        if (btnLike(it.el)) c = bgOf(it);
        else if (it.tag === 'a') c = parseColor(it.cs.color);
        if (!c || c.a < 0.9) return;
        var ah = hsl(c);
        if (inRange(ah.h, 10, 30) && ah.s >= 0.5 && ah.l > 0.25 && ah.l < 0.65) accent = it;
      });
      if (accent) add('COL-02', document.body, { background: 'rgb(' + [bg.r, bg.g, bg.b].join(', ') + ')', accent: sel(accent.el) });
    };

    R['COL-03'] = function () {
      var bg = effBg();
      if (luminance(bg) > 0.02) return;
      I.forEach(function (it) {
        var glow = parseShadows(it.cs.boxShadow).concat(parseShadows(it.cs.textShadow)).filter(function (s) {
          return !s.inset && s.blur >= 16 && s.color && s.color.a > 0.1 && hsl(s.color).s >= 0.7 && hsl(s.color).chroma >= 0.4;
        })[0];
        if (glow) add('COL-03', it.el, { backgroundLuminance: rn(luminance(bg), 4), glowBlurPx: glow.blur });
      });
    };

    R['COL-04'] = function () {
      I.forEach(function (it) {
        var clip = it.cs.backgroundClip;
        if (clip !== 'text' && it.cs.webkitBackgroundClip !== 'text') return;
        if (it.cs.backgroundImage.indexOf('gradient') < 0 || !ownText(it.el)) return;
        var fill = parseColor(it.cs.webkitTextFillColor);
        var col = parseColor(it.cs.color);
        if ((fill && fill.a === 0) || (col && col.a === 0)) add('COL-04', it.el, { backgroundClip: 'text' });
      });
    };

    R['COL-05'] = function () {
      var structure = ['COL-01', 'COL-03', 'COL-07'].filter(function (id) { return counts[id]; });
      if (!structure.length) return;
      var acc = null;
      I.forEach(function (it) {
        if (acc || !btnLike(it.el)) return;
        var bg = bgOf(it);
        if (bg.a < 0.9) return;
        var h = hsl(bg);
        if (inRange(h.h, 140, 170) && h.s >= 0.4 && h.chroma >= 0.2) acc = it;
      });
      if (acc) add('COL-05', acc.el, { hue: Math.round(hsl(bgOf(acc)).h), withStructures: structure });
    };

    R['COL-06'] = function () {
      var list = [], bk = {};
      I.forEach(function (it) {
        if (it.tag === 'html' || it.tag === 'body') return;
        if (it.r.w < 16 || it.r.h < 16 || it.r.w > 700 || it.r.h > 500) return;
        var bg = bgOf(it);
        var ok = isTint(bg);
        if (!ok) return;
        var b = Math.floor(hsl(bg).h / 30);
        bk[b] = true;
        list.push({ it: it, b: b });
      });
      var nb = Object.keys(bk).length;
      if (nb >= 4) list.forEach(function (o) { add('COL-06', o.it.el, { hueBucketsOnPage: nb }); });
    };

    R['COL-07'] = function () {
      I.forEach(function (it) {
        var s = parseShadows(it.cs.boxShadow).filter(function (x) {
          return !x.inset && x.blur >= 24 && x.color && x.color.a >= 0.15 && hsl(x.color).s >= 0.4 && hsl(x.color).chroma >= 0.2;
        })[0];
        if (s) add('COL-07', it.el, { blurPx: s.blur, color: 'rgba(' + [s.color.r, s.color.g, s.color.b, rn(s.color.a)].join(',') + ')' });
      });
    };

    // -------- typography
    function heads() { return q('h1,h2,h3'); }
    R['TYP-01'] = function () {
      var tg = heads();
      var b = M.get(document.body);
      if (b) tg.push(b);
      if (!tg.length) return;
      var names = tg.map(resolved);
      var ok = names.every(function (nm) { return /^inter( variable| var| tight)?$|^intervariable$/.test(nm); });
      if (ok) add('TYP-01', b ? b.el : tg[0].el, { fonts: names.filter(function (v, k, a) { return a.indexOf(v) === k; }) });
    };
    R['TYP-02'] = function () {
      var tg = heads();
      var b = M.get(document.body);
      if (b) tg.push(b);
      tg.forEach(function (it) {
        var f = resolved(it);
        if (FAVORITE_FONTS[f]) add('TYP-02', it.el, { font: f });
      });
    };
    R['TYP-03'] = function () {
      q('h1,h2').forEach(function (h) {
        var total = norm(h.el.textContent).length;
        if (!total) return;
        var hf = resolved(h);
        Array.prototype.forEach.call(h.el.querySelectorAll('*'), function (c) {
          var ci = M.get(c);
          if (!ci) return;
          var len = norm(c.textContent).length;
          if (!len || len / total >= 0.4) return;
          var diff = [];
          if (/italic|oblique/.test(ci.cs.fontStyle) && !/italic|oblique/.test(h.cs.fontStyle)) diff.push('font-style');
          if (resolved(ci) !== hf) diff.push('font-family');
          if (ci.cs.color !== h.cs.color) diff.push('color');
          if (diff.length) add('TYP-03', c, { differs: diff, share: rn(len / total) });
        });
      });
    };
    R['TYP-04'] = function () {
      q('h1').forEach(function (h) {
        var fs = px(h.cs.fontSize);
        var wn = norm(h.el.textContent).split(' ').filter(Boolean).length;
        if (fs >= 64 && wn >= 8) add('TYP-04', h.el, { fontSizePx: fs, words: wn, viewportWidth: vw });
      });
    };
    // A wordmark is drawn tight on purpose and AC-18 says to keep it as it is: one or two words in a header or nav
    // link, or in an element (or its link) named logo or brand. Not a whole section named brand.
    function wordmark(el) {
      if (norm(el.textContent).split(' ').length > 2) return false;
      if (el.closest('header a[href],nav a[href]')) return true;
      var named = function (e) { return !!e && /logo|brand|wordmark/i.test(e.getAttribute('class') || ''); };
      return named(el) || named(el.closest('a[href]'));
    }
    R['TYP-05'] = function () {
      I.forEach(function (it) {
        if (!ownText(it.el)) return;
        var fs = px(it.cs.fontSize);
        if (fs < 32 || wordmark(it.el)) return;
        var ls = letterEm(it.cs);
        // One finding per heading or paragraph, even when each word is its own span.
        if (ls <= -0.04) add('TYP-05', it.el.closest('h1,h2,h3,h4,h5,h6,p') || it.el, { fontSizePx: fs, letterSpacingEm: rn(ls) });
      });
    };

    // -------- layout
    function iconIn(el) {
      var list = el.querySelectorAll('svg,img,i,[class*="icon"]');
      for (var k = 0; k < list.length; k++) {
        var it = M.get(list[k]);
        if (it && it.r.w <= 72 && it.r.h <= 72) return list[k];
      }
      return null;
    }
    function cardStruct(el) {
      var ic = iconIn(el);
      var hd = el.querySelector('h1,h2,h3,h4,h5,h6,[class*="title"],strong,b');
      var pp = el.querySelector('p,[class*="desc"]');
      if (!ic || !hd || !pp) return false;
      var F = Node.DOCUMENT_POSITION_FOLLOWING;
      return !!(ic.compareDocumentPosition(hd) & F) && !!(hd.compareDocumentPosition(pp) & F);
    }
    R['LAY-01'] = function () {
      q('h1').forEach(function (h) {
        if (h.r.t >= vh || h.cs.textAlign !== 'center') return;
        var cont = h.el.parentElement;
        for (var up = 0; up < 3 && cont && cont !== document.body; up++, cont = cont.parentElement) {
          var F = Node.DOCUMENT_POSITION_FOLLOWING, P = Node.DOCUMENT_POSITION_PRECEDING;
          var btns = Array.prototype.filter.call(cont.querySelectorAll('button,a,[role="button"],input[type=submit]'), function (b) {
            return btnLike(b) && M.has(b) && !!(h.el.compareDocumentPosition(b) & F);
          });
          var pill = null;
          I.forEach(function (it) {
            if (pill || !cont.contains(it.el) || it.el === h.el || h.el.contains(it.el)) return;
            if (!(h.el.compareDocumentPosition(it.el) & P)) return;
            if (it.r.h <= 56 && it.r.h >= 14 && isPill(it) && norm(it.el.textContent) && norm(it.el.textContent).length <= 60) pill = it;
          });
          if (btns.length >= 2 && pill) {
            add('LAY-01', h.el, { buttonsAfter: btns.length, pill: sel(pill.el) });
            return;
          }
        }
      });
    };

    R['LAY-02'] = function () {
      I.forEach(function (par) {
        if (par.el.children.length < 3) return;
        var kids = Array.prototype.filter.call(par.el.children, function (c) { return M.has(c) && cardStruct(c); }).map(function (c) { return M.get(c); });
        if (kids.length < 3) return;
        var w0 = kids[0].r.w, h0 = kids[0].r.h;
        var same = kids.filter(function (k) { return Math.abs(k.r.w - w0) <= 3 && Math.abs(k.r.h - h0) <= 12; });
        if (same.length >= 3) add('LAY-02', par.el, { cards: same.length, cardSize: Math.round(w0) + 'x' + Math.round(h0) });
      });
    };

    R['LAY-03'] = function () {
      var list = I.filter(function (it) {
        return it.el.children.length === 0 && /^0[1-9]\.?$/.test(norm(it.el.textContent)) && px(it.cs.fontSize) <= 24;
      });
      if (list.length >= 2) list.forEach(function (it) { add('LAY-03', it.el, { label: norm(it.el.textContent), count: list.length }); });
    };

    function topSections() {
      var root = document.querySelector('main') || document.body;
      var secs = [];
      for (var d = 0; d < 3; d++) {
        secs = Array.prototype.filter.call(root.children, function (c) {
          var it = M.get(c);
          return it && it.r.h >= 60 && !/^(HEADER|NAV)$/.test(c.tagName);
        });
        if (secs.length === 1 && secs[0].children.length >= 2) root = secs[0];
        else break;
      }
      return { root: root, secs: secs };
    }
    var TS = null;
    function sectionsInfo() {
      if (!TS) TS = topSections();
      return TS;
    }
    var CURRENCY = /[$\u20AC\u00A3\u20A9\u00A5]\s?\d|\d[\d,.]*\s?(\uC6D0|USD|EUR)|\/\s?(mo|month|\uC6D4)\b/i;
    function currencyCount(el) {
      var c = 0;
      Array.prototype.forEach.call(el.querySelectorAll('*'), function (d) {
        var own = Array.prototype.filter.call(d.childNodes, function (x) { return x.nodeType === 3; }).map(function (x) { return x.nodeValue; }).join('');
        if (CURRENCY.test(own)) c++;
      });
      return c;
    }
    R['LAY-04'] = function () {
      var info = sectionsInfo();
      if (info.secs.length < 4) return;
      var lay2 = hits['LAY-02'] || [];
      var seq = info.secs.map(function (s, idx) {
        if (s.tagName === 'FOOTER' || s.getAttribute('role') === 'contentinfo') return 'footer';
        if (idx === 0 && s.querySelector('h1')) return 'hero';
        if (lay2.some(function (e) { return s.contains(e); })) return 'features';
        if (currencyCount(s) >= 3) return 'pricing';
        if (s.querySelector('blockquote') || /testimonial|review|loved by|what .* say/i.test(norm(s.textContent).slice(0, 120))) return 'testimonial';
        var logos = Array.prototype.filter.call(s.querySelectorAll('img,svg'), function (e) { var i2 = M.get(e); return i2 && i2.r.h <= 64; }).length;
        if (logos >= 4 && norm(s.textContent).length < 160) return 'logos';
        return null;
      });
      var canon = ['hero', 'logos', 'features', 'pricing', 'testimonial', 'footer'];
      var seqT = seq.filter(Boolean);
      var L = [];
      for (var a = 0; a <= seqT.length; a++) { L.push(new Array(canon.length + 1).fill(0)); }
      for (var x = 1; x <= seqT.length; x++) {
        for (var y = 1; y <= canon.length; y++) {
          L[x][y] = seqT[x - 1] === canon[y - 1] ? L[x - 1][y - 1] + 1 : Math.max(L[x - 1][y], L[x][y - 1]);
        }
      }
      var lcs = L[seqT.length][canon.length];
      if (lcs >= 4) add('LAY-04', info.root, { sequence: seqT, inCanonicalOrder: lcs });
    };

    R['LAY-05'] = function () {
      I.forEach(function (it) {
        if (!/grid/.test(it.cs.display)) return;
        var kids = Array.prototype.filter.call(it.el.children, function (c) { return M.has(c); }).map(function (c) { return M.get(c); });
        if (kids.length < 4) return;
        var sizes = {};
        kids.forEach(function (k) { sizes[Math.round(k.r.w / 8) + 'x' + Math.round(k.r.h / 8)] = 1; });
        var carded = kids.filter(function (k) { return maxRadiusPx(k) >= 12 && (bgOf(k).a > 0.02 || minBorder(k.cs) >= 1); }).length;
        if (Object.keys(sizes).length >= 3 && carded >= 4) add('LAY-05', it.el, { children: kids.length, distinctSizes: Object.keys(sizes).length });
      });
    };

    R['LAY-06'] = function () {
      var info = sectionsInfo();
      if (info.secs.length < 4) return;
      var samples = [];
      info.secs.forEach(function (s) {
        var cs = getComputedStyle(s);
        [px(cs.paddingTop), px(cs.paddingBottom)].forEach(function (v) { if (v > 0) samples.push(Math.round(v)); });
      });
      I.forEach(function (it) {
        if (!/flex|grid/.test(it.cs.display) || it.el.children.length < 3) return;
        [it.cs.rowGap, it.cs.columnGap].forEach(function (g) { if (g !== 'normal' && px(g) > 0) samples.push(Math.round(px(g))); });
      });
      if (samples.length < 6) return;
      var distinct = samples.filter(function (v, k, a) { return a.indexOf(v) === k; });
      var mean = samples.reduce(function (s, v) { return s + v; }, 0) / samples.length;
      var sd = Math.sqrt(samples.reduce(function (s, v) { return s + (v - mean) * (v - mean); }, 0) / samples.length);
      var cv = mean ? sd / mean : 0;
      if (distinct.length <= 2 && cv < 0.1) add('LAY-06', info.root, { distinctValues: distinct, samples: samples.length, cv: rn(cv) });
    };

    // -------- components
    function hasBoxLook(it) {
      if (it.tag === 'html' || it.tag === 'body') return false;
      var shadow = parseShadows(it.cs.boxShadow).some(function (s) { return !s.inset; });
      return minBorder(it.cs) >= 1 || shadow;
    }
    R['CMP-01'] = function () {
      var h = q('h1')[0];
      if (!h) return;
      var cands = [];
      var pv = h.el.previousElementSibling;
      if (pv) cands.push(pv);
      var pp = h.el.parentElement && h.el.parentElement.previousElementSibling;
      if (pp) cands.push(pp);
      cands.forEach(function (c) {
        var pool = [c].concat(Array.prototype.slice.call(c.children));
        pool.forEach(function (e) {
          var it = M.get(e);
          if (!it || it.r.h > 56 || it.r.h < 14 || !isPill(it)) return;
          var t = norm(e.textContent);
          if (t && t.length <= 60) add('CMP-01', e, { aboveHeading: true, radiusPx: rn(radiusPx(it), 1) });
        });
      });
    };

    R['CMP-02'] = function () {
      var boxes = new Set();
      I.forEach(function (it) {
        if (it.r.w < 80 || it.r.h < 48 || /^(input|button|select|textarea|img|svg|a|tr|td|th|table|tbody|thead)$/.test(it.tag)) return;
        if (maxRadiusPx(it) < 4 || !hasBoxLook(it)) return;
        boxes.add(it.el);
      });
      boxes.forEach(function (b) {
        var a = b.parentElement;
        while (a && !boxes.has(a)) a = a.parentElement;
        if (a) add('CMP-02', b, { outer: sel(a) });
      });
    };

    R['CMP-03'] = function () {
      I.forEach(function (it) {
        if (!inRange(it.r.w, 32, 64) || !inRange(it.r.h, 32, 64) || Math.abs(it.r.w - it.r.h) > 2) return;
        var r = radiusPx(it);
        if (!inRange(r, 6, 16) || r >= it.r.w * 0.45) return;
        if (!isTint(bgOf(it))) return;
        var kids = it.el.children;
        if (kids.length !== 1 || kids[0].tagName.toLowerCase() !== 'svg' || norm(it.el.textContent)) return;
        var nx = it.el.nextElementSibling;
        if (!nx || !M.has(nx)) return;
        var nxi = M.get(nx);
        if (/^H[1-6]$/.test(nx.tagName) || (px(nxi.cs.fontWeight) >= 600 && norm(nx.textContent))) add('CMP-03', it.el, { sizePx: Math.round(it.r.w), radiusPx: rn(r, 1) });
      });
    };

    R['CMP-04'] = function () {
      var boxes = I.filter(function (it) {
        if (it.tag === 'html' || it.tag === 'body' || it.r.w < 80 || it.r.h < 40 || it.r.w >= vw * 0.95) return false;
        if (!/^(block|flex|grid|list-item|flow-root)$/.test(it.cs.display)) return false;
        return bgOf(it).a >= 0.9 || minBorder(it.cs) >= 1 || parseShadows(it.cs.boxShadow).length > 0;
      }).filter(function (it) { return maxRadiusPx(it) >= 4; });
      if (boxes.length < 5) return;
      var rc = {};
      boxes.forEach(function (b) { var k = Math.round(maxRadiusPx(b)); rc[k] = (rc[k] || 0) + 1; });
      var dom = Object.keys(rc).sort(function (a, b) { return rc[b] - rc[a]; })[0];
      if (+dom < 12 || rc[dom] / boxes.length < 0.8) return;
      var domBoxes = boxes.filter(function (b) { return Math.round(maxRadiusPx(b)) === +dom; });
      var sc = {};
      domBoxes.forEach(function (b) { sc[b.cs.boxShadow] = (sc[b.cs.boxShadow] || 0) + 1; });
      var ds = Object.keys(sc).sort(function (a, b) { return sc[b] - sc[a]; })[0];
      if (ds === 'none' || sc[ds] / domBoxes.length < 0.8) return;
      domBoxes.forEach(function (b) {
        if (b.cs.boxShadow === ds) add('CMP-04', b.el, { radiusPx: +dom, share: rn(rc[dom] / boxes.length), sharedShadow: ds.slice(0, 60) });
      });
    };

    R['CMP-05'] = function () {
      var list = I.filter(function (it) {
        var bf = it.cs.backdropFilter || it.cs.webkitBackdropFilter || '';
        if (bf.indexOf('blur') < 0) return false;
        if (it.tag === 'nav' || it.tag === 'dialog' || it.el.closest('nav,dialog,[role="dialog"]')) return false;
        return it.cs.position !== 'fixed' && it.cs.position !== 'sticky';
      });
      if (list.length >= 3) list.forEach(function (it) { add('CMP-05', it.el, { count: list.length, backdropFilter: (it.cs.backdropFilter || '').slice(0, 30) }); });
    };

    var BIGNUM = /^\$?\d[\d.,]*\s?(?:\+|%|[KMBkmb]\+?|[x\u00D7]\+?)$/;
    R['CMP-06'] = function () {
      I.forEach(function (par) {
        var kids = Array.prototype.filter.call(par.el.children, function (c) { return M.has(c); });
        if (kids.length < 3 || kids.length > 4) return;
        var nums = [];
        var ok = kids.every(function (k) {
          var found = null;
          Array.prototype.forEach.call(k.querySelectorAll('*'), function (d) {
            var di = M.get(d);
            if (found || !di || d.children.length) return;
            if (BIGNUM.test(norm(d.textContent)) && px(di.cs.fontSize) >= 28) found = norm(d.textContent);
          });
          if (!found) return false;
          nums.push(found);
          var rest = norm(k.textContent).replace(found, '').trim();
          return rest.length > 0 && rest.split(' ').length <= 6;
        });
        if (ok) add('CMP-06', par.el, { numbers: nums });
      });
    };

    function dotKind(it) {
      if (!inRange(it.r.w, 8, 16) || !inRange(it.r.h, 8, 16) || Math.abs(it.r.w - it.r.h) > 1 || !isPill(it)) return null;
      var bg = bgOf(it);
      if (bg.a < 0.8) return null;
      var h = hsl(bg);
      if (h.s < 0.4) return null;
      if (h.h <= 20 || h.h >= 340) return 'red';
      if (inRange(h.h, 35, 60)) return 'yellow';
      if (inRange(h.h, 100, 150)) return 'green';
      return null;
    }
    R['CMP-07'] = function () {
      var byParent = new Map();
      I.forEach(function (it) {
        var k = dotKind(it);
        if (!k || !it.el.parentElement) return;
        var rec = byParent.get(it.el.parentElement) || {};
        rec[k] = true;
        byParent.set(it.el.parentElement, rec);
      });
      byParent.forEach(function (rec, par) {
        if (!(rec.red && rec.yellow && rec.green)) return;
        var cont = par.parentElement || par;
        var mono = false;
        Array.prototype.forEach.call(cont.querySelectorAll('*'), function (d) {
          var di = M.get(d);
          if (mono || !di) return;
          if (ownText(d).length >= 3 && isMonoFont(resolved(di))) mono = true;
        });
        if (mono) add('CMP-07', cont, { windowDots: 3, monospaceBlock: true });
      });
    };

    var BADGE_RE = /popular|recommended|best value|\uC778\uAE30|\uCD94\uCC9C/i;
    R['CMP-09'] = function () {
      I.forEach(function (par) {
        var kids = Array.prototype.filter.call(par.el.children, function (c) { return M.has(c); });
        if (kids.length !== 3) return;
        if (!kids.every(function (k) { return currencyCount(k) >= 1; })) return;
        var infos = kids.map(function (k) {
          var it = M.get(k);
          var sc = 1;
          var tm = it.cs.transform.match(/matrix\(([^,]+),/);
          if (tm) sc = parseFloat(tm[1]);
          var badge = Array.prototype.some.call(k.querySelectorAll('*'), function (d) {
            var di = M.get(d);
            return di && di.r.h <= 40 && BADGE_RE.test(norm(d.textContent)) && norm(d.textContent).length <= 30;
          });
          return { border: it.cs.borderTopColor + '/' + sideW(it.cs, 'Top'), scale: rn(sc), badge: badge };
        });
        var o1 = infos[0], mid = infos[1], o2 = infos[2];
        var outerSame = o1.border === o2.border && o1.scale === o2.scale && o1.badge === o2.badge;
        var midDiffers = mid.border !== o1.border || mid.scale !== o1.scale || (mid.badge && !o1.badge);
        if (outerSame && midDiffers) add('CMP-09', kids[1], { middle: mid, outer: o1 });
      });
    };

    R['CMP-10'] = function () {
      var docH = document.documentElement.scrollHeight;
      q('input[type="email"]').forEach(function (it) {
        var form = it.el.closest('form') || it.el.parentElement;
        if (!form || !form.querySelector('button,input[type=submit]')) return;
        var foot = document.querySelector('footer');
        var near = it.r.t + window.scrollY > docH * 0.75 || (foot && (foot.contains(it.el) || foot.getBoundingClientRect().top - it.r.b < 400));
        if (near) add('CMP-10', form, { positionRatio: rn((it.r.t + window.scrollY) / docH) });
      });
    };

    function scanSheets(fn) {
      var blocked = 0;
      function walk(rules) {
        Array.prototype.forEach.call(rules, function (r) {
          fn(r);
          if (r.cssRules) walk(r.cssRules);
        });
      }
      Array.prototype.forEach.call(document.styleSheets, function (sh) {
        try { walk(sh.cssRules); } catch (e) { blocked++; }
      });
      return blocked;
    }
    R['CMP-11'] = function () {
      var bg = effBg();
      if (luminance(bg) > 0.1) return;
      var scheme = false;
      var blocked = scanSheets(function (r) {
        if (r.media && /prefers-color-scheme/.test(r.media.mediaText || r.conditionText || '')) scheme = true;
        if (r.style && /light/.test(r.style.colorScheme || '')) scheme = true;
      });
      var meta = document.querySelector('meta[name="color-scheme"]');
      if (meta && /light/.test(meta.content)) scheme = true;
      if (/light/.test(getComputedStyle(document.documentElement).colorScheme || '')) scheme = true;
      var toggle = document.querySelector('[aria-label*="theme" i],[aria-label*="dark mode" i],[aria-label*="light mode" i],[class*="theme-toggle"],[data-theme-toggle],[aria-label*="\uD14C\uB9C8"],[aria-label*="\uB2E4\uD06C"]');
      if (scheme || toggle) return;
      if (blocked) {
        notes.push('CMP-11 skipped: ' + blocked + ' stylesheet(s) are cross-origin and unreadable');
        return;
      }
      add('CMP-11', document.body, { backgroundLuminance: rn(luminance(bg), 4), prefersColorSchemeRules: 0 });
    };

    // -------- background, icons, motion
    R['BG-01'] = function () {
      function blurOf(cs) {
        var m = (cs.filter || '').match(/blur\(([\d.]+)px\)/);
        return m ? parseFloat(m[1]) : 0;
      }
      // An aurora glows in a color. A radial gradient whose stops are only black, white or gray (a vignette over a photo,
      // a soft shade) is not one, so it needs at least one visible stop with real chroma.
      function coloredRadial(bi) {
        if (!/radial-gradient/.test(bi)) return false;
        return colorsIn(bi).some(function (c) {
          if (c.a < 0.1) return false;
          var h = hsl(c);
          return h.s >= 0.35 && h.chroma >= 0.12 && h.l < 0.97;
        });
      }
      // A gradient border: two mask layers composited with exclude (xor), one clipped to the content box, so only the
      // padding ring paints (a cursor spotlight on a card's edge). It covers the ring, not the box.
      function paintedArea(it) {
        var cs = it.cs;
        var comp = cs.maskComposite || cs.webkitMaskComposite || '';
        var img = cs.maskImage || cs.webkitMaskImage || '';
        var layers = (img.match(/(gradient|url)\(/g) || []).length;
        if (!/exclude|xor/.test(comp) || layers < 2) return it.r.w * it.r.h;
        var inW = Math.max(0, it.el.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight));
        var inH = Math.max(0, it.el.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom));
        return Math.max(0, it.r.w * it.r.h - inW * inH);
      }
      I.forEach(function (it) {
        var b = blurOf(it.cs);
        var radial = coloredRadial(it.cs.backgroundImage);
        var cover = (radial ? paintedArea(it) : it.r.w * it.r.h) / (vw * vh);
        // A blur is a blob only when the box is blob sized; small blurred things are glows on icons or text.
        if (b >= 40 && it.r.w >= 200 && it.r.h >= 200) add('BG-01', it.el, { blurPx: b });
        else if (radial && cover >= 0.3) add('BG-01', it.el, { radialGradient: true, viewportAreaRatio: rn(cover) });
        else if (it.tag !== 'html' && it.tag !== 'body') {
          ['::before', '::after'].forEach(function (ps) {
            var pcs = getComputedStyle(it.el, ps);
            if (!pcs || pcs.content === 'none' || pcs.content === 'normal') return;
            var pb = blurOf(pcs);
            var pr = coloredRadial(pcs.backgroundImage);
            var w = px(pcs.width), h = px(pcs.height);
            if (pb >= 40 && (!w || !h || (w >= 200 && h >= 200))) add('BG-01', it.el, { pseudo: ps, blurPx: pb });
            else if (pr && w && h && (w * h) / (vw * vh) >= 0.3) add('BG-01', it.el, { pseudo: ps, radialGradient: true });
          });
        }
      });
    };

    R['ICO-01'] = function () {
      var list = q('svg[class*="lucide"],[data-lucide]');
      if (list.length < 3) return;
      var names = {};
      list.forEach(function (it) {
        var m = (it.el.getAttribute('class') || '').match(/lucide-([\w]+(?:-[\w]+)*)/);
        names[m ? m[1] : it.el.getAttribute('data-lucide') || 'lucide'] = 1;
      });
      list.forEach(function (it) { add('ICO-01', it.el, { lucideIcons: list.length, distinctNames: Object.keys(names).length }); });
    };

    // -------- icon sets (ICO-02, ICO-03, ICO-04). Slots and the one-set rule: patterns/icon-placement.md
    var ICON_LIBS = [
      ['lucide', function (el, c) { return /(^|\s)lucide/.test(c) || el.hasAttribute('data-lucide'); }],
      ['font-awesome', function (el, c) { return /(^|\s)(fa|fas|far|fal|fad|fat|fa-solid|fa-regular|fa-light|fa-thin|fa-duotone|svg-inline--fa)(\s|$)/.test(c); }],
      ['material', function (el, c) { return /(^|\s)material-(icons|symbols)/.test(c); }],
      ['bootstrap-icons', function (el, c) { return /(^|\s)bi(\s|$)/.test(c) && /(^|\s)bi-[a-z]/.test(c); }],
      ['phosphor', function (el, c) { return /(^|\s)ph(-(bold|fill|thin|light|duotone))?(\s|$)/.test(c) && /(^|\s)ph-[a-z]/.test(c); }],
      ['remix', function (el, c) { return /(^|\s)ri-[a-z0-9-]+-(line|fill)(\s|$)/.test(c); }],
      ['tabler', function (el, c) { return /(^|\s)(tabler-icon|ti ti-)/.test(c) || /(^|\s)ti(\s|$)/.test(c) && /(^|\s)ti-[a-z]/.test(c); }],
      ['feather', function (el, c) { return /(^|\s)feather(\s|$)/.test(c) || el.hasAttribute('data-feather'); }],
      ['ionicons', function (el) { return el.tagName.toLowerCase() === 'ion-icon'; }],
      ['iconify', function (el, c) { return el.tagName.toLowerCase() === 'iconify-icon' || /(^|\s)iconify(\s|$)/.test(c); }]
    ];
    var SHAPES = 'path,circle,rect,line,polyline,polygon,ellipse';
    // Brand glyphs and marks are the identity slot: they keep their own style and are not part of the UI set.
    function identityMark(el) {
      var c = String(el.getAttribute('class') || '');
      if (/(^|\s)fa-brands|(^|\s)fab(\s|$)|logo|brand/i.test(c)) return true;
      if (el.closest('footer,[class*="logo"],[class*="brand"]')) return true;
      var a = el.closest('a[href]');
      if (a) {
        try {
          if (new URL(a.href, location.href).host !== location.host) return true;
        } catch (e) { /* not a URL */ }
        if (/^\/?$/.test(a.getAttribute('href') || '')) return true;
      }
      return false;
    }
    var ICONS = null;
    // Small square glyphs on screen: inline svg icons and icon-font elements, with their library and drawing style.
    function iconItems() {
      if (ICONS) return ICONS;
      ICONS = [];
      I.forEach(function (it) {
        var el = it.el, w = it.r.w, h = it.r.h;
        if (w < 10 || h < 10 || w > 40 || h > 40 || Math.max(w, h) / Math.min(w, h) > 1.34) return;
        var c = String(el.getAttribute('class') || '');
        var lib = null;
        for (var k = 0; k < ICON_LIBS.length; k++) if (ICON_LIBS[k][1](el, c)) { lib = ICON_LIBS[k][0]; break; }
        var isSvg = it.tag === 'svg';
        if (!isSvg && !lib) return;
        if (!isSvg && el.querySelector('svg')) return;
        var icon = { it: it, el: el, lib: lib, style: null, strokeGrid: 0, identity: identityMark(el) };
        if (isSvg) {
          var shapes = el.querySelectorAll(SHAPES);
          if (!shapes.length || shapes.length > 40) return;
          var outline = 0, solid = 0, sw = 0, fills = {};
          for (var s = 0; s < shapes.length; s++) {
            var cs = getComputedStyle(shapes[s]);
            var f = parseColor(cs.fill), st = parseColor(cs.stroke);
            var hasFill = cs.fill !== 'none' && !(f && f.a === 0);
            var hasStroke = cs.stroke !== 'none' && !(st && st.a === 0) && px(cs.strokeWidth) > 0;
            if (hasFill) fills[cs.fill] = 1;
            if (hasStroke && !hasFill) { outline++; sw = Math.max(sw, px(cs.strokeWidth)); }
            else if (hasFill && !hasStroke) solid++;
          }
          if (Object.keys(fills).length > 1) icon.identity = true; // several fill colors: a logo or an illustration
          icon.style = outline > solid ? 'outline' : solid > outline ? 'solid' : null;
          var vb = el.viewBox && el.viewBox.baseVal;
          var grid = vb && vb.width ? vb.width : w;
          if (icon.style === 'outline' && sw > 0) icon.strokeGrid = Math.round((sw * 24) / grid * 4) / 4;
        }
        ICONS.push(icon);
      });
      return ICONS;
    }

    R['ICO-02'] = function () {
      var ui = iconItems().filter(function (ic) { return !ic.identity; });
      if (ui.length < 3) return;
      var libs = {};
      ui.forEach(function (ic) { if (ic.lib) (libs[ic.lib] = libs[ic.lib] || []).push(ic); });
      var libNames = Object.keys(libs);
      if (libNames.length >= 2) {
        // Report the icons outside the most used library.
        libNames.sort(function (a, b) { return libs[b].length - libs[a].length; });
        libNames.slice(1).forEach(function (n) {
          libs[n].forEach(function (ic) { add('ICO-02', ic.el, { libraries: libNames.join(', '), library: n }); });
        });
        return;
      }
      var out = ui.filter(function (ic) { return ic.style === 'outline'; });
      var sol = ui.filter(function (ic) { return ic.style === 'solid'; });
      if (out.length < 2 || sol.length < 2) return;
      var minor = out.length >= sol.length ? sol : out;
      if (minor.length / (out.length + sol.length) < 0.2) return;
      minor.forEach(function (ic) { add('ICO-02', ic.el, { outline: out.length, solid: sol.length, style: ic.style }); });
    };

    R['ICO-03'] = function () {
      var ui = iconItems().filter(function (ic) { return !ic.identity && ic.strokeGrid > 0; });
      if (ui.length < 4) return;
      var groups = {};
      ui.forEach(function (ic) { (groups[ic.strokeGrid] = groups[ic.strokeGrid] || []).push(ic); });
      var keys = Object.keys(groups).filter(function (k) { return groups[k].length >= 2; }).map(Number).sort(function (a, b) { return a - b; });
      if (keys.length < 2 || keys[keys.length - 1] / keys[0] < 1.4) return;
      // The most common weight is the set; icons drawn far from it are reported.
      var main = keys.slice().sort(function (a, b) { return groups[b].length - groups[a].length; })[0];
      ui.forEach(function (ic) {
        var ratio = Math.max(ic.strokeGrid, main) / Math.min(ic.strokeGrid, main);
        if (ratio >= 1.4) add('ICO-03', ic.el, { strokeOn24Grid: ic.strokeGrid, setStroke: main, weights: keys.join(', ') });
      });
    };

    R['ICO-04'] = function () {
      var icons = new Set(iconItems().filter(function (ic) { return !ic.identity; }).map(function (ic) { return ic.el; }));
      // A glyph tile (CMP-03 style) counts as the icon when its only content is an icon.
      function leadIcon(card) {
        var walk = document.createTreeWalker(card, NodeFilter.SHOW_ELEMENT, null);
        var e;
        while ((e = walk.nextNode())) {
          if (!M.has(e)) continue;
          if (icons.has(e)) return e;
          if (e.tagName === 'IMG' && M.get(e).r.w <= 48 && M.get(e).r.h <= 48) return e;
          var t = norm(e.textContent);
          // Icon fonts that draw from a ligature (material) carry their name as text: that is still the icon.
          if (t && !Array.prototype.some.call(e.querySelectorAll('*'), function (x) { return icons.has(x) && norm(x.textContent) === t; })) return null;
        }
        return null;
      }
      function decorative(ic, card) {
        var ctl = ic.closest('a,button,[role="button"],summary,label');
        if (ctl && card.contains(ctl) && ctl !== card) return false;
        if (ic.tagName === 'IMG') return !ic.getAttribute('alt');
        return !(ic.getAttribute('aria-label') || (ic.getAttribute('role') === 'img' && ic.querySelector('title')));
      }
      function feature(card) {
        var hd = card.querySelector('h2,h3,h4,h5,h6,[class*="title"]');
        var pp = card.querySelector('p,[class*="desc"]');
        if (!hd || !pp || hd.contains(pp) || pp.contains(hd) || !M.has(hd) || !M.has(pp)) return null;
        if (norm(pp.textContent).split(' ').length < 4) return null;
        var ic = leadIcon(card);
        if (!ic || !decorative(ic, card)) return null;
        return (ic.compareDocumentPosition(hd) & Node.DOCUMENT_POSITION_FOLLOWING) ? ic : null;
      }
      I.forEach(function (par) {
        if (par.el.children.length < 3 || par.el.closest('nav,header,footer,[role="navigation"]')) return;
        var found = [];
        Array.prototype.forEach.call(par.el.children, function (c) {
          if (!M.has(c)) return;
          var ic = feature(c);
          if (ic) found.push(ic);
        });
        if (found.length < 3) return;
        found.forEach(function (ic) { add('ICO-04', ic, { cardsWithIcon: found.length, siblings: par.el.children.length }); });
      });
    };

    R['MOT-01'] = function () {
      var kfNames = {};
      scanSheets(function (r) {
        if (r.type === 7 && r.cssText && /opacity/.test(r.cssText) && /translate/.test(r.cssText)) kfNames[r.name] = true;
      });
      var revealRe = /(^|[\s_-])(aos|reveal|fade-?(in|up|down)|animate-on-scroll|scroll-reveal|wow|animate-in|slide-up)([\s_-]|$)/i;
      function reveals(el) {
        var cs = getComputedStyle(el);
        if (el.hasAttribute('data-aos') || revealRe.test(el.getAttribute('class') || '')) return 'class';
        if (kfNames[cs.animationName]) return 'keyframes';
        var r = el.getBoundingClientRect();
        if (r.top > vh && parseFloat(cs.opacity) < 0.05 && cs.transform !== 'none' && /opacity|all/.test(cs.transitionProperty)) return 'pre-reveal';
        return null;
      }
      var info = sectionsInfo();
      if (info.secs.length >= 3) {
        var marked = [];
        info.secs.forEach(function (s) {
          var how = reveals(s);
          if (!how) {
            Array.prototype.some.call(s.querySelectorAll('*'), function (d) { how = reveals(d); return !!how; });
          }
          if (how) marked.push({ el: s, how: how });
        });
        if (marked.length >= 3 && marked.length / info.secs.length >= 0.5) {
          marked.forEach(function (m) { add('MOT-01', m.el, { revealSections: marked.length + '/' + info.secs.length, via: m.how }); });
        }
      }
      I.forEach(function (it) {
        var dur = px(it.cs.transitionDuration) + px(it.cs.animationDuration);
        if (!dur) return;
        var tf = it.cs.transitionTimingFunction + ' ' + it.cs.animationTimingFunction;
        var re = /cubic-bezier\(([^)]*)\)/g, m, over = false;
        while ((m = re.exec(tf))) {
          var pr = m[1].split(',').map(parseFloat);
          if (pr[1] > 1.05 || pr[1] < -0.05 || pr[3] > 1.05 || pr[3] < -0.05) over = true;
        }
        if (over) add('MOT-01', it.el, { overshootEasing: true });
      });
    };

    // -------- copy candidates (manual rules, candidates only)
    var AI_COPY = /\b(elevate your|unlock the (power|potential)|supercharge|seamless(ly)?|revolutioni[sz]e|game[- ]changer|next[- ]gen(eration)?|to the next level|reimagine[d]?|build faster,? ship smarter|(build|ship|move|work) (faster|smarter),|not (just|only|merely|simply) (a |an |the )?[^.,;!?]{1,40}?,? but\b|it'?s not (just )?(about )?[^.,;!?]{1,40}?, it'?s\b)/i;
    var KO_COPY = /\uACBD\uD5D8\uD558\uC138\uC694|\uC0C8\uB85C\uC6B4 \uCC28\uC6D0|\uC758 \uBBF8\uB798\uB97C|\uB9CC\uB098\uBCF4\uC138\uC694|\uCC28\uC6D0\uC774 \uB2E4\uB978|\uD55C \uB2E8\uACC4 \uB354 \uC5C5\uADF8\uB808\uC774\uB4DC|\uB2E8\uC21C\uD55C [^.,]{1,20}(\uC774|\uAC00) \uC544\uB2CC/;
    // Copy is what the page says to its reader: a code listing or a sample of keyboard input is not copy.
    var NOT_COPY = 'code,pre,kbd,samp';
    R['CPY-01'] = function () {
      I.forEach(function (it) {
        var t = ownText(it.el);
        if (t && AI_COPY.test(t) && !it.el.closest(NOT_COPY)) add('CPY-01', it.el, { candidate: true, match: (t.match(AI_COPY) || [])[0] });
      });
    };
    R['KO-07'] = function () {
      I.forEach(function (it) {
        var t = ownText(it.el);
        if (t && KO_COPY.test(t) && !it.el.closest(NOT_COPY)) add('KO-07', it.el, { candidate: true, match: (t.match(KO_COPY) || [])[0] });
      });
    };

    // -------- Korean
    function koEls(minLen) {
      var out = [];
      I.forEach(function (it) {
        var t = ownText(it.el);
        if (!t || t.length < (minLen || 1)) return;
        var st = hangulStats(t);
        if (st.h > 0) out.push({ it: it, text: t, st: st });
      });
      return out;
    }
    function lineHeightPx(cs) {
      var fs = px(cs.fontSize);
      return cs.lineHeight === 'normal' ? fs * 1.2 : px(cs.lineHeight);
    }
    // Rendered lines of an element's own text, counted from the line boxes of its text nodes. The element's box height
    // is not a line count: a one-word menu item with padding, a fixed height or a flex row is tall without wrapping.
    function lineCount(el) {
      var rng = document.createRange(), tops = [];
      Array.prototype.forEach.call(el.childNodes, function (nd) {
        if (nd.nodeType !== 3 || !nd.nodeValue.trim()) return;
        rng.selectNodeContents(nd);
        Array.prototype.forEach.call(rng.getClientRects(), function (rc) {
          if (rc.width > 0 && !tops.some(function (t) { return Math.abs(t - rc.top) < 2; })) tops.push(rc.top);
        });
      });
      return tops.length;
    }
    var breakBudget = 40000;
    function midWordBreaks(el, fs) {
      var found = 0, sample = null;
      var rng = document.createRange();
      Array.prototype.forEach.call(el.childNodes, function (nd) {
        if (nd.nodeType !== 3) return;
        var s = nd.nodeValue, prevTop = null, prevCh = '';
        for (var k = 0; k < s.length && breakBudget > 0; k++) {
          var ch = s[k];
          if (/\s/.test(ch)) { prevTop = null; prevCh = ''; continue; }
          breakBudget--;
          rng.setStart(nd, k);
          rng.setEnd(nd, k + 1);
          var rects = rng.getClientRects();
          if (!rects.length) continue;
          var top = rects[0].top;
          if (prevTop !== null && HANGUL_1.test(ch) && HANGUL_1.test(prevCh) && top - prevTop > fs * 0.6) {
            found++;
            if (!sample) sample = prevCh + '|' + ch;
          }
          prevTop = top;
          prevCh = ch;
        }
      });
      return { found: found, sample: sample };
    }
    R['KO-01'] = function () {
      koEls(4).forEach(function (o) {
        var it = o.it;
        if (it.cs.wordBreak === 'keep-all' || o.st.ratio < 0.5) return;
        if (lineCount(it.el) < 2) return;
        var res = midWordBreaks(it.el, px(it.cs.fontSize));
        if (res.found) add('KO-01', it.el, { wordBreak: it.cs.wordBreak, midWordBreaks: res.found, sample: res.sample });
      });
    };

    R['KO-02'] = function () {
      koEls(1).forEach(function (o) {
        var names = stackNames(o.it.cs.fontFamily).filter(function (nm) { return !GENERIC[nm.toLowerCase()]; });
        if (!names.length) return;
        // system-ui and its aliases resolve to the operating system UI font, which carries Hangul glyphs.
        var sysUi = stackNames(o.it.cs.fontFamily).some(function (nm) {
          return /^(system-ui|-apple-system|blinkmacsystemfont|ui-sans-serif|ui-serif|ui-rounded)$/i.test(nm);
        });
        if (sysUi) return;
        var capable = names.some(function (nm) {
          return KOREAN_FONT_RE.test(nm) || (fontAvailable(nm) && hangulMeasured(nm));
        });
        if (!capable) add('KO-02', o.it.el, { stack: o.it.cs.fontFamily.slice(0, 80) });
      });
    };

    R['KO-03'] = function () {
      koEls(8).forEach(function (o) {
        var it = o.it;
        if (o.st.ratio < 0.5 || /^h[1-6]$/.test(it.tag)) return;
        var fs = px(it.cs.fontSize);
        if (fs > 28) return;
        var lh = lineHeightPx(it.cs);
        var lines = lineCount(it.el);
        if (lines < 2) return;
        var ratio = lh / fs;
        if (ratio < 1.5) add('KO-03', it.el, { lineHeightRatio: rn(ratio), lines: lines });
      });
    };

    R['KO-04'] = function () {
      koEls(1).forEach(function (o) {
        if (o.it.cs.textTransform === 'uppercase') add('KO-04', o.it.el, { textTransform: 'uppercase' });
      });
    };

    R['KO-05'] = function () {
      koEls(1).forEach(function (o) {
        var ls = letterEm(o.it.cs);
        if (ls > 0.05 || ls < -0.03) add('KO-05', o.it.el, { letterSpacingEm: rn(ls) });
      });
    };

    R['KO-06'] = function () {
      koEls(1).forEach(function (o) {
        if (!/italic|oblique/.test(o.it.cs.fontStyle)) return;
        var names = stackNames(o.it.cs.fontFamily).map(function (nm) { return nm.toLowerCase(); });
        var hasItalic = FACES.some(function (f) { return names.indexOf(f.family) > -1 && /italic|oblique/.test(f.style) && f.status === 'loaded'; });
        if (!hasItalic) add('KO-06', o.it.el, { fontStyle: o.it.cs.fontStyle });
      });
    };

    R['KO-08'] = function () {
      var st = hangulStats(norm(document.body.innerText));
      var lang = document.documentElement.lang || '';
      if (st.ratio >= 0.5 && !/^ko/i.test(lang)) add('KO-08', document.documentElement, { lang: lang || '(missing)', hangulRatio: rn(st.ratio) });
    };

    R['KO-09'] = function () {
      var st = hangulStats(norm(document.body.innerText));
      if (st.ratio < 0.5) return;
      var CTA = /^(get started|learn more|sign up|sign in|log in|login|try|start|contact|book|buy|read more|see|view|download|subscribe|request|join|explore|watch|shop|submit|send)/i;
      I.forEach(function (it) {
        if (!btnLike(it.el)) return;
        var t = norm(it.el.textContent || it.el.value);
        if (t && !HANGUL_1.test(t) && /[A-Za-z]{3}/.test(t) && CTA.test(t)) add('KO-09', it.el, { label: t });
      });
    };

    R['KO-10'] = function () {
      koEls(20).forEach(function (o) {
        var it = o.it;
        if (o.st.ratio < 0.5 || it.cs.textAlign !== 'justify') return;
        var lines = lineCount(it.el);
        if (lines >= 3) add('KO-10', it.el, { textAlign: 'justify', lines: lines });
      });
    };

    R['KO-11'] = function () {
      koEls(1).forEach(function (o) {
        var fs = px(o.it.cs.fontSize);
        // Captions and body copy, not one-word labels: needs mostly Hangul and a sentence worth of characters.
        if (o.st.ratio < 0.5 || o.text.replace(/\s/g, '').length < 10) return;
        if (fs < 13 && !/^(sup|sub)$/.test(o.it.tag)) add('KO-11', o.it.el, { fontSizePx: fs, inFooter: !!o.it.el.closest('footer') });
      });
    };

    // ------------------------------------------------ render integrity (RSP, COL-08, CPY-02)
    // These measure whether the page can be read at this width, not how it looks. Run the engine at
    // several widths (--widths responsive) because most of them only show between phone and desktop.
    function clippedByAncestor(el, edgeX) {
      for (var a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        var ox = getComputedStyle(a).overflowX;
        if (ox !== 'visible') return a.getBoundingClientRect().right < edgeX;
      }
      return false;
    }
    function scrollerAncestor(el) {
      for (var a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        var ox = getComputedStyle(a).overflowX;
        if (ox === 'auto' || ox === 'scroll') return a;
      }
      return null;
    }
    function textRects(el) {
      var rng = document.createRange(), out = [];
      Array.prototype.forEach.call(el.childNodes, function (nd) {
        if (nd.nodeType !== 3 || !nd.nodeValue.trim()) return;
        rng.selectNodeContents(nd);
        Array.prototype.forEach.call(rng.getClientRects(), function (rc) {
          if (rc.width > 0.5 && rc.height > 0.5) out.push(rc);
        });
      });
      return out;
    }
    function allowed(el, what) {
      var a = el.closest('[data-taster-allow]');
      return !!a && (' ' + a.getAttribute('data-taster-allow') + ' ').indexOf(' ' + what + ' ') > -1;
    }
    function opacityOf(el) {
      var o = 1;
      for (var a = el; a && o > 0; a = a.parentElement) o *= parseFloat(getComputedStyle(a).opacity);
      return o;
    }
    function hiddenFromReader(el) {
      return folded(el) || opacityOf(el) < 0.1 || !!el.closest('[aria-hidden="true"],[inert]');
    }
    // Fixed and sticky layers (headers, cookie banners, chat buttons) cover content on purpose.
    function inOverlay(el) {
      for (var a = el; a && a !== document.body; a = a.parentElement) {
        if (/^(fixed|sticky)$/.test(getComputedStyle(a).position)) return true;
      }
      return false;
    }
    // The part of a rect left after every clipping ancestor, or null when nothing is left.
    // Clips a text rect to the boxes that hide overflow, starting with the text's own element: a label cut by its own
    // overflow (text-overflow: ellipsis) ends at its box, so the cut tail does not overlap the next label.
    function clipToAncestors(el, r) {
      var l = r.left, t = r.top, rt = r.right, b = r.bottom;
      for (var a = el; a && a !== document.body; a = a.parentElement) {
        var cs = getComputedStyle(a);
        if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
        var c = a.getBoundingClientRect();
        l = Math.max(l, c.left); t = Math.max(t, c.top); rt = Math.min(rt, c.right); b = Math.min(b, c.bottom);
        if (rt - l <= 1 || b - t <= 1) return null;
      }
      return { left: l, top: t, right: rt, bottom: b };
    }

    R['RSP-01'] = function () {
      var over = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      if (over <= 1) return;
      var vwRight = document.documentElement.clientWidth + 1;
      I.forEach(function (it) {
        if (it.el === document.documentElement || it.el === document.body) return;
        if (it.r.rt <= vwRight || /^(fixed|sticky)$/.test(it.cs.position)) return;
        var p = it.el.parentElement, pit = p && M.get(p);
        if (pit && pit.r.rt > vwRight && p !== document.body) return; // report where the overflow starts
        if (scrollerAncestor(it.el) || clippedByAncestor(it.el, vwRight)) return;
        add('RSP-01', it.el, { pageOverflowPx: over, rightEdge: Math.round(it.r.rt), viewport: vw });
      });
    };

    R['RSP-02'] = function () {
      I.forEach(function (it) {
        var t = ownText(it.el);
        if (!t || it.r.w < 4) return;
        var fs = px(it.cs.fontSize) || 16;
        var chars = t.replace(/\s/g, '').length;
        var cuts = /^(hidden|clip)$/.test(it.cs.overflowX) || it.cs.textOverflow === 'ellipsis';
        if (cuts && it.el.scrollWidth > it.el.clientWidth + 1) {
          // A long title that ends in an ellipsis is a choice; a short label or a name cut to a few letters is not.
          var visibleChars = it.el.clientWidth / (fs * 0.55);
          if (chars <= 24 || visibleChars < 3) add('RSP-02', it.el, { kind: it.cs.textOverflow === 'ellipsis' ? 'cut-label' : 'clipped', chars: chars, visibleChars: rn(visibleChars, 1), boxPx: it.el.clientWidth, textPx: it.el.scrollWidth });
          return;
        }
        if (!btnLike(it.el) && !/^(INPUT|SELECT|LABEL)$/.test(it.el.tagName)) return;
        var rs = textRects(it.el);
        for (var k = 0; k < rs.length; k++) {
          if (rs[k].right > it.r.rt + 1 || rs[k].left < it.r.l - 1) {
            add('RSP-02', it.el, { kind: 'spill', boxPx: Math.round(it.r.w), textRight: Math.round(rs[k].right - it.r.l) });
            return;
          }
        }
      });
    };

    R['RSP-03'] = function () {
      TN.forEach(function (o) {
        var chars = o.text.replace(/\s/g, '').length;
        if (chars < 3) return;
        var rng = document.createRange();
        rng.selectNodeContents(o.node);
        var tops = [];
        Array.prototype.forEach.call(rng.getClientRects(), function (rc) {
          if (rc.width > 0 && !tops.some(function (t) { return Math.abs(t - rc.top) < 2; })) tops.push(rc.top);
        });
        if (tops.length >= 3 && chars / tops.length <= 1.5) add('RSP-03', o.el, { chars: chars, lines: tops.length, boxPx: Math.round(M.get(o.el).r.w) });
      });
    };

    R['RSP-04'] = function () {
      var boxes = [];
      TN.forEach(function (o) {
        var it = M.get(o.el);
        if (!it || hiddenFromReader(o.el) || inOverlay(o.el)) return;
        // One box per line fragment: a bounding box of wrapped text would cover its neighbours on the same lines.
        // Each box is cut to the line height: under tight leading the font's content area runs past the line box, so
        // words set as separate elements on two lines would touch by the half leading without any glyph overlapping.
        var lh = px(it.cs.lineHeight);
        var rng = document.createRange();
        rng.selectNodeContents(o.node);
        Array.prototype.forEach.call(rng.getClientRects(), function (r) {
          if (r.width <= 1 || r.height <= 1) return;
          if (lh > 0 && r.height > lh) {
            var cut = (r.height - lh) / 2;
            r = { left: r.left, right: r.right, top: r.top + cut, bottom: r.bottom - cut };
          }
          var c = clipToAncestors(o.el, r);
          if (c) boxes.push({ el: o.el, r: c });
        });
      });
      if (boxes.length > 1500) boxes = boxes.slice(0, 1500);
      boxes.sort(function (a, b) { return a.r.top - b.r.top; });
      for (var i = 0; i < boxes.length; i++) {
        for (var j = i + 1; j < boxes.length && boxes[j].r.top < boxes[i].r.bottom - 2; j++) {
          var a = boxes[i], b = boxes[j];
          if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
          var ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
          var oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
          if (ox > 2 && oy > 2) {
            add('RSP-04', a.el, { overlapPx: [Math.round(ox), Math.round(oy)], with: sel(b.el) });
            add('RSP-04', b.el, { overlapPx: [Math.round(ox), Math.round(oy)], with: sel(a.el) });
          }
        }
      }
    };

    R['RSP-05'] = function () {
      I.forEach(function (it) {
        if (it.el === document.documentElement || it.el === document.body) return;
        if (!/^(auto|scroll)$/.test(it.cs.overflowX) || /^(PRE|CODE|TEXTAREA)$/.test(it.el.tagName)) return;
        if (it.el.scrollWidth <= it.el.clientWidth + 1 || allowed(it.el, 'scroll')) return;
        add('RSP-05', it.el, { hiddenPx: it.el.scrollWidth - it.el.clientWidth, boxPx: it.el.clientWidth, candidate: true });
      });
    };

    var TARGET_SEL = 'a[href],button,input,select,textarea,summary,[role="button"],[role="link"],[role="tab"],[role="switch"],[role="checkbox"],[role="radio"],[role="menuitem"],[role="option"]';
    // WCAG 2.5.8 spacing exception: an undersized target passes when a 24px circle on its center
    // touches no other target and no other undersized target's circle.
    function spacedApart(rect, all) {
      var cx = rect.l + rect.w / 2, cy = rect.t + rect.h / 2;
      for (var k = 0; k < all.length; k++) {
        var o = all[k].r;
        if (o === rect) continue;
        var dx = Math.max(o.l - cx, 0, cx - o.rt), dy = Math.max(o.t - cy, 0, cy - o.b);
        if (Math.sqrt(dx * dx + dy * dy) < 12) return false;
        if (o.h < 24 || o.w < 24) {
          var ox = o.l + o.w / 2 - cx, oy = o.t + o.h / 2 - cy;
          if (Math.sqrt(ox * ox + oy * oy) < 24) return false;
        }
      }
      return true;
    }
    R['RSP-06'] = function () {
      if (vw > 1024) return; // wider than a tablet: a mouse is likely, the touch size does not apply
      var done = new Set(), small = [], targets = [];
      Array.prototype.forEach.call(document.querySelectorAll(TARGET_SEL), function (el) {
        if (el.disabled || el.getAttribute('aria-disabled') === 'true' || (el.type || '') === 'hidden') return;
        var target = el;
        // A checkbox, a radio or a visually hidden input is reached through its label.
        if (el.tagName === 'INPUT' && (/^(checkbox|radio)$/i.test(el.type) || !M.has(el) || el.getBoundingClientRect().width <= 2)) {
          target = el.closest('label') || (el.id && document.querySelector('label[for="' + esc(el.id) + '"]')) || (M.has(el) ? el : null);
        }
        if (!target || !M.has(target) || done.has(target)) return;
        if (target.parentElement && target.parentElement.closest(TARGET_SEL) && target.parentElement.closest(TARGET_SEL) !== target) return;
        done.add(target);
        var it = M.get(target);
        if (hiddenFromReader(target) || it.r.rt <= 0 || it.r.l >= vw) return;
        // WCAG 2.5.8: a link inside a sentence is exempt; its size comes from the line of text.
        if (target.tagName === 'A' && /^inline/.test(it.cs.display)) {
          var block = target.parentElement;
          var around = block ? norm(block.textContent).length - norm(target.textContent).length : 0;
          if (around > 20 && !inNav(target)) return;
        }
        // Height must reach 44px. Width must too when the control is only an icon; a word gets its width from its letters.
        var iconOnly = !norm(target.textContent) && !(target.value && target.tagName === 'INPUT' && /^(submit|button)$/i.test(target.type));
        // A plain text link (not styled as a button) is held to the WCAG 2.5.8 minimum of 24px; controls to 44px.
        var textLink = target.tagName === 'A' && !btnLike(target) && !iconOnly && !target.getAttribute('role');
        var minH = textLink ? 24 : 44;
        targets.push(it);
        if (it.r.h < minH - 0.5 || (iconOnly && it.r.w < 43.5) || it.r.w < 24) small.push({ it: it, textLink: textLink, minH: minH, iconOnly: iconOnly });
      });
      small.forEach(function (o) {
        if (o.textLink && o.it.r.w >= 24 && spacedApart(o.it.r, targets)) return;
        add('RSP-06', o.it.el, { heightPx: Math.round(o.it.r.h), widthPx: Math.round(o.it.r.w), minPx: o.minH, iconOnly: o.iconOnly, viewport: vw });
      });
    };

    function surfaceUnder(el) {
      var layers = [];
      for (var a = el; a; a = a.parentElement) {
        var cs = getComputedStyle(a);
        if (cs.backgroundImage && cs.backgroundImage !== 'none') return null; // image or gradient: cannot measure
        var c = parseColor(cs.backgroundColor);
        if (c && c.a > 0) {
          layers.push(c);
          if (c.a >= 0.99) break;
        }
        if (a === document.documentElement) layers.push({ r: 255, g: 255, b: 255, a: 1 });
      }
      var base = layers.pop() || { r: 255, g: 255, b: 255, a: 1 };
      while (layers.length) base = blend(layers.pop(), base);
      return base;
    }
    function blend(top, under) {
      var a = top.a;
      return { r: top.r * a + under.r * (1 - a), g: top.g * a + under.g * (1 - a), b: top.b * a + under.b * (1 - a), a: 1 };
    }
    // Media and positioned layers can sit between a text and its ancestors' background; their color is unknown.
    var LAYERS = null;
    function layersOverlapping(el, r) {
      if (!LAYERS) {
        LAYERS = I.filter(function (it) {
          if (/^(img|video|canvas|picture|iframe)$/.test(it.tag)) return true;
          if (!/^(absolute|fixed)$/.test(it.cs.position)) return false;
          var c = parseColor(it.cs.backgroundColor);
          return (c && c.a > 0.2) || (it.cs.backgroundImage && it.cs.backgroundImage !== 'none');
        });
      }
      for (var k = 0; k < LAYERS.length; k++) {
        var L = LAYERS[k];
        if (L.el === el || L.el.contains(el) || el.contains(L.el)) continue;
        if (L.r.l < r.right && L.r.rt > r.left && L.r.t < r.bottom && L.r.b > r.top) return true;
      }
      return false;
    }
    // A fade in progress lowers the contrast for a moment; judge the text once it has arrived.
    var animMemo = new Map();
    function stillAnimating(el) {
      if (!el || el === document.documentElement) return false;
      if (animMemo.has(el)) return animMemo.get(el);
      var own = typeof el.getAnimations === 'function' && el.getAnimations().some(function (an) { return an.playState === 'running'; });
      var v = own || stillAnimating(el.parentElement);
      animMemo.set(el, v);
      return v;
    }
    R['COL-08'] = function () {
      var checked = new Set();
      TN.forEach(function (o) {
        var el = o.el;
        if (checked.has(el)) return;
        checked.add(el);
        if (hiddenFromReader(el) || el.closest(':disabled,[aria-disabled="true"]') || stillAnimating(el)) return;
        var it = M.get(el);
        var rng = document.createRange();
        rng.selectNodeContents(o.node);
        if (layersOverlapping(el, rng.getBoundingClientRect())) return;
        var fg = parseColor(it.cs.color);
        if (!fg) return;
        var bg = surfaceUnder(el);
        if (!bg) return;
        var op = opacityOf(el);
        var text = blend({ r: fg.r, g: fg.g, b: fg.b, a: fg.a * op }, bg);
        var l1 = luminance(text), l2 = luminance(bg);
        var ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        var fs = px(it.cs.fontSize), weight = parseInt(it.cs.fontWeight, 10) || 400;
        var large = fs >= 24 || (fs >= 18.66 && weight >= 700);
        var need = large ? 3 : 4.5;
        if (ratio < need - 0.05) add('COL-08', el, { ratio: rn(ratio, 2), need: need, fontSizePx: fs, color: it.cs.color, background: 'rgb(' + Math.round(bg.r) + ' ' + Math.round(bg.g) + ' ' + Math.round(bg.b) + ')' });
      });
    };

    var EMPTY_TRACE = /(^|[^\w])(undefined|NaN|\[object Object\]|Invalid Date)([^\w]|$)|^\s*null\s*$|:\s*null\b|·\s*·/;
    R['CPY-02'] = function () {
      I.forEach(function (it) {
        var t = ownText(it.el);
        if (!t || it.el.closest('pre,code,kbd,samp,textarea,script')) return;
        var m = t.match(EMPTY_TRACE);
        if (m) add('CPY-02', it.el, { match: m[0].trim().slice(0, 20) });
      });
    };

    // ------------------------------------------------ motion contract (MOT-02 to MOT-07)
    // Read from computed styles: what a transition animates, how long, on which curve, and whether the page
    // offers a reduced motion version. Durations come back as lists ("0.2s, 0s"), so the longest one counts.
    function durMs(v) {
      return String(v || '').split(',').reduce(function (mx, s) {
        s = s.trim();
        var n = parseFloat(s);
        if (isNaN(n)) return mx;
        return Math.max(mx, /ms$/.test(s) ? n : n * 1000);
      }, 0);
    }
    // Pairs each transitioned property with its duration (the lists repeat when they are shorter).
    function transitions(it) {
      var props = String(it.cs.transitionProperty || '').split(',').map(function (s) { return s.trim(); });
      var durs = String(it.cs.transitionDuration || '').split(',').map(function (s) { return durMs(s); });
      return props.map(function (p, i) { return { prop: p, ms: durs[i % durs.length] || 0 }; }).filter(function (t) { return t.ms > 0; });
    }
    var MOTION_UI_SEL = 'a[href],button,[role="button"],input,select,textarea,summary,[role="tab"],[role="menuitem"],[role="option"],[role="switch"]';

    R['MOT-02'] = function () {
      I.forEach(function (it) {
        var t = transitions(it).filter(function (x) { return x.prop === 'all'; });
        if (t.length) add('MOT-02', it.el, { transitionProperty: 'all', durationMs: t[0].ms });
      });
    };

    R['MOT-03'] = function () {
      var fromNothing = {};
      scanSheets(function (r) {
        if (r.type !== 7 || !r.cssRules) return; // CSSKeyframesRule
        Array.prototype.forEach.call(r.cssRules, function (k) {
          if (!/^(from|0%)/.test(String(k.keyText).trim())) return;
          var tf = (k.style && k.style.transform) || '';
          if (/scale(3d)?\(\s*0(\.0+)?\s*(,\s*0(\.0+)?\s*)*\)/.test(tf) || /scale[XY]\(\s*0\s*\)/.test(tf)) fromNothing[r.name] = tf;
        });
      });
      if (!Object.keys(fromNothing).length) return;
      // Every element, not only the visible ones: at the moment of the scan the element may be at scale(0) and have no size.
      Array.prototype.forEach.call(document.body.getElementsByTagName('*'), function (el) {
        var cs = getComputedStyle(el);
        String(cs.animationName || '').split(',').forEach(function (n) {
          n = n.trim();
          if (n && fromNothing[n] && durMs(cs.animationDuration) > 0) add('MOT-03', el, { animation: n, from: fromNothing[n] });
        });
      });
    };

    // An ease-in family curve starts slow and has no fast shoulder at the end: both control points sit below the diagonal.
    function easeIn(tf) {
      if (/(^|,\s*)ease-in(\s*,|$)/.test(tf)) return true;
      var re = /cubic-bezier\(([^)]*)\)/g, m;
      while ((m = re.exec(tf))) {
        var p = m[1].split(',').map(parseFloat);
        if (p[1] < p[0] - 0.05 && p[3] <= p[2] && p[3] >= 0.95) return true;
      }
      return false;
    }
    R['MOT-04'] = function () {
      I.forEach(function (it) {
        var t = transitions(it);
        var anim = String(it.cs.animationName || 'none') !== 'none' ? durMs(it.cs.animationDuration) : 0;
        if (t.length && t.some(function (x) { return x.ms <= 1000; }) && easeIn(String(it.cs.transitionTimingFunction))) {
          add('MOT-04', it.el, { timing: String(it.cs.transitionTimingFunction).slice(0, 60), via: 'transition' });
        } else if (anim > 0 && anim <= 1000 && easeIn(String(it.cs.animationTimingFunction))) {
          add('MOT-04', it.el, { timing: String(it.cs.animationTimingFunction).slice(0, 60), via: 'animation' });
        }
      });
    };

    var LAYOUT_PROP = /^(width|height|min-width|min-height|max-width|max-height|top|right|bottom|left|inset|margin|margin-(top|right|bottom|left)|padding|padding-(top|right|bottom|left))$/;
    R['MOT-05'] = function () {
      I.forEach(function (it) {
        var t = transitions(it).filter(function (x) { return LAYOUT_PROP.test(x.prop); });
        if (t.length) add('MOT-05', it.el, { properties: t.map(function (x) { return x.prop; }).join(', '), durationMs: t[0].ms });
      });
    };

    R['MOT-06'] = function () {
      I.forEach(function (it) {
        // Controls only: a card or a panel that happens to be clickable moves as layout, not as press feedback.
        if (!it.el.matches(MOTION_UI_SEL) || it.r.h > 120) return;
        var slow = transitions(it).filter(function (x) { return x.ms > 300; });
        if (slow.length) add('MOT-06', it.el, { durationMs: Math.max.apply(null, slow.map(function (x) { return x.ms; })), properties: slow.map(function (x) { return x.prop; }).join(', ') });
      });
    };

    R['MOT-07'] = function () {
      var reduced = false;
      var blocked = scanSheets(function (r) {
        var cond = (r.media && r.media.mediaText) || r.conditionText || '';
        if (/prefers-reduced-motion/.test(cond)) reduced = true;
      });
      if (reduced || blocked) return; // a stylesheet we cannot read may hold the reduced motion rules
      var moving = I.filter(function (it) {
        var a = String(it.cs.animationName || 'none') !== 'none' && durMs(it.cs.animationDuration) > 0;
        var t = transitions(it).some(function (x) { return /^(transform|translate|scale|rotate|all)$/.test(x.prop) && x.ms >= 200; });
        return a || t;
      });
      // A hover color fade is not motion; flag the page only when something moves, and only a few elements.
      if (moving.length) moving.slice(0, 5).forEach(function (it) { add('MOT-07', it.el, { movingElements: moving.length, reducedMotionRule: false }); });
    };

    // ------------------------------------------------ quality rules (MOT-08, RSP-07, CMP-12, KO-12, LAY-07, MOT-09, KO-13, CPY-03, KO-14, KO-15, LAY-08, LAY-09)
    // A :hover rule that moves the element, outside an @media (hover: hover) block: on touch the hover sticks after a tap,
    // and on a desktop the card slides away from the pointer that is about to click it.
    var MOVE_PROPS = ['transform', 'translate', 'scale', 'top', 'bottom', 'marginTop', 'marginBottom'];
    R['MOT-08'] = function () {
      var hits = [];
      scanSheets(function (r) {
        if (r.type !== 1 || !/:hover/.test(r.selectorText || '')) return;
        if (!MOVE_PROPS.some(function (p) { var v = r.style[p]; return v && v !== 'none' && v !== '0px' && v !== '0'; })) return;
        for (var p = r.parentRule; p; p = p.parentRule) {
          var cond = (p.media && p.media.mediaText) || p.conditionText || '';
          if (/hover\s*:\s*hover|pointer\s*:\s*fine/.test(cond)) return;
        }
        hits.push(r.selectorText);
      });
      hits.forEach(function (selText) {
        selText.split(',').forEach(function (one) {
          if (!/:hover/.test(one)) return;
          var base = one.replace(/:hover/g, '').trim() || '*';
          var els;
          try { els = document.querySelectorAll(base); } catch (e) { return; }
          Array.prototype.slice.call(els, 0, 8).forEach(function (el) { if (M.has(el)) add('MOT-08', el, { hoverRule: one.trim().slice(0, 80) }); });
        });
      });
    };

    // A visible control whose center is covered by another element (not a dialog, not a fixed banner).
    R['RSP-07'] = function () {
      Array.prototype.forEach.call(document.querySelectorAll(TARGET_SEL), function (el) {
        var it = M.get(el);
        if (!it || el.disabled || hiddenFromReader(el) || inOverlay(el)) return;
        var cx = it.r.l + it.r.w / 2, cy = it.r.t + it.r.h / 2;
        if (cx < 0 || cy < 0 || cx > vw || cy > vh || it.r.w < 8 || it.r.h < 8) return;
        var top = document.elementFromPoint(cx, cy);
        if (!top || top === el || el.contains(top) || top.contains(el)) return;
        var lab = top.closest('label');
        if (lab && (lab.contains(el) || (el.id && lab.htmlFor === el.id))) return;
        if (inOverlay(top) || top.closest('[role="dialog"],[aria-modal="true"],dialog')) return;
        add('RSP-07', el, { coveredBy: sel(top) });
      });
    };

    // An <img> drawn at a different aspect ratio than its file, with object-fit left at fill: it is stretched.
    R['CMP-12'] = function () {
      Array.prototype.forEach.call(document.images, function (img) {
        var it = M.get(img);
        if (!it || !img.complete || !img.naturalWidth || !img.naturalHeight || it.r.w < 16 || it.r.h < 16) return;
        if (/\.svg(\?|#|$)|^data:image\/svg/i.test(img.currentSrc || img.src)) return; // SVG keeps its own aspect ratio
        if ((it.cs.objectFit || 'fill') !== 'fill') return;
        var bw = it.r.w - px(it.cs.paddingLeft) - px(it.cs.paddingRight) - px(it.cs.borderLeftWidth) - px(it.cs.borderRightWidth);
        var bh = it.r.h - px(it.cs.paddingTop) - px(it.cs.paddingBottom) - px(it.cs.borderTopWidth) - px(it.cs.borderBottomWidth);
        var want = bw * img.naturalHeight / img.naturalWidth;
        if (Math.abs(bh - want) > Math.max(2, want * 0.03)) add('CMP-12', img, { drawn: Math.round(bw) + 'x' + Math.round(bh), file: img.naturalWidth + 'x' + img.naturalHeight });
      });
    };

    // Korean headings above 28px on two or more lines with a line height under the font size: the final consonants touch.
    R['KO-12'] = function () {
      koEls(4).forEach(function (o) {
        var fs = px(o.it.cs.fontSize);
        if (o.st.ratio < 0.5 || fs <= 28 || o.it.cs.lineHeight === 'normal') return;
        var ratio = px(o.it.cs.lineHeight) / fs;
        if (ratio < 1.05 && lineCount(o.it.el) >= 2) add('KO-12', o.it.el, { fontSizePx: fs, lineHeight: rn(ratio, 2) });
      });
    };

    // A content image several screens tall with almost no text around it: the page is a picture of text.
    R['LAY-07'] = function () {
      Array.prototype.forEach.call(document.images, function (img) {
        var it = M.get(img);
        if (!it || it.r.h < vh * 3 || it.r.w < vw * 0.4) return;
        // The section the image belongs to; a bare wrapper around it says nothing about the text near it.
        var block = img.closest('section,article,main,[role="main"]') || img.parentElement;
        var words = norm(block.innerText || '').length;
        if (words < it.r.h / 40) add('LAY-07', img, { heightPx: Math.round(it.r.h), screens: rn(it.r.h / vh, 1), textChars: words });
      });
    };

    // A small card laid over the hero photo with a few short facts in it (opening hours, a founding year, a count):
    // the floating info card a generated hero adds to a picture. The picture is an image or a cover background in the
    // first screen; the card sits inside the hero, has a surface of its own (a fill, a blur, a border or a shadow), is
    // at most 55% of the hero's width with at least half of it on the picture, and holds three to twenty short lines,
    // at most one link and no h1, h2 or form.
    R['CMP-13'] = function () {
      var HERO = 'section,header,[class*="hero" i],[id*="hero" i],[class*="visual" i]';
      var heroes = I.filter(function (it) {
        if (it.r.t >= vh * 0.6 || it.r.b <= 0 || it.r.w < Math.max(vw * 0.35, 280) || it.r.h < Math.max(240, vh * 0.3) || it.r.h > vh * 1.6) return false;
        if (/^(img|video|picture|canvas)$/.test(it.tag)) return true;
        // A photo set as a background covers its box; a tiled texture does not count.
        return /url\(/.test(it.cs.backgroundImage) && (/no-repeat/.test(it.cs.backgroundRepeat) || /cover|contain|%/.test(it.cs.backgroundSize));
      });
      if (!heroes.length) return;
      var taken = [];
      I.forEach(function (it) {
        if (it.r.w < 120 || it.r.h < 60 || it.r.t >= vh) return;
        if (taken.some(function (t) { return t.contains(it.el); })) return;
        if (it.el.closest('[role="dialog"],dialog,nav,[role="navigation"],[role="menu"],[role="tooltip"],' + CONSENT_SEL)) return;
        if (it.el.querySelector('h1,h2,input,select,textarea,form')) return;
        var surface = bgOf(it).a >= 0.5 || (it.cs.backdropFilter && it.cs.backdropFilter !== 'none') || minBorder(it.cs) > 0 || it.cs.boxShadow !== 'none';
        if (!surface) return;
        var share = 1;
        var hero = heroes.filter(function (h) {
          if (h.el === it.el || it.el.contains(h.el) || it.r.h > h.r.h * 0.8) return false;
          // The hero block: the widest box around the picture, six levels up at most, that names itself a hero, a
          // section or a header. The card sits in it, or near the picture.
          var block = null;
          for (var b = h.el, lv = 0; b && b !== document.body && b.tagName !== 'MAIN' && lv < 6; b = b.parentElement, lv++) {
            if (b.matches(HERO) && (!block || b.getBoundingClientRect().width >= block.getBoundingClientRect().width)) block = b;
          }
          var host = !!(block && block.contains(it.el));
          for (var a = h.el, up = 0; !host && a && a !== document.body && up < 4; a = a.parentElement, up++) if (a.contains(it.el)) host = true;
          if (!host) return false;
          var ref = Math.min(vw, Math.max(h.r.w, block ? block.getBoundingClientRect().width : 0));
          share = it.r.w / ref;
          if (share > 0.55) return false;
          var w = Math.max(0, Math.min(it.r.rt, h.r.rt) - Math.max(it.r.l, h.r.l));
          var ht = Math.max(0, Math.min(it.r.b, h.r.b) - Math.max(it.r.t, h.r.t));
          return w * ht >= it.r.w * it.r.h * 0.5;
        })[0];
        if (!hero) return;
        if (it.el.querySelectorAll('a,button,[role="button"]').length > 1) return;
        // Its lines: the text of each element inside it. Facts are short; a paragraph is not a fact card.
        var lines = new Map();
        TN.forEach(function (t) {
          if (it.el.contains(t.el)) lines.set(t.el, ((lines.get(t.el) || '') + ' ' + t.text).replace(/\s+/g, ' ').trim());
        });
        var texts = Array.from(lines.values()).filter(Boolean);
        var total = texts.join(' ').length;
        if (texts.length < 3 || texts.length > 20 || total > 360 || texts.some(function (t) { return t.length > 80; })) return;
        taken.push(it.el);
        add('CMP-13', it.el, { widthShare: rn(share, 2), lines: texts.length, position: it.cs.position, over: sel(hero.el) });
      });
    };

    // Content in the first screen still invisible after the page settled: a scroll reveal that never fired.
    R['MOT-09'] = function () {
      var seen = new Set();
      Array.prototype.forEach.call(document.body.getElementsByTagName('*'), function (el) {
        if (SKIP[el.tagName] || seen.has(el)) return;
        var cs = getComputedStyle(el);
        if (parseFloat(cs.opacity) > 0.05 || cs.display === 'none') return;
        var r = el.getBoundingClientRect();
        if (r.bottom <= 0 || r.top >= vh || r.width < 40 || r.height < 16) return;
        if (el.closest('[aria-hidden="true"],[hidden],[inert],[role="dialog"],[role="tooltip"],[role="menu"],dialog') || inOverlay(el)) return;
        var text = norm(el.innerText || '');
        var media = el.querySelector('img,video,picture,canvas');
        if (text.length < 40 && !media) return;
        // A waiting reveal: shifted, or carrying a reveal class or attribute.
        var waiting = cs.transform !== 'none' || el.hasAttribute('data-aos') || /(^|[\s_-])(reveal|fade|aos|animate)/i.test(el.getAttribute('class') || '');
        if (!waiting) return;
        Array.prototype.forEach.call(el.getElementsByTagName('*'), function (d) { seen.add(d); });
        add('MOT-09', el, { opacity: cs.opacity, transform: String(cs.transform).slice(0, 40), textChars: text.length });
      });
    };

    // The last line of a Korean heading holding one or two syllables.
    R['KO-13'] = function () {
      koEls(6).forEach(function (o) {
        var it = o.it, fs = px(it.cs.fontSize);
        if (o.st.ratio < 0.5 || (fs < 22 && !/^h[1-3]$/.test(it.tag))) return;
        if (lineCount(it.el) < 2) return;
        var nodes = TN.filter(function (t) { return t.el === it.el; });
        var last = nodes[nodes.length - 1];
        if (!last) return;
        var v = last.node.nodeValue, rng = document.createRange(), lastTop = null, count = 0;
        for (var i = v.length - 1; i >= 0; i--) {
          if (/\s/.test(v[i])) continue;
          rng.setStart(last.node, i); rng.setEnd(last.node, i + 1);
          var rc = rng.getClientRects()[0];
          if (!rc) continue;
          if (lastTop === null) lastTop = rc.top;
          if (Math.abs(rc.top - lastTop) > 2) break;
          count++;
          if (count > 1) return;
        }
        // One syllable alone. A two-syllable word on the last line is a short line, not a broken one.
        if (count === 1) add('KO-13', it.el, { lastLineChars: count, fontSizePx: fs });
      });
    };

    // A Korean h1 or h2 of 28px or more, or the largest Korean heading in the first screen, whose Hangul is drawn by a
    // serif face (Myeongjo, Batang, Noto Serif KR, the generic serif) over body text that another face draws. Judged by
    // hangulFace, the family that draws the Hangul, not by the first Latin family in the stack.
    R['KO-14'] = function () {
      // A page set in serif throughout (a literary or editorial site) chose the face on purpose: only a serif
      // heading over body text drawn by another face is reported.
      var bodyFace = hangulFace(getComputedStyle(document.body).fontFamily);
      if (bodyFace && bodyFace.serif) return;
      var heads = q('h1,h2,h3,h4,h5,h6,[role="heading"]').filter(function (h) {
        var st = hangulStats(norm(h.el.textContent));
        return st.h >= 2 && st.ratio >= 0.5;
      });
      var top = null;
      heads.forEach(function (h) {
        if (h.r.t >= vh || h.r.b <= 0) return;
        if (!top || px(h.cs.fontSize) > px(top.cs.fontSize)) top = h;
      });
      heads.filter(function (h) { return /^h[12]$/.test(h.tag) || h === top; }).forEach(function (h) {
        var fs = px(h.cs.fontSize);
        if (fs < 28) return;
        var face = hangulFace(h.cs.fontFamily);
        if (face && face.serif) add('KO-14', h.el, { fontSizePx: fs, family: face.name });
      });
    };

    // The first-screen Korean h1 above a size cap: 48px, or 10.5% of the viewport width on a phone, whichever is
    // smaller. A headline of fewer than six syllables is a poster word, not a sentence, and is left alone.
    R['KO-15'] = function () {
      var cap = Math.min(48, vw * 0.105);
      q('h1').forEach(function (h) {
        if (h.r.t >= vh || h.r.b <= 0) return;
        var st = hangulStats(norm(h.el.textContent));
        if (st.ratio < 0.5 || st.h < 6) return;
        var fs = px(h.cs.fontSize);
        if (fs > cap) add('KO-15', h.el, { fontSizePx: fs, capPx: rn(cap, 1), viewportWidth: vw, syllables: st.h });
      });
    };

    // The page's largest image is a wide photo (file aspect 1.5 or more) in the first screen, drawn under 55% of the
    // hero's width beside the headline: the strong photo of a source site shrunk into half of a split hero. The
    // largest image counts the cover backgrounds too, so a full-width banner elsewhere keeps the rule quiet.
    R['LAY-08'] = function () {
      var area = function (it) { return it.r.w * it.r.h; };
      var best = null;
      Array.prototype.forEach.call(document.images, function (img) {
        var it = M.get(img);
        if (it && (!best || area(it) > area(best.it))) best = { img: img, it: it };
      });
      if (!best) return;
      var img = best.img, it = best.it;
      if (!img.complete || !img.naturalWidth || !img.naturalHeight || img.naturalWidth / img.naturalHeight < 1.5) return;
      if (/\.svg(\?|#|$)|^data:image\/svg/i.test(img.currentSrc || img.src)) return;
      if (it.r.w < 150 || it.r.h < 100 || it.r.t >= vh * 0.75 || it.r.b <= 0) return;
      if (img.closest('nav,[role="navigation"],[role="dialog"],dialog,' + CONSENT_SEL)) return;
      var bigger = I.some(function (o) {
        if (o.el === img || o.el === document.body || o.el === document.documentElement || o.el.contains(img) || img.contains(o.el)) return false;
        if (!(/url\(/.test(o.cs.backgroundImage) && (/no-repeat/.test(o.cs.backgroundRepeat) || /cover|contain|%/.test(o.cs.backgroundSize)))) return false;
        return area(o) > area(it);
      });
      if (bigger) return;
      // The text column: a first-screen heading that sits to one side of the photo and shares its rows.
      var head = null;
      q('h1,h2').forEach(function (h) {
        if (head || h.r.t >= vh || h.r.b <= 0 || h.el.contains(img) || img.contains(h.el)) return;
        var side = h.r.rt <= it.r.l + 8 || h.r.l >= it.r.rt - 8;
        var rows = Math.min(h.r.b, it.r.b) - Math.max(h.r.t, it.r.t);
        if (side && rows >= h.r.h * 0.5) head = h;
      });
      if (!head) return;
      // The hero's width: the widest box around the photo, six levels up at most, that still holds the heading.
      var ref = it.r.w;
      for (var a = img.parentElement, lv = 0; a && a !== document.body && a.tagName !== 'MAIN' && lv < 6; a = a.parentElement, lv++) {
        if (a.contains(head.el)) ref = Math.max(ref, a.getBoundingClientRect().width);
      }
      ref = Math.min(vw, ref);
      var share = it.r.w / ref;
      if (share >= 0.55) return;
      add('LAY-08', img, { widthShare: rn(share, 2), fileAspect: rn(img.naturalWidth / img.naturalHeight, 2), heading: sel(head.el) });
    };

    // A strip of certification marks or client and partner logos that the page puts below the first screen. Desktop
    // pages only (1024px and up): on a phone every band wraps and falls below the fold. A mark is a small image, inline
    // svg or empty background box. A strip is the smallest box around four or more marks in one or two rows that holds
    // little text and at most one heading, and is named as a trust band by its class, id, aria-label, text, the marks'
    // alt text and file names, or the heading and label beside it: cert, award, patent, client, partner, brand logos,
    // trusted by, or the Korean words for certification, award, patent, client company, partner company, partner and
    // trading partner. Footers, navigation and dialogs are left out. A page with any such strip in the first screen
    // is left alone; otherwise the topmost strip is reported when it starts at or below the bottom of the viewport.
    var TRUST_RE = /(^|[^a-z])(cert|certif\w*|accredit\w*|awards?|patents?|clients?|partners?|brand[-_ ]?logos?|trusted[-_ ]by)([^a-z]|$)|\uC778\uC99D|\uC218\uC0C1|\uD2B9\uD5C8|\uACE0\uAC1D\uC0AC|\uD611\uB825\uC0AC|\uD30C\uD2B8\uB108|\uAC70\uB798\uCC98/i;
    R['LAY-09'] = function () {
      if (vw < 1024) return;
      var skipSel = 'footer,[role="contentinfo"],nav,[role="navigation"],[role="dialog"],dialog,[aria-hidden="true"],[class*="footer" i],[id*="footer" i],' + CONSENT_SEL;
      var isMark = function (it) {
        var w = it.r.w, h = it.r.h;
        if (w < 32 || w > 260 || h < 16 || h > 140) return false;
        if (it.el.closest(skipSel) || it.el.closest('button,[role="button"],select')) return false;
        if (it.tag === 'img' || it.tag === 'svg') return true;
        // An empty box drawn with a picture: a leaf with no text and a background image.
        return !it.el.children.length && !norm(it.el.textContent) && /url\(/.test(it.cs.backgroundImage) && it.cs.backgroundImage.indexOf('gradient') < 0;
      };
      var marks = I.filter(isMark);
      if (marks.length < 4) return;
      var attrs = function (el) {
        return [el.id, el.getAttribute('class'), el.getAttribute('aria-label'), el.getAttribute('data-name')].filter(Boolean).join(' ');
      };
      // Candidate boxes: each mark's ancestors, up to five levels, never the page's own body or main.
      var cand = new Set();
      marks.forEach(function (m) {
        var a = m.el.parentElement;
        for (var lv = 0; a && a !== document.body && a.tagName !== 'MAIN' && a !== document.documentElement && lv < 5; a = a.parentElement, lv++) cand.add(a);
      });
      var depth = function (el) { var d = 0; for (var a = el; a.parentElement; a = a.parentElement) d++; return d; };
      var boxes = Array.from(cand).filter(function (c) { return M.has(c); }).sort(function (a, b) { return depth(b) - depth(a); });
      var chosen = [];
      boxes.forEach(function (c) {
        if (chosen.some(function (o) { return o.el.contains(c) || c.contains(o.el); })) return;
        var inside = marks.filter(function (m) { return c.contains(m.el); });
        if (inside.length < 4) return;
        var cit = M.get(c);
        if (cit.r.h > 280) return;
        if (c.querySelectorAll('h1,h2,h3,h4,h5,h6').length > 1) return;
        if (norm(c.textContent).length > 400) return;
        // One or two rows: marks whose tops are within 60% of a mark's height share a row.
        var tops = inside.map(function (m) { return m.r.t; }).sort(function (a, b) { return a - b; });
        var rows = 1, rowTop = tops[0];
        tops.forEach(function (t) { if (t - rowTop > Math.max(12, Math.min.apply(null, inside.map(function (m) { return m.r.h; })) * 0.6)) { rows++; rowTop = t; } });
        if (rows > 2) return;
        chosen.push({ el: c, marks: inside, rows: rows });
      });
      // The words that name the strip.
      var strips = [];
      chosen.forEach(function (s) {
        var hay = [], c = s.el;
        s.marks.forEach(function (m) {
          hay.push(m.el.getAttribute('alt'), m.el.getAttribute('title'), m.el.getAttribute('aria-label'));
          var src = m.el.getAttribute('src') || '';
          if (!/^data:/i.test(src)) hay.push(src.split(/[?#]/)[0].split('/').pop());
        });
        hay.push(norm(c.textContent).slice(0, 300));
        var a = c;
        for (var lv = 0; a && a !== document.body && a.tagName !== 'MAIN' && lv < 4; a = a.parentElement, lv++) {
          hay.push(attrs(a));
          var prev = a.previousElementSibling;
          if (prev && norm(prev.textContent).length <= 80) hay.push(norm(prev.textContent));
          // A heading inside a box of band size is that band's label; a taller box holds other sections too.
          var ait = M.get(a);
          if (ait && ait.r.h <= 420) {
            var hd = a.querySelector('h1,h2,h3,h4,h5,h6');
            if (hd && norm(hd.textContent).length <= 80) hay.push(norm(hd.textContent));
          }
        }
        var text = hay.filter(Boolean).join(' ').replace(/([a-z])([A-Z])/g, '$1 $2');
        var hit = text.match(TRUST_RE);
        if (!hit) return;
        s.top = M.get(c).r.t + window.scrollY;
        s.word = hit[0].replace(/^[^a-z\uAC00-\uD7AF]|[^a-z\uAC00-\uD7AF]$/gi, '').toLowerCase();
        strips.push(s);
      });
      if (!strips.length) return;
      // A strip in the first screen is where the page keeps it: nothing to report.
      if (strips.some(function (s) { return s.top < vh; })) return;
      strips.sort(function (a, b) { return a.top - b.top; });
      var s = strips[0];
      add('LAY-09', s.el, { topPx: Math.round(s.top), viewportHeight: vh, marks: s.marks.length, rows: s.rows, word: s.word });
    };

    // ------------------------------------------------ owner corrections (CMP-14, CMP-15, LAY-10, MOT-10)
    // Pictures a chip can sit on: an image, a video or a cover background at least 240 by 160.
    function photoItems() {
      return I.filter(function (it) {
        if (it.r.w < 240 || it.r.h < 160) return false;
        if (it.tag === 'img') return it.el.complete && it.el.naturalWidth > 0 && !/\.svg(\?|#|$)|^data:image\/svg/i.test(it.el.currentSrc || it.el.src);
        if (it.tag === 'video') return true;
        return /url\(/.test(it.cs.backgroundImage) && /cover/.test(it.cs.backgroundSize);
      });
    }
    function surfaceOf(it) {
      return bgOf(it).a >= 0.5 || (it.cs.backdropFilter && it.cs.backdropFilter !== 'none') || minBorder(it.cs) > 0 || it.cs.boxShadow !== 'none';
    }

    // A short filled label pinned near a corner of a photo ("Since 1998", "Best", a place name): the caption chip a
    // generated hero or card adds to every picture. Absolute, at most 44px high, inside the photo and within 48px of
    // two of its edges, two to forty characters, no control in it. A carousel counter (3 / 8) is left alone.
    R['CMP-14'] = function () {
      var photos = photoItems();
      if (!photos.length) return;
      I.forEach(function (it) {
        if (it.tag === 'figcaption' || it.cs.position !== 'absolute' || it.r.h > 44 || it.r.h < 14 || it.r.w < 24) return;
        if (bgOf(it).a < 0.5 && !(it.cs.backdropFilter && it.cs.backdropFilter !== 'none')) return;
        if (it.el.matches(TARGET_SEL) || it.el.querySelector(TARGET_SEL) || it.el.closest('nav,[role="navigation"],[role="dialog"],dialog,' + CONSENT_SEL)) return;
        var t = norm(it.el.innerText || '');
        if (t.length < 2 || t.length > 40 || /^\d+\s*\/\s*\d+$/.test(t)) return;
        var host = photos.filter(function (p) {
          if (p.el === it.el || it.el.contains(p.el) || it.r.w > Math.min(320, p.r.w * 0.45)) return false;
          var w = Math.max(0, Math.min(it.r.rt, p.r.rt) - Math.max(it.r.l, p.r.l));
          var h = Math.max(0, Math.min(it.r.b, p.r.b) - Math.max(it.r.t, p.r.t));
          if (w * h < it.r.w * it.r.h * 0.8) return false;
          var near = 0;
          for (var a = p.el, up = 0; a && a !== document.body && up < 4; a = a.parentElement, up++) if (a.contains(it.el)) near = 1;
          if (!near) return false;
          var dx = Math.min(Math.abs(it.r.l - p.r.l), Math.abs(p.r.rt - it.r.rt));
          var dy = Math.min(Math.abs(it.r.t - p.r.t), Math.abs(p.r.b - it.r.b));
          return dx <= 48 && dy <= 48;
        })[0];
        if (host) add('CMP-14', it.el, { chipPx: Math.round(it.r.w) + 'x' + Math.round(it.r.h), on: sel(host.el) });
      });
    };

    // A box titled "at a glance" (or the Korean word for it) that repeats the page in a summary card.
    var GLANCE = /at a glance|한눈에/i;
    R['CMP-15'] = function () {
      var done = new Set();
      I.forEach(function (it) {
        if (!/^(h[1-6]|p|span|strong|div|dt|legend|caption)$/.test(it.tag)) return;
        var t = ownText(it.el);
        if (!t || t.length > 40 || !GLANCE.test(t)) return;
        for (var a = it.el.parentElement, up = 0; a && a !== document.body && up < 5; a = a.parentElement, up++) {
          var box = M.get(a);
          if (!box || box.r.w < 200 || box.r.h < 100) continue;
          if (!surfaceOf(box)) continue;
          if (done.has(a)) return;
          done.add(a);
          add('CMP-15', a, { title: t.slice(0, 40) });
          return;
        }
      });
    };

    // The site header at desktop width: a logo taller than 56px or two thirds of the bar, or four or more menu links
    // whose words stand less than 20px apart.
    function textBox(el) {
      var rg = document.createRange();
      rg.selectNodeContents(el);
      var r = rg.getBoundingClientRect();
      return r.width > 0 ? r : el.getBoundingClientRect();
    }
    R['LAY-10'] = function () {
      if (vw < 1024) return;
      var bar = I.filter(function (it) {
        return it.el.matches('header,[role="banner"]') && !it.el.closest('article,section,aside') && it.r.t < 10 && it.r.h >= 40 && it.r.h <= 200 && it.r.w >= vw * 0.8;
      })[0];
      if (!bar) return;
      var logo = bar.el.querySelector('a[href="/"] img,a[href="/"] svg,[class*="logo" i] img,[class*="logo" i] svg,img[class*="logo" i],svg[class*="logo" i],img[alt*="logo" i]');
      var lg = logo && M.get(logo);
      if (lg && (lg.r.h > 56 || lg.r.h > bar.r.h * 0.66)) add('LAY-10', logo, { logoHeightPx: Math.round(lg.r.h), barHeightPx: Math.round(bar.r.h) });
      var links = Array.prototype.filter.call(bar.el.querySelectorAll('a[href]'), function (a) {
        return M.has(a) && norm(a.innerText || '') && !(logo && a.contains(logo)) && !a.closest('[class*="logo" i]');
      }).map(function (a) { return { a: a, r: textBox(a) }; });
      if (links.length < 4) return;
      var row = links.filter(function (o) { return Math.abs((o.r.top + o.r.bottom) / 2 - (links[0].r.top + links[0].r.bottom) / 2) < 8; });
      if (row.length < 4) return;
      row.sort(function (x, y) { return x.r.left - y.r.left; });
      var gaps = [];
      for (var i = 1; i < row.length; i++) gaps.push(row[i].r.left - row[i - 1].r.right);
      gaps.sort(function (x, y) { return x - y; });
      var mid = gaps[Math.floor(gaps.length / 2)];
      var nav = row[0].a.closest('nav,ul') || bar.el;
      if (mid >= 0 && mid < 20) add('LAY-10', nav, { links: row.length, medianWordGapPx: Math.round(mid) });
    };

    // A heading split into six or more letters or words that each run the same entrance animation one after another.
    function firstSec(v) {
      var s = String(v || '').split(',')[0].trim();
      return /ms$/.test(s) ? parseFloat(s) / 1000 : parseFloat(s) || 0;
    }
    R['MOT-10'] = function () {
      I.forEach(function (it) {
        if (!/^h[1-3]$/.test(it.tag) && px(it.cs.fontSize) < 28) return;
        if (!/^h[1-6]$/.test(it.tag) && !ownText(it.el) && it.el.children.length < 6) return;
        var parts = Array.prototype.filter.call(it.el.querySelectorAll('span,div,i,em'), function (s) {
          var t = norm(s.textContent);
          return t && t.length <= 12 && !s.querySelector('span,div');
        });
        if (parts.length < 6) return;
        var css = parts.map(function (s) { return getComputedStyle(s); });
        var name = css[0].animationName;
        var same = name && name !== 'none' && css.every(function (c) { return c.animationName === name; });
        var delays = css.map(function (c) { return same ? firstSec(c.animationDelay) : firstSec(c.transitionDelay); });
        if (!same && !css.every(function (c) { return c.transitionProperty !== 'none' && firstSec(c.transitionDuration) > 0; })) return;
        var steps = 0;
        for (var i = 1; i < delays.length; i++) if (delays[i] > delays[i - 1] + 0.005) steps++;
        if (steps < Math.min(5, delays.length - 1) || steps < (delays.length - 1) * 0.8) return;
        if (it.el.parentElement && it.el.parentElement.closest('h1,h2,h3') ) return;
        add('MOT-10', it.el, { parts: parts.length, animation: same ? name : 'transition', lastDelayS: rn(delays[delays.length - 1], 2) });
      });
    };

    // Identifiers shown to the reader: SCREAMING_SNAKE codes, snake_case keys and camelCase field names outside code.
    var MACHINE = /(^|[^\w/.@-])([A-Z][A-Z0-9]{1,}(?:_[A-Z0-9]+)+|[a-z]{2,}(?:_[a-z0-9]+)+|[a-z]{2,}[A-Z][a-z]+(?:[A-Z][a-z]+)*)(?=$|[^\w/.@-])/;
    R['CPY-03'] = function () {
      I.forEach(function (it) {
        var t = ownText(it.el);
        if (!t || it.el.closest('code,pre,kbd,samp,var,textarea,script,[data-taster-allow~="code"]')) return;
        if (/mono/i.test(it.cs.fontFamily)) return;
        var m = t.match(MACHINE);
        if (m) add('CPY-03', it.el, { token: m[2], candidate: true });
      });
    };

    // ------------------------------------------------ execute in a fixed order
    var ORDER = [
      'AC-01', 'AC-02', 'AC-03', 'AC-04', 'AC-05', 'AC-06', 'AC-07', 'AC-08', 'AC-09', 'AC-10', 'AC-11', 'AC-12',
      'AC-13', 'AC-14', 'AC-15', 'AC-16', 'AC-17', 'COL-01', 'COL-02', 'COL-03', 'COL-04', 'COL-06', 'COL-07',
      'COL-05', 'TYP-01', 'TYP-02', 'TYP-03', 'TYP-04', 'TYP-05', 'LAY-01', 'LAY-02', 'LAY-03', 'LAY-04', 'LAY-05',
      'LAY-06', 'CMP-01', 'CMP-02', 'CMP-03', 'CMP-04', 'CMP-05', 'CMP-06', 'CMP-07', 'CMP-09', 'CMP-10', 'CMP-11',
      'BG-01', 'ICO-01', 'ICO-02', 'ICO-03', 'ICO-04', 'MOT-01', 'MOT-02', 'MOT-03', 'MOT-04', 'MOT-05', 'MOT-06', 'MOT-07', 'MOT-08', 'MOT-09', 'CPY-01', 'KO-01', 'KO-02', 'KO-03', 'KO-04', 'KO-05', 'KO-06', 'KO-07',
      'KO-08', 'KO-09', 'KO-10', 'KO-11',
      'RSP-01', 'RSP-02', 'RSP-03', 'RSP-04', 'RSP-05', 'RSP-06', 'RSP-07', 'COL-08', 'CPY-02', 'CPY-03', 'CMP-12', 'LAY-07', 'KO-12', 'KO-13', 'CMP-13', 'KO-14', 'KO-15', 'LAY-08', 'LAY-09', 'CMP-14', 'CMP-15', 'LAY-10', 'MOT-10'
    ];
    var want = options.rules;
    if (want) {
      want.forEach(function (id) {
        (NEEDS[id] || []).forEach(function (d) { if (want.indexOf(d) < 0) silent[d] = true; });
      });
    }
    ORDER.forEach(function (id) {
      if (want && want.indexOf(id) < 0 && !silent[id]) return;
      try {
        R[id]();
      } catch (e) {
        errors.push({ ruleId: id, message: String((e && e.message) || e) });
      }
    });
    Object.keys(silent).forEach(function (id) { delete counts[id]; });
    notes.push('Manual rules not run: AC-18, AC-19, CMP-08. CPY-01, KO-07 and RSP-05 report candidates only.');
    if (vw > 1024) notes.push('RSP-06 (touch size) runs at 1024px and below only.');

    if (options.highlight) highlight(toHL);

    return { url: location.href, viewport: viewport, page: { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }, version: VERSION, findings: findings, counts: counts, thirdParty: thirdParty, notes: notes, errors: errors };
  }

  run.version = VERSION;
  run.clear = clearHighlights;
  window.tasterDetect = run;
  return run;
})();
