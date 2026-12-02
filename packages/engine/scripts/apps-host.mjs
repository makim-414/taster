// A minimal MCP Apps host for checks and screenshots: it does what the spec (2026-01-26) asks of a host and nothing
// more. It calls the tool through a real MCP client, reads the ui:// resource the tool names, loads the HTML in a
// sandboxed iframe (allow-scripts only, an opaque origin like the hosts use) under the content security policy the
// resource's _meta.ui.csp allows and nothing else, answers ui/initialize with a host context in the host's theme (and
// any @font-face the host declares, styles.css.fonts), sends tool-input then tool-result, forwards the widget's
// tools/call to the server, and records ui/message (refusing the shapes Claude's host refuses), ui/update-model-context
// and size changes so a check can read what a click sent back.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

export const UI_MIME = 'text/html;profile=mcp-app';
export const UI_EXTENSION = 'io.modelcontextprotocol/ui';

/** An MCP client on a stdio server that says it speaks MCP Apps. */
export async function connect(command, args, env = {}) {
  const client = new Client({ name: 'taster-apps-host', version: '0.0.1' }, { capabilities: { extensions: { [UI_EXTENSION]: { mimeTypes: [UI_MIME] } } } });
  await client.connect(new StdioClientTransport({ command, args, env: { ...process.env, ...env }, stderr: 'ignore' }));
  return client;
}

// Host style variables from the spec's standardized names, so a widget that reads them looks native here.
const STYLES = {
  light: {
    '--color-background-primary': '#ffffff',
    '--color-background-secondary': '#f5f4ef',
    '--color-text-primary': '#1f1e1d',
    '--color-text-secondary': '#5e5d59',
    '--color-border-primary': '#e2e0d9',
    '--font-sans': 'system-ui, -apple-system, sans-serif',
    '--border-radius-md': '8px',
  },
  dark: {
    '--color-background-primary': '#262624',
    '--color-background-secondary': '#1f1e1d',
    '--color-text-primary': '#f5f4ef',
    '--color-text-secondary': '#b7b5a9',
    '--color-border-primary': '#3e3d39',
    '--font-sans': 'system-ui, -apple-system, sans-serif',
    '--border-radius-md': '8px',
  },
};

const HOST_PAGE = (theme) => `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin: 0; padding: 16px; background: ${STYLES[theme]['--color-background-secondary']}; font: 14px system-ui; color: ${STYLES[theme]['--color-text-primary']}; }
  .call { font: 12px ui-monospace, monospace; opacity: .7; margin-bottom: 8px; }
  iframe { display: block; width: 100%; border: 1px solid ${STYLES[theme]['--color-border-primary']}; border-radius: 12px; background: ${STYLES[theme]['--color-background-primary']}; height: 120px; }
</style></head><body><div class="call" id="call"></div><iframe id="app" sandbox="allow-scripts"></iframe></body></html>`;

/**
 * Call a tool and draw its widget in a fresh page.
 * @returns {Promise<{ page, frame, result, html, sent: { messages: object[], context: object[], calls: object[], sizes: object[] }, errors: string[] }>}
 */
export async function openWidget(browser, client, { tool, args = {}, theme = 'light', viewport = { width: 760, height: 640 }, fonts = '', result: given = null }) {
  const { tools } = await client.listTools();
  const def = tools.find((t) => t.name === tool);
  if (!def) throw new Error(`no tool ${tool}`);
  const uri = def._meta?.ui?.resourceUri;
  if (!uri) throw new Error(`${tool} names no ui resource`);
  const resource = await client.readResource({ uri });
  const entry = resource.contents.find((c) => c.uri === uri);
  if (entry?.mimeType !== UI_MIME) throw new Error(`${uri} is ${entry?.mimeType}, not ${UI_MIME}`);
  const result = given || (await client.callTool({ name: tool, arguments: args }));
  const domains = (entry._meta?.ui?.csp?.resourceDomains || []).join(' ');
  const csp = `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' ${domains}; font-src data: ${domains}; img-src data: ${domains}; connect-src ${domains || "'none'"}`;
  const html = entry.text.replace(/<head>/i, `<head><meta http-equiv="Content-Security-Policy" content="${csp}">`);

  const page = await browser.newPage({ viewport });
  // A check runs offline and the same every time: a typeface stylesheet a widget asks Google Fonts for comes back empty,
  // so a face that is not on the machine stays not loaded instead of depending on the network.
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  const sent = { messages: [], context: [], calls: [], sizes: [] };
  await page.exposeFunction('__hostCall', async (name, a) => {
    sent.calls.push({ name, arguments: a });
    return await client.callTool({ name, arguments: a });
  });
  await page.exposeFunction('__hostRecord', (kind, params) => {
    sent[kind].push(params);
  });
  await page.setContent(HOST_PAGE(theme));
  await page.evaluate(
    ({ html, tool, args, result, theme, styles, def, fonts }) => {
      document.getElementById('call').textContent = `${tool}(${JSON.stringify(args)})`;
      const iframe = document.getElementById('app');
      const post = (msg) => iframe.contentWindow.postMessage({ jsonrpc: '2.0', ...msg }, '*');
      window.addEventListener('message', async (e) => {
        if (e.source !== iframe.contentWindow) return;
        const m = e.data;
        if (!m || m.jsonrpc !== '2.0' || !m.method) return;
        const reply = (res) => m.id != null && post({ id: m.id, result: res });
        const fail = (message) => m.id != null && post({ id: m.id, error: { code: -32000, message } });
        switch (m.method) {
          case 'ui/initialize':
            reply({
              protocolVersion: '2026-01-26',
              hostInfo: { name: 'taster-apps-host', version: '0.0.1' },
              hostCapabilities: { serverTools: {}, message: {}, updateModelContext: {} },
              hostContext: { theme, styles: { variables: styles, ...(fonts ? { css: { fonts } } : {}) }, displayMode: 'inline', availableDisplayModes: ['inline'], toolInfo: { tool: def } },
            });
            break;
          case 'ui/notifications/initialized':
            post({ method: 'ui/notifications/tool-input', params: { arguments: args } });
            post({ method: 'ui/notifications/tool-result', params: result });
            break;
          case 'tools/call':
            try {
              reply(await window.__hostCall(m.params.name, m.params.arguments || {}));
            } catch (err) {
              fail(String(err?.message || err));
            }
            break;
          case 'ui/message':
            // Claude's host (the ext-apps AppBridge) takes role "user" and content as an array of blocks only.
            if (m.params?.role !== 'user' || !Array.isArray(m.params?.content)) {
              fail('ui/message needs role "user" and content as an array of content blocks');
              break;
            }
            await window.__hostRecord('messages', m.params);
            reply({});
            break;
          case 'ui/update-model-context':
            await window.__hostRecord('context', m.params);
            reply({});
            break;
          case 'ui/notifications/size-changed':
            await window.__hostRecord('sizes', m.params);
            if (m.params?.height) iframe.style.height = `${Math.min(Math.ceil(m.params.height), 2000)}px`;
            break;
          case 'ui/open-link':
            reply({});
            break;
          default:
            if (m.id != null) fail(`unsupported ${m.method}`);
        }
      });
      iframe.srcdoc = html;
    },
    { html, tool, args, result, theme, styles: STYLES[theme], def, fonts },
  );
  const frameHandle = await page.waitForSelector('#app');
  const frame = await frameHandle.contentFrame();
  return { page, frame, result, html: entry.text, sent, errors };
}
