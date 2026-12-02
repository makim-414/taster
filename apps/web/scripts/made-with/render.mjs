// Renders the home page's "made with Taster" wall: first screens of the made-up pages in this repository that were
// built or rebuilt to the rules (examples/metricly, examples/rebuild, examples/icon-slots), written to public/made-with/
// as JPEG. Every page is a made-up product, so the pictures hold no real site, logo or mark. Each picture is checked
// with data/rules/detect.js first: a page that hits a rule is not put on the wall. Run it again when an example changes.
// Usage: node scripts/made-with/render.mjs [out dir]   (default public/made-with)
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const root = new URL('../../../../', import.meta.url);
const out = new URL(process.argv[2] ? `file://${process.argv[2].replace(/\/?$/, '/')}` : '../../public/made-with/', import.meta.url);
mkdirSync(out, { recursive: true });
const DETECT = readFileSync(new URL('data/rules/detect.js', root), 'utf8');
const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// name, page, viewport, color scheme, the part of the page to show (an element to scroll to), the scale it is drawn at.
const TILES = [
  { name: 'metricly', page: 'examples/metricly/after.html', width: 1440, height: 900, scheme: 'light', scale: 0.6 },
  { name: 'metricly-phone', page: 'examples/metricly/after.html', width: 390, height: 844, scheme: 'light', scale: 1.2 },
  { name: 'metricly-pricing', page: 'examples/metricly/after.html', width: 1440, height: 900, scheme: 'light', scale: 0.6, at: '#pricing' },
  { name: 'acme-ledger', page: 'examples/rebuild/after.html', width: 1440, height: 900, scheme: 'dark', scale: 0.6 },
  { name: 'icon-slots', page: 'examples/icon-slots/index.html', width: 1440, height: 900, scheme: 'light', scale: 0.6 },
];

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || (existsSync(MAC_CHROME) ? MAC_CHROME : undefined) });
try {
  for (const tile of TILES) {
    const page = await browser.newPage({ viewport: { width: tile.width, height: tile.height }, deviceScaleFactor: tile.scale, colorScheme: tile.scheme });
    await page.goto(new URL(tile.page, root).href, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.addScriptTag({ content: DETECT });
    const report = await page.evaluate(() => window.tasterDetect({}));
    const hit = Object.keys(report.counts);
    if (hit.length) throw new Error(`${tile.page} at ${tile.width} hits ${hit.join(', ')}; it does not go on the wall`);
    if (tile.at) await page.evaluate((sel) => document.querySelector(sel)?.scrollIntoView({ block: 'start' }), tile.at);
    // Pages that draw their charts in on load are shown settled.
    await page.waitForTimeout(2500);
    await page.screenshot({ path: new URL(`${tile.name}.jpg`, out).pathname, type: 'jpeg', quality: 80 });
    await page.close();
    console.log(`${tile.name}.jpg: ${tile.page} at ${tile.width}, 0 rules hit`);
  }
} finally {
  await browser.close();
}
