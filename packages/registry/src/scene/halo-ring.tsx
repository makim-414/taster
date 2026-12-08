import * as React from 'react'
import { cn } from '../blocks/_cn'
import { useReducedMotion, useStyleOnce } from '../motion/_motion'

// Halo ring: the owner's pictures stood on edge in a ring that turns slowly in 3D, seen from a little above, filling the
// hero behind or beside the headline. Drag sideways to spin it; arrow keys turn it a card at a time. The 3D and wire
// kind of patterns/hero-effect-catalogue.md for studios, portfolios, venues and travel, where the work is the pitch.
// Written for this registry after "Halo Ring Hero" by kedhareswer on 21st.dev, bookmarked by the owner. Its license could
// not be confirmed, so no code was taken; only the ring and the drag to spin were kept. Left out on purpose: the
// loading counter and the camera dive (the headline is never held back, MOT-09). CSS 3D transforms only, no WebGL and
// no dependency. A visible pause button, no motion off screen or in a hidden tab, and under reduced motion the ring
// stands still at a three-quarter view.
// Original code, MIT.

export interface HaloImage {
  src: string
  /** Read once by screen readers. Empty when the picture is decoration. */
  alt: string
}

export interface HaloRingProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  images: HaloImage[]
  /** Cards on the ring; the pictures repeat to fill it. Default 12, 8 on a phone. */
  count?: number
  /** Degrees per second. Default 9. */
  speed?: number
  /** Downward view angle in degrees. Default 12. */
  tilt?: number
  /** Accessible name of the ring. */
  label?: string
  controls?: boolean
  pauseLabel?: string
  playLabel?: string
}

const CSS = `
.dsg-halo{position:relative;overflow:hidden;touch-action:pan-y;cursor:grab;outline:none}
.dsg-halo:active{cursor:grabbing}
.dsg-halo:focus-visible{box-shadow:inset 0 0 0 2px var(--ring)}
.dsg-halo-stage{position:absolute;inset:0;transform-style:preserve-3d}
.dsg-halo-card{position:absolute;left:50%;top:50%;margin:0;overflow:hidden;border-radius:var(--r-card);background:var(--bg-sunken);backface-visibility:visible}
.dsg-halo-card img{display:block;width:100%;height:100%;object-fit:cover;-webkit-user-drag:none;user-select:none;pointer-events:none}
`

export function HaloRing({
  images, count, speed = 9, tilt = 12, label = 'Gallery ring', controls = true, pauseLabel = 'Pause', playLabel = 'Play', className, ...props
}: HaloRingProps) {
  useStyleOnce('dsg-halo', CSS)
  const wrap = React.useRef<HTMLDivElement>(null)
  const stage = React.useRef<HTMLDivElement>(null)
  const angle = React.useRef(-30)
  const reduce = useReducedMotion()
  const [stopped, setStopped] = React.useState(false)
  const [n, setN] = React.useState(count ?? 12)

  React.useEffect(() => {
    const el = wrap.current
    const st = stage.current
    if (!el || !st || !images.length) return
    let raf = 0
    let last = 0
    let visible = true
    let drag: { x: number; a: number } | null = null
    let w = 0
    let h = 0

    const paint = () => {
      const cards = Array.from(st.children) as HTMLElement[]
      const phone = w < 640
      const cw = Math.min(w * (phone ? 0.22 : 0.17), h * 0.34)
      const ch = cw * 1.32
      // The ring's circumference holds every card with a small gap.
      const radius = (cards.length * cw * 1.12) / (2 * Math.PI)
      st.style.perspective = `${Math.max(w, h) * 1.4}px`
      cards.forEach((card, i) => {
        const a = (i / cards.length) * 360 + angle.current
        card.style.width = `${cw}px`
        card.style.height = `${ch}px`
        card.style.transform = `translate(-50%,-50%) rotateX(${-tilt}deg) rotateY(${a}deg) translateZ(${radius}px)`
        // Cards on the far side recede through the surface color instead of a blur or a glow.
        const facing = Math.cos((a * Math.PI) / 180)
        card.style.opacity = String(0.35 + 0.65 * Math.max(0, (facing + 1) / 2))
        card.style.zIndex = String(Math.round(facing * 100) + 100)
      })
    }
    const measure = () => {
      w = el.clientWidth
      h = el.clientHeight
      const want = count ?? (w < 640 ? 8 : 12)
      setN((now) => (now === want ? now : want))
      paint()
    }
    const tick = (now: number) => {
      angle.current += (Math.min(now - (last || now), 64) / 1000) * speed
      last = now
      paint()
      raf = requestAnimationFrame(tick)
    }
    const run = () => {
      cancelAnimationFrame(raf)
      last = 0
      if (!reduce && !stopped && !drag && visible && !document.hidden) raf = requestAnimationFrame(tick)
    }
    const down = (e: PointerEvent) => { drag = { x: e.clientX, a: angle.current }; el.setPointerCapture(e.pointerId); run() }
    const move = (e: PointerEvent) => { if (!drag) return; angle.current = drag.a + (e.clientX - drag.x) * 0.25; paint() }
    const up = () => { drag = null; run() }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      e.preventDefault()
      angle.current += (e.key === 'ArrowRight' ? -1 : 1) * (360 / Math.max(1, st.children.length))
      paint()
    }

    measure()
    run()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((e) => { visible = e.some((x) => x.isIntersecting); run() })
      : null
    io?.observe(el)
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('keydown', key)
    document.addEventListener('visibilitychange', run)
    return () => {
      cancelAnimationFrame(raf)
      ro?.disconnect()
      io?.disconnect()
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('keydown', key)
      document.removeEventListener('visibilitychange', run)
    }
  }, [images.length, count, speed, tilt, reduce, stopped, n])

  return (
    <div className={cn('relative', className)} {...props}>
      <div
        ref={wrap}
        className="dsg-halo h-full w-full"
        role="group"
        aria-roledescription="carousel"
        aria-label={label}
        tabIndex={0}
      >
        <div ref={stage} className="dsg-halo-stage">
          {images.length > 0 && Array.from({ length: n }, (_, i) => {
            const image = images[i % images.length]
            const first = i < images.length
            return (
              <figure key={i} className="dsg-halo-card" aria-hidden={first ? undefined : true}>
                <img src={image.src} alt={first ? image.alt : ''} draggable={false} />
              </figure>
            )
          })}
        </div>
      </div>
      {controls && !reduce && (
        <button
          type="button"
          aria-pressed={stopped}
          onClick={() => setStopped((s) => !s)}
          className="absolute bottom-2 right-2 z-[300] min-h-11 rounded-md bg-bg px-2 py-1 text-sm text-text-muted outline-none transition-colors duration-press hover:text-text focus-visible:ring-2 focus-visible:ring-ring desk:min-h-0"
        >
          {stopped ? playLabel : pauseLabel}
        </button>
      )}
    </div>
  )
}
