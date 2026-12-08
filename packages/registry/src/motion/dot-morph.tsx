import * as React from 'react'
import { cn } from '../blocks/_cn'
import { useReducedMotion } from './_motion'
import { resolveColor, type Rgb } from './_color'

// Dot morph: a full grid of dots on a 2D canvas where one shape at a time is picked out in the brand color, then
// eases into the next (ring, plus, square, triangle, diamond). Made to fill a hero edge to edge, the points and
// fields kind of patterns/hero-effect-catalogue.md, with the copy placed over it on the section surface.
// Written for this registry after "Dotted Grid" by hyperiux on 21st.dev, bookmarked by the owner. Its license could not
// be confirmed, so no code was taken; it was written from the listing's description. Changed on purpose: no cursor head
// or glowing trail (ambient-background: no cursor chase, COL-03 no neon glow), the shape changes on a slow timer with a
// visible pause button, both inks are read from tokens so a theme or brand change restyles it, the loop stops off
// screen and in a hidden tab, the pixel ratio is capped at 2, and under reduced motion one finished frame is drawn.
// Original code, MIT.

export type DotShape = 'ring' | 'plus' | 'square' | 'triangle' | 'diamond'

export interface DotMorphProps extends React.HTMLAttributes<HTMLDivElement> {
  /** The shapes to cycle through, in order. Default all five. */
  shapes?: DotShape[]
  /** Distance between dots in CSS pixels. Default 18 (14 on a phone). */
  gap?: number
  /** Seconds each shape holds before easing into the next. Default 4. */
  holdSec?: number
  /** Where the shape sits across the width, 0 to 1, on heroes 900px and wider. Default 0.72, beside a left-aligned headline. */
  focusX?: number
  /** Size of the shape as a share of the shorter side, 0.3 to 0.95. Default 0.66. */
  size?: number
  /** Ink of the picked dots. Default var(--brand). */
  color?: string
  /** Ink of the other dots. Default var(--text-subtle). */
  baseColor?: string
  /** Show the pause and play button. On by default. */
  controls?: boolean
  pauseLabel?: string
  playLabel?: string
  /** Content drawn above the grid. */
  children?: React.ReactNode
}

// Signed membership of a point (u, v in -1..1, relative to the shape's center and size) in each shape: 1 inside, 0 out,
// with a soft edge so the morph eases rather than flips.
function inside(shape: DotShape, u: number, v: number): number {
  const soft = (d: number) => Math.max(0, Math.min(1, 0.5 - d * 9))
  switch (shape) {
    case 'ring': {
      const r = Math.hypot(u, v)
      return soft(Math.abs(r - 0.78) - 0.16)
    }
    case 'plus':
      return Math.max(soft(Math.max(Math.abs(u) - 0.24, Math.abs(v) - 0.92)), soft(Math.max(Math.abs(u) - 0.92, Math.abs(v) - 0.24)))
    case 'square':
      return soft(Math.max(Math.abs(u), Math.abs(v)) - 0.82)
    case 'triangle': {
      // Upright triangle: apex at the top, base at v = 0.75; the half width grows linearly from the apex.
      const halfWidth = ((v + 0.9) / 1.65) * 0.95
      return soft(Math.max(v - 0.75, Math.abs(u) - halfWidth))
    }
    case 'diamond':
      return soft(Math.abs(u) + Math.abs(v) - 0.95)
  }
}

const ALL: DotShape[] = ['ring', 'plus', 'square', 'triangle', 'diamond']

export function DotMorph({
  shapes = ALL, gap, holdSec = 4, focusX = 0.72, size = 0.66, color = 'var(--brand)', baseColor = 'var(--text-subtle)',
  controls = true, pauseLabel = 'Pause', playLabel = 'Play', className, children, ...props
}: DotMorphProps) {
  const wrap = React.useRef<HTMLDivElement>(null)
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const reduce = useReducedMotion()
  const [stopped, setStopped] = React.useState(false)
  const list = shapes.length ? shapes : ALL
  const key = list.join(',')

  React.useEffect(() => {
    const host = wrap.current
    const cv = canvas.current
    const ctx = cv?.getContext('2d')
    if (!host || !cv || !ctx) return
    const order = key.split(',') as DotShape[]
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let w = 0
    let h = 0
    let step = 18
    let raf = 0
    let last = 0
    let t = 0
    let visible = true
    let ink: Rgb = [1, 1, 1]
    let base: Rgb = [0.5, 0.5, 0.5]
    const scale = Math.max(0.3, Math.min(0.95, size))

    function inks() {
      ink = resolveColor(color, host)
      base = resolveColor(baseColor, host)
    }
    function measure() {
      const r = host!.getBoundingClientRect()
      w = Math.max(1, Math.round(r.width))
      h = Math.max(1, Math.round(r.height))
      step = gap ?? (w < 640 ? 14 : 18)
      cv!.width = Math.round(w * dpr)
      cv!.height = Math.round(h * dpr)
    }
    const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

    function draw() {
      const hold = Math.max(1, holdSec)
      const phase = t / hold
      const i = Math.floor(phase) % order.length
      const from = order[i]
      const to = order[(i + 1) % order.length]
      // The last 35 percent of each hold eases into the next shape.
      const k = ease(Math.max(0, (phase % 1 - 0.65) / 0.35))
      // Below 900px there is no room beside the copy, so the shape moves under it.
      const phone = w < 900
      const cx = (phone ? 0.5 : focusX) * w
      // On a narrow hero the copy takes the top; the shape sits under it, smaller, so no dot crosses a letter.
      const cy = (phone ? 0.8 : 0.5) * h
      const half = (Math.min(w, h) * scale * (phone ? 0.6 : 1)) / 2
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx!.clearRect(0, 0, w, h)
      const cols = Math.ceil(w / step) + 1
      const rows = Math.ceil(h / step) + 1
      const ox = (w - (cols - 1) * step) / 2
      const oy = (h - (rows - 1) * step) / 2
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = ox + c * step
          const y = oy + r * step
          const u = (x - cx) / half
          const v = (y - cy) / half
          const m = inside(from, u, v) * (1 - k) + inside(to, u, v) * k
          // A slow wave keeps the picked dots breathing without moving them.
          const pulse = 0.85 + 0.15 * Math.sin(t * 1.4 - Math.hypot(u, v) * 2.2)
          const s = 1.5 + m * 1.5 * pulse
          const mix = (a: number, b: number) => Math.round((a * (1 - m) + b * m) * 255)
          ctx!.globalAlpha = 0.4 + m * 0.6
          ctx!.fillStyle = `rgb(${mix(base[0], ink[0])},${mix(base[1], ink[1])},${mix(base[2], ink[2])})`
          ctx!.fillRect(x - s / 2, y - s / 2, s, s)
        }
      }
      ctx!.globalAlpha = 1
    }

    function loop(now: number) {
      t += Math.min(now - (last || now), 64) / 1000
      last = now
      draw()
      raf = requestAnimationFrame(loop)
    }
    function start() {
      cancelAnimationFrame(raf)
      last = 0
      if (!reduce && !stopped && visible && !document.hidden) raf = requestAnimationFrame(loop)
    }

    inks()
    measure()
    draw() // the finished first frame, which is also the reduced motion frame
    start()

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { measure(); draw() }) : null
    ro?.observe(host)
    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((e) => { visible = e.some((x) => x.isIntersecting); start() })
      : null
    io?.observe(host)
    // A theme switch changes the tokens under the canvas; read them again.
    const mo = new MutationObserver(() => { inks(); draw() })
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] })
    const onVis = () => start()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelAnimationFrame(raf)
      ro?.disconnect()
      io?.disconnect()
      mo.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [key, gap, holdSec, focusX, size, color, baseColor, reduce, stopped])

  return (
    <div ref={wrap} className={cn('relative isolate overflow-hidden', className)} {...props}>
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 -z-10 h-full w-full" />
      {children}
      {controls && !reduce && (
        <button
          type="button"
          aria-pressed={stopped}
          onClick={() => setStopped((s) => !s)}
          className="absolute bottom-2 right-2 z-10 min-h-11 rounded-md bg-bg px-2 py-1 text-sm text-text-muted outline-none transition-colors duration-press hover:text-text focus-visible:ring-2 focus-visible:ring-ring desk:min-h-0"
        >
          {stopped ? playLabel : pauseLabel}
        </button>
      )}
    </div>
  )
}
