#!/usr/bin/env node
// MCP Apps spike: the smallest UI resource a tool can return, to learn which hosts draw it and whether a click gets
// back to the agent. One tool (spike_pick_color) points at ui://taster-spike/swatches; the widget shows three swatches
// and a pick button. A pick does three things, so the log shows which ones the host carries: tools/call
// spike_record_pick (reaches this server), ui/update-model-context (reaches the model next turn) and ui/message (a
// user message in the chat). Every step lands in SPIKE_LOG (default: <tmpdir>/taster-mcp-apps-spike.log), starting
// with the capabilities the client sent at initialize, which say whether it speaks io.modelcontextprotocol/ui.
//   node packages/engine/scripts/mcp-apps-spike.mjs   (stdio)
import { appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const LOG = process.env.SPIKE_LOG || join(tmpdir(), 'taster-mcp-apps-spike.log');
const log = (event, data) => appendFileSync(LOG, JSON.stringify({ at: new Date().toISOString(), event, ...data }) + '\n');
const UI = 'ui://taster-spike/swatches';
const MIME = 'text/html;profile=mcp-app';
const SWATCHES = [
  { name: 'Bright', hex: '#2F5BFF' },
  { name: 'Navy', hex: '#1B3FA8' },
  { name: 'Sky', hex: '#4A90E2' },
];

// No SDK in the frame: the postMessage JSON-RPC of the MCP Apps spec (2026-01-26) is small enough to write out, and
// an inline page needs no CSP allowance for a CDN.
const HTML = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="color-scheme" content="light dark"><title>Pick a color</title>
<style>
  :root { --ink: var(--color-text-primary, CanvasText); --muted: var(--color-text-secondary, GrayText); --line: var(--color-border-primary, color-mix(in srgb, CanvasText 18%, transparent)); --radius: var(--border-radius-md, 8px); --font: var(--font-sans, system-ui, sans-serif); --paper: var(--color-background-primary, Canvas); }
  body { margin: 0; padding: 12px; font: 14px/1.4 var(--font); color: var(--ink); background: transparent; }
  .row { display: flex; gap: 12px; flex-wrap: wrap; }
  button.sw { all: unset; cursor: pointer; display: grid; gap: 6px; padding: 8px; border: 1px solid var(--line); border-radius: var(--radius); }
  button.sw[aria-pressed="true"] { outline: 2px solid var(--ink); outline-offset: 2px; }
  button.sw:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
  .chip { width: 96px; height: 56px; border-radius: calc(var(--radius) - 2px); }
  .hex { color: var(--muted); font-variant-numeric: tabular-nums; }
  .bar { display: flex; gap: 12px; align-items: center; margin-top: 12px; }
  #pick { padding: 8px 14px; border-radius: var(--radius); border: 1px solid var(--ink); background: var(--ink); color: var(--paper); font: inherit; cursor: pointer; }
  #pick:disabled { opacity: .4; cursor: default; }
  #status { color: var(--muted); }
</style></head>
<body>
<div class="row" id="row"></div>
<div class="bar"><button id="pick" disabled>Pick this color</button><span id="status">Choose a swatch</span></div>
<script>
  const swatches = ${JSON.stringify(SWATCHES)};
  let nextId = 1, chosen = null;
  const pending = new Map();
  const send = (msg) => window.parent.postMessage({ jsonrpc: '2.0', ...msg }, '*');
  const request = (method, params) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    send({ id, method, params });
  });
  const notify = (method, params) => send({ method, params });
  const status = (t) => { document.getElementById('status').textContent = t; };
  window.addEventListener('message', (e) => {
    const m = e.data;
    if (!m || m.jsonrpc !== '2.0') return;
    if (m.id != null && pending.has(m.id) && !m.method) {
      const p = pending.get(m.id); pending.delete(m.id);
      m.error ? p.reject(new Error(m.error.message || 'error')) : p.resolve(m.result);
      return;
    }
    if (m.method === 'ui/notifications/tool-result') {
      const sc = m.params && m.params.structuredContent;
      if (sc && sc.swatches) draw(sc.swatches);
    }
    if (m.method === 'ui/resource-teardown' && m.id != null) send({ id: m.id, result: {} });
  });
  function draw(list) {
    const row = document.getElementById('row');
    row.replaceChildren(...list.map((s) => {
      const b = document.createElement('button');
      b.className = 'sw'; b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', s.name + ' ' + s.hex);
      const chip = document.createElement('span'); chip.className = 'chip'; chip.style.background = s.hex;
      const label = document.createElement('span'); label.textContent = s.name;
      const hex = document.createElement('span'); hex.className = 'hex'; hex.textContent = s.hex;
      b.append(chip, label, hex);
      b.onclick = () => {
        chosen = s;
        row.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        document.getElementById('pick').disabled = false;
        status(s.name + ' ' + s.hex);
      };
      return b;
    }));
    resize();
  }
  function resize() {
    const r = document.documentElement.getBoundingClientRect();
    notify('ui/notifications/size-changed', { width: Math.ceil(r.width), height: Math.ceil(r.height) });
  }
  document.getElementById('pick').onclick = async () => {
    if (!chosen) return;
    const text = 'Brand color: ' + chosen.name + ' ' + chosen.hex + ' (picked in the swatch widget).';
    const results = [];
    try { await request('tools/call', { name: 'spike_record_pick', arguments: { hex: chosen.hex, name: chosen.name } }); results.push('server'); } catch (e) { results.push('server failed'); }
    try { await request('ui/update-model-context', { content: [{ type: 'text', text }] }); results.push('context'); } catch (e) { results.push('context failed'); }
    try { await request('ui/message', { role: 'user', content: [{ type: 'text', text }] }); results.push('chat'); } catch (e) { results.push('chat failed'); }
    status('Picked ' + chosen.hex + ': ' + results.join(', '));
  };
  draw(swatches);
  request('ui/initialize', {
    protocolVersion: '2026-01-26',
    appInfo: { name: 'taster-spike-swatches', version: '0.0.1' },
    appCapabilities: { availableDisplayModes: ['inline'] },
  }).then((r) => {
    const vars = r && r.hostContext && r.hostContext.styles && r.hostContext.styles.variables;
    if (vars) for (const [k, v] of Object.entries(vars)) if (v) document.documentElement.style.setProperty(k, v);
    notify('ui/notifications/initialized', {});
    request('tools/call', { name: 'spike_record_pick', arguments: { hex: 'none', name: 'widget-initialized:' + ((r && r.hostInfo && r.hostInfo.name) || 'unknown') } }).catch(() => {});
    resize();
  }).catch((e) => status('Host did not answer ui/initialize: ' + e.message));
</script>
</body></html>`;

const server = new McpServer({ name: 'taster-apps-spike', version: '0.0.1' });

server.registerResource('Swatch picker', UI, { description: 'Three brand color swatches with a pick button', mimeType: MIME }, async () => {
  log('resources/read', { uri: UI });
  return { contents: [{ uri: UI, mimeType: MIME, text: HTML }] };
});

server.registerTool(
  'spike_pick_color',
  {
    title: 'Pick a brand color (spike)',
    description: 'Shows three brand color swatches in the chat for the user to pick from. Hosts without MCP Apps get the list as text.',
    inputSchema: { hint: z.string().optional().describe('What the user said about the color, if anything') },
    _meta: { ui: { resourceUri: UI }, 'ui/resourceUri': UI },
  },
  async ({ hint }) => {
    log('tools/call spike_pick_color', { hint });
    return {
      content: [{ type: 'text', text: `Three candidates: ${SWATCHES.map((s) => `${s.name} ${s.hex}`).join(', ')}. In a host with MCP Apps the user picks one in the widget above; otherwise ask which one.` }],
      structuredContent: { swatches: SWATCHES },
    };
  },
);

server.registerTool(
  'spike_record_pick',
  {
    title: 'Record a pick (spike)',
    description: 'Called by the swatch widget, not by the agent: records which swatch the user picked.',
    inputSchema: { hex: z.string(), name: z.string() },
    _meta: { ui: { visibility: ['app'] } },
  },
  async ({ hex, name }) => {
    log('tools/call spike_record_pick', { hex, name });
    return { content: [{ type: 'text', text: `Recorded ${name} ${hex}.` }] };
  },
);

log('start', { pid: process.pid });
const transport = new StdioServerTransport();
await server.connect(transport);
// The raw initialize params, before the SDK reads them: clientInfo and capabilities (extensions included) as sent.
const handle = transport.onmessage;
transport.onmessage = (message, extra) => {
  if (message?.method === 'initialize') log('initialize', { params: message.params });
  return handle(message, extra);
};
