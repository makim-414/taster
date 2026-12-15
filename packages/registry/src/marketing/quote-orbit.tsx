'use client'

import * as React from 'react'
import { cn } from '../blocks/_cn'
import { useReducedMotion, useStyleOnce } from '../motion/_motion'

// Quote orbit: a few customers as portraits on one slowly turning ring, and the quote of the one you pick in a plain
// card under it. The ring is a hairline circle; each portrait is a 48px button with the person's name, the picked one
// gets a ring in the text color, and the card under it holds the quote, the name, the role and the company. The card
// updates in a polite live region, so picking a person reads their words. The ring stops while the pointer or focus
// is on it (a target never slides away from a finger), while it is off screen or the tab is hidden, and it never
// turns under reduced motion. The portraits stay upright. One CSS animation on transform; no WebGL and no globe.
// Follows patterns/outcome-quote-card (a real person, their role and what changed, one at a time).
// Written for this registry; idea from Quote Orbit by louisstudios on 21st.dev,
// https://21st.dev/@louisstudios/components/quote-orbit, MIT as listed but with no source repository to trace, so no
// code was taken. Left out on purpose: the wireframe globe, the colored avatar dots and the dot that melts into the
// card.

export interface OrbitQuote {
  id: string
  quote: string
  name: string
  role?: string
  company?: string
  /** Portrait URL. Without one, the initials stand in. */
  avatar?: string
  /** The outcome in a few words, set above the quote, for example "Month end close in 2 days, not 6". */
  outcome?: string
  lang?: string
}

export interface QuoteOrbitProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  title: string
  quotes: OrbitQuote[]
  /** Id of the quote shown first. Default the first one. */
  defaultId?: string
  /** Seconds for one turn of the ring. Default 90. */
  period?: number
}

const CSS = `@keyframes taster-orbit{to{transform:rotate(360deg)}}@keyframes taster-orbit-back{to{transform:rotate(-360deg)}}`

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
}

export function QuoteOrbit({ title, quotes, defaultId, period = 90, className, ...props }: QuoteOrbitProps) {
  useStyleOnce('taster-quote-orbit', CSS)
  const titleId = React.useId()
  const ring = React.useRef<HTMLDivElement | null>(null)
  const reduced = useReducedMotion()
  const [pick, setPick] = React.useState(defaultId ?? quotes[0]?.id)
  const [held, setHeld] = React.useState(false)
  const [onScreen, setOnScreen] = React.useState(false)
  const [tabHidden, setTabHidden] = React.useState(false)
  const paused = held || !onScreen || tabHidden

  React.useEffect(() => {
    const el = ring.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setOnScreen(true)
      return
    }
    const io = new IntersectionObserver(([e]) => setOnScreen(Boolean(e?.isIntersecting)))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  React.useEffect(() => {
    const sync = () => setTabHidden(document.visibilityState === 'hidden')
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  const n = quotes.length
  const cur = quotes.find((q) => q.id === pick) ?? quotes[0]
  const spin = (name: string): React.CSSProperties =>
    reduced ? {} : { animation: `${name} ${period}s linear infinite`, animationPlayState: paused ? 'paused' : 'running' }

  return (
    <section aria-labelledby={titleId} className={cn('mx-auto flex w-full min-w-0 max-w-xl flex-col items-center', className)} {...props}>
      <h2 id={titleId} className="text-center text-h1 font-semibold text-text">
        {title}
      </h2>
      <div
        ref={ring}
        role="group"
        aria-label="Customers"
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setHeld(false)}
        className="relative mt-8 aspect-square w-full max-w-xs"
      >
        <div aria-hidden="true" className="absolute inset-6 rounded-pill border border-border" />
        <div aria-hidden="true" className="absolute inset-[30%] rounded-pill border border-border-soft" />
        <div className="absolute inset-6" style={spin('taster-orbit')}>
          {quotes.map((q, i) => {
            const on = q.id === cur?.id
            return (
              <div key={q.id} className="absolute inset-0" style={{ transform: `rotate(${(i * 360) / n}deg)` }}>
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={q.name}
                  onClick={() => setPick(q.id)}
                  className={cn(
                    'absolute left-1/2 top-0 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-pill bg-bg-elev outline-none',
                    'ring-offset-2 ring-offset-bg transition-shadow duration-press ease-out focus-visible:ring-2 focus-visible:ring-ring',
                    on ? 'ring-2 ring-text' : 'ring-1 ring-border hover:ring-text-subtle',
                  )}
                  style={{ rotate: `${-(i * 360) / n}deg` }}
                >
                  <span className="flex size-full items-center justify-center overflow-hidden rounded-pill" style={spin('taster-orbit-back')}>
                    {q.avatar ? (
                      <img src={q.avatar} alt="" width={48} height={48} className="size-full object-cover" />
                    ) : (
                      <span className="text-sm font-medium text-text">{initials(q.name)}</span>
                    )}
                  </span>
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {cur ? (
        <figure aria-live="polite" lang={cur.lang} className="mt-6 w-full rounded-card border border-border bg-bg-elev p-6">
          {cur.outcome ? <p className="text-title font-semibold text-text">{cur.outcome}</p> : null}
          <blockquote className={cn('text-body text-text', cur.outcome && 'mt-2')}>
            <p>{cur.quote}</p>
          </blockquote>
          <figcaption className="mt-4 text-sm">
            <span className="font-medium text-text">{cur.name}</span>
            {cur.role || cur.company ? <span className="text-text-muted">, {[cur.role, cur.company].filter(Boolean).join(', ')}</span> : null}
          </figcaption>
        </figure>
      ) : null}
    </section>
  )
}
