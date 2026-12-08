import * as React from 'react'
import { cn } from '../blocks/_cn'
import { useInViewOnce, useReducedMotion, useStyleOnce } from '../motion/_motion'

// Card fan: the owner's pictures held like a hand of cards on an arc, the chosen one upright and raised in the middle.
// The fan opens from a stack the first time it scrolls into view and spreads a little more under the pointer. Previous
// and next buttons and one dot per card choose a card. The moving photo kind of patterns/hero-effect-catalogue.md for
// a product line, a menu, a portfolio or rooms, under or beside a short headline.
// Written for this registry after "Card Fan Carousel" by aayush-duhan on 21st.dev, bookmarked by the owner. Its license
// could not be confirmed, so no code was taken; only the fanned arc and the hover spread were kept. CSS transitions
// replace the animation library, every control is 44px on touch screens, nothing moves on its own (so no pause
// button is needed), and under reduced motion cards change place without travelling.
// Original code, MIT.

export interface FanCard {
  src: string
  /** Read by screen readers for the chosen card. */
  alt: string
  /** Short caption under the fan for the chosen card. */
  caption?: React.ReactNode
}

export interface CardFanProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
  cards: FanCard[]
  /** Starting card. Default the middle one. */
  defaultIndex?: number
  /** Degrees between neighbors. Default 9. */
  spread?: number
  onChange?: (index: number) => void
  previousLabel?: string
  nextLabel?: string
  /** Label of each dot; receives the 1-based position. */
  dotLabel?: (position: number) => string
}

const CSS = `
.dsg-fan{position:relative;height:clamp(16rem,38vw,26rem)}
.dsg-fan-card{position:absolute;left:50%;bottom:0;width:clamp(8.5rem,18vw,14rem);aspect-ratio:3/4;margin:0;overflow:hidden;border-radius:var(--r-card);background:var(--bg-sunken);box-shadow:var(--sh-card);transform-origin:50% 160%;transition:transform 600ms var(--ease-out),opacity 600ms var(--ease-out)}
.dsg-fan-card img{display:block;width:100%;height:100%;object-fit:cover;-webkit-user-drag:none;user-select:none}
@media (prefers-reduced-motion:reduce){.dsg-fan-card{transition:none}}
`

export function CardFan({
  cards, defaultIndex, spread = 9, onChange, previousLabel = 'Previous', nextLabel = 'Next',
  dotLabel = (p) => `Show card ${p}`, className, ...props
}: CardFanProps) {
  useStyleOnce('dsg-fan', CSS)
  const root = React.useRef<HTMLDivElement>(null)
  const seen = useInViewOnce(root, '0px', 0.2)
  const reduce = useReducedMotion()
  const [index, setIndex] = React.useState(() => Math.min(cards.length - 1, Math.max(0, defaultIndex ?? Math.floor(cards.length / 2))))
  const [open, setOpen] = React.useState(false)
  const count = cards.length
  const go = (i: number) => {
    const next = ((i % count) + count) % count
    setIndex(next)
    onChange?.(next)
  }
  const shown = seen || reduce
  const current = cards[index]

  return (
    <div ref={root} className={cn('flex flex-col items-center gap-4', className)} {...props}>
      <div
        className="dsg-fan w-full"
        onPointerEnter={() => setOpen(true)}
        onPointerLeave={() => setOpen(false)}
      >
        {cards.map((card, i) => {
          // Distance from the chosen card, wrapped so the fan stays balanced on both sides.
          let d = i - index
          if (d > count / 2) d -= count
          if (d < -count / 2) d += count
          const far = Math.abs(d) > 4
          const step = spread * (open ? 1.3 : 1)
          const rot = shown ? d * step : 0
          const lift = d === 0 ? -6 : Math.abs(d) * 2
          return (
            <figure
              key={i}
              className="dsg-fan-card"
              aria-hidden={d !== 0 || undefined}
              style={{
                transform: `translateX(-50%) translateY(${shown ? lift : 8}%) rotate(${rot}deg)`,
                opacity: far ? 0 : shown ? 1 : i === index ? 1 : 0,
                zIndex: 50 - Math.abs(d),
              }}
            >
              <img src={card.src} alt={d === 0 ? card.alt : ''} draggable={false} />
            </figure>
          )
        })}
      </div>
      {current?.caption && <p className="m-0 text-center text-body text-text-muted" aria-live="polite">{current.caption}</p>}
      {count > 1 && (
        <div className="flex items-center gap-2">
          <FanButton label={previousLabel} onClick={() => go(index - 1)} dir={-1} />
          <div className="flex items-center">
            {cards.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={dotLabel(i + 1)}
                aria-current={i === index || undefined}
                onClick={() => go(i)}
                className="group grid min-h-11 min-w-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring desk:min-h-6 desk:min-w-6"
              >
                <span className={cn('block h-2 rounded-full transition-[width,background-color] duration-press', i === index ? 'w-5 bg-text' : 'w-2 bg-border group-hover:bg-text-muted')} />
              </button>
            ))}
          </div>
          <FanButton label={nextLabel} onClick={() => go(index + 1)} dir={1} />
        </div>
      )}
    </div>
  )
}

function FanButton({ label, onClick, dir }: { label: string; onClick: () => void; dir: 1 | -1 }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid h-11 w-11 place-items-center rounded-full border border-border bg-bg text-text outline-none transition-colors duration-press hover:bg-bg-elev focus-visible:ring-2 focus-visible:ring-ring desk:h-9 desk:w-9"
    >
      <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d={dir < 0 ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'} />
      </svg>
    </button>
  )
}
