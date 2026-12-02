// The four MCP Apps widgets end to end, in the reference host (apps-host.mjs) against the real stdio server: each tool is
// called by a client that advertises MCP Apps, its widget is drawn in light and dark at 760 and 390 wide under the CSP
// its resource declares, and the check clicks through it the way a builder would. A pick must come back as a user
// message the agent can act on; the system widget must preview through system_preview, blend by the triangle, and show
// no part before the typeface has drawn; the section map must mark the current section and send each of its four
// answers. Every page must have no page error, no console error and no CSP violation.
// A client without MCP Apps must get no structuredContent (the answer it got before).
//   node packages/engine/scripts/check-mcp-apps.mjs            check
//   node packages/engine/scripts/check-mcp-apps.mjs --shots    and write docs/mcp-apps/<widget>-<theme>.png
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { chromium } from 'playwright';
import { connect, openWidget } from './apps-host.mjs';

const MCP = fileURLToPath(new URL('../mcp.mjs', import.meta.url));
const DOCS = new URL('../../../docs/mcp-apps/', import.meta.url);
const shots = process.argv.includes('--shots');
const problems = [];
const fail = (msg) => problems.push(msg);
const env = { TASTER_LIVE_FILE: '/nonexistent/taster-live.json' };

// The host declares a face the way a host may (styles.css.fonts): an alias for a serif the machine already has, so the
// system preview can load a settled typeface without the network.
const HOST_FONTS = "@font-face { font-family: 'Taster Test Serif'; src: local('Times New Roman'), local('Times'), local('DejaVu Serif'), local('Liberation Serif'), local('FreeSerif'), local('Noto Serif'); }";
const TYPEFACE = "'Taster Test Serif', 'Noto Serif KR', serif";
// The same face for pictures the server draws (show_sections), from the engine's test fixture.
const FONT_CSS = fileURLToPath(new URL('../test/fixtures/fonts/local-serif.css', import.meta.url));
const AFTER = fileURLToPath(new URL('../../../examples/rebuild/after.html', import.meta.url));

const client = await connect('node', [MCP], env);
const browser = await chromium.launch();

async function done(name, w) {
  const frameErrors = w.errors.filter((e) => !/favicon/.test(e));
  for (const e of frameErrors) fail(`${name}: ${e}`);
  await w.page.close();
}
async function shot(name, w) {
  if (!shots) return;
  await w.page.waitForTimeout(300);
  await w.page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, DOCS)), fullPage: true });
}
const lastMessage = (w) => w.sent.messages.at(-1)?.content?.[0]?.text || '';
async function waitFor(w, fn, what, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await fn()) return true;
    await w.page.waitForTimeout(100);
  }
  fail(`${what}: did not happen in ${timeout} ms`);
  return false;
}

try {
  // 1. Brand color: six swatches, pick the second, the chat gets "Brand color: #...".
  for (const theme of ['light', 'dark']) {
    for (const width of [760, 390]) {
      const name = `brand-color ${theme} ${width}`;
      const w = await openWidget(browser, client, { tool: 'pick_brand_color', args: { hint: 'deep blue' }, theme, viewport: { width, height: 900 } });
      if (!w.result.structuredContent?.candidates?.length) fail(`${name}: no structuredContent candidates`);
      await w.frame.waitForSelector('#grid button.sw', { timeout: 8000 });
      const n = await w.frame.locator('#grid button.sw').count();
      if (n < 5 || n > 6) fail(`${name}: ${n} swatches, expected 5 or 6`);
      await w.frame.locator('#grid button.sw').nth(1).click();
      await w.frame.click('#use');
      await waitFor(w, async () => /^Brand color: #[0-9a-f]{6} /.test(lastMessage(w)), `${name}: pick sent as a user message`);
      if (!w.sent.context.length) fail(`${name}: the pick was not mirrored to the model context`);
      if (theme === 'light' && width === 760) await shot('brand-color-light', w);
      if (theme === 'dark' && width === 760) await shot('brand-color-dark', w);
      await done(name, w);
    }
  }

  // 2. Components: picture cards from widget_image, pick one.
  for (const theme of ['light', 'dark']) {
    const name = `components ${theme}`;
    const w = await openWidget(browser, client, { tool: 'browse_components', args: { query: 'pricing', limit: 4, theme }, theme, viewport: { width: 900, height: 1200 } });
    await w.frame.waitForSelector('#grid img.thumb', { timeout: 15000 });
    await waitFor(w, async () => (await w.frame.locator('#grid img.thumb').count()) === (await w.frame.locator('#grid .cand > button').count()), `${name}: every card got its picture`);
    if (!w.sent.calls.some((c) => c.name === 'widget_image')) fail(`${name}: pictures did not come from widget_image`);
    await w.frame.locator('#grid .cand > button').first().click();
    await w.frame.click('#use');
    await waitFor(w, async () => /^Component pick: 1, [a-z]+\/[a-z0-9-]+ /.test(lastMessage(w)), `${name}: pick sent`);
    await shot(`components-${theme}`, w);
    await done(name, w);
  }

  // 3. Tone map: click a spot, the nearest refs follow it, send the spot; pick a reference.
  for (const theme of ['light', 'dark']) {
    const name = `tone-map ${theme}`;
    const w = await openWidget(browser, client, { tool: 'pick_tone', args: { x: 0.3, y: 0.3, shots: false, limit: 4 }, theme, viewport: { width: 900, height: 1100 } });
    await w.frame.waitForSelector('#map .near', { timeout: 15000 });
    const dots = await w.frame.locator('#map .dot').count();
    if (dots < 10) fail(`${name}: only ${dots} references on the map`);
    const box = await w.frame.locator('#map').boundingBox();
    await w.page.mouse.click(box.x + box.width * 0.8, box.y + box.height * 0.2);
    await w.frame.click('#use');
    await waitFor(w, async () => /^Tone: move the spot to x 0\.8, y 0\.8 \(brand personality, expressive\)/.test(lastMessage(w)), `${name}: spot sent`);
    await w.frame.locator('#refs button').first().click();
    await waitFor(w, async () => /^Tone: the closest reference is .+ Call pick_tone with like: "/.test(lastMessage(w)), `${name}: reference sent`);
    await shot(`tone-map-${theme}`, w);
    await done(name, w);
  }

  // 4. System: the typeface gate first, then the preview, a slider, the triangle, and the send.
  {
    const name = 'system without a typeface';
    const w = await openWidget(browser, client, { tool: 'design_system', args: {}, theme: 'light', viewport: { width: 900, height: 1400 } });
    await w.frame.waitForSelector('#axes input[type=range]', { timeout: 8000 });
    if (!(await w.frame.isVisible('#gate')) || (await w.frame.isVisible('#stage'))) fail(`${name}: parts shown before the typeface is settled`);
    if (!/typeface is not settled/.test(await w.frame.textContent('#gate'))) fail(`${name}: the gate does not say why`);
    if (!/^Typeface not settled/.test(w.result.structuredContent?.agent || '')) fail(`${name}: the agent note does not lead with the typeface gate`);
    await shot('system-gate', w);
    await done(name, w);
  }
  {
    const name = 'system, a face that is nowhere';
    const w = await openWidget(browser, client, { tool: 'design_system', args: { typeface: "'Taster Nowhere Face', serif" }, theme: 'light', viewport: { width: 900, height: 1400 } });
    await waitFor(w, async () => /did not load/.test((await w.frame.textContent('#gate')) || ''), `${name}: says the face did not load`, 12000);
    if (await w.frame.isVisible('#stage')) fail(`${name}: parts shown in a fallback font`);
    await done(name, w);
  }
  for (const theme of ['light', 'dark']) {
    const name = `system ${theme}`;
    const w = await openWidget(browser, client, { tool: 'design_system', args: { typeface: TYPEFACE, lang: 'en', scheme: theme }, theme, fonts: HOST_FONTS, viewport: { width: 900, height: 1500 } });
    await waitFor(w, async () => w.frame.isVisible('#stage'), `${name}: parts shown once the typeface drew`, 12000);
    const font = await w.frame.evaluate(() => getComputedStyle(document.querySelector('#stage [data-registry-id]')).fontFamily);
    if (!/Taster Test Serif/.test(font)) fail(`${name}: the parts are not set in the typeface (${font})`);
    const parts = await w.frame.locator('#stage [data-registry-id]').count();
    if (parts < 4) fail(`${name}: ${parts} parts in the preview`);
    // Roundness to the top step: system_preview answers, the card radius changes, balance may move another axis.
    const before = await w.frame.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--r-card').trim());
    const slider = w.frame.locator('#ax-roundness');
    await slider.focus();
    await slider.press('End');
    await waitFor(w, async () => w.sent.calls.some((c) => c.name === 'system_preview'), `${name}: the slider asked system_preview`);
    await waitFor(w, async () => (await w.frame.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--r-card').trim())) !== before, `${name}: the preview radius followed the slider`);
    // The triangle: turn it on and drag toward intent.
    await w.frame.check('#useTri');
    const tri = await w.frame.locator('#tri').boundingBox();
    await w.page.mouse.move(tri.x + tri.width * 0.85, tri.y + tri.height * 0.85);
    await w.page.mouse.down();
    await w.page.mouse.up();
    await waitFor(w, async () => /intent 100/.test((await w.frame.textContent('#weights')) || ''), `${name}: with no brand or references measured, the triangle is all intent`);
    await w.frame.click('#use');
    await waitFor(w, async () => /^Design system: call tune_system with axes \{"roundness":1\} and weights \{"brand":0,"references":0,"intent":100\}/.test(lastMessage(w)), `${name}: settings sent`);
    await shot(`system-${theme}`, w);
    await done(name, w);
  }

  // 5. The section map: the page with numbered boxes over it, the current one marked, a card per section, and the four
  // answers. Start here and Skip send at once; Change this sends the builder's words.
  for (const theme of ['light', 'dark']) {
    const name = `sections ${theme}`;
    const w = await openWidget(browser, client, {
      tool: 'show_sections',
      args: { target: AFTER, typeface: TYPEFACE, fontCss: [FONT_CSS], current: 2, proposals: [{ section: 2, does: 'Says what the product is and gives the one action', change: 'Tighten the panel to three rows', components: ['marketing/product-hero'] }] },
      theme,
      viewport: { width: 900, height: 1400 },
    });
    if (!w.result.structuredContent?.sections?.length) fail(`${name}: no sections in structuredContent`);
    await w.frame.waitForSelector('#shot img', { timeout: 15000 });
    const boxes = await w.frame.locator('#shot .box').count();
    if (boxes !== w.result.structuredContent.sections.length) fail(`${name}: ${boxes} boxes for ${w.result.structuredContent.sections.length} sections`);
    if ((await w.frame.locator('#shot .box.now').count()) !== 1 || (await w.frame.locator('.sec.now').count()) !== 1) fail(`${name}: the current section is not marked once`);
    await w.frame.locator('#sec-2 button', { hasText: 'Start here' }).click();
    await waitFor(w, async () => /^Sections: start here with 2\. /.test(lastMessage(w)), `${name}: start here sent`);
    await w.frame.locator('#sec-1 button', { hasText: 'Change this' }).click();
    await w.frame.locator('#sec-1 input').fill('a quieter header');
    await w.frame.locator('#sec-1 .change button').click();
    await waitFor(w, async () => lastMessage(w) === 'Sections: change 1. Header: a quieter header.', `${name}: change sent with the builder's words`);
    await w.frame.locator('#sec-3 button', { hasText: 'Skip' }).click();
    await waitFor(w, async () => /^Sections: skip 3\. Footer/.test(lastMessage(w)), `${name}: skip sent`);
    await w.frame.locator('#sec-2 button', { hasText: 'Pick another part' }).click();
    await waitFor(w, async () => /^Sections: pick another part for 2\. .+browse_components/.test(lastMessage(w)), `${name}: pick another part sent`);
    await shot(`sections-${theme}`, w);
    await done(name, w);
  }

  // 6. tune_system draws the same widget; and a client without MCP Apps gets no structuredContent.
  {
    const made = await client.callTool({ name: 'design_system', arguments: { typeface: TYPEFACE } });
    const tuned = await client.callTool({ name: 'tune_system', arguments: { system: made.structuredContent.system, axes: { density: 0.75 } } });
    if (tuned.structuredContent?.kind !== 'system' || !tuned.structuredContent.summary?.length) fail('tune_system: no system widget data');
    const plain = new Client({ name: 'plain-client', version: '1' });
    await plain.connect(new StdioClientTransport({ command: 'node', args: [MCP], env: { ...process.env, ...env }, stderr: 'ignore' }));
    for (const [tool, args] of [['pick_brand_color', { hint: 'green' }], ['browse_components', { query: 'hero', limit: 2 }], ['design_system', {}]]) {
      const r = await plain.callTool({ name: tool, arguments: args });
      if (r.structuredContent) fail(`${tool}: a client without MCP Apps got structuredContent`);
      if (!r.content?.length) fail(`${tool}: no content for a client without MCP Apps`);
    }
    await plain.close();
  }
} catch (err) {
  fail(`check crashed: ${err.stack || err.message}`);
} finally {
  await browser.close();
  await client.close();
}

if (problems.length) {
  for (const p of problems) console.log(`FAIL ${p}`);
  console.log(`MCP APPS FAIL (${problems.length})`);
  process.exit(1);
}
console.log('MCP APPS OK: brand color, components, tone map, system and section map widgets drawn, clicked and sent; no page error, console error or CSP violation');
