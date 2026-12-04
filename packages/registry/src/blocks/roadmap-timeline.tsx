import * as React from 'react'
import { cn } from './_cn'
import { safeHref } from './_url'

// Roadmap timeline: what shipped, what is being built and what comes next, period by period. From the md
// breakpoint the periods sit side by side on one horizontal line, oldest first; below it the same list turns into a
// vertical timeline with the line on the left, so a phone never scrolls sideways (RSP-05). Each period has a mark on
// the line (filled for done, an accent ring for now, hollow for next), its name, its state in plain words and its
// items. The line is solid up to the current period and a hairline after it. No tinted status pills (AC-04), no
// colored dots (AC-08): the marks are neutral shapes, and the one accent is a ring.
// Follows patterns/vertical-event-timeline (a roadmap by quarter, oldest first).
// Written for this registry; idea from Product Timeline by hyperiux on 21st.dev, https://21st.dev/@hyperiux/components/timeline,
// license not confirmed (no code taken). Left out on purpose: the scroll-driven animation and the glowing progress line.

export type RoadmapStatus = 'done' | 'now' | 'next'

export interface RoadmapItem {
  id: string
  title: string
  description?: string
  /** http, https or mailto, or a relative path. Any other scheme leaves plain text. */
  href?: string
  lang?: string
}

export interface RoadmapPeriod {
  id: string
  /** For example "Q1 2026". */
  label: string
  status: RoadmapStatus
  items: RoadmapItem[]
}

export interface RoadmapTimelineProps extends React.HTMLAttributes<HTMLOListElement> {
  periods: RoadmapPeriod[]
  label?: string
  statusLabels?: Partial<Record<RoadmapStatus, string>>
}

const STATUS: Record<RoadmapStatus, string> = { done: 'Shipped', now: 'In progress', next: 'Planned' }

function Node({ status }: { status: RoadmapStatus }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="absolute left-0 top-0 block">
      {status === 'done' ? <circle cx="6" cy="6" r="6" className="fill-text-muted" /> : null}
      {status === 'now' ? <circle cx="6" cy="6" r="5" strokeWidth={2} className="fill-bg stroke-accent" /> : null}
      {status === 'next' ? <circle cx="6" cy="6" r="5.5" strokeWidth={1} className="fill-bg stroke-text-subtle" /> : null}
    </svg>
  )
}

export function RoadmapTimeline({ periods, label = 'Roadmap', statusLabels, className, style, ...props }: RoadmapTimelineProps) {
  const words = { ...STATUS, ...statusLabels }
  return (
    <ol
      aria-label={label}
      className={cn('flex min-w-0 flex-col md:grid', className)}
      style={{ gridTemplateColumns: `repeat(${Math.max(periods.length, 1)}, minmax(0, 1fr))`, ...style }}
      {...props}
    >
      {periods.map((p, i) => {
        const last = i === periods.length - 1
        const solid = p.status === 'done'
        return (
          <li
            key={p.id}
            aria-current={p.status === 'now' ? 'step' : undefined}
            className={cn(
              'relative min-w-0 pl-8 md:pl-0 md:pr-6 md:pt-8',
              !last && 'pb-8 md:pb-0',
              // The line is a pseudo-element: vertical on the left below md, horizontal along the top from md.
              'before:absolute before:w-px md:before:left-0 md:before:right-0 md:before:top-1.5 md:before:h-px md:before:w-auto md:before:block',
              last ? 'before:hidden' : 'before:bottom-0 before:left-1.5 before:top-4',
              solid ? 'before:bg-text-muted' : 'before:bg-border',
            )}
          >
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 md:-mt-0.5">
              <h3 className="text-sm font-semibold tabular-nums text-text">{p.label}</h3>
              <span className="text-label text-text-subtle">{words[p.status]}</span>
            </div>
            <ul className="mt-3 flex flex-col gap-3">
              {p.items.map((it) => {
                const href = safeHref(it.href)
                return (
                  <li key={it.id} lang={it.lang} className="min-w-0">
                    {href ? (
                      <a href={href} className="text-sm font-medium text-text underline decoration-border underline-offset-4 outline-none transition-colors duration-press hover:decoration-text focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring">
                        {it.title}
                      </a>
                    ) : (
                      <p className="text-sm font-medium text-text">{it.title}</p>
                    )}
                    {it.description ? <p className="mt-0.5 text-label text-text-muted">{it.description}</p> : null}
                  </li>
                )
              })}
            </ul>
            {/* Last in the markup and placed on the line by position, so the period reads heading first. */}
            <Node status={p.status} />
          </li>
        )
      })}
    </ol>
  )
}
