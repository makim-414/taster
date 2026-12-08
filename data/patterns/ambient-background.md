---
id: ambient-background
name: Ambient background
category: motion-particle
uses: [set-the-mood]
surfaces: [landing, auth-onboarding]
replaces: [BG-01, COL-01, COL-03]
components: [motion/mesh-drift, motion/point-field, motion/light-beams, motion/lamp-glow, motion/band-shader, scene/noise-orb, scene/ridge-terrain, motion/dot-morph]
inspiration: [https://blog.maximeheckel.com/posts/the-magical-world-of-particles-with-react-three-fiber-and-shaders/, https://21st.dev/@admin_5eaa986a/components/dark-mono, https://21st.dev/@manuarora700/components/lamp, https://21st.dev/@designali-in/components/shader-animation, https://21st.dev/@dhileepkumargm/components/anomalous-matter-hero, https://21st.dev/@dhileepkumargm/components/mountain-scene]
status: stable
---

## When to use

Use it behind a hero or a sign-in screen when the page needs a presence but the content is thin: a few lines of text, one form. The background sets a tone (calm, technical, precise) without carrying information.

How strong it is depends on the system's `motion` axis and on where it sits, in three steps shared with the
[hero effect catalogue](hero-effect-catalogue.md): `quiet`, `standard` and `full-bleed`. On a landing hero with
`motion` at `standard` or above, the default is `full-bleed`: the field fills the hero and sets its look. On a sign-in
screen, behind a form, or with `motion` at `still` or `minimal`, use `quiet`.

Do not use it behind dense text, tables or forms with many fields. Do not use it on a page whose job is to be scanned quickly. If the screen is already full, leave the space empty (BG-01).

## Anatomy

A point field: a few hundred to a few thousand points drawn on a `<canvas>`, drifting slowly, optionally gathering into a shape (a ring, a wave, a sphere) over ten seconds or more. For large counts, a GPU version simulates positions in a texture; for under about 2,000 points, 2D canvas is enough and has no dependencies.

A line field: thin lines displaced by noise, drawn on a calm surface.

Light beams: soft slanted shafts rising slowly, in `motion/light-beams`. They read `--brand` and suit a dark surface with a short headline.

Three strengths:

- `quiet`: faint, one neutral color, one background layer only. Points are 1 to 1.5px, one gray from the tokens, 25 to 45 percent opacity; lines in `--border`, moving only a few pixels; beams kept faint. Movement slower than reading speed: if you notice it, it is too fast. This is the step for sign-in screens, forms and calm pages.
- `standard`: the field owns one region of the hero at full presence, colored from `--brand`, with the rest of the hero neutral.
- `full-bleed`: the field fills the whole hero edge to edge and sets the look of the first screen. `--brand` and a second tone from the theme may color it, two layers may stack (beams over points), points may be larger and brighter, and the motion may be noticed. This is the default on a landing hero when `motion` is `standard` or above.

All of them sit in an absolutely positioned layer with `pointer-events: none`, `aria-hidden="true"`, and a solid `--bg` behind them. Foreground text is above at full contrast. A static first frame is drawn before anything animates.

Four more forms in the registry. `motion/lamp-glow` opens a section with one lamp: a crisp tube and light falling in a cone onto the words below it, CSS only, with no glow shadow. `motion/band-shader` draws wide diagonal slats of light with a hard edge in one WebGL shader; by default its edges split warm and cold from the core color, and `split={0}` keeps it to one neutral ink as this pattern prefers. `scene/noise-orb` is a dense wire sphere whose surface ripples with slow noise, drawn in `--text`. `scene/ridge-terrain` is a low-poly mountain field drifting toward the viewer, in `--brand` fading into the surface. Each holds one still frame under reduced motion and stops off screen.

## Do

- Over particles or a moving field, put the copy on a radial readability scrim with a faint text shadow, so it reads at every frame of the motion.
- At `quiet`, pick a single neutral color from the tokens and let lightness, not hue, carry depth. At `standard` and `full-bleed`, color the field from `--brand` and the theme's tones, never a hard-coded hue.
- Cap the device pixel ratio at 2 and the point count by screen area, fewer on phones.
- Pause the loop when the canvas is off screen (`IntersectionObserver`) and when the tab is hidden (`document.hidden`).
- Draw one still frame and stop when `prefers-reduced-motion: reduce` is set.
- Check text contrast against the brightest area of the field, not the average.
- Provide a CSS fallback: plain `--bg`. The page must look finished without the canvas.

## Don't

- Do not add blurred purple or teal orbs behind the hero (BG-01, COL-01).
- Do not use a near-black page with a single neon accent that glows (COL-03). A full-bleed field is many soft tones of the brand on a scrim, not one glowing line.
- Do not follow the cursor with the whole field. A small parallax at most.
- Do not run a full-screen shader at 60fps on a login page that someone passes through in ten seconds.
- Do not use colored points that cycle hue.
- Do not put it under a form field area. Form legibility wins.

## Swap recipe

The slop version is a pile of blurred blobs with a glow.

```html
<!-- before: aurora blobs, neon accent, always animating (BG-01, COL-01, COL-03) -->
<div class="absolute inset-0 -z-10 bg-[#0b0b0b]">
  <div class="absolute -left-20 top-0 h-[40rem] w-[40rem] animate-pulse rounded-full bg-violet-600/40 blur-[120px]"></div>
  <div class="absolute right-0 top-40 h-[32rem] w-[32rem] rounded-full bg-fuchsia-500/30 blur-[140px]"></div>
</div>
```

```tsx
// after: neutral point field, paused offscreen, still under reduced motion
export function PointField({ count = 900 }: { count?: number }) {
  const ref = React.useRef<HTMLCanvasElement>(null)
  React.useEffect(() => {
    const c = ref.current!
    const ctx = c.getContext('2d')!
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const pts = Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() * 6.28 }))
    let w = 0, h = 0, raf = 0, onScreen = true
    const size = () => { w = c.clientWidth; h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0) }
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = getComputedStyle(c).color
      ctx.globalAlpha = 0.35
      for (const p of pts) ctx.fillRect((p.x + Math.sin(t / 9000 + p.p) * 0.01) * w, (p.y + Math.cos(t / 11000 + p.p) * 0.01) * h, 1.2, 1.2)
      if (!reduce && onScreen && !document.hidden) raf = requestAnimationFrame(draw)
    }
    const start = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw) }
    size(); draw(0)
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen && !reduce) start() })
    io.observe(c)
    document.addEventListener('visibilitychange', start)
    window.addEventListener('resize', size)
    return () => { cancelAnimationFrame(raf); io.disconnect(); document.removeEventListener('visibilitychange', start); window.removeEventListener('resize', size) }
  }, [count])
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full text-[var(--text-subtle)]" />
}
```

Place it as the first child of a `relative` section whose background is `var(--bg)`. This is the `quiet` step; for `full-bleed`, set the canvas color from `--brand`, raise the opacity and the count, and put the copy on a `--scrim` gradient. For tens of thousands of points, use the GPU particle technique credited above and keep the same contract at every strength: paused offscreen, one still frame under reduced motion, text at 4.5:1 or more.

## Tokens

- Surface: `--bg`. At `quiet`: point color `currentColor` set from `--text-subtle`, opacity 0.35; lines `--border`; a second tone from `--chart-4` or `--chart-5`, which are gray steps.
- At `standard` and `full-bleed`: `--brand` for the field, a second tone from the theme, copy on `--scrim` in `--on-scrim`.
- Duration of any shape transition is a per-component property, for example `--field-morph: 12s`. The shared `--dur-*` tokens stop at 400ms, so do not reuse them for ambient loops.
- Reduced motion: draw once and stop. No `--ease-*` tokens apply because there is no easing.
- Contrast: foreground text `--text` on `--bg`, check at least 4.5:1 against the brightest dot cluster.
