---
id: hero-effect-catalogue
name: Hero effect catalogue
category: hero
uses: [introduce-the-product, set-the-mood]
surfaces: [landing]
replaces: [BG-01, MOT-01]
components: [motion/light-beams, motion/lamp-glow, motion/band-shader, motion/point-field, motion/mesh-drift, scene/noise-orb, scene/ridge-terrain, scene/point-globe, motion/wireframe-form, marketing/topo-hero, blocks/curved-stream-hero, marketing/photo-hero, blocks/banner-hero, marketing/product-hero, motion/text-reveal, motion/text-scramble, motion/gooey-text, motion/typewriter, motion/scroll-enter, motion/marquee, motion/dot-morph, motion/circuit-trace, scene/halo-ring, media/card-fan, media/squeeze-carousel, media/scroll-gallery, marketing/phone-scroll-hero, marketing/marquee-hero]
inspiration: [https://21st.dev/@ruixen.ui/components/tilted-grid-hero, https://21st.dev/@ruixen.ui/components/phone-scroll-hero, https://21st.dev/@harshjadhavconnect/components/scroll-choreography, https://21st.dev/@mengto/components/wireframe-forms, https://21st.dev/@harshjadhavconnect/components/liquid-glass-carousel, https://21st.dev/@aayush-duhan/components/card-fan-carousel, https://21st.dev/@soralabs/components/scroll-gallery, https://21st.dev/@harshjadhavconnect/components/circuit-board, https://21st.dev/@hyperiux/components/dotted-grid, https://21st.dev/@vgpu/components/nextjs-flare, https://21st.dev/@ravikatiyar162/components/modern-hero-section, https://21st.dev/@felipemenezes098/components/hero-04, https://21st.dev/@ravikatiyar162/components/hero-3, https://21st.dev/@kedhareswer/components/halo-ring-hero, https://21st.dev/@yura/components/carousel-squeeze]
status: draft
---

## When to use

Use it when a landing hero is being chosen, built or rebuilt and the system's `motion` axis is `standard` or above.
A hero made only of a photo, a title and a button is the generated default: it says nothing about the brand that the
copy does not already say. The effect is what makes the first screen look like this product and no other, so it is
picked first, by kind, before the headline is placed.

The catalogue sorts the registry's effect parts into seven kinds. Show the person three hero drafts whose effect
kinds differ (for example light, 3D and a moving photo), let them pick by eye (the skill's choose step),
then tune the strength. Three drafts that only move the headline around the same photo are not a choice.

Do not use an effect on a hero whose job is a form with many fields, a search box people came to type into, or a
page someone passes through in a few seconds (a sign in, a checkout). With `motion` at `still` or `minimal`, use the
`quiet` step at most, or no effect at all.

## Anatomy

### Seven kinds

| Kind | Registry parts | Suits (trade, tone) | Hero layout to pair with |
|---|---|---|---|
| Light | `motion/light-beams`, `motion/lamp-glow`, `motion/band-shader` | software, finance, energy, night venues; precise, premium, calm | `hero-headline-lockup` centered or left over the light, the light rising behind the headline |
| Points and fields | `motion/point-field`, `motion/mesh-drift`, `motion/dot-morph` (a grid that picks out one shape at a time in the brand color) | data, research, infrastructure, AI; technical, quiet, exact | `asymmetric-product-hero` with the field behind the text side, or a centered lockup |
| 3D and wire | `scene/noise-orb`, `scene/ridge-terrain`, `scene/point-globe`, `motion/wireframe-form`, `scene/halo-ring` (the owner's pictures in a turning ring), `motion/circuit-trace` (pulses on right-angle traces between named parts) | hardware, engineering, logistics, labs, global services; built, physical, solid | split hero: copy on one side, the object on the other at full height |
| Moving photo | `marketing/topo-hero`, `blocks/curved-stream-hero`, `marketing/photo-hero` or `blocks/banner-hero` with a slow zoom and a passing light, `media/card-fan`, `media/squeeze-carousel` | clinics, hospitality, real estate, craft, food, fashion; warm, human, physical | `photo-led-hero` or `curved-image-stream-hero`; the owner's own photos only |
| Type in motion | `motion/text-reveal`, `motion/text-scramble`, `motion/gooey-text`, `motion/typewriter` | agencies, media, studios, developer tools; editorial, sharp, witty | the headline is the hero: poster size, little else on the first screen |
| Scroll staging | `marketing/phone-scroll-hero`, `media/scroll-gallery`, `motion/scroll-enter` (pattern: `scroll-driven-product-hero`) | apps and devices with a real product screen; product led, confident | the product screen tilts, climbs or pins while the page scrolls past it |
| Moving band | `marketing/marquee-hero` (with type in motion), `motion/marquee` | commerce, events, portfolios, studios with many clients; busy, lively, plural | a full-width band of the owner's pictures or names under or behind the headline |

The 21st.dev listings in `inspiration` are references for each kind (Tilted Grid Hero and Scroll Gallery for moving
photos and staging, Wireframe Forms and Circuit Board for 3D and wire, Dotted Grid for points, Halo Ring Hero for 3D,
Card Fan Carousel and Squeeze Carousel for moving photos, Phone Scroll Hero for staging, Next.js Flare for
light, Modern Hero Section, Editorial Collage Hero and the animated marquee hero for type and bands). Take structure
and timing from them, never their colors or code.

### Three strengths

Every kind comes at three strengths. Pick the strength after the kind.

- `quiet`: the effect stays behind the content as one faint layer. One neutral color from the tokens, a single
  background layer, points at 25 to 45 percent opacity, movement slower than reading. This is the strength the
  ambient background used to prescribe for every case.
- `standard`: the effect owns one region of the hero (the half beside the copy, the band under the headline) at full
  presence. `--brand` may color it; the rest of the hero stays neutral.
- `full-bleed`: the effect fills the whole hero, edge to edge and top to bottom, and sets the look of the first
  screen. `--brand` and a second tone from the theme may carry it, layers may stack (a light over a field, a photo
  under a passing light), and it may move at a pace a visitor notices. The copy sits on a scrim over it.

When the `motion` axis is `standard` or above, the default is `full-bleed`. Step down only when the person asks or
the content cannot carry it.

### Rules at every strength

These do not relax at `full-bleed`.

- Text contrast: the headline and button sit on a scrim (a radial or bottom gradient of `--scrim`, or the
  surface itself) that keeps at least 4.5:1 at the brightest frame of the effect, measured, not guessed.
- Off screen: the loop stops when the hero leaves the viewport (`IntersectionObserver`) and when the tab is hidden.
- Reduced motion: under `prefers-reduced-motion: reduce` each part draws one finished still frame and stops; the hero
  must still look designed in that frame.
- Cost: cap the device pixel ratio at 2, scale point counts with the area, fewer on phones; one WebGL context per
  page; a CSS or still fallback when WebGL is missing.
- Layer: the effect is `aria-hidden`, `pointer-events: none` unless it is the content (a product screen), and never
  covers the action.

## Do

- Choose the kind from the trade and the tone the person picked, then show three drafts of different kinds.
- Default to `full-bleed` when `motion` is `standard`, `lively` or `expressive`; let the effect change the whole first
  screen, not decorate a corner of it.
- Color the effect from `--brand` and the theme's tones at `standard` and `full-bleed`, so an absorbed brand restyles it.
- Keep the owner's photographs and words in a rebuild; the moving photo kind animates their picture, it does not
  replace it.
- Pair a loud effect with a short headline: one line of display type and one sentence.
- Check the hero at 1440 and 390 with the effect running and with reduced motion on.

## Don't

- Do not offer three drafts that only differ in headline placement over the same photo.
- Do not shrink an effect into a small decorative patch beside an otherwise plain hero at `standard` or above; that is
  the formal look this catalogue replaces.
- Do not fall back on blurred purple or teal blobs (BG-01, COL-01) or a single neon glow on black (COL-03); those are
  not a strength of any kind here.
- Do not stack two kinds that both move at full strength (a marquee over a 3D scene); one leads, the other stays still
  or quiet.
- Do not let the scrim go: a full-bleed effect without it fails contrast somewhere in its loop.
- Do not hide the headline until the effect has played (MOT-09).

## Swap recipe

The formal version: one stock photo, a centered title, a button, nothing that belongs to the brand.

```html
<!-- before: photo, title, button; nothing moves, nothing is theirs -->
<section class="hero">
  <img src="stock-office.jpg" alt="">
  <h1>Close your books faster</h1>
  <a class="button" href="/start">Get started</a>
</section>
```

```tsx
// after: full-bleed light kind, brand colored, copy on a scrim, still under reduced motion
import { LightBeams } from '@/components/motion/light-beams'

export function Hero() {
  return (
    <section className="relative isolate min-h-[88vh] overflow-hidden bg-[var(--bg)]">
      <LightBeams className="absolute inset-0" color="var(--brand)" intensity={1.1} density={10} />
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,var(--scrim)_0%,transparent_70%)]" />
      <div className="relative mx-auto flex min-h-[88vh] max-w-6xl flex-col justify-end gap-[var(--sp-4)] p-[var(--sp-8)] text-[var(--on-scrim)]">
        <h1 className="text-[length:var(--t-display)] leading-[var(--lh-tight)]">Close your books in two days</h1>
        <p className="max-w-[60ch]">Reconciliation, approvals and the month end report in one ledger.</p>
        <a className="w-fit" href="/start">Start a free month</a>
      </div>
    </section>
  )
}
```

The same hero with `scene/noise-orb` on the right half (3D and wire) and with the owner's photo under a slow zoom and a
passing light (moving photo) are the other two drafts to show. `examples/hero-effects/index.html` in the repository
renders one hero per kind for one sample company at full strength.

## Tokens

- Effect color: `--brand` at `standard` and `full-bleed`; `--text-subtle` or `--border` at `quiet`. A second tone
  comes from the theme (`--chart-2` to `--chart-5`), never a hard-coded hue.
- Scrim and text over the effect: `--scrim` and `--on-scrim`, checked at 4.5:1 or more.
- Surface under the effect: `--bg` or the theme's dark surface; the page must look finished if the effect never draws.
- Loop durations are per-part properties (seconds); the shared `--dur-*` tokens stop at 400ms and are for UI feedback,
  not for ambient loops.
- Reduced motion: one still frame, no easing; `--stagger-step` and `--enter-offset` are already zero there.
