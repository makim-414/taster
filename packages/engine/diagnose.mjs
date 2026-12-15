// Runs data/rules/detect.js in Chromium at each viewport, the way references/diagnose.md describes,
// and joins the findings with data/rules/rules.json (name, severity, fix, fix patterns).
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { NotDiagnosedError, classifyLoad } from './blocked.mjs';
import * as live from './live.mjs';
import { SNAPSHOT_MAX, domSnapshot } from './domdiff.mjs';

export { NotDiagnosedError } from './blocked.mjs';

const ROOT = new URL('../../', import.meta.url);
export const DETECT_SOURCE = readFileSync(new URL('data/rules/detect.js', ROOT), 'utf8');
export const EXTRACT_SOURCE = readFileSync(new URL('./extract.js', import.meta.url), 'utf8');
export const RULES = JSON.parse(readFileSync(new URL('data/rules/rules.json', ROOT), 'utf8')).rules;
export const RULE_BY_ID = new Map(RULES.map((r) => [r.id, r]));
export const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];
// --widths responsive: phone, the 767/768 breakpoint pair, portrait and landscape tablet, laptop, desktop.
// Layouts usually break between the two default widths, and the touch size rule (RSP-06) runs at 1024 and below.
export const RESPONSIVE_WIDTHS = [360, 390, 640, 767, 768, 820, 1024, 1280, 1440];
export function viewportFor(width) {
  return VIEWPORTS.find((v) => v.width === width) || { width, height: width < 768 ? 844 : 900 };
}
// Playwright's own Chromium if it was installed, else the system Chrome, so a plugin install works
// without downloading a browser.
export async function launch() {
  try {
    return await chromium.launch();
  } catch (first) {
    try {
      return await chromium.launch({ channel: 'chrome' });
    } catch {
      throw new Error(`No browser found. Install Google Chrome, or run: npx playwright install chromium (${first.message.split('\n')[0]})`);
    }
  }
}
const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 };
// Annotated captures are JPEG, cover the top 4000px of the page, and no file passes 4 MB, so an agent can take them
// as images (an MCP stdio message is capped at 10 MB, an API image at 5 MB). A capture over the limit is taken again
// as 2000px tiles, and a tile still over it at a lower quality.
const MAX_SHOT_HEIGHT = 4000;
const TILE_HEIGHT = 2000;
export const MAX_SHOT_BYTES = 4 * 1024 * 1024;
const LOAD_WAIT = 15000;
// Local files are opened only as pages. Anything else (notes, keys, configs) is refused, even through a link.
const LOCAL_PAGE = /\.(html?|xhtml|svg)$/i;
// A name that looks like a file is never guessed into a web address: report.md is also a real domain.
const FILE_NAME = /\.(html?|xhtml|svg|md|mdx|markdown|txt|json|xml|csv|ya?ml|[cm]?[jt]sx?|css|vue|svelte|astro)$/i;

function localPage(path) {
  if (!existsSync(path)) throw new Error(`File not found: ${path}`);
  const real = realpathSync(path);
  if (!statSync(real).isFile() || !LOCAL_PAGE.test(real)) throw new Error(`Only local .html, .htm, .xhtml and .svg files are opened: ${real}`);
  // TASTER_ROOT keeps local reads inside one folder (a project, a shared machine).
  if (process.env.TASTER_ROOT) {
    const root = realpathSync(resolve(process.env.TASTER_ROOT));
    const rel = relative(root, real);
    if (rel.startsWith('..') || isAbsolute(rel)) throw new Error(`Outside TASTER_ROOT (${root}): ${real}`);
  }
  return pathToFileURL(path).href;
}

// Accepts an http(s) URL, localhost:<port> or 127.0.0.1:<port> (as http), a bare domain (as https), or a local
// HTML file as a path or a file:// URL.
export function toUrl(target) {
  if (/^https?:\/\//i.test(target)) return target;
  if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?([/?#]|$)/i.test(target)) return `http://${target}`;
  if (/^file:\/\//i.test(target)) return localPage(fileURLToPath(target));
  const path = resolve(target);
  if (existsSync(path) || (FILE_NAME.test(target) && !/^[\w.-]+\.[a-z]{2,}\//i.test(target))) return localPage(path);
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(target)) return `https://${target}`;
  throw new Error(`Not a URL or an existing file: ${target}`);
}

export function explainRule(id) {
  return RULE_BY_ID.get(String(id).toUpperCase()) || null;
}

// Opens url in page and waits until the layout is there. Returns what classifyLoad (packages/engine/blocked.mjs) made of
// the page that came back: its HTTP status, the URL after redirects, and whether it is the site at all.
async function open(page, url, timeout) {
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
  // Heavy pages (video, WebGL) can take minutes to fire load; the layout we measure is there long before.
  await page.waitForLoadState('load', { timeout: LOAD_WAIT }).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  await page.evaluate(() => document.fonts && document.fonts.ready);
  return classifyLoad({ status: response ? response.status() : null, headers: response ? response.headers() : {}, requestedUrl: url, finalUrl: page.url(), page });
}

// The top `height` px of the page as JPEG at `file`, in 2000px tiles (file, file-2, ...) when one image would pass
// MAX_SHOT_BYTES. Returns the files written, top first.
async function capture(page, file, width, height) {
  const take = (path, y, h, quality) => page.screenshot({ path, type: 'jpeg', quality, fullPage: true, clip: { x: 0, y, width, height: h } });
  if ((await take(file, 0, height, 70)).length <= MAX_SHOT_BYTES) return [file];
  const files = [];
  for (let y = 0; y < height; y += TILE_HEIGHT) {
    const path = y ? file.replace(/(\.jpe?g)?$/i, `-${y / TILE_HEIGHT + 1}.jpg`) : file;
    const h = Math.min(TILE_HEIGHT, height - y);
    // A region no taller than a tile was just taken at 70.
    for (const quality of h < height ? [70, 45, 25] : [45, 25]) if ((await take(path, y, h, quality)).length <= MAX_SHOT_BYTES) break;
    files.push(path);
  }
  return files;
}

// The page as it is, before the detector or its outlines touch it, for the live viewer to draw findings over: the
// same width rule and height cap as the annotated capture, one JPEG, quality stepped down until it fits MAX_SHOT_BYTES.
async function stagePicture(page, viewport) {
  const size = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }));
  const width = Math.min(Math.max(size.width, viewport.width), Math.round(viewport.width * 1.5));
  const height = Math.max(1, Math.min(size.height, MAX_SHOT_HEIGHT));
  let image = null;
  for (const quality of [70, 45, 25]) {
    image = await page.screenshot({ type: 'jpeg', quality, fullPage: true, clip: { x: 0, y: 0, width, height } });
    if (image.length <= MAX_SHOT_BYTES) break;
  }
  return { image, type: 'image/jpeg', width, height };
}

// One page load at one viewport. Returns the raw detect.js report with `load` (classifyLoad's verdict) added.
// A page that is not the site (a bot check, an error or sign-in page) is not measured: no findings, no capture.
// bypassCSP: many large sites forbid inline scripts, which would block the injected detector.
// colorScheme ('light' or 'dark') sets prefers-color-scheme for the load; left out, the browser's own default (light).
// stageShot: also take the page as it is, from the same load, before the detector runs (report.stage, see stagePicture).
// domShot: also list its elements with their rects and a signature of how they look (report.dom, see domdiff.mjs), so
// two loads can be compared after an edit.
export async function detectOnce(browser, url, viewport, { highlight = false, screenshot = null, timeout = 30000, maxPerRule = 50, colorScheme, stageShot = false, domShot = false } = {}) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, bypassCSP: true, ...(colorScheme ? { colorScheme } : {}) });
  try {
    const load = await open(page, url, timeout);
    if (!load.diagnosed) return { url: load.finalUrl, viewport, page: { width: viewport.width, height: 0 }, counts: {}, findings: [], load };
    const stage = stageShot ? await stagePicture(page, viewport).catch(() => null) : null;
    const dom = domShot ? await page.evaluate(domSnapshot, SNAPSHOT_MAX).catch(() => null) : null;
    await page.addScriptTag({ content: DETECT_SOURCE });
    const report = await page.evaluate((o) => window.tasterDetect(o), { highlight: highlight || !!screenshot, maxPerRule });
    report.load = load;
    if (stage) report.stage = stage;
    if (dom) report.dom = dom;
    if (screenshot) {
      // Wide overflow is shown up to half a screen past the viewport, the way the web capture does.
      const width = Math.min(Math.max(report.page.width, viewport.width), Math.round(viewport.width * 1.5));
      report.screenshots = await capture(page, screenshot, width, Math.min(report.page.height, MAX_SHOT_HEIGHT));
      report.screenshot = report.screenshots[0];
    }
    return report;
  } finally {
    await page.close();
  }
}

export async function diagnose(target, { viewports = VIEWPORTS, outDir = null, timeout = 30000, maxPerRule = 50, colorScheme } = {}) {
  const url = toUrl(target);
  // Only with `taster watch` running: the viewer is told about each width as it is measured (packages/engine/live.mjs).
  const watched = await live.active();
  const browser = await launch();
  try {
    const runs = [];
    for (const viewport of viewports) {
      const screenshot = outDir ? join(outDir, `annotated-${viewport.width}.jpg`) : null;
      runs.push(await detectOnce(browser, url, viewport, { screenshot, timeout, maxPerRule, colorScheme, stageShot: watched }));
      if (watched) emitRun(url, runs.at(-1), viewport, colorScheme);
      // A block or error page is not loaded again at the next width.
      if (!runs.at(-1).load.diagnosed) break;
    }
    const report = summarize(url, runs);
    if (watched) live.emit('rules', liveRules(report));
    return report;
  } finally {
    await browser.close();
  }
}

// ---- what the live viewer gets (packages/engine/live.mjs): rects, rule ids and short labels, never page contents ----

const MAX_LIVE_FINDINGS = 600;
/** One width's findings as the viewer draws them: selector up to 200 characters, text up to 60, the page rect. */
export function liveFindings(run) {
  return (run.findings || []).slice(0, MAX_LIVE_FINDINGS).map((f, i) => ({
    id: i,
    ruleId: f.ruleId,
    severity: RULE_BY_ID.get(f.ruleId)?.severity || 'low',
    selector: String(f.selector || '').slice(0, 200),
    text: Array.from(String(f.text || '')).slice(0, 60).join(''),
    rect: f.rect ? { x: f.rect.x, y: f.rect.y, w: f.rect.w, h: f.rect.h } : null,
  }));
}

/** The stage event for one width: where the page is, how big it is, and the picture's id once the hub has it. */
export function liveStage(url, run, viewport, { shot = null, colorScheme } = {}) {
  const load = run.load || {};
  return {
    url: live.stripUrl(url),
    finalUrl: live.stripUrl(load.finalUrl || run.url || url),
    width: viewport.width,
    height: viewport.height,
    page: run.page ? { width: run.page.width, height: run.page.height } : null,
    colorScheme: colorScheme || null,
    diagnosed: load.diagnosed !== false,
    ...(load.diagnosed === false && { reason: load.reason || null }),
    shot,
  };
}

function emitRun(url, run, viewport, colorScheme) {
  // The picture goes first, so the hub has it when the stage event names it; the report itself never carries it.
  const shot = run.stage ? live.sendShot(run.stage.image, run.stage.type) : null;
  const size = run.stage ? { width: run.stage.width, height: run.stage.height } : null;
  delete run.stage;
  live.emit('stage', { ...liveStage(url, run, viewport, { shot, colorScheme }), shotSize: size });
  if (run.load?.diagnosed === false) return;
  const names = Object.fromEntries(Object.keys(run.counts || {}).map((id) => [id, RULE_BY_ID.get(id)?.name || id]));
  live.emit('findings', { width: viewport.width, findings: liveFindings(run), counts: run.counts || {}, names });
}

const liveRules = (report) => ({
  url: live.stripUrl(report.url),
  diagnosed: report.diagnosed !== false,
  widths: report.widths,
  rulesHit: report.rulesHit,
  measured: report.measured,
  findings: report.findings,
  rules: report.rules.map((r) => ({ ruleId: r.ruleId, name: r.name, severity: r.severity, counts: r.counts, fix_patterns: r.fix_patterns })),
});

const sameUrl = (a, b) => {
  try {
    return new URL(a).href === new URL(b).href;
  } catch {
    return a === b;
  }
};

// Groups findings by rule across widths, most severe and most frequent first. When a width got a page that is not
// the site, the report says so (diagnosed: false, notDiagnosed) and carries no findings at all.
export function summarize(url, runs) {
  const loads = runs.map((run) => run.load || { diagnosed: true, status: null, finalUrl: run.url || url });
  const failed = loads.find((l) => !l.diagnosed);
  const counted = failed ? [] : runs;
  const finalUrl = loads[0]?.finalUrl || url;
  const load = {
    finalUrl,
    redirected: !sameUrl(finalUrl, url),
    status: loads[0]?.status ?? null,
    diagnosed: !failed,
    ...(failed && { notDiagnosed: { reason: failed.reason, status: failed.status, title: failed.title, finalUrl: failed.finalUrl, message: failed.message } }),
    // Sites that send phones elsewhere (an m. host) land on different pages per width.
    ...(new Set(loads.map((l) => l.finalUrl)).size > 1 && { finalUrls: Object.fromEntries(runs.map((run, i) => [run.viewport.width, loads[i].finalUrl])) }),
  };
  const ids = [...new Set(counted.flatMap((run) => Object.keys(run.counts)))];
  const rules = ids
    .map((id) => {
      const rule = RULE_BY_ID.get(id);
      return {
        ruleId: id,
        name: rule.name,
        severity: rule.severity,
        counts: Object.fromEntries(counted.map((run) => [run.viewport.width, run.counts[id] || 0])),
        fix: rule.fix,
        fix_patterns: rule.fix_patterns,
        findings: counted.flatMap((run) => run.findings.filter((f) => f.ruleId === id).map((f) => ({ width: run.viewport.width, ...f }))),
      };
    })
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || Math.max(...Object.values(b.counts)) - Math.max(...Object.values(a.counts)) || a.ruleId.localeCompare(b.ruleId));
  // What a consent manager's banner drew (detect.js thirdParty) is not counted; only how many, counted like findings.
  const consent = (run) => (run.thirdParty || []).filter((f) => f.thirdParty === 'consent');
  const consentIds = [...new Set(counted.flatMap((run) => consent(run).map((f) => f.ruleId)))];
  return {
    url,
    ...load,
    widths: runs.map((run) => run.viewport.width),
    measured: RULES.filter((r) => r.detect.level !== 'manual').length,
    rulesHit: rules.length,
    findings: rules.reduce((n, r) => n + Math.max(...Object.values(r.counts)), 0),
    consentFindings: consentIds.reduce((n, id) => n + Math.max(...counted.map((run) => consent(run).filter((f) => f.ruleId === id).length)), 0),
    rules,
    judgeByEye: RULES.filter((r) => r.detect.level === 'manual').map((r) => r.id),
    screenshots: counted.flatMap((run) => run.screenshots || [run.screenshot]).filter(Boolean),
  };
}

// What an agent gets back by default: per rule its counts and a few example selectors, not every finding. A real
// landing page answers with hundreds of findings, each with a rect and evidence, which ran past the size an MCP client
// takes as one tool answer. Every finding stays in the full report (summarize).
export const COMPACT_MAX_CHARS = 16000;
const COMPACT_STEPS = [
  { examples: 3, selector: 100 },
  { examples: 2, selector: 80 },
  { examples: 1, selector: 60 },
  { examples: 0, selector: 0 },
  // Nearly every rule hit: suggest_swaps gives the fix patterns.
  { examples: 0, selector: 0, patterns: false },
];
const trimText = (s, n) => {
  const chars = Array.from(String(s || ''));
  return chars.length > n ? `${chars.slice(0, n - 3).join('')}...` : chars.join('');
};
/**
 * The report with each rule cut down to id, name, severity, counts per width, up to 3 example selectors and its fix
 * patterns. Rules named in `rules` keep every finding. The examples shrink until compactJson's text is under `max`
 * characters (rules kept in full aside).
 * @param {object} report summarize's report, or a host's trimmed one
 * @param {{ rules?: string[], max?: number }} [options]
 */
export function compactReport(report, { rules: keep = [], max = COMPACT_MAX_CHARS } = {}) {
  const full = new Set(keep.map((id) => String(id).toUpperCase()));
  const { rules = [], screenshots, ...rest } = report || {};
  let out = null;
  for (const step of COMPACT_STEPS) {
    out = {
      ...rest,
      rules: rules.map((r) => {
        const findings = Array.isArray(r.findings) ? r.findings : [];
        if (full.has(r.ruleId)) return { ...r, findings };
        const examples = [...new Set(findings.map((f) => String(f.selector || '')).filter(Boolean))].slice(0, step.examples).map((s) => trimText(s, step.selector));
        return { ruleId: r.ruleId, name: r.name, severity: r.severity, counts: r.counts, ...(examples.length && { examples }), ...(step.patterns !== false && { fix_patterns: r.fix_patterns }) };
      }),
    };
    if (compactJson(out).length <= max) break;
  }
  return out;
}

/** The summary as the MCP server sends it: indented, with each summarized rule on one line. Still JSON. */
export function compactJson(summary) {
  const { rules = [], ...rest } = summary;
  const head = JSON.stringify({ ...rest, rules: [] }, null, 2);
  if (!rules.length) return head;
  const lines = rules.map((r) => `    ${Array.isArray(r.findings) ? JSON.stringify(r, null, 2).replace(/\n/g, '\n    ') : JSON.stringify(r)}`);
  return head.replace(/"rules": \[\]/, () => `"rules": [\n${lines.join(',\n')}\n  ]`);
}

export function formatText(report) {
  if (report.diagnosed === false) return report.notDiagnosed.message;
  const out = [report.redirected ? `${report.url} (redirected to ${report.finalUrl})` : report.url, `${report.rulesHit} of ${report.measured} measured rules hit at ${report.widths.join(' and ')} wide`];
  for (const r of report.rules) {
    const counts = report.widths.map((w) => `${r.counts[w]} at ${w}`).join(', ');
    out.push('', `${r.ruleId}  ${r.name}  [${r.severity}]  ${counts}`);
    const seen = new Set();
    for (const f of r.findings) {
      if (seen.has(f.selector) || seen.size >= 3) continue;
      seen.add(f.selector);
      out.push(`  at ${f.selector}${f.text ? `  "${Array.from(f.text).slice(0, 40).join('')}"` : ''}`);
      const evidence = f.evidence && typeof f.evidence === 'object' ? Object.entries(f.evidence).map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' ') : f.evidence;
      if (evidence) out.push(`     ${evidence}`);
    }
    out.push(`  fix: ${r.fix}`);
    if (r.fix_patterns.length) out.push(`  patterns: ${r.fix_patterns.join(', ')}`);
  }
  out.push('', `Judge by eye (${report.judgeByEye.length} manual rules): ${report.judgeByEye.join(' ')}`);
  if (report.screenshots.length) out.push('', ...report.screenshots.map((s) => `annotated: ${s}`));
  return out.join('\n');
}

// The page's content (words, links, images, brand color and fonts, nav, footer) in reading order, read at
// desktop width. This is what a rebuild keeps; diagnose() says what it drops.
// Throws NotDiagnosedError when the page is a bot check, an error or a sign-in page, not the site.
export async function extract(target, { timeout = 30000, viewport = VIEWPORTS[0] } = {}) {
  const url = toUrl(target);
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1, bypassCSP: true });
    const load = await open(page, url, timeout);
    if (!load.diagnosed) throw new NotDiagnosedError(load);
    await page.addScriptTag({ content: EXTRACT_SOURCE });
    return await page.evaluate(() => window.tasterExtract());
  } finally {
    await browser.close();
  }
}

// Every heading and action label in the original, and whether the rebuild still says it.
export function contentParity(before, after) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const items = (c) => [
    ...c.sections.flatMap((s) => [s.heading?.text, ...s.subheadings.map((h) => h.text), ...s.actions.map((a) => a.text), ...(s.links || []).map((l) => l.text)]),
    ...c.nav.map((n) => n.text),
  ].filter(Boolean);
  const haystack = norm([...items(after), ...after.sections.flatMap((s) => [...s.text, ...s.lists.flat(), ...s.quotes, ...(s.carousels || []).flatMap((k) => k.slides.map((sl) => sl.text))])].join(' '));
  const expected = [...new Set(items(before))];
  const missing = expected.filter((t) => !haystack.includes(norm(t)));
  return { expected: expected.length, kept: expected.length - missing.length, missing };
}

// Every slide of every carousel in the original, and how many of them the rebuild still shows. A carousel collapsed
// into one still picture drops the other slides' photos and words, the owner's content, so each carousel that lost
// slides is a finding.
//
// A slide is kept when its picture's file name (without folder, query or extension, so a local copy or a WebP of it
// counts) shows up anywhere in the rebuild, or, for a slide without a picture, when its words do. A rebuild often
// renames the files it copies, so the count of slides in the rebuild's own carousel in the same section counts too,
// and with no carousel there one picture in that section stands for one slide (the still hero that replaced it).
export function carouselParity(before, after) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const stem = (src) => {
    try {
      const file = decodeURIComponent(new URL(src, 'http://x/').pathname.split('/').pop() || '');
      return file.replace(/\.[a-z0-9]{2,5}$/i, '').toLowerCase();
    } catch {
      return '';
    }
  };
  const carousels = (c) => (c.sections || []).flatMap((s, i) => (s.carousels || []).map((k) => ({ ...k, section: i, heading: s.heading?.text || null })));
  const afterSections = after.sections || [];
  const afterStems = new Set(
    afterSections.flatMap((s) => [...(s.images || []).map((im) => im.src), ...(s.carousels || []).flatMap((k) => k.slides.map((sl) => sl.image))]).filter(Boolean).map(stem).filter(Boolean),
  );
  const afterWords = norm(afterSections.flatMap((s) => [s.heading?.text, ...(s.text || []), ...(s.subheadings || []).map((h) => h.text), ...(s.carousels || []).flatMap((k) => k.slides.map((sl) => sl.text))]).join(' '));
  // The rebuild's section for an original one: the same heading, else (for the part before the first heading, where
  // a hero carousel usually sits) the rebuild's first section.
  const sectionFor = (k) => {
    if (k.heading) return afterSections.find((s) => norm(s.heading?.text) === norm(k.heading)) || null;
    return afterSections[0] || null;
  };
  const findings = [];
  const list = carousels(before);
  for (const k of list) {
    const kept = k.slides.filter((sl) => (sl.image ? afterStems.has(stem(sl.image)) : sl.text && afterWords.includes(norm(sl.text))));
    const there = sectionFor(k);
    const own = there ? Math.max(0, ...(there.carousels || []).map((c) => c.count)) : 0;
    const still = there && !own && (there.images || []).length ? 1 : 0;
    const count = Math.min(k.count, Math.max(kept.length, own, still));
    if (count >= k.count) continue;
    const lost = k.slides.filter((sl) => !kept.includes(sl));
    const where = k.heading ? `the section "${k.heading}"` : 'the first section';
    const files = lost.map((sl) => (sl.image ? sl.image.split('/').pop() : `"${Array.from(sl.text).slice(0, 40).join('')}"`));
    findings.push({
      section: k.heading,
      kind: k.kind,
      expected: k.count,
      kept: count,
      dropped: k.count - count,
      images: lost.map((sl) => sl.image).filter(Boolean),
      text: lost.map((sl) => sl.text).filter(Boolean),
      message: `${k.count - count} of ${k.count} slides dropped from the carousel in ${where} (${k.kind}); slides whose picture or words are not in the rebuild by name: ${files.join(', ')}`,
    });
  }
  return { carousels: list.length, slides: list.reduce((n, k) => n + k.count, 0), dropped: findings.reduce((n, f) => n + f.dropped, 0), findings };
}

// The two content checks a rebuild answers to, as text: headings, actions and nav kept, and carousel slides kept.
export function formatParity(parity, carousels) {
  const out = [`content: ${parity.kept} of ${parity.expected} headings, actions and nav items kept`];
  for (const m of parity.missing) out.push(`  missing: "${m}"`);
  out.push(`carousels: ${carousels.carousels} in the original, ${carousels.slides} slides, ${carousels.dropped} dropped`);
  for (const f of carousels.findings) out.push(`  ${f.message}`);
  return out.join('\n');
}

