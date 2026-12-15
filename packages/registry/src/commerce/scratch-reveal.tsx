'use client'

import * as React from 'react'
import { resolveColor } from '../motion/_color'
import { useReducedMotion } from '../motion/_motion'

// Scratch reveal: a gift or promo code under a foil you rub away with a finger or the mouse. The foil is a 2D canvas
// painted from the tokens (a neutral of the chart ramp with a fixed grain), and a stroke clears a round path through
// it. Once a little over half is gone, or at once with the Reveal code button, the rest of the foil fades out and
// the code is read out. The button is always there: a keyboard, a switch or a person who does not want to rub gets
// the same code in one press. Under the foil the code is hidden from assistive tech until it is revealed, and the
// copy button beside it says "Copied" for two seconds. Nothing moves on its own; under reduced motion the foil goes
// without the fade. The foil is redrawn when the card changes size, so a half scratched card that rotates starts over.
// Follows patterns/cart-and-checkout (a code to apply at checkout).
// Written for this registry; idea from Scratch Card by louisstudios on 21st.dev,
// https://21st.dev/@louisstudios/components/scratch-card, MIT as listed but with no source repository to trace, so no
// code was taken. Left out on purpose: the red card, the gold coin cursor and the flakes that scatter.

export interface ScratchRevealProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  title: string
  /** The line under the title, for example "$25 off your next order". */
  detail?: React.ReactNode
  code: string
  /** Called once, when the code shows. */
  onReveal?: () => void
  /** Share of the foil to clear before the rest goes on its own, 0 to 1. Default 0.55. */
  threshold?: number
  /** Small print under the code, for example the expiry. */
  note?: React.ReactNode
  labels?: { hint?: string; reveal?: string; copy?: string; copied?: string; revealed?: (code: string) => string }
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, dark: string, light: string) {
  let s = 7
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < (w * h) / 60; i++) {
    ctx.fillStyle = rnd() > 0.5 ? dark : light
    ctx.fillRect(rnd() * w, rnd() * h, 1.2, 1.2)
  }
}

export function ScratchReveal({ title, detail, code, onReveal, threshold = 0.55, note, labels, className, ...props }: ScratchRevealProps) {
  const titleId = React.useId()
  const panel = React.useRef<HTMLDivElement | null>(null)
  const canvas = React.useRef<HTMLCanvasElement | null>(null)
  const [revealed, setRevealed] = React.useState(false)
  const [copied, setCopied] = React.useState(false)
  const reduced = useReducedMotion()
  const moves = React.useRef(0)
  const last = React.useRef<[number, number] | null>(null)

  const reveal = React.useCallback(() => {
    setRevealed((was) => {
      if (!was) onReveal?.()
      return true
    })
  }, [onReveal])

  React.useEffect(() => {
    const el = panel.current
    const c = canvas.current
    if (!el || !c || revealed) return
    const paint = () => {
      const r = el.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      c.width = Math.max(1, Math.round(r.width * dpr))
      c.height = Math.max(1, Math.round(r.height * dpr))
      const ctx = c.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const rgb = (v: string) => `rgb(${resolveColor(v, el).map((n) => Math.round(n * 255)).join(' ')})`
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = rgb('var(--chart-4)')
      ctx.fillRect(0, 0, r.width, r.height)
      grain(ctx, r.width, r.height, rgb('var(--chart-5)'), rgb('var(--chart-3)'))
      ctx.fillStyle = rgb('var(--chart-1)')
      ctx.font = `500 14px ${getComputedStyle(el).fontFamily}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(labels?.hint ?? 'Scratch here', r.width / 2, r.height / 2)
    }
    paint()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(paint)
    ro.observe(el)
    return () => ro.disconnect()
  }, [revealed, labels?.hint])

  function cleared(c: HTMLCanvasElement) {
    const ctx = c.getContext('2d')
    if (!ctx) return 0
    const d = ctx.getImageData(0, 0, c.width, c.height).data
    let clear = 0
    let total = 0
    for (let i = 3; i < d.length; i += 4 * 16) {
      total++
      if (d[i] === 0) clear++
    }
    return total ? clear / total : 0
  }

  function scratch(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget
    if (revealed || (e.pointerType === 'mouse' && !(e.buttons & 1))) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    const r = c.getBoundingClientRect()
    const p: [number, number] = [e.clientX - r.left, e.clientY - r.top]
    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 36
    ctx.beginPath()
    ctx.moveTo(...(last.current ?? p))
    ctx.lineTo(...p)
    ctx.stroke()
    last.current = p
    if (++moves.current % 8 === 0 && cleared(c) >= threshold) reveal()
  }

  async function copy() {
    try {
      await navigator.clipboard?.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      /* the code is on screen to select by hand */
    }
  }

  const BTN =
    'inline-flex min-h-11 items-center justify-center rounded-md px-4 text-sm font-medium outline-none transition-[background-color,opacity,transform] duration-press ease-out active:scale-press focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg-elev desk:min-h-9'

  return (
    <section aria-labelledby={titleId} className={className ? `w-full min-w-0 max-w-sm rounded-card border border-border bg-bg-elev p-5 ${className}` : 'w-full min-w-0 max-w-sm rounded-card border border-border bg-bg-elev p-5'} {...props}>
      <h3 id={titleId} className="text-title font-semibold text-text">
        {title}
      </h3>
      {detail ? <p className="mt-1 text-sm text-text-muted">{detail}</p> : null}

      <div ref={panel} className="relative mt-4 flex min-h-24 items-center justify-center overflow-hidden rounded-md border border-border bg-bg px-4">
        <span aria-hidden={!revealed} className="select-all text-h2 font-semibold tabular-nums tracking-[0.04em] text-text">
          {code}
        </span>
        <canvas
          ref={canvas}
          aria-hidden="true"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId)
            last.current = null
            scratch(e)
          }}
          onPointerMove={scratch}
          onPointerUp={() => (last.current = null)}
          className={`absolute inset-0 size-full touch-none ${revealed ? 'pointer-events-none opacity-0' : 'cursor-crosshair'} ${reduced ? '' : 'transition-opacity duration-modal ease-out'}`}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {revealed ? (
          <button type="button" onClick={copy} className={`${BTN} bg-accent text-accent-fg hover:opacity-90`}>
            {copied ? labels?.copied ?? 'Copied' : labels?.copy ?? 'Copy code'}
          </button>
        ) : (
          <button type="button" onClick={reveal} className={`${BTN} border border-border text-text hover:bg-bg-sunken`}>
            {labels?.reveal ?? 'Reveal code'}
          </button>
        )}
        {note ? <span className="text-label text-text-muted">{note}</span> : null}
      </div>
      <p aria-live="polite" className="sr-only">
        {revealed ? (labels?.revealed ?? ((c: string) => `Code revealed: ${c}`))(code) : ''}
      </p>
    </section>
  )
}
