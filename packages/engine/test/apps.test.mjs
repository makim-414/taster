// MCP Apps widgets without a browser: the pages, what a client with and without MCP Apps gets, the brand color
// candidates, and that the parts snapshot is as new as the stage. packages/engine/scripts/check-mcp-apps.mjs draws and
// clicks them in a real browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { UI_EXTENSION, UI_MIME, WIDGETS, widgetHtml, widgetUri } from '../apps/apps.mjs';
import { contrast } from '../brand.mjs';
import { brandCandidates, readHint } from '../colors.mjs';
import { createServer } from '../server.mjs';

async function connect({ ui, remote } = {}) {
  const [serverSide, clientSide] = InMemoryTransport.createLinkedPair();
  await createServer({ remote }).connect(serverSide);
  const capabilities = ui ? { extensions: { [UI_EXTENSION]: { mimeTypes: [UI_MIME] } } } : {};
  const client = new Client({ name: 'apps-test', version: '1' }, { capabilities });
  await client.connect(clientSide);
  return client;
}

test('every widget page is inline: no external script, stylesheet, image or frame, and no placeholder left', () => {
  for (const name of Object.keys(WIDGETS)) {
    const html = widgetHtml(name);
    assert.doesNotMatch(html, /\/\*(BASE_CSS|RUNTIME|PARTS_CSS|PARTS_JSON)\*\//, `${name}: a placeholder was left in`);
    assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href=|<iframe|<img[^>]+src="http/i, `${name}: loads something from outside`);
    assert.match(html, /window\.Taster/, `${name}: carries the runtime`);
    // Owner rules for anything the user sees: no long dashes, no emoji.
    assert.doesNotMatch(html, new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']'), `${name}: a long dash`);
    assert.doesNotMatch(html, /\p{Extended_Pictographic}/u, `${name}: an emoji`);
  }
  // The runtime sends a pick as content blocks in an array, the shape Claude's host takes.
  assert.match(readFileSync(new URL('../apps/runtime.js', import.meta.url), 'utf8'), /ui\/message', \{ role: 'user', content: block \}/);
});

test('the parts snapshot is as new as the registry stage', () => {
  const parts = JSON.parse(readFileSync(new URL('../apps/parts.json', import.meta.url), 'utf8'));
  const stage = JSON.parse(readFileSync(new URL('../../registry/stage/meta.json', import.meta.url), 'utf8'));
  assert.equal(parts.sourceHash, stage.sourceHash, 'the stage changed since parts.json was built: run node packages/engine/apps/build-parts.mjs');
  for (const id of parts.ids) assert.match(parts.parts[id], new RegExp(`data-registry-id="${id}"`));
  assert.doesNotMatch(Object.values(parts.parts).join(''), /<script/i);
});

test('a client with MCP Apps gets the widget resources and structuredContent; one without gets the old answer', async () => {
  const ui = await connect({ ui: true });
  const plain = await connect();
  try {
    const { resources } = await ui.listResources();
    for (const name of Object.keys(WIDGETS)) {
      const r = resources.find((x) => x.uri === widgetUri(name));
      assert.ok(r, `${name} resource listed`);
      const read = await ui.readResource({ uri: widgetUri(name) });
      assert.equal(read.contents[0].mimeType, UI_MIME);
    }
    const { tools } = await ui.listTools();
    for (const [tool, widget] of [['pick_brand_color', 'brand-color'], ['pick_tone', 'tone-map'], ['design_system', 'system'], ['tune_system', 'system'], ['browse_components', 'components'], ['show_sections', 'sections']]) {
      assert.equal(tools.find((t) => t.name === tool)._meta?.ui?.resourceUri, widgetUri(widget), `${tool} names its widget`);
    }
    for (const t of ['widget_image', 'system_preview']) assert.deepEqual(tools.find((x) => x.name === t)._meta.ui.visibility, ['app']);

    const args = { hint: 'deep blue' };
    const withUi = await ui.callTool({ name: 'pick_brand_color', arguments: args });
    const without = await plain.callTool({ name: 'pick_brand_color', arguments: args });
    assert.equal(withUi.structuredContent.kind, 'brand-color');
    assert.ok(withUi.structuredContent.agent.startsWith(withUi.content[0].text), 'the agent note carries the text answer');
    assert.match(withUi.structuredContent.agent, /Wait for their pick/);
    assert.equal(without.structuredContent, undefined);
    assert.deepEqual(without.content, withUi.content, 'the content blocks are the same either way');

    const browsed = await ui.callTool({ name: 'browse_components', arguments: { query: 'hero', limit: 2 } });
    assert.match(browsed.structuredContent.agent, /The pictures are drawn in the widget/);
    assert.ok(!JSON.stringify(browsed.structuredContent).includes('base64'), 'no picture in structuredContent');
    const image = await ui.callTool({ name: 'widget_image', arguments: { kind: 'preview', id: browsed.structuredContent.candidates[0].id } });
    assert.equal(image.content[0].type, 'image');
    assert.ok((await ui.callTool({ name: 'widget_image', arguments: { kind: 'tone', id: 'nope' } })).isError, 'no tone still without a pick_tone');

    const system = await ui.callTool({ name: 'design_system', arguments: { typeface: "'Fraunces', serif" } });
    assert.equal(system.structuredContent.kind, 'system');
    assert.equal(system.structuredContent.typeface.settled, true);
    assert.deepEqual(system.structuredContent.snap.density.names, ['spacious', 'airy', 'regular', 'snug', 'compact']);
    const previewed = JSON.parse((await ui.callTool({ name: 'system_preview', arguments: { system: system.structuredContent.system, axes: { roundness: 1 } } })).content[0].text);
    assert.equal(previewed.axes.roundness, 1);
    assert.ok(previewed.summary.length && previewed.tokens['--r-card']);
  } finally {
    await ui.close();
    await plain.close();
  }
});

test('the hosted server draws the same pickers, minus the local-only system tools, and always sends the widget data', async () => {
  // Stateless: no tools/call knows what the client said at initialize, so the data comes for every client.
  const ui = await connect({ remote: { diagnose: async () => ({}), brand: async () => ({ source: { color: '#0a7f3f' }, tokens: {} }) } });
  try {
    const { tools } = await ui.listTools();
    assert.ok(tools.some((t) => t.name === 'pick_brand_color') && tools.some((t) => t.name === 'widget_image'));
    assert.ok(!tools.some((t) => t.name === 'system_preview'));
    const fromSite = await ui.callTool({ name: 'pick_brand_color', arguments: { target: 'https://example.com' } });
    assert.equal(fromSite.structuredContent.candidates[0].hex, '#0a7f3f', 'the site color comes first');
  } finally {
    await ui.close();
  }
});

test('brand color candidates: from a hex, from words in English and Korean, and with nothing', () => {
  const hex = brandCandidates({ hex: '#2F5BFF' });
  assert.equal(hex.from, 'hex');
  assert.equal(hex.candidates[0].hex, '#2f5bff');
  assert.ok(hex.candidates.length >= 5 && hex.candidates.length <= 6);
  for (const c of hex.candidates) {
    assert.match(c.hex, /^#[0-9a-f]{6}$/);
    assert.ok(contrast(c.hex, c.onText) >= 3, `${c.hex}: text on it reads`);
    assert.equal(c.textOnLight, contrast(c.hex, '#ffffff') >= 4.5);
  }
  assert.equal(new Set(hex.candidates.map((c) => c.hex)).size, hex.candidates.length, 'no two candidates are the same');

  assert.equal(readHint('차분한 초록').hue, 150);
  assert.ok(readHint('차분한 초록').mood.c < 0, 'calm lowers the chroma');
  assert.equal(readHint('deep navy').hue, 262);
  assert.equal(readHint('something nice'), null);
  const words = brandCandidates({ hint: '진한 파랑' });
  assert.equal(words.from, 'hint');
  assert.equal(words.candidates.length, 6);
  const neutral = brandCandidates({ hint: 'just black' });
  assert.equal(neutral.candidates[0].hex, '#111111');
  const none = brandCandidates({});
  assert.equal(none.from, 'spread');
  assert.equal(none.candidates.length, 6);
  // The same input gives the same swatches.
  assert.deepEqual(brandCandidates({ hint: 'warm orange' }), brandCandidates({ hint: 'warm orange' }));
});
