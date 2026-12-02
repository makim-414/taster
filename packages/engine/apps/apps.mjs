// MCP Apps for the Taster server: in-chat pickers a host draws from a tool result (spec 2026-01-26, extension
// io.modelcontextprotocol/ui). See docs/mcp-apps-spike.md for what renders where and why it is built this way.
//
//   registerWidgets(server, { toneStill, capture })  the ui:// resources and the app-only widget_image tool
//   widgetMeta(name)                        the _meta a tool carries so a host knows which widget draws its result
//   withWidget(server, result, data)        adds structuredContent, only for a client that advertises MCP Apps
//
// A client without MCP Apps gets exactly the answer it got before: hosts ignore _meta.ui, and structuredContent is left
// out, since Claude Code hands the model structuredContent instead of the content blocks when both are there.
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { browseComponents, previewPath } from '../catalog.mjs';

export const UI_EXTENSION = 'io.modelcontextprotocol/ui';
export const UI_MIME = 'text/html;profile=mcp-app';

// Each widget: the page it is drawn from, and what it may load. Only the system widget loads anything (the typeface
// stylesheet, from Google Fonts); the rest are inline and reach nothing outside the frame.
const FONT_ORIGINS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];
export const WIDGETS = {
  'brand-color': { title: 'Brand color picker', description: 'Five or six brand color swatches, each shown as a button and as link text on light and dark, with a pick button.' },
  'tone-map': { title: 'Tone map', description: 'The tone map with the real reference sites on it: click a spot or a reference to move the tone.' },
  system: { title: 'Design system', description: 'The eight axes as sliders, the brand, references and intent weighting triangle, and a live preview of registry parts in the system tokens.', resourceDomains: FONT_ORIGINS },
  components: { title: 'Component picker', description: 'Candidate components as picture cards with a pick button and a live link each.' },
  sections: { title: 'Section map', description: 'The page with every section boxed and numbered, what each does and what will change, the proposed parts, and per section: start here, change this, skip, pick another part.' },
};
export const widgetUri = (name) => `ui://taster/${name}`;

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
let partsCache = null;
const parts = () => (partsCache ||= JSON.parse(read('./parts.json')));

// A literal that ends a script or style element cannot appear inside one: written as an escape, it reads the same.
const inScript = (text) => text.replace(/<\/(script)/gi, '<\\/$1');
const inStyle = (text) => text.replace(/<\/(style)/gi, '<\\/$1');

/** The widget page as the host gets it: the template with the shared chrome and runtime inlined. */
export function widgetHtml(name) {
  if (!WIDGETS[name]) throw new Error(`Unknown widget ${name}`);
  let html = read(`./${name}.html`)
    .replace('/*BASE_CSS*/', () => inStyle(read('./base.css')))
    .replace('/*RUNTIME*/', () => inScript(read('./runtime.js')));
  if (name === 'system') {
    const p = parts();
    html = html
      .replace('/*PARTS_CSS*/', () => inStyle(p.css))
      .replace('/*PARTS_JSON*/', () => inScript(JSON.stringify({ ids: p.ids, parts: p.parts })));
  }
  return html;
}

/** The _meta for a tool whose result a widget draws. The flat key is the spec's deprecated form, for older hosts. */
export const widgetMeta = (name) => ({ ui: { resourceUri: widgetUri(name) }, 'ui/resourceUri': widgetUri(name) });

/** Whether the connected client said it draws MCP Apps. */
export function uiOn(server) {
  const ext = server.server.getClientCapabilities()?.extensions?.[UI_EXTENSION];
  return Boolean(ext && (!Array.isArray(ext.mimeTypes) || ext.mimeTypes.includes(UI_MIME)));
}

/**
 * The result with structuredContent for the widget, when the client draws MCP Apps, or always (`always`) on the hosted
 * server: it is stateless, so a tools/call never comes after the initialize that said what the client draws. `agent` carries every text block of
 * the result, since a host may give the model only structuredContent, plus how the pick comes back.
 */
export function withWidget(server, result, data, { wait, always = false } = {}) {
  if ((!always && !uiOn(server)) || result.isError) return result;
  const text = (result.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n\n');
  const pictures = (result.content || []).some((c) => c.type === 'image') ? ' The pictures are drawn in the widget for the user; they are not in this text.' : '';
  const agent = `${text}\n\nThe user sees this as a picker in the chat.${pictures} ${wait || 'Wait for their pick: it arrives as their next message.'}`;
  return { ...result, structuredContent: { agent, ...data } };
}

/**
 * The widget resources and widget_image, the app-only tool widgets get their pictures from: component stills, the tone
 * references' first screens from the last pick_tone (in memory only), and page captures show_sections wrote (only the
 * files this process wrote, by the id it gave them).
 * @param {import('@modelcontextprotocol/sdk/server/mcp.js').McpServer} server
 * @param {{ toneStill?: (id: string) => { mimeType: string, data: string } | null, capture?: (id: string) => string | null }} options
 */
export function registerWidgets(server, { toneStill = () => null, capture = () => null } = {}) {
  for (const [name, w] of Object.entries(WIDGETS)) {
    const uri = widgetUri(name);
    server.registerResource(w.title, uri, { description: w.description, mimeType: UI_MIME }, async () => ({
      contents: [
        {
          uri,
          mimeType: UI_MIME,
          text: widgetHtml(name),
          _meta: { ui: { prefersBorder: true, ...(w.resourceDomains ? { csp: { resourceDomains: w.resourceDomains } } : {}) } },
        },
      ],
    }));
  }
  server.registerTool(
    'widget_image',
    {
      title: 'Picture for a widget',
      description: 'Called by the Taster widgets, not by the agent: a component still (kind "preview", id, theme), the first screen of a tone reference from the last pick_tone (kind "tone", id), or a page capture show_sections made (kind "capture", id).',
      inputSchema: { kind: z.enum(['preview', 'tone', 'capture']), id: z.string().max(80), theme: z.enum(['light', 'dark']).optional() },
      annotations: { readOnlyHint: true },
      _meta: { ui: { visibility: ['app'] } },
    },
    async ({ kind, id, theme = 'light' }) => {
      if (kind === 'preview') {
        const [c] = browseComponents({ ids: [id] });
        if (!c) return { isError: true, content: [{ type: 'text', text: `Unknown component ${id}` }] };
        return { content: [{ type: 'image', mimeType: 'image/jpeg', data: readFileSync(previewPath(c.id, theme)).toString('base64') }] };
      }
      if (kind === 'capture') {
        const file = capture(id);
        if (!file) return { isError: true, content: [{ type: 'text', text: `No capture ${id} in this session` }] };
        return { content: [{ type: 'image', mimeType: 'image/jpeg', data: readFileSync(file).toString('base64') }] };
      }
      const still = toneStill(id);
      if (!still) return { isError: true, content: [{ type: 'text', text: `No first screen in memory for ${id}` }] };
      return { content: [{ type: 'image', mimeType: still.mimeType, data: still.data }] };
    },
  );
}
