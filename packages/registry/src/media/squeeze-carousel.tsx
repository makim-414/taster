import * as React from 'react'
import { cn } from '../blocks/_cn'
import { useReducedMotion, useStyleOnce } from '../motion/_motion'

// Squeeze carousel: a row of the owner's pictures where one panel is open wide with its title over it and the rest are
// squeezed into thin strips; choosing a strip opens it while the open one closes. On a phone the row turns into a
// column. The moving photo kind of patterns/hero-effect-catalogue.md, as the full width of a hero for a company with a
// handful of lines of business, places or products, each with its own picture.
// Written for this registry after "Squeeze Carousel" by yura on 21st.dev, bookmarked by the owner. Its license could not
// be confirmed, so no code was taken; only the accordion of picture panels was kept. Changed on purpose: every strip is
// a 44px button with a name, arrow keys move between them, the title sits on the scrim token at 4.5:1, it only moves on
// its own when `autoplaySec` is set and then shows a pause button and stops off screen, on hover and on focus, and under
// reduced motion panels open without the width animation.
// Original code, MIT.

export interface SqueezePanel {
  src: string
  /** Read by screen readers for the open panel. */
  alt: string
  title: string
  description?: React.ReactNode
}

export interface SqueezeCarouselProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
  panels: SqueezePanel[]
  defaultIndex?: number
  /** Seconds before the next panel opens by itself. Off by default. */
  autoplaySec?: number
  onChange?: (index: number) => void
  pauseLabel?: string
  playLabel?: string
}

const CSS = `
.dsg-squeeze{display:flex;gap:var(--sp-2);height:clamp(22rem,52vw,34rem)}
.dsg-squeeze-panel{position:relative;flex:1 1 0;min-width:44px;min-height:44px;overflow:hidden;border-radius:var(--r-card);background:var(--bg-sunken);transition:flex-grow 700ms var(--ease-in-out)}
.dsg-squeeze-panel[data-open="true"]{flex-grow:7}
.dsg-squeeze-panel img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform 900ms var(--ease-out)}
.dsg-squeeze-panel[data-open="false"] img{transform:scale(1.15)}
.dsg-squeeze-hit{position:absolute;inset:0;width:100%;border:0;padding:0;background:transparent;cursor:pointer;outline:none}
.dsg-squeeze-hit:focus-visible{box-shadow:inset 0 0 0 3px var(--ring)}
.dsg-squeeze-copy{position:absolute;inset:auto 0 0 0;padding:var(--sp-8) var(--sp-6) var(--sp-6);background:linear-gradient(to top,var(--scrim),transparent);color:var(--on-scrim);transition:opacity 400ms var(--ease-out)}
.dsg-squeeze-panel[data-open="false"] .dsg-squeeze-copy{opacity:0}
@media (max-width:639px){.dsg-squeeze{flex-direction:column;height:32rem}.dsg-squeeze-panel{transition-property:flex-grow}}
@media (prefers-reduced-motion:reduce){.dsg-squeeze-panel,.dsg-squeeze-panel img,.dsg-squeeze-copy{transition:none}.dsg-squeeze-panel[data-open="false"] img{transform:none}}
`

export function SqueezeCarousel({
  panels, defaultIndex = 0, autoplaySec, onChange, pauseLabel = 'Pause', playLabel = 'Play', className, ...props
}: SqueezeCarouselProps) {
  useStyleOnce('dsg-squeeze', CSS)
  const row = React.useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const [index, setIndex] = React.useState(Math.max(0, Math.min(panels.length - 1, defaultIndex)))
  const [stopped, setStopped] = React.useState(false)
  const [held, setHeld] = React.useState(false)
  const [visible, setVisible] = React.useState(true)
  const count = panels.length
  const auto = !!autoplaySec && !reduce && count > 1

  const open = React.useCallback((i: number) => {
    const next = ((i % count) + count) % count
    setIndex(next)
    onChange?.(next)
  }, [count, onChange])

  React.useEffect(() => {
    const el = row.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((e) => setVisible(e.some((x) => x.isIntersecting)))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  React.useEffect(() => {
    if (!auto || stopped || held || !visible) return
    const id = window.setTimeout(() => { if (!document.hidden) open(index + 1) }, autoplaySec! * 1000)
    return () => window.clearTimeout(id)
  }, [auto, stopped, held, visible, index, autoplaySec, open])

  const onKey = (e: React.KeyboardEvent) => {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
    if (!(e.key in keys)) return
    e.preventDefault()
    const next = ((index + keys[e.key]) % count + count) % count
    open(next)
    ;(row.current?.querySelectorAll<HTMLButtonElement>('.dsg-squeeze-hit')[next])?.focus()
  }

  return (
    <div className={cn('relative', className)} {...props}>
      <div
        ref={row}
        className="dsg-squeeze"
        onKeyDown={onKey}
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
      >
        {panels.map((p, i) => {
          const isOpen = i === index
          return (
            <div key={i} className="dsg-squeeze-panel" data-open={isOpen}>
              <img src={p.src} alt={isOpen ? p.alt : ''} draggable={false} />
              <div className="dsg-squeeze-copy" aria-hidden={!isOpen || undefined}>
                <h3 className="m-0 text-h2 font-semibold leading-tight">{p.title}</h3>
                {p.description && <p className="m-0 mt-2 max-w-[48ch] text-body text-[color:var(--on-scrim-muted)]">{p.description}</p>}
              </div>
              <button
                type="button"
                className="dsg-squeeze-hit"
                aria-label={p.title}
                aria-pressed={isOpen}
                tabIndex={isOpen ? 0 : -1}
                onClick={() => open(i)}
              />
            </div>
          )
        })}
      </div>
      {auto && (
        <button
          type="button"
          aria-pressed={stopped}
          onClick={() => setStopped((s) => !s)}
          className="mt-2 min-h-11 rounded-md px-2 py-1 text-sm text-text-muted outline-none transition-colors duration-press hover:text-text focus-visible:ring-2 focus-visible:ring-ring desk:min-h-0"
        >
          {stopped ? playLabel : pauseLabel}
        </button>
      )}
    </div>
  )
}
