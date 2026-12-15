# Third party notices

Taster is MIT licensed (see `LICENSE`). This file lists what the repository carries from other people and
where each notice lives. npm packages installed as dependencies of the engine, the web app and the registry
keep their own license files in `node_modules` and are not repeated here.

| What | Where | Notices |
|---|---|---|
| Code and API shapes the component registry follows (shadcn/ui, Radix, Magic UI, motion-primitives, cult-ui, beUI, 21st.dev listings and others), and the design references no code was taken from | `packages/registry/src/` | [`packages/registry/THIRD_PARTY_NOTICES.md`](packages/registry/THIRD_PARTY_NOTICES.md) |
| npm packages bundled into the prebuilt gallery page | `packages/registry/stage/index.html` | [`packages/registry/stage/THIRD_PARTY_LICENSES.txt`](packages/registry/stage/THIRD_PARTY_LICENSES.txt), written by `packages/registry/demo/build.mjs` on every stage build |
| The home page's before/after slider | `apps/web/app/compare-reveal.tsx`, `apps/web/app/compare-spring.ts` | Motiq, below |
| The /demo agents' cursor arrow, cursor curves and bezier solver | `apps/web/app/demo/stageshow.ts` | Stageshow, below |
| Noto Sans KR, latin slice | `apps/web/app/fonts/` | SIL Open Font License 1.1, [`apps/web/app/fonts/OFL.txt`](apps/web/app/fonts/OFL.txt) |
| The home page comparison pictures | `apps/web/public/compare/` | Taster's own example, below |
| The Metricly example's dashboard charts and motion | `examples/metricly/after.html` | Finance Bento, below |
| Newsreader and IBM Plex Sans, latin subsets | `examples/metricly/fonts/` | SIL Open Font License 1.1, [`examples/metricly/fonts/OFL-Newsreader.txt`](examples/metricly/fonts/OFL-Newsreader.txt) and [`examples/metricly/fonts/OFL-IBM-Plex-Sans.txt`](examples/metricly/fonts/OFL-IBM-Plex-Sans.txt) |
| The README's Before and After pictures | `.github/assets/metricly-before.jpg`, `.github/assets/metricly-after.jpg` | Taster's own example, below |
| Code of conduct | `.github/CODE_OF_CONDUCT.md` | Adapted from the Contributor Covenant 2.1, credited in the file |

## Motiq

Source: Compare Reveal by Mahammad Rustamov (https://motiq.dev/components/compare-reveal), from
https://github.com/RMahammad/motiq, picked from 21st.dev.
License: MIT (https://github.com/RMahammad/motiq/blob/main/LICENSE).

Used for: the before/after slider on the home page, `apps/web/app/compare-reveal.tsx`, with its spring and intro
sweep in `apps/web/app/compare-spring.ts`. Kept: the spring constants, clamp, lerp and the cubic ease, the spring that
follows the pointer, the one-time intro sweep, keyboard control and double-click to centre. Changed: plain CSS
on the registry tokens, no glow, no blurred glass chips, no all-caps labels, and the animation loop stops while
the divider is at rest.

```text
MIT License

Copyright (c) 2026 Mahammad Rustamov

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Stageshow

Source: Stageshow by Benji Taylor, from https://github.com/benjitaylor/skills (folder `stageshow/`, files
`kit/ease.ts` and `kit/cursor.tsx`).
License: MIT (https://github.com/benjitaylor/skills/blob/main/stageshow/LICENSE).

Used for: the /demo page's agents, `apps/web/app/demo/stageshow.ts`. Kept: the named cursor curves (house, enter,
trip, camera), the cubic-bezier solver (Newton with a bisection fallback) and the solid rounded arrowhead path with
its tip. Changed: only those pieces, as a module with no DOM, and the arrow drawn in the demo's own SVG in the theme's
colors. The swarm, the timeline and the measuring are written for Taster. Nothing from Stageshow's `kit/brands/` or
`assets/` (app icons, brand marks, photographs), which its MIT license does not cover, is used.

```text
MIT License

Copyright (c) 2026 Benji Taylor

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Finance Bento

Source: Finance Bento by vasnev.art (Roman Vasnev), https://21st.dev/@romanvasnev/components/finance-bento, listed on
21st.dev under the MIT License.
License: MIT.

Used for: the overview dashboard in `examples/metricly/after.html`, credited again in an HTML comment above the panel.
Kept: the way the charts are drawn in plain DOM and SVG (a stacked stream, a mirrored waveform, a sparkline, rows of
ticks, smoothed paths) and the staggered entrance motion with its easing. Changed: ported from a React component to plain
SVG, CSS and script, mapped to the example's own numbers, and restyled to the rules: no gradient cards, glow, glass,
dot matrix number, uppercase captions or Geist faces, white cells on hairlines, grey data tones and the brand color
only as small points. No photo or avatar from the listing is used.

```text
MIT License

Copyright (c) Roman Vasnev (vasnev.art)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## The home page comparison pictures

`apps/web/public/compare/before.jpg`, `after.jpg` and their 780px wide copies are renders of Taster's own example,
`examples/rebuild/before.html` and `examples/rebuild/after.html`, made by `apps/web/scripts/compare/render.mjs`.
Acme Ledger, the product on them, is made up: the pictures show no real site and no third party name, logo or
trademark. They are part of this repository and covered by its MIT license. The emoji in `before.jpg` are drawn
with Noto Color Emoji (SIL Open Font License 1.1), loaded only while rendering; the font is not part of this
repository.

## The Metricly pictures

`.github/assets/metricly-before.jpg` and `metricly-after.jpg` are the first screens, 1440 wide, of
`examples/metricly/before.html` (with Taster's outlines) and `examples/metricly/after.html`. Metricly is made up: the
pictures show no real site and no third party name, logo or trademark. The before page was written by a Claude Code
session from a one-line prompt (`examples/metricly/README.md`); both pages and the pictures are part of this
repository and covered by its MIT license.
