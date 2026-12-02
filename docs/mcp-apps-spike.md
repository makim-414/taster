# MCP Apps spike: what renders where

Date: 2026-11-30. Question: can a Taster tool show a picker in the chat (a widget the user clicks) instead of asking
the user to describe colors and moods in text, and can the click reach the agent?

MCP Apps is the MCP extension `io.modelcontextprotocol/ui`, spec version 2026-01-26. A tool names a `ui://` resource in
`_meta.ui.resourceUri`; the resource is HTML with the MIME type `text/html;profile=mcp-app`; the host draws it in a
sandboxed iframe and talks to it over postMessage JSON-RPC (`ui/initialize`, `ui/notifications/tool-result`,
`tools/call`, `ui/message`, `ui/update-model-context`). The official SDK is `@modelcontextprotocol/ext-apps` (2.x
needs the v2 split MCP SDK packages; Taster's engine is on `@modelcontextprotocol/sdk` 1.32), so Taster's widgets
speak the postMessage protocol directly, as the spec allows, with no SDK in the frame and no CDN script.

The probe is [`packages/engine/scripts/mcp-apps-spike.mjs`](../packages/engine/scripts/mcp-apps-spike.mjs): one tool,
`spike_pick_color`, whose widget shows three swatches and a pick button. A pick sends the choice three ways at once
(an app-only `spike_record_pick` tool call to the server, `ui/update-model-context`, and `ui/message`), and the server
logs every step, starting with the capabilities the client sent at `initialize`.

## Results

| Host | Advertises MCP Apps at initialize | Draws the widget | A click reaches the agent | How it was checked |
| --- | --- | --- | --- | --- |
| Claude desktop app, Code tab (Claude Code 2.1.330 bundled in the app) | Yes | Yes, by the app's own host code (see below); a screenshot from the owner is still to come | Through `ui/message` (a user turn in the chat) and `ui/update-model-context` (read with `read_widget_context`) | Engine log, app bundle, headless run of the same engine |
| Claude Code CLI 2.1.331 in a terminal | No | No (text client) | No | Engine log |
| Reference host (`packages/engine/scripts/apps-host.mjs`, the spec's host side in Playwright) | Yes | Yes | Yes: server tool call, model context and chat message all arrive | Screenshots below, logs |
| Claude.ai and Claude Desktop chat | Documented as MCP Apps hosts | Not run here: they reach local servers only through a hosted connector or the desktop config file, and changing either restarts or reconfigures the owner's app | Documented | [Client support](https://modelcontextprotocol.io/extensions/apps/overview) |

### Claude desktop app, Code tab

- Every Claude Code process the desktop app starts for a Code tab session carries `CLAUDE_CODE_MCP_APPS_HOST=1`
  (read from the running processes' environment). With it, the engine adds
  `extensions: { "io.modelcontextprotocol/ui": { mimeTypes: ["text/html;profile=mcp-app"] } }` to the client
  capabilities. The probe server logged exactly that when the bundled engine connected to it with the same
  environment; the terminal CLI without the flag sends no `extensions`.
- The app's interface bundle ships the ext-apps `AppBridge` (the host half of the protocol: `ui/initialize`,
  `ui/message`, `ui/update-model-context`, `ui/notifications/sandbox-resource-ready`), and its `read_widget_context`
  tool is enabled only for Code tab sessions: it returns what a widget last shared through `ui/update-model-context`,
  as of the user's last message.
- Claude's `ui/message` takes `content` as an array of content blocks; a single block object is refused. The probe and
  every Taster widget send an array.
- What the model reads: when a tool result carries `structuredContent`, the engine hands the model that object as a
  JSON string and drops the `content` blocks, images included (a headless run of the bundled engine with
  `--output-format stream-json` shows the `tool_result` as the swatch JSON only). So Taster adds `structuredContent`
  only when the client advertises MCP Apps, and puts an `agent` note in it that says what the content said and what to
  do next. A client without MCP Apps gets exactly the answer it got before.

Still open: a screenshot of the widget inside the Code tab. This session cannot capture the Claude app window
(computer use does not grant the app that hosts it, and the shell has no screen recording permission), and a second
session to call the tool could not be started from here. The owner can confirm in one step: in a Code tab session in
`/Users/makim/projects/disegno` (the probe is registered there at local scope as `taster-apps-spike`), ask for
`spike_pick_color`, look for the three swatches under the call, pick one, and the chat gets a "Brand color: ..." user
message. Remove the probe after with `claude mcp remove taster-apps-spike -s local`.

### Reference host

Light, before and after a pick (the status line reads "server, context, chat": all three paths answered):

![Swatch widget, light, before](mcp-apps/spike-host-light-before.png)
![Swatch widget, light, picked](mcp-apps/spike-host-light-picked.png)

Dark, after a pick:

![Swatch widget, dark, picked](mcp-apps/spike-host-dark-picked.png)

Server log of that run, trimmed:

```text
initialize  capabilities.extensions["io.modelcontextprotocol/ui"].mimeTypes = ["text/html;profile=mcp-app"]
resources/read  ui://taster-spike/swatches
tools/call spike_pick_color
tools/call spike_record_pick  widget-initialized:taster-apps-host
tools/call spike_record_pick  #1B3FA8 Navy
```

## The widgets this led to

Drawn by the reference host (`node packages/engine/scripts/check-mcp-apps.mjs --shots`), which CI runs on every pull
request: each widget in light and dark at 760 and 390 wide, clicked through, and its pick read back from the messages
the host received.

| Tool | Widget | What a pick sends |
| --- | --- | --- |
| `pick_brand_color` (new) | five or six swatches, each as a button and as link text on light and dark | `Brand color: #002a7d (Deep, ...)` |
| `pick_tone` | the tone map, every reference a dot, the nearest numbered with their first screens | `Tone: move the spot to x 0.8, y 0.8 ...` or `Tone: the closest reference is ...` |
| `design_system`, `tune_system` | the eight axes as sliders, the weighting triangle, registry parts redrawn live in the tokens (only once the typeface has drawn) | `Design system: call tune_system with axes {...} and weights {...}` |
| `browse_components` | picture cards with a pick button and a live link each | `Component pick: 1, marketing/pricing-cards ...` |
| `show_sections` (new) | the page with every section boxed and numbered, the current one marked, a card per section with start here, change this, skip, pick another part | `Sections: start here with 2. ...`, `Sections: change 1. Header: ...` |

Where a host draws no widget (the Code tab, until its render is confirmed), `show_sections` and `compare_section`
write the same thing as a PNG the agent sends before asking:

![Annotated sections, swap route](mcp-apps/sections-annotated.png)
![One section before and after](mcp-apps/compare-section.png)

![Brand color, light](mcp-apps/brand-color-light.png)
![Tone map, light](mcp-apps/tone-map-light.png)
![Design system, dark](mcp-apps/system-dark.png)
![Design system before the typeface is settled](mcp-apps/system-gate.png)
![Components, light](mcp-apps/components-light.png)
![Section map, light](mcp-apps/sections-light.png)

## Decisions for the Taster widgets

1. Every widget tool keeps its current text and image answer. `_meta.ui.resourceUri` is always on the tool (hosts
   without MCP Apps ignore it); `structuredContent` is added only for a client that advertises the extension. The
   hosted server is the exception: it is stateless (a fresh server per request), so no tool call can know what the
   client said at initialize, and it always adds `structuredContent`, with the text kept in `content` and in `agent`.
2. The pick is sent with `ui/message` (the agent sees it as the user's next message and acts on it) and mirrored with
   `ui/update-model-context`. Server tool calls from a widget are used only for live preview data and pictures, never
   as the only way a choice gets back, and a widget that cannot reach the server still lets the user pick.
3. Pictures do not go in `structuredContent` (the model would read them as base64 text). A widget asks for them with
   an app-only tool (`widget_image`, `_meta.ui.visibility: ["app"]`), and shows the link when that call is refused.
   The system widget's live preview data comes the same way (`system_preview`); its parts are a static snapshot of
   registry markup (`packages/engine/apps/parts.json`, rebuilt by `build-parts.mjs`) inside the widget page.
4. Every widget is plain HTML, CSS and script inline, no external origin, so the default sandbox CSP holds. The one
   exception is the system widget, which may load the settled typeface from Google Fonts (declared in its
   `_meta.ui.csp.resourceDomains`); a face that does not draw keeps the preview hidden, never shown in a fallback.
