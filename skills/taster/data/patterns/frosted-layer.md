---
id: frosted-layer
name: Frosted see-through layer
category: theme-tokens
uses: [set-the-visual-foundation]
surfaces: [app, landing, dashboard, commerce]
replaces: [CMP-05]
components: []
inspiration: [https://developer.mozilla.org/en-US/docs/Web/CSS/backdrop-filter]
status: stable
---

## When to use

When one layer floats over content that moves or changes under it, and the person should still sense what is behind: a bar that stays put while the page scrolls under it, a caption or control strip over a video or photo, a toolbar over a map or a canvas, a sheet over a live list. The frost keeps the text on the layer readable and keeps the place under it visible, so the person never loses where they are.

Do not use it on a block that sits in the page flow over a flat background. Nothing moves behind it, so the blur has no job, costs paint on every frame and reads as decoration (CMP-05). Use an opaque surface there.

One frosted layer per view is the norm. Two can meet (a sticky header and an open sheet), but a page of frosted cards is the slop version.

## Anatomy

- Layer: a translucent fill of the surface tone, about 60 to 75% opaque, over `backdrop-filter: blur()` with a light `saturate()` so the colors behind stay alive instead of turning grey.
- Blur: 12 to 20px for bars and captions, up to 24px for sheets over busy media. Under 8px the content behind still reads as text and fights the layer; over 32px it turns to fog and the effect is lost.
- Edge: a 1px hairline in `--border` on the side that meets the content, so the layer has an edge when the content behind is the same tone.
- Ink: picked by the layer, not by the page. Milk frost takes `--ink-on-light`, smoked frost takes `--ink-on-dark`. The page text color flips with the theme and the frost may not.
- Fallback: an opaque fill when the browser has no `backdrop-filter` and when the person asks for reduced transparency.

## Do

- Put the frost only where a layer overlaps moving or changing content, and check it with the content actually moving (scroll, play the video, pan the map).
- Check contrast against the worst thing that can pass behind it: a white photo under smoked frost, a black block under milk frost. If text drops below 4.5:1, raise the fill opacity before raising the blur.
- Keep the layer small: a bar, a caption, a sheet. The larger the frosted area, the more it costs to paint.
- Give the opaque fallback the same tone, so the layout and the ink do not change when the frost is off.
- Pair a frosted bar with content that runs under it from the top of the page, otherwise there is never anything to see through.

## Don't

- Don't frost cards, sections, pricing tiles or form panels that sit in the page flow.
- Don't stack a frosted layer on another frosted layer. The second blur samples the first and turns to mud.
- Don't add a glow border, a gradient edge or a colored shadow to make the glass look like glass. The see-through is the effect.
- Don't animate the blur radius. Fade the layer in with `opacity` instead.
- Don't set text in a light weight or a small size on frost. Detail behind the layer eats thin strokes first.

## Swap recipe

Slop version (fixes CMP-05):

```css
.card, .pricing-tile, .feature, .form-panel {
  background: rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(40px);
  border: 1px solid rgba(255, 255, 255, 0.2);
  box-shadow: 0 0 40px rgba(120, 80, 255, 0.35);
}
```

Fixed version: the cards go opaque, and the one layer that floats over moving content gets the frost.

```css
.card { background: var(--card); border: 1px solid var(--border); }

.frost {
  --frost-blur: 16px;
  --frost-fill: oklch(0.985 0 0 / 70%);   /* milk frost */
  background: var(--frost-fill);
  color: var(--ink-on-light);
  border-bottom: 1px solid var(--border);
}
.frost[data-tone="dark"] {
  --frost-fill: oklch(0.205 0 0 / 65%);   /* smoked frost */
  color: var(--ink-on-dark);
}

@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)) {
  .frost {
    -webkit-backdrop-filter: blur(var(--frost-blur)) saturate(1.4);
    backdrop-filter: blur(var(--frost-blur)) saturate(1.4);
  }
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .frost { --frost-fill: oklch(0.985 0 0); }
  .frost[data-tone="dark"] { --frost-fill: oklch(0.205 0 0); }
}
@media (prefers-reduced-transparency: reduce) {
  .frost { --frost-fill: oklch(0.985 0 0); backdrop-filter: none; -webkit-backdrop-filter: none; }
  .frost[data-tone="dark"] { --frost-fill: oklch(0.205 0 0); }
}
```

```html
<header class="frost" style="position: sticky; top: 0">...</header>

<figure style="position: relative">
  <video src="clip.mp4" autoplay muted loop playsinline></video>
  <figcaption class="frost" data-tone="dark" style="position: absolute; inset: auto 0 0 0">
    Caption and controls stay readable while the clip plays behind them.
  </figcaption>
</figure>
```

The fill values are the two tones `--ink-on-dark` and `--ink-on-light` already name, so milk frost and smoked frost keep the same ink in every theme.

## Tokens

- Ink: `--ink-on-light` on milk frost, `--ink-on-dark` on smoked frost.
- Edge: `--border`. Radius: `--r-xl` for a floating sheet or caption card, none for a full-width bar.
- Space: bar padding `--sp-3` to `--sp-4`, caption padding `--sp-4`.
- Motion: fade in with `--dur-dropdown` and `--ease-out` on `opacity`; the blur radius stays fixed.
- Related: `--scrim` for a dark backdrop behind a dialog, where the page behind should recede rather than show through (see [dialog](dialog.md)).
