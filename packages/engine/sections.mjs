// Show the screen, point at the part, then ask. The build and swap loop proposes one section at a time; these draw
// what the builder looks at while deciding:
//
//   showSections(target, options)      the page captured at 1440, every section boxed and numbered, a callout per
//                                      section (what it does, what will change, the registry parts proposed for it),
//                                      the current one marked; written as a PNG in the system's typeface
//   compareSection(before, after, ...) one section before and after, cropped and side by side, as a PNG
//
// The labels are set in the system's typeface and the picture is refused when that face does not draw: nothing Taster
// shows is ever in a default or system font. The section boxes come from the page itself (findSections, in the page):
// the header, each h1 or h2 with the largest block around it that holds no other h1 or h2, and the footer.
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkTypeface } from './brand.mjs';
import { browseComponents, previewPath, suggestForSections } from './catalog.mjs';
import { DETECT_SOURCE, launch, openPage, toUrl } from './diagnose.mjs';
import { fontLoaded, loadFontCss } from './fonts.mjs';
import { readSystem, typefaceStatus } from './system.mjs';

export const SECTION_WIDTH = 1440;
const MAX_PAGE = 8000;
const CAPTURE_WIDTH = 860;
const PANEL_WIDTH = 540;

/**
 * In the page: the sections in reading order, each { kind, heading, rect } in page pixels. A section is a horizontal
 * band of the page: the top-level blocks (the body's children, a main's children, through wrappers that hold one block
 * only), with blocks that sit side by side merged into one band. A band that is the page's header (and holds no h1) or
 * footer is named so; any other is named by its first heading.
 */
export function findSections(maxHeight) {
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|LINK|META)$/.test(el.tagName);
  };
  const words = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 70);
  const area = (r) => r.width * r.height;
  const kids = (el) => [...el.children].filter((c) => vis(c) && getComputedStyle(c).position !== 'fixed');
  // Through wrappers: a block whose one visible child covers nearly all of it is that child.
  const unwrap = (el) => {
    for (;;) {
      const k = kids(el);
      if (k.length !== 1 || area(k[0].getBoundingClientRect()) < 0.9 * area(el.getBoundingClientRect())) return el;
      el = k[0];
    }
  };
  const blocks = [];
  const take = (el) => {
    const u = unwrap(el);
    if (u.tagName === 'MAIN' || (u !== el && u.tagName !== 'HEADER' && u.tagName !== 'FOOTER' && kids(u).length > 1 && u.getBoundingClientRect().height > 1.5 * innerHeight && !u.matches('section, article, header, footer, nav'))) {
      for (const k of kids(u)) take(k);
      return;
    }
    blocks.push(u);
  };
  for (const k of kids(document.body)) take(k);
  const rectOf = (r) => ({ x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height });
  const items = blocks.map((el) => ({ el, r: rectOf(el.getBoundingClientRect()) })).filter((b) => b.r.h >= 24 && b.r.y < maxHeight).sort((a, b) => a.r.y - b.r.y || a.r.x - b.r.x);
  const bands = [];
  for (const b of items) {
    const last = bands[bands.length - 1];
    const overlap = last ? Math.min(last.r.y + last.r.h, b.r.y + b.r.h) - Math.max(last.r.y, b.r.y) : 0;
    if (last && overlap > 0.5 * Math.min(last.r.h, b.r.h)) {
      const x = Math.min(last.r.x, b.r.x);
      const y = Math.min(last.r.y, b.r.y);
      last.r = { x, y, w: Math.max(last.r.x + last.r.w, b.r.x + b.r.w) - x, h: Math.max(last.r.y + last.r.h, b.r.y + b.r.h) - y };
      last.els.push(b.el);
    } else bands.push({ r: { ...b.r }, els: [b.el] });
  }
  const firstHeading = (els) => {
    const hs = els.flatMap((e) => [...e.querySelectorAll('h1, h2, h3')]).filter(vis);
    // The highest level first (an h1 names its band even when a side panel's h2 sits above it), then the topmost.
    hs.sort((a, b) => a.tagName.localeCompare(b.tagName) || a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    return hs[0] || null;
  };
  return bands.map((band) => {
    const els = band.els;
    const h = firstHeading(els);
    const hasH1 = els.some((e) => e.querySelector('h1'));
    const isHeader = !hasH1 && els.every((e) => e.matches('header, [role="banner"], nav') || e.querySelector(':scope > nav'));
    const isFooter = els.every((e) => e.matches('footer, [role="contentinfo"]'));
    const kind = isFooter ? 'footer' : isHeader ? 'header' : 'section';
    const named = els.map((e) => e.getAttribute('aria-label')).find(Boolean);
    const heading = kind === 'header' ? 'Header' : kind === 'footer' ? 'Footer' : words(h ? h.textContent : named) || 'Untitled section';
    const y = Math.round(band.r.y);
    return { kind, heading, rect: { x: Math.round(band.r.x), y, w: Math.round(band.r.w), h: Math.round(Math.min(band.r.h, maxHeight - y)) } };
  });
}

/**
 * The typeface the picture is set in: the system's (settled) or the one given. Throws when none is settled, so a
 * picture is never drawn in a default or system font.
 * @returns {{ stack: string, first: string, fontCss: string[] }}
 */
export function pictureTypeface({ system = null, typeface = null, fontCss = [] } = {}) {
  if (typeface) {
    const c = checkTypeface(typeface);
    if (!c.ok) throw new Error(`Typeface refused for the picture: ${c.problems.map((p) => p.message).join(' ')}`);
    return { stack: c.stack, first: c.first, fontCss };
  }
  if (system) {
    const s = typeof system === 'string' ? readSystem(system) : system;
    const status = typefaceStatus(s);
    if (!status.settled) throw new Error(`Typeface not settled in the system (${status.problems.map((p) => p.message).join(' ')}). Settle it in the Brand step; the picture is never drawn in a default font.`);
    return { stack: status.stack, first: status.first, fontCss };
  }
  throw new Error('No typeface: pass system (a taster.system.json with a settled typeface) or typeface, with fontCss to load it. The picture is never drawn in a default or system font.');
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const DEFAULT_DOES = { header: 'Brand, navigation and the main action', footer: 'Links, legal and contact' };

// The sheet's own look, as tokens. Ink boxes with a white halo read on any page; the current one is thicker and filled.
const SHEET_CSS = (stack) => `
:root { --ink: #111111; --paper: #f4f3ef; --card: #ffffff; --line: #d6d3c9; --muted: #4a4943; --halo: #ffffff;
  --now: #111111; --gap: 16px; --r: 10px; --t: 15px; --t-sm: 13px; --t-lg: 18px; --badge: 30px; --stroke: 3px; --stroke-now: 6px; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--paper); font-family: ${stack}; color: var(--ink); -webkit-font-smoothing: antialiased; }
.sheet { position: relative; padding: 24px; display: grid; grid-template-columns: ${CAPTURE_WIDTH}px ${PANEL_WIDTH}px; column-gap: 72px; }
.title { grid-column: 1 / -1; font-size: 22px; font-weight: 600; margin: 0 0 16px; }
.cap { position: relative; width: ${CAPTURE_WIDTH}px; background-size: 100% auto; background-repeat: no-repeat; border: 1px solid var(--line); }
.box { position: absolute; border: var(--stroke) solid var(--ink); box-shadow: 0 0 0 2px var(--halo), inset 0 0 0 2px var(--halo); }
.box.now { border-width: var(--stroke-now); }
.badge { position: absolute; left: -2px; top: -2px; min-width: var(--badge); height: var(--badge); padding: 0 8px; display: grid; place-items: center;
  background: var(--ink); color: var(--halo); font-size: var(--t); font-weight: 600; border-radius: 0 0 var(--r) 0; }
.panel { position: relative; }
.card { position: absolute; left: 0; width: ${PANEL_WIDTH}px; background: var(--card); border: 1px solid var(--line); border-radius: var(--r); padding: 14px 16px; }
.card.now { border: 2px solid var(--ink); }
.card h3 { margin: 0 0 6px; font-size: var(--t-lg); font-weight: 600; line-height: 1.3; }
.card p { margin: 0 0 4px; font-size: var(--t); line-height: 1.4; color: var(--ink); }
.card .k { color: var(--muted); }
.card .now-label { font-size: var(--t-sm); font-weight: 600; border: 1px solid var(--ink); border-radius: var(--r); padding: 1px 8px; margin-left: 8px; vertical-align: 2px; }
.thumbs { display: flex; gap: 10px; margin-top: 8px; }
.thumb { width: 200px; }
.thumb img { width: 200px; height: 125px; object-fit: cover; border: 1px solid var(--line); border-radius: 6px; display: block; }
.thumb span { display: block; font-size: var(--t-sm); color: var(--muted); margin-top: 3px; }
svg.links { position: absolute; left: 0; top: 0; pointer-events: none; overflow: visible; }
svg.links path { fill: none; stroke: var(--ink); stroke-width: 2; }
svg.links circle { fill: var(--ink); }
`;

// Lays out the cards next to their boxes, pushed down so none overlaps, and draws a connector from each box to its card.
function layoutSheet() {
  const sheet = document.querySelector('.sheet');
  const cap = document.querySelector('.cap');
  const panel = document.querySelector('.panel');
  const base = sheet.getBoundingClientRect();
  const capR = cap.getBoundingClientRect();
  const panelR = panel.getBoundingClientRect();
  let bottom = 0;
  const links = [];
  for (const card of [...document.querySelectorAll('.card')]) {
    const box = document.getElementById(`box-${card.dataset.n}`);
    const b = box.getBoundingClientRect();
    const want = b.top - panelR.top;
    const top = Math.max(want, bottom ? bottom + 16 : 0);
    card.style.top = `${top}px`;
    bottom = top + card.getBoundingClientRect().height;
    const c = card.getBoundingClientRect();
    links.push({ x1: b.right - base.left, y1: Math.min(b.top + 18, b.bottom) - base.top, x2: c.left - base.left, y2: c.top + 22 - base.top });
  }
  panel.style.height = `${bottom}px`;
  cap.style.minHeight = `${capR.height}px`;
  const svg = document.querySelector('svg.links');
  svg.setAttribute('width', String(base.width));
  svg.setAttribute('height', String(sheet.scrollHeight));
  svg.innerHTML = links
    .map((l) => {
      const mid = (l.x1 + l.x2) / 2;
      return `<path d="M${l.x1},${l.y1} C${mid},${l.y1} ${mid},${l.y2} ${l.x2},${l.y2}"/><circle cx="${l.x1}" cy="${l.y1}" r="4"/>`;
    })
    .join('');
}

// What the sheet measures, for the checks: every box and its badge, every card title, in sheet pixels.
function measureSheet() {
  const base = document.querySelector('.sheet').getBoundingClientRect();
  const rel = (r) => ({ x: Math.round(r.left - base.left), y: Math.round(r.top - base.top), w: Math.round(r.width), h: Math.round(r.height) });
  const style = (el) => {
    const s = getComputedStyle(el);
    return { fontFamily: s.fontFamily, fontSize: parseFloat(s.fontSize), color: s.color };
  };
  const cap = document.querySelector('.cap').getBoundingClientRect();
  return {
    capture: rel(cap),
    boxes: [...document.querySelectorAll('.box')].map((b) => ({ n: Number(b.dataset.n), now: b.classList.contains('now'), rect: rel(b.getBoundingClientRect()), badge: style(b.querySelector('.badge')) })),
    cards: [...document.querySelectorAll('.card')].map((c) => ({ n: Number(c.dataset.n), rect: rel(c.getBoundingClientRect()), title: style(c.querySelector('h3')), text: style(c.querySelector('p')), background: getComputedStyle(c).backgroundColor })),
  };
}

function pick(list, key) {
  if (key == null) return -1;
  if (typeof key === 'number' || /^\d+$/.test(String(key))) return Number(key) - 1;
  const k = String(key).toLowerCase();
  return list.findIndex((s) => s.heading.toLowerCase() === k || s.heading.toLowerCase().includes(k) || (k === s.kind));
}

async function drawSheet(browser, { html, typeface, out }) {
  const page = await browser.newPage({ viewport: { width: 24 * 2 + CAPTURE_WIDTH + 72 + PANEL_WIDTH, height: 900 }, deviceScaleFactor: 1 });
  try {
    await page.setContent(html);
    await loadFontCss(page, typeface.fontCss);
    await page.evaluate(() => Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => (i.onload = i.onerror = r))))));
    const font = await fontLoaded(page, typeface.stack);
    if (!font.loaded) throw new Error(`${font.family} did not load for the picture, so it would show a fallback font. Pass fontCss (a stylesheet that loads it) or install the face.`);
    await page.evaluate(`(${layoutSheet.toString()})()`);
    const measured = await page.evaluate(`(${measureSheet.toString()})()`);
    await page.locator('.sheet').screenshot({ path: out, type: 'png' });
    return { font, measured };
  } finally {
    await page.close();
  }
}

const imgData = (path, mime = 'image/jpeg') => `data:${mime};base64,${readFileSync(path).toString('base64')}`;

/**
 * Capture a page, find its sections, and draw the annotated picture.
 * @param {string} target URL or local HTML file
 * @param {{ system?: string | object, typeface?: string, fontCss?: string[], current?: number | string,
 *   proposals?: { section: number | string, does?: string, change?: string, components?: string[] }[],
 *   outlines?: boolean, out?: string, name?: string, title?: string }} options
 *   current: the section the step is on (its number or heading); outlines: draw the diagnose findings on the page
 *   (the swap route); out: the folder to write into (a new temporary folder by default).
 * @returns {Promise<{ file: string, capture: string, sections: object[], current: number | null, font: object, measured: object, page: { width: number, height: number } }>}
 */
export async function showSections(target, { system = null, typeface = null, fontCss = [], current = null, proposals = [], outlines = false, out = null, name = 'sections', title = null, timeout = 30000 } = {}) {
  const face = pictureTypeface({ system, typeface, fontCss });
  const url = toUrl(target);
  const dir = out || mkdtempSync(join(tmpdir(), 'taster-sections-'));
  mkdirSync(dir, { recursive: true });
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: SECTION_WIDTH, height: 900 }, deviceScaleFactor: 1 });
    let sections;
    let height;
    const captureFile = join(dir, `${name}.capture.jpg`);
    try {
      const load = await openPage(page, url, timeout);
      if (!load.diagnosed) throw new Error(`not diagnosed: ${load.message}`);
      if (outlines) {
        await page.addScriptTag({ content: DETECT_SOURCE });
        await page.evaluate(() => window.tasterDetect({ highlight: true }));
      }
      height = Math.min(await page.evaluate(() => document.documentElement.scrollHeight), MAX_PAGE);
      sections = await page.evaluate(findSections, height);
      await page.screenshot({ path: captureFile, type: 'jpeg', quality: 80, fullPage: true, clip: { x: 0, y: 0, width: SECTION_WIDTH, height } });
    } finally {
      await page.close();
    }
    if (!sections.length) throw new Error('No sections found on the page: it has no header, no h1 or h2 and no footer to point at.');
    const list = sections.map((s, i) => ({ n: i + 1, ...s }));
    // What each section does, what will change and the parts proposed: the agent's words when given, else drafts.
    for (const p of proposals) {
      const i = pick(list, p.section);
      if (i < 0 || i >= list.length) throw new Error(`No section ${p.section} on the page. Sections: ${list.map((s) => `${s.n} ${s.heading}`).join(', ')}`);
      Object.assign(list[i], { does: p.does ?? list[i].does, change: p.change ?? list[i].change, components: p.components ?? list[i].components, given: true });
    }
    for (const s of list) {
      s.does ??= DEFAULT_DOES[s.kind] || s.heading;
      s.change ??= null;
      if (!s.components) {
        const [suggested] = suggestForSections([s.kind === 'section' ? s.heading : s.kind], { limit: 2 });
        s.components = (suggested?.components || []).map((c) => c.id);
        s.suggested = true;
      }
      s.components = s.components.filter((id) => browseComponents({ ids: [id] }).length).slice(0, 2);
    }
    const now = current == null ? -1 : pick(list, current);
    const scale = CAPTURE_WIDTH / SECTION_WIDTH;
    const boxes = list
      .map((s, i) => `<div class="box${i === now ? ' now' : ''}" id="box-${s.n}" data-n="${s.n}" style="left:${s.rect.x * scale}px;top:${s.rect.y * scale}px;width:${s.rect.w * scale}px;height:${s.rect.h * scale}px"><span class="badge">${s.n}</span></div>`)
      .join('');
    const cards = list
      .map((s, i) => {
        const thumbs = s.components.map((id) => `<div class="thumb"><img src="${imgData(previewPath(id, 'light'))}" alt=""><span>${esc(id)}</span></div>`).join('');
        return `<div class="card${i === now ? ' now' : ''}" data-n="${s.n}"><h3>${s.n}. ${esc(s.heading)}${i === now ? '<span class="now-label">Now</span>' : ''}</h3>`
          + `<p><span class="k">Does:</span> ${esc(s.does)}</p>`
          + (s.change ? `<p><span class="k">Change:</span> ${esc(s.change)}</p>` : '')
          + (thumbs ? `<p class="k">${s.suggested ? 'Parts that could replace it' : 'Proposed parts'}</p><div class="thumbs">${thumbs}</div>` : '')
          + '</div>';
      })
      .join('');
    const heading = title || `${list.length} sections${now >= 0 ? `, now on ${now + 1}` : ''}`;
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>${SHEET_CSS(face.stack)}</style></head><body><div class="sheet"><p class="title">${esc(heading)}</p><div class="cap" style="height:${height * scale}px;background-image:url('${imgData(captureFile)}')">${boxes}</div><div class="panel">${cards}</div><svg class="links"></svg></div></body></html>`;
    const file = join(dir, `${name}.png`);
    const drawn = await drawSheet(browser, { html, typeface: face, out: file });
    return { file, capture: captureFile, sections: list, current: now >= 0 ? now + 1 : null, font: drawn.font, measured: drawn.measured, page: { width: SECTION_WIDTH, height }, scale };
  } finally {
    await browser.close();
  }
}

const COMPARE_CSS = (stack) => `
:root { --ink: #111111; --paper: #f4f3ef; --line: #d6d3c9; --muted: #4a4943; --t: 16px; --t-lg: 20px; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--paper); font-family: ${stack}; color: var(--ink); }
.sheet { padding: 24px; display: grid; grid-template-columns: 1fr 1fr; gap: 24px; width: 1500px; }
.title { grid-column: 1 / -1; margin: 0; font-size: var(--t-lg); font-weight: 600; }
.side h3 { margin: 0 0 8px; font-size: var(--t); font-weight: 600; }
.side img { width: 100%; display: block; border: 1px solid var(--line); }
.side p { margin: 6px 0 0; font-size: 14px; color: var(--muted); }
`;

/**
 * One section of two pages (the page before a swap and after it), cropped and side by side, as a PNG.
 * @param {string} before URL or HTML file
 * @param {string} after URL or HTML file
 * @param {{ section: number | string, system?: string | object, typeface?: string, fontCss?: string[], out?: string, name?: string }} options
 *   section: its number on the before page, or its heading; on the after page the same heading, else the same number,
 *   unless afterSection names it there.
 */
export async function compareSection(before, after, { section, afterSection = null, system = null, typeface = null, fontCss = [], out = null, name = 'compare', timeout = 30000 } = {}) {
  if (section == null) throw new Error('Name the section: its number or its heading');
  const face = pictureTypeface({ system, typeface, fontCss });
  const dir = out || mkdtempSync(join(tmpdir(), 'taster-compare-'));
  mkdirSync(dir, { recursive: true });
  const browser = await launch();
  try {
    const crops = [];
    let first = null;
    for (const [label, target] of [['Before', before], ['After', after]]) {
      const page = await browser.newPage({ viewport: { width: SECTION_WIDTH, height: 900 }, deviceScaleFactor: 1 });
      try {
        const load = await openPage(page, toUrl(target), timeout);
        if (!load.diagnosed) throw new Error(`${label} page not diagnosed: ${load.message}`);
        const height = Math.min(await page.evaluate(() => document.documentElement.scrollHeight), MAX_PAGE);
        const list = await page.evaluate(findSections, height);
        let i = pick(list, first ? (afterSection ?? first.heading) : section);
        if (first && i < 0 && afterSection == null) i = pick(list, section);
        if (i < 0 || i >= list.length) throw new Error(`No section ${first ? first.heading : section} on the ${label.toLowerCase()} page. Sections: ${list.map((s, k) => `${k + 1} ${s.heading}`).join(', ')}`);
        const s = list[i];
        first ||= s;
        const file = join(dir, `${name}.${label.toLowerCase()}.png`);
        await page.screenshot({ path: file, type: 'png', fullPage: true, clip: { x: 0, y: s.rect.y, width: SECTION_WIDTH, height: Math.max(1, Math.min(s.rect.h, 1600)) } });
        crops.push({ label, file, section: { n: i + 1, ...s } });
      } finally {
        await page.close();
      }
    }
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>${COMPARE_CSS(face.stack)}</style></head><body><div class="sheet"><p class="title">${esc(first.heading)}: before and after</p>${crops
      .map((c) => `<div class="side"><h3>${c.label}</h3><img src="${imgData(c.file, 'image/png')}" alt=""><p>Section ${c.section.n}, ${esc(c.section.heading)}</p></div>`)
      .join('')}</div></body></html>`;
    const file = join(dir, `${name}.png`);
    const page = await browser.newPage({ viewport: { width: 1548, height: 900 }, deviceScaleFactor: 1 });
    try {
      await page.setContent(html);
      await loadFontCss(page, face.fontCss);
      await page.evaluate(() => Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => (i.onload = i.onerror = r))))));
      const font = await fontLoaded(page, face.stack);
      if (!font.loaded) throw new Error(`${font.family} did not load for the picture, so it would show a fallback font. Pass fontCss (a stylesheet that loads it) or install the face.`);
      await page.locator('.sheet').screenshot({ path: file, type: 'png' });
      return { file, before: crops[0], after: crops[1], font };
    } finally {
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
