import * as React from 'react'
import { cn } from './_cn'
import { StatDeltaText, type StatDelta } from './kpi'
import { MiniBars, type MiniBarDatum } from './mini-bars'

// Activity card: one number for a period and the bars it is made of. The title says what is counted, the value is
// the total for the period, the delta says against what, and the bars below show the days (or hours) with the
// latest one in the accent and a tooltip on each. Optional facts under a hairline answer the next question (the
// busiest day, the daily average) in small type, so the card keeps one large number (CMP-06).
// Built from blocks/kpi (the delta) and blocks/mini-bars (the bars). Follows patterns/kpi-stat-tile.
// Written for this registry; idea from Stats Card by kavikatiyar on 21st.dev, https://21st.dev/@kavikatiyar/components/stats-card,
// license not confirmed (no code taken). Left out on purpose: the gradient bars, the icon tile in the corner and
// the motion library; the bars grow in once, from a sliver, and stand still under reduced motion.

export interface ActivityFact {
  label: string
  value: string
}

export interface ActivityCardProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** What is counted and over what period, for example "Focus time, this week". */
  title: string
  value: string
  delta?: StatDelta
  /** What the delta is against, for example "vs last week". */
  sub?: string
  data: MiniBarDatum[]
  /** Bar drawn in the accent. Default the last one; null for none. */
  highlight?: number | null
  format?: (n: number) => string
  /** Name of the bars for a screen reader. Default `${title}, by day`. */
  chartLabel?: string
  facts?: ActivityFact[]
  footer?: React.ReactNode
}

export function ActivityCard({
  title,
  value,
  delta,
  sub,
  data,
  highlight,
  format,
  chartLabel,
  facts,
  footer,
  className,
  ...props
}: ActivityCardProps) {
  const titleId = React.useId()
  return (
    <section
      aria-labelledby={titleId}
      className={cn('flex min-w-0 flex-col gap-4 rounded-card border border-border bg-bg-elev p-5', className)}
      {...props}
    >
      <div>
        <h3 id={titleId} className="text-sm font-reg text-text-subtle">
          {title}
        </h3>
        <p className="mt-2 text-h2 font-semibold tabular-nums tracking-[-0.02em] text-text">{value}</p>
        {(delta || sub) && (
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            {delta && <StatDeltaText delta={delta} />}
            {sub && <span className="whitespace-nowrap text-text-muted">{sub}</span>}
          </p>
        )}
      </div>
      <MiniBars data={data} highlight={highlight} format={format} label={chartLabel ?? `${title}, by day`} height={72} stagger />
      {facts?.length ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border-soft pt-4 sm:grid-cols-3">
          {facts.map((f) => (
            <div key={f.label} className="min-w-0">
              <dt className="text-label text-text-subtle">{f.label}</dt>
              <dd className="mt-0.5 text-sm font-medium tabular-nums text-text">{f.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {footer ? <div className="text-label text-text-muted">{footer}</div> : null}
    </section>
  )
}
