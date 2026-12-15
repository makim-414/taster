'use client'

import * as React from 'react'
import { cn } from '../blocks/_cn'
import { safeHref } from '../blocks/_url'
import { useReducedMotion } from '../motion/_motion'

// Tabbed showcase: one framed card that shows a product's parts one at a time. A short list of tabs (a name and one
// line each) beside a large picture of that part of the product; choosing a tab slides a quiet band behind it and
// fades the picture to the matching screen. A real tab list: the arrow keys, Home and End move between tabs and
// choose them, only the chosen tab is in the tab order, and the picture area is the one tab panel, named by the
// chosen tab, with the screen's description as its picture's text. Beside the picture from 640px up, above it on
// phones; nothing scrolls sideways. The band and the fade run on the duration tokens and are instant under
// reduced motion; nothing changes on its own.
// Follows patterns/tabbed-product-showcase (the product itself in the frame, the tabs as the way through it).
// Written for this registry; idea from Bento Card by 0xUrvish on 21st.dev,
// https://21st.dev/@0xUrvish/components/bento-card, MIT as listed but with no source repository to trace, so no code
// was taken. Left out on purpose: the animation library, the icon set and the bento of smaller cards around it.

export interface ShowcaseTab {
  id: string
  label: string
  /** One line under the label. */
  description?: string
  /** The screen for this tab, about 16 by 10. */
  image: string
  /** What the screen shows. */
  alt: string
  lang?: string
}

export interface TabbedShowcaseProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  title: string
  lead?: React.ReactNode
  tabs: ShowcaseTab[]
  defaultTab?: string
  /** A link under the tabs, for example to a tour. */
  link?: { label: string; href: string }
  /** Name of the tab list for assistive tech. Default the title. */
  listLabel?: string
}

export function TabbedShowcase({ title, lead, tabs, defaultTab, link, listLabel, className, ...props }: TabbedShowcaseProps) {
  const reduced = useReducedMotion()
  const id = React.useId()
  const [cur, setCur] = React.useState(Math.max(0, tabs.findIndex((t) => t.id === defaultTab)))
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])
  const [band, setBand] = React.useState<[number, number]>([0, 0])
  const href = safeHref(link?.href)

  React.useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[cur]
      if (el) setBand([el.offsetTop, el.offsetHeight])
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    const el = refs.current[cur]?.parentElement
    if (el) ro.observe(el)
    return () => ro.disconnect()
  }, [cur])

  function onKey(e: React.KeyboardEvent) {
    const last = tabs.length - 1
    const to =
      e.key === 'ArrowDown' || e.key === 'ArrowRight' ? (cur === last ? 0 : cur + 1)
      : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? (cur === 0 ? last : cur - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : -1
    if (to < 0) return
    e.preventDefault()
    setCur(to)
    refs.current[to]?.focus()
  }

  const fade = reduced ? '' : 'transition-opacity duration-modal ease-out'

  return (
    <section aria-labelledby={`${id}-title`} className={cn('min-w-0 rounded-xl border border-border bg-bg-elev p-5 md:p-8', className)} {...props}>
      <div className="grid min-w-0 gap-8 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:items-start lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="text-h2 font-semibold text-text">
            {title}
          </h2>
          {lead ? <p className="mt-2 text-body text-text-muted">{lead}</p> : null}
          <div role="tablist" aria-label={listLabel ?? title} aria-orientation="vertical" onKeyDown={onKey} className="relative mt-6 grid gap-1">
            <span
              aria-hidden="true"
              className={cn('pointer-events-none absolute inset-x-0 top-0 rounded-md bg-bg-sunken', !reduced && 'transition-[transform,height] duration-dropdown ease-out')}
              style={{ height: band[1], transform: `translateY(${band[0]}px)` }}
            />
            {tabs.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => {
                  refs.current[i] = el
                }}
                id={`${id}-tab-${i}`}
                role="tab"
                type="button"
                lang={t.lang}
                aria-selected={i === cur}
                aria-controls={`${id}-panel`}
                tabIndex={i === cur ? 0 : -1}
                onClick={() => setCur(i)}
                className="relative min-h-11 rounded-md px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className={cn('block text-sm font-medium', i === cur ? 'text-text' : 'text-text-muted')}>{t.label}</span>
                {t.description ? <span className="mt-0.5 block text-sm text-text-muted">{t.description}</span> : null}
              </button>
            ))}
          </div>
          {link && href ? (
            <a href={href} className="mt-4 inline-flex min-h-11 items-center px-3 text-sm font-medium text-text underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {link.label}
            </a>
          ) : null}
        </div>
        <div
          id={`${id}-panel`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-${cur}`}
          tabIndex={0}
          className="relative aspect-[16/10] min-w-0 overflow-hidden rounded-lg border border-border bg-bg-sunken outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {tabs.map((t, i) => (
            <img
              key={t.id}
              src={t.image}
              alt={i === cur ? t.alt : ''}
              aria-hidden={i === cur ? undefined : true}
              loading={i === cur ? 'eager' : 'lazy'}
              className={cn('absolute inset-0 size-full object-cover object-left-top', fade, i === cur ? 'opacity-100' : 'opacity-0')}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
