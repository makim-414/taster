# Registry

Portable React and TypeScript components with neutral design tokens. There is no component package
to install and no other CLI to set up: `add` copies the files a component needs into your app. The
components are styled with Tailwind classes that `tailwind-preset.cjs` maps to the tokens, so your app
needs Tailwind CSS (v3 or v4) with that preset ([Tailwind](#tailwind)).

181 components, one of them the keyboard hook `blocks/use-hotkeys`, MIT licensed. Every entry is listed in
`registry.json` with its file, category, npm dependencies and credit.

## Add a component to your app

The npm package is not published yet, so the CLI runs from a clone of this repository. Clone it once, then run the
command from your app folder:

```bash
git clone https://github.com/makim-414/taster.git /path/to/taster   # once
npm ci --prefix /path/to/taster/packages/engine                              # once
node /path/to/taster/packages/engine/cli.mjs add blocks/button blocks/dialog --dir src/components/taster
node /path/to/taster/packages/engine/cli.mjs add --list
```

It follows every relative import (helpers such as `_cn.ts` and `_url.ts`, other components, icons), adds
`tokens.css`, `tailwind-preset.cjs` and `THIRD_PARTY_NOTICES.md`, puts Taster's own MIT license next to them as
`TASTER_LICENSE.txt`, prints the npm packages to install, and leaves any file you changed alone unless you pass
`--overwrite`. `--dir` is relative to the folder you run it in. To read the component files from the hosted copy
instead of the clone, add `--from <site>` with the address of a hosted copy of the site (the same files, served at `/r/<id>.json`;
`/r/index.json` lists the ids); the command itself still runs from the clone. The npm package will replace the clone
once it is published (`RELEASING.md`).

## Tailwind

Import `tokens.css` once at your app root, then give Tailwind the preset. A config at the app root, named
`.cjs` so `require` works in an app whose `package.json` says `"type": "module"`:

```js
// tailwind.config.cjs
module.exports = {
  presets: [require('./src/components/taster/tailwind-preset.cjs')],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
};
```

Tailwind v3 reads it as is. Tailwind v4 reads it through `@config`, at the top of the stylesheet in
`src/` that loads Tailwind (for example `src/index.css`):

```css
@import "tailwindcss";
@config "../tailwind.config.cjs";
```

Without the preset the build still passes and the components show up unstyled. `tokens.css` defines
`--bg`, `--text`, `--border`, `--accent` and more on `:root`, so a stylesheet of your app that defines
the same names and loads after it wins and the components take its colors. The starter CSS of a new
Vite app does exactly that: remove those variables from it or rename them.

## An app with its own theme

When the app already has a Tailwind theme (a v4 `@theme` block in its CSS, or colors in a v3 `tailwind.config`),
`add` does not copy `tokens.css` or the preset: both define names such an app usually has already (`--accent`,
`--border`, `--radius`, `rounded-lg`, `ease-out`), and loading them would change how the app looks. It fits the copy
instead and prints what it did:

- A Taster token class becomes the app's own class where a token plays the same part: `bg-accent` becomes
  `bg-brand` when the app has `--color-brand` (an app's `accent` is often a highlight, Taster's is the brand's solid
  color), `text-text-muted` becomes `text-ink-muted`, `border-border` becomes `border-line`. Text on the brand color
  with no token of its own goes to the app color with the best contrast on it.
- Sizes and weights go to the Tailwind class of the same value, which is the app's scale wherever it set one:
  `text-h2` becomes `text-2xl`, `text-body` becomes `text-sm`, `font-med` becomes `font-medium`.
- Everything else moves under a `tst-` prefix (`text-tst-caption`, `duration-[var(--tst-dur-press)]`, the `tst-desk:`
  variant), and every custom property the components read is renamed `--tst-*`. One generated `taster.css` in
  `--dir` defines them: pointing at the app's tokens where they map, Taster's values (light or dark, after the app's
  page color) where they do not. It defines no name of the app.

The last lines say where `taster.css` goes: for Tailwind v4 one `@import` right after `@import "tailwindcss";`; for v3
the generated `taster-tailwind.cjs` (only `tst-` names, added with `extend`) in `presets`, and `taster.css` imported
once. `--tokens taster` copies the token files and the preset as before; `--tokens host` fits even an app whose theme
has no colors. Run `add` again after the app's theme changes: `taster.css` is the same file for the same theme, so
a second `add` keeps the first one unless it differs.

### Icons

When the app has its own icon set (`lucide-react` or `@heroicons/react` imported in its code, or a local `icons.tsx`),
`add` writes `icons/index.tsx` as an adapter to it, in either case above. `Icon` draws the app's own glyph for every
Taster icon name it can match and Taster's glyph for the rest, and `ICON_STROKE`, the stroke the app's icons use (read
from its code), is what every icon drawn inline in the copied files now reads. So the page keeps one set at one stroke
weight (rule ICO-03). To switch sets, edit `HOST` and `ICON_STROKE` in that one file.

## Copy a component by hand

1. Tokens first. Components read CSS variables only, so nothing renders correctly without them.
   - Copy `src/tokens.css` and import it once at your app root.
   - Copy `src/tailwind-preset.cjs` and add it to your Tailwind config:
     `presets: [require('./tailwind-preset.cjs')]`, with the path from the config to the file (Tailwind
     v4 reads the config through `@config`, see [Tailwind](#tailwind)). It maps classes such as
     `bg-bg-elev`, `text-text-muted`, `border-border-soft` and `text-label` to the variables.
   - Optional: `src/themes/light.css` (activate with `<html data-theme="light">`) and
     `src/base.css` (only needed for Calendar and DatePicker, import it after
     `react-day-picker/style.css`).
2. Copy the shared helper `src/blocks/_cn.ts` (a tiny className joiner).
3. Copy the component file, for example `src/blocks/button.tsx`. If its header has an
   `Upstream license:` line, keep that line: it is the copyright notice the upstream MIT license
   asks you to carry. The full texts are in `THIRD_PARTY_NOTICES.md`. Keep Taster's own notice
   (the root `LICENSE`) with the copied files too.
4. Install the npm packages listed in that component's `deps` in `registry.json`.
   An entry in `deps` that looks like `blocks/use-hotkeys` is another registry component,
   copy it too.
5. Copy every file the component imports by a relative path. `blocks/coverflow-carousel`,
   `blocks/sensitive-input`, `blocks/password-field`, `blocks/session-list` and `marketing/workflow-section` also need
   `src/icons/index.tsx`. Every component that takes a URL in a prop also needs `src/blocks/_url.ts`
   (see below).
6. The components that move read `prefers-reduced-motion` through `src/motion/_motion.ts` (reduced
   motion, in-view and keyframe helpers, no dependency) and hold still under it, so they need that
   file too: everything under `motion/`, `marketing/pricing-cards`, `marketing/reveal-faq`,
   `marketing/step-showcase`, `marketing/workflow-section` (its particle orb stops),
   `blocks/appearance-picker`, `blocks/banner-hero`, `blocks/citations`,
   `blocks/curved-stream-hero`, `blocks/location-expand`, `blocks/spotlight-card`, `content/prose`, `content/article` (which
   also needs `content/prose`), `media/snap-carousel`, `marketing/index-testimonial`, `marketing/topo-hero`, `chat/tool-call`,
   `chat/agent-status`, `chat/plan-steps`, `blocks/mini-bars`, `blocks/activity-card` (through
   `blocks/mini-bars`), `blocks/scrub-stat`, `blocks/dock-nav`, `blocks/log-stream`, `commerce/scratch-reveal`,
   `marketing/integration-wheel`, `marketing/quote-orbit`, `content/hover-preview-list`, `media/story-viewer`,
   `media/squeeze-gallery`, `media/frame-grid`, `blocks/star-toggle`, `marketing/tabbed-showcase`,
   `marketing/mega-menu`, `scene/point-globe`, `scene/noise-orb` and `scene/ridge-terrain`. `blocks/skeleton` pulses only under `motion-safe`.
7. The page section, content, media, commerce, chat and scene components (`marketing/*`,
   `content/*`, `media/*`, `commerce/*`, `chat/*`, `scene/*`) have no npm dependency and draw their
   own small line glyphs inline. `marketing/photo-hero`, `media/before-after` and
   `media/gallery-lightbox` read `--on-scrim`, `--on-scrim-muted` and `--on-scrim-ink` from
   `tokens.css`.
8. Items in lists that can mix languages (feature rows, FAQ, products, cart lines, carousel items,
   chat messages, case studies) take a `lang` field. Set `lang="ko"` on Korean items so the Korean
   type rules in `tokens.css` (13px floor, words kept whole) apply to them.

Example for a button and a dialog:

```bash
cp src/tokens.css src/tailwind-preset.cjs your-app/src/
cp src/blocks/_cn.ts src/blocks/button.tsx src/blocks/dialog.tsx your-app/src/blocks/
npm i @radix-ui/react-dialog
```

## Links, markup and names

- Every component that takes a URL in a prop (a link, a form action, a video address) passes it
  through `safeHref` in `src/blocks/_url.ts`. Relative paths, `#fragments`, `?queries` and absolute
  `http:`, `https:` and `mailto:` URLs pass; anything else (`javascript:`, `data:`, an unknown
  scheme) is dropped and the component draws its plain element instead of a link. Add a scheme to
  `SCHEMES` there if your links need one, such as `tel`.
- `content/prose` writes its `html` prop into the page as is. Give it only markup you trust, and put
  anything a user or another site wrote through a sanitizer such as DOMPurify first; text you do not
  need as HTML goes in as children.
- `BarChart` (`blocks/bar`), `Sparkline` (`blocks/spark`) and `Progress` need a name: `label`,
  `aria-label` or `aria-labelledby`. `PopoverContent` (`blocks/popover`) needs `aria-label` or
  `aria-labelledby`. Without one, TypeScript reports an error.

## Theming

Override `--brand` (and the `--chart-*` ramp if you want colored data) in your own stylesheet.
The alias layer (`--bg`, `--text`, `--accent`, ...) follows. Semantic colors for success,
warning and danger stay on the small status dot or icon only.

## Develop

```bash
npm ci
npm run typecheck     # tsc, must exit 0
npm run build-demo    # writes demo/dist/index.html (one self contained file)
npm run test-render   # builds the demo, then the headless render gate, prints RENDER OK
node test-a11y.mjs    # keyboard focus, accessible names and reduced motion, prints A11Y OK
node test-injection.mjs  # no component runs what its props hold
```

The demo page renders every registry entry in a `data-registry-id` wrapper. The render test
fails on any page error, any console error, or any registry id without a rendered element. From the
repository root, `node scripts/gates.mjs browser` runs these with the rest of CI's browser job.

### Bringing in a component from elsewhere

Do not install it; redraw it with the tokens. Record each one in a three column table (component, source and author, what we changed) and in `THIRD_PARTY_NOTICES.md` with its own license, checked per component. Replace motion libraries with CSS keyframes, make every control 44px on touch screens, never color a remove action red by default, keep only the structure of a tinted pill (not the tint), and leave out borders with a light running around them (COL-07, BG-01).

## License

MIT, the root `LICENSE` (`add` copies it as `TASTER_LICENSE.txt`). Components that follow other
projects name the credit in `registry.json` and in their file header, and `THIRD_PARTY_NOTICES.md`
has the full license texts. The npm packages bundled into `stage/index.html` are listed with their
licenses in `stage/THIRD_PARTY_LICENSES.txt`.

## Stage and previews

`stage/index.html` is the demo page as one file; `?only=<id>` shows one component and `?look=<json>` sets its theme and
tokens. `previews/` holds a still of each component, light and dark. The gallery on the web and the MCP tools
`browse_components` and `preview_component` use both. After changing a component or its demo, run
`npm run build-stage`; `scripts/validate.mjs` fails until you do.
