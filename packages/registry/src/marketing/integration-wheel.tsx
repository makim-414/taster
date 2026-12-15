'use client'

import * as React from 'react'
import { cn } from '../blocks/_cn'
import { safeHref } from '../blocks/_url'
import { useReducedMotion } from '../motion/_motion'

// Integration wheel: the "works with the tools you have" section. On one side the heading, a line of copy and the
// integrations as a plain list of names, each a link to its setup page; on the other, the same tools as discs on one
// hairline circle around your own mark, joined to it by a single line at the top. Every few seconds the wheel turns
// one slot so the next tool reaches the top, and its name and one line under the wheel say what it does. Pointing at
// or focusing a name in the list turns that tool to the top. The wheel stops while the pointer or focus is in the
// section, while it is off screen or the tab is hidden, and never turns under reduced motion. The discs are a picture
// of the list, so assistive tech reads the list only. Transforms only, on the ease token.
// Follows patterns/connection-diagram (your product in the middle, the systems it talks to around it).
// Written for this registry; idea from Tool Wheel by louisstudios on 21st.dev,
// https://21st.dev/@louisstudios/components/tool-wheel, MIT as listed but with no source repository to trace, so no
// code was taken. Left out on purpose: the red signal looping through the hub and the code glyphs drifting across.

export interface WheelTool {
  id: string
  name: string
  /** The tool's own mark, about 24px. */
  icon: React.ReactNode
  /** One line on what the integration does. */
  description?: string
  /** Setup page: http, https or a relative path. */
  href?: string
}

export interface IntegrationWheelProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  title: string
  lead?: React.ReactNode
  /** Your product's mark in the middle. */
  center: React.ReactNode
  tools: WheelTool[]
  /** Milliseconds between turns. Default 2800. */
  interval?: number
  /** A link under the list, for example to the full directory. */
  more?: { label: string; href: string }
}

export function IntegrationWheel({ title, lead, center, tools, interval = 2800, more, className, ...props }: IntegrationWheelProps) {
  const titleId = React.useId()
  const root = React.useRef<HTMLElement | null>(null)
  const reduced = useReducedMotion()
  const [turn, setTurn] = React.useState(0)
  const [held, setHeld] = React.useState(false)
  const [onScreen, setOnScreen] = React.useState(false)
  const [tabHidden, setTabHidden] = React.useState(false)
  const n = tools.length
  const active = n ? ((turn % n) + n) % n : 0
  const paused = held || !onScreen || tabHidden || reduced || n < 2

  React.useEffect(() => {
    const el = root.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setOnScreen(true)
      return
    }
    const io = new IntersectionObserver(([e]) => setOnScreen(Boolean(e?.isIntersecting)), { threshold: 0.2 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  React.useEffect(() => {
    const sync = () => setTabHidden(document.visibilityState === 'hidden')
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  React.useEffect(() => {
    if (paused) return
    const t = window.setInterval(() => setTurn((v) => v + 1), interval)
    return () => window.clearInterval(t)
  }, [paused, interval])

  // Turn the shortest way to a chosen tool.
  const show = (i: number) => setTurn((v) => {
    const cur = ((v % n) + n) % n
    let d = i - cur
    if (d > n / 2) d -= n
    if (d < -n / 2) d += n
    return v + d
  })

  const step = n ? 360 / n : 0
  const ease = reduced ? '' : 'transition-transform duration-[700ms] ease-in-out'
  const cur = tools[active]
  const moreHref = safeHref(more?.href)

  return (
    <section
      ref={root}
      aria-labelledby={titleId}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setHeld(false)}
      className={cn('grid min-w-0 items-center gap-10 md:grid-cols-2', className)}
      {...props}
    >
      <div className="min-w-0">
        <h2 id={titleId} className="text-h1 font-semibold text-text">
          {title}
        </h2>
        {lead ? <p className="mt-3 max-w-prose text-body text-text-muted">{lead}</p> : null}
        <ul className="mt-6 grid grid-cols-2 gap-x-4 border-t border-border-soft sm:grid-cols-3">
          {tools.map((t, i) => {
            const href = safeHref(t.href)
            const cls = cn(
              'flex min-h-11 items-center border-b border-border-soft text-sm outline-none transition-colors duration-press ease-out focus-visible:ring-2 focus-visible:ring-ring',
              i === active ? 'text-text' : 'text-text-muted hover:text-text',
            )
            return (
              <li key={t.id} onPointerEnter={() => show(i)}>
                {href ? (
                  <a href={href} onFocus={() => show(i)} className={cls}>
                    {t.name}
                  </a>
                ) : (
                  <span className={cls}>{t.name}</span>
                )}
              </li>
            )
          })}
        </ul>
        {more && moreHref ? (
          <a href={moreHref} className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-text underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {more.label}
          </a>
        ) : null}
      </div>

      <figure aria-hidden="true" className="mx-auto w-full max-w-sm">
        <div className="relative aspect-square w-full overflow-hidden">
          <div className="absolute inset-[12%] rounded-pill border border-border" />
          <div className="absolute left-1/2 top-[12%] h-[38%] w-px -translate-x-1/2 bg-text-subtle" />
          <div className="absolute left-1/2 top-1/2 flex size-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-pill border border-border bg-bg-elev text-text">
            {center}
          </div>
          <div className={cn('absolute inset-[12%]', ease)} style={{ transform: `rotate(${-turn * step}deg)` }}>
            {tools.map((t, i) => (
              <div key={t.id} className="absolute inset-0" style={{ transform: `rotate(${i * step}deg)` }}>
                <div
                  className={cn(
                    'absolute left-1/2 top-0 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-pill border bg-bg-elev transition-colors duration-dropdown ease-out',
                    i === active ? 'border-text text-text' : 'border-border text-text-muted',
                  )}
                >
                  <div className={cn('flex size-6 items-center justify-center', ease)} style={{ transform: `rotate(${turn * step - i * step}deg)` }}>
                    {t.icon}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        {cur ? (
          <figcaption className="mt-2 text-center">
            <span className="block text-sm font-medium text-text">{cur.name}</span>
            {cur.description ? <span className="mt-0.5 block text-sm text-text-muted">{cur.description}</span> : null}
          </figcaption>
        ) : null}
      </figure>
    </section>
  )
}
