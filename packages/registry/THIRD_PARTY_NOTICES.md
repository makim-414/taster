# Third party notices

This registry carries code and API shapes that follow the projects below (MIT unless stated).
Components that follow them name the credit in `registry.json` (`credit` field) and in their
file header. Packages installed from npm keep their own license files and are not repeated here.
The prebuilt gallery page `stage/index.html` bundles some of those packages; their license texts
are collected next to it in `stage/THIRD_PARTY_LICENSES.txt` each time the stage is built. Third
party material elsewhere in this repository (the web app) is listed in the root
`THIRD_PARTY_NOTICES.md`.

## shadcn/ui

Source: https://github.com/shadcn-ui/ui (https://ui.shadcn.com)

Used for: the component structure and prop API of accordion, avatar, button, calendar, card,
combobox, datagrid, datepicker, dialog, dropdown, input, popover, progress, separator, toggle
(checkbox and switch) and tooltip. The styling was rewritten against the neutral tokens in
`src/tokens.css`.

```text
MIT License

Copyright (c) 2023 shadcn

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

## Radix Primitives

Source: https://github.com/radix-ui/primitives

Used for: accordion, avatar, dialog, dropdown, popover, separator and tooltip are thin styled
wrappers around the `@radix-ui/react-*` packages, which are installed from npm.

```text
MIT License

Copyright (c) 2022 WorkOS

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

## Magic UI

Source: https://github.com/magicuidesign/magicui (https://magicui.design)
License: MIT (https://github.com/magicuidesign/magicui/blob/main/LICENSE.md)

Used for: the behavior of `motion/number-ticker` and `motion/marquee`. Both were rewritten with no animation library.

```text
MIT License

Copyright (c) Magic UI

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

## motion-primitives

Source: https://github.com/ibelick/motion-primitives (https://motion-primitives.com), by ibelick (Julien Thibeaut)
License: MIT (https://github.com/ibelick/motion-primitives/blob/main/LICENCE.md)

Used for: the behavior of `motion/text-scramble`. The monospace face, wide tracking, forced capitals and hover glow were removed.

```text
MIT License

Copyright (c) 2024 ibelick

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

## cult-ui

Source: https://github.com/nolly-studio/cult-ui (https://www.cult-ui.com), Feature Carousel by Jordan Gilliam
License: MIT (https://github.com/nolly-studio/cult-ui/blob/main/LICENSE.md)

Used for: the structure of `marketing/step-showcase`, written from a description of the original rather than its code.

```text
MIT License

Copyright (c) 2023 Jordan-Gilliam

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

## Shadcn Space

Source: https://github.com/shadcnspace/shadcnspace, pricing-02 (also listed at https://21st.dev/@shadcnspace/components/pricing-02)
License: MIT (https://github.com/shadcnspace/shadcnspace/blob/main/LICENSE)

Used for: the structure of `marketing/pricing-cards`. The 21st.dev listing says "Free License (custom)" while the repository LICENSE is MIT; the repository license is the one applied here, and its notice is kept below. The Shadcn Space name and logo are not used.

```text
MIT License

Copyright (c) 2026 Shadcn Space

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

## Gooey Text Morphing

Source: https://21st.dev/@victorwelander/components/gooey-text-morphing, by Victor Welander
License: MIT, as stated on the 21st.dev listing (checked again on 2026-11-03). The listing links
no repository and no LICENSE file, so the notice below names the author from the listing. That
listing is the basis for applying MIT here; there is no further review pending.

Used for: the effect in `motion/gooey-text` (two text layers cross-blurred under an SVG
threshold filter). Changed: a filter id per instance, sizes from props, the --text token,
reduced motion support.

```text
MIT License

Copyright (c) Victor Welander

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

## glass-icon-reveal

Source: https://github.com/zanwei/glass-icon-reveal, by Zanwei Guo
License: MIT (repository LICENSE).

Used for: the WebGL2 shader and spring timeline in `motion/glass-logo-reveal`, through the 21st.dev component below.

```text
MIT License

Copyright (c) 2026 Zanwei Guo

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

## Liquid Glass Logo Reveal

Source: https://21st.dev/@shepovalovdenis/components/liquid-glass-logo-reveal, by shepovalovdenis
License: MIT, as stated on the 21st.dev listing. No repository or LICENSE file with a copyright
line was found, so the notice below names the author from the listing.

Used for: `motion/glass-logo-reveal`. Changed: the 21st.dev mark and its wrapper removed, token colors that follow a theme switch, presets renamed by what they do.

```text
MIT License

Copyright (c) shepovalovdenis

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

## Liquid Glass Navbar (Nimbus UI, Waterline)

Source: https://21st.dev/@gughigug/components/liquid-glass-navbar, by gughigug (guglielmogiannattasio.it)
License: MIT, as stated on the 21st.dev listing. No repository or LICENSE file with a copyright
line was found, so the notice below names the author from the listing.

Used for: `blocks/liquid-nav`. Changed: token text and focus colors, inherited font, 44px items, neutral default items, nav label prop.

```text
MIT License

Copyright (c) guglielmogiannattasio.it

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

## Glassmorphism Folder Cards

Source: https://21st.dev/@kedhareswer/components/glass-folder-cards, by kedhareswer
License: MIT, as stated on the 21st.dev listing. No repository or LICENSE file with a copyright
line was found, so the notice below names the author from the listing.

Used for: `blocks/glass-folder`. Changed: token ink, focus ring and danger colors, inherited font, 44px menu items, named export.

```text
MIT License

Copyright (c) kedhareswer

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

## DARK MONO (21st.dev Shader Builder, Mesh drift)

Source: https://21st.dev/@admin_5eaa986a/components/dark-mono, by thom (21st.dev account @admin_5eaa986a), generated with the 21st.dev Shader Builder
License: MIT, as stated on the 21st.dev listing. No repository or LICENSE file with a copyright
line was found, so the notice below names the author shown on the listing.

Used for: the shader in `motion/mesh-drift`. Changed: palette prop with named variations built from tokens, cursor light off by default, speed and grain props, a still frame under reduced motion.

```text
MIT License

Copyright (c) thom (21st.dev @admin_5eaa986a), generated with the 21st.dev Shader Builder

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

## Glassy Coverflow Carousel

Source: https://21st.dev/@troyjlorents-gh/components/glassy-coverflow-carousel, by Troy Lorents (21st.dev account @troyjlorents-gh)
License: MIT, as stated on the 21st.dev listing. No repository or LICENSE file with a copyright
line was found, so the notice below names the author shown on the listing.

Its coverflow geometry is adapted from "Coverflow Carousel" by Eduardo Calvo
(https://21st.dev/@educalvolpz/components/coverflow-carousel), which the listing sources from
SmoothUI (https://smoothui.dev/r/coverflow-carousel.json). SmoothUI is MIT
(https://github.com/educlopez/smoothui/blob/main/LICENSE); its notice is the second one below.

Used for: `blocks/coverflow-carousel`. Changed: registry tokens and icons instead of --color-* and lucide-react, no glow or brand header, tilt prop.

```text
MIT License

Copyright (c) Troy Lorents (21st.dev @troyjlorents-gh)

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

```text
MIT License

Copyright (c) 2024 Eduardo Calvo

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

## oyna-ui

Source: https://github.com/azabroflovski/oyna-ui, by azabroflovski (React port of OSelect published on 21st.dev)
License: MIT (repository LICENSE).

Used for: the structure of `blocks/select-menu` (trigger shows the chosen label, options with a hint column). Restyled with the registry field and popover tokens.

```text
MIT License

Copyright (c) 2026 azabroflovski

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

## beUI

Source: https://github.com/starc007/ui-components (https://beui.dev), by Saurabh Chauhan
License: MIT (repository LICENSE).

Used for: `blocks/citations` and `motion/digit-swap`, both rewritten without motion or lucide-react.

```text
MIT License

Copyright (c) 2026 Saurabh Chauhan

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

## thinking-orbs

Source: https://github.com/Jakubantalik/Libraries.dev (https://libraries.dev/orbs), by Jakub Antalik
License: MIT (package LICENSE).

Used for: `motion/thinking-orb` imports the package as a dependency; its code is not copied here. Taster adds the recipe format, token tint and token theme around it.

```text
MIT License

Copyright (c) 2026 Jakub Antalik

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

## Design references with no code taken

- `marketing/reveal-faq` follows the layout and the letter reveal of "text-reveal-faqs" by Ruixen
  (https://21st.dev/@ruixen.ui/components/text-reveal-faqs). That listing states no license, so
  the component is an independent implementation and shares no code with it.
- `motion/text-reveal` and `motion/typewriter` are common motion patterns written for this kit;
  they follow no single upstream.
- `blocks/side-folder`: a 21st.dev "Side Folder" picked by the owner. Source and license could not be traced, so only the idea (a folder on its side with sheets peeking out) was kept; shapes, colors and motion were drawn new.
- `blocks/tree-view`: a 21st.dev tree view picked by the owner (shipped without its useTree, model and CSS files). Source and license could not be traced; the state hook, keyboard model and rows were written new, following the WAI-ARIA tree pattern.
- `blocks/toggle` dashed checkbox: a 21st.dev checkbox with a dashed unchecked border. Only the dashed border idea was used.
- `blocks/session-list`, `blocks/sensitive-input`, `blocks/orbit-illustration`: 21st.dev components picked by the owner (a session list, a cfui sensitive input shipped without its CSS, an "Enrichment Orbit" card picture). Their sources and licenses could not be confirmed, so each was written new for this registry; only the idea and, for the sensitive input, the compound part names were kept.
- `blocks/spotlight-card`: "Spotlight Card" by jahed (EaseMize UI) on 21st.dev, picked by the owner. The listing says "License: unknown", so no code was taken; it was written new from `data/patterns/spotlight-border-card.md`, keeping only the idea of one light reaching neighboring cards.
- `blocks/appearance-picker`: "Theme Toggle" on 21st.dev, picked by the owner, which comes from Campsite's ThemePicker (https://github.com/campsite/campsite). Campsite is CC BY-NC 4.0, so no code or SVG was taken; it was written new from `data/patterns/appearance-picker.md`
- `blocks/curved-stream-hero`, `blocks/banner-hero`, `motion/wireframe-form`, `motion/light-beams`: "Tilted Grid Hero" by ruixen.ui, "Responsive Hero Banner" by sensewood8, "Wireframe Forms" by mengto and the background of "PremiumHero" on 21st.dev, picked by the owner. Their licenses could not be confirmed, so these were written new from the previews and from the idea; no code was taken
- `scene/noise-orb`, `motion/lamp-glow`, `blocks/password-field`, `marketing/index-testimonial`, `scene/ridge-terrain`, `blocks/location-expand`, `marketing/topo-hero`, `motion/band-shader`: "AnomalousMatterHero" by dhileepkumargm, "Lamp" by manuarora700 (Aceternity), "Password Input" by uilayout.contact (UI Layouts), "Design Testimonial" by jatin-yadav05, "Mountain Scene" by dhileepkumargm, "Expand Map" by jatin-yadav05, "Halide Topo Hero" by shivendra9795kumar and "Shader Animation" by designali-in on 21st.dev, bookmarked by the owner on 2026-11-11. Their licenses could not be confirmed, so these were written new from the previews; no code was taken. Motion libraries and three.js became CSS, a 2D canvas or raw WebGL, and every color became a token.
- `blocks/mini-bars`, `blocks/activity-card`, `blocks/benchmark-card`, `blocks/linked-stat`, `blocks/gauge`, `blocks/widget-grid`, `blocks/contribution-heatmap`, `chat/plan-steps`, `blocks/roadmap-timeline`, `blocks/setup-checklist`: "Mini Chart" by jatin-yadav05, "Stats Card" and "Performance Benchmark Card" by kavikatiyar, "Stats cards with links" by ephraimduncan, "Gauge" by designali-in, "Draggable Widget Grid" by carolinaraulino, "Contribution 3D Heatmap" by kedhareswer, "AI Planning" by arunjdass, "Product Timeline" by hyperiux and "Onboard Card" by amanshakya307 on 21st.dev, bookmarked by the owner. Their licenses could not be confirmed, so these were written new from the idea each listing names and from the matching pattern in `data/patterns/`; no code was fetched or taken. Motion libraries became transforms and transitions on the duration tokens, every color became a token, and the gradients, glows and colored status pills of the listings were left out.
- `blocks/sign-in-card`, `blocks/scrub-stat`, `blocks/quick-toggles`, `commerce/scratch-reveal`, `marketing/integration-wheel`, `marketing/quote-orbit`, `blocks/dock-nav`, `content/hover-preview-list`, `blocks/log-stream`, `marketing/code-steps`: "Sign In Form" by ruixen.ui (license unknown) and "Auth Form" by deltacomponents (no license stated), "Market Card", "Peak Chart", "Quick Panel", "Scratch Card", "Tool Wheel" and "Quote Orbit" by louisstudios, "Dock Nav" by soralabs, "Interactive List Preview" by hyperiux, "Data Stream" by educalvolpz (no license stated) and "Dev Tool Landing Page" by mokshithgujjeti on 21st.dev, bookmarked by the owner. The listings marked MIT state the license on 21st.dev but link no source repository to trace it to, and the others state none, so all ten were written new from each listing's public page and the matching pattern in `data/patterns/`; no code was fetched or taken. Motion libraries became transforms, one CSS keyframe or a 2D canvas, every color became a token, and the glows, glass, colored status dots and brand icons of the listings were left out.
- `media/story-viewer`, `media/squeeze-gallery`, `media/frame-grid`, `blocks/star-toggle`, `blocks/share-breakdown`, `blocks/availability-card`, `marketing/tabbed-showcase`, `marketing/metric-feature`, `marketing/mega-menu`: "story-viewer" by osiris-balonga (license unknown), "Squeeze Carousel" by yura, "Dynamic Frame Layout" by oeneco, "Star Button" by muhammad-binsalman (license unknown), "Stats Card" and "Freelancer Stats Card" by ravikatiyar162 (license unknown), "Bento Card" by 0xUrvish, "Bold Stats" by uilayout.contact (UI Layouts) and "Mega Menu" by ln-dev7 (license unknown) on 21st.dev, bookmarked by the owner. The listings marked MIT state the license on 21st.dev but link no source repository to trace it to, and the others state none, so all nine were written new from each listing's public page and the matching pattern in `data/patterns/`; no code was fetched or taken. Motion libraries became transforms, one CSS keyframe or a grid track transition, every color became a token, and the yellow star, the colored change pills, the icon tiles, the autoplay and the looping videos of the listings were left out.
