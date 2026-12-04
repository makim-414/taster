import * as React from 'react'
import { cn } from './_cn'
import { safeHref } from './_url'
import { StatDeltaText, type StatDelta } from './kpi'

// Linked stat: a KPI tile with its trend drawn as a quiet area under the number and a link along the bottom edge to
// the report behind it. The area is one neutral line with a flat fill of the same color at low opacity, no
// gradient and no axis; the delta is the only color on the card, as on blocks/kpi. The link names its stat for
// screen readers ("View report: Active accounts"), so a row of these does not read as four links with one name.
// Lay several out in a grid for the top of a dashboard (patterns/dashboard-zones, zone 1).
// Follows patterns/kpi-stat-tile and patterns/line-area-chart (a light inline chart inside a card).
// Written for this registry; idea from Stats cards with links by ephraimduncan on 21st.dev,
// https://21st.dev/@ephraimduncan/components/stats-cards-with-links, license not confirmed (no code taken).

export interface LinkedStatProps extends React.HTMLAttributes<HTMLElement> {
  label: string
  value: string
  delta?: StatDelta
  /** What the delta is against, for example "vs last month". */
  sub?: string
  /** Points of the trend, oldest first. Leave out for a tile without the area. */
  data?: number[]
  /** Name of the area chart for a screen reader. Default `${label}, trend`. */
  chartLabel?: string
  /** The report behind the number: http, https or mailto, or a relative path. Any other scheme hides the link. */
  href?: string
  linkLabel?: string
}

function Area({ data, name }: { data: number[]; name: string }) {
  const W = 100
  const H = 32
  const min = Math.min(...data)
  const span = Math.max(...data) - min || 1
  const step = W / Math.max(data.length - 1, 1)
  const pts = data.map((v, i) => `${(i * step).toFixed(2)},${(H - 2 - ((v - min) / span) * (H - 4)).toFixed(2)}`)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height="48" role="img" aria-label={name} className="block text-text-muted">
      <title>{name}</title>
      <polygon points={`0,${H} ${pts.join(' ')} ${W},${H}`} fill="currentColor" fillOpacity={0.1} />
      <polyline points={pts.join(' ')} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function LinkedStat({
  label,
  value,
  delta,
  sub,
  data,
  chartLabel,
  href: rawHref,
  linkLabel = 'View report',
  className,
  ...props
}: LinkedStatProps) {
  const labelId = React.useId()
  const href = safeHref(rawHref)
  return (
    <article
      aria-labelledby={labelId}
      className={cn('flex min-w-0 flex-col overflow-hidden rounded-card border border-border bg-bg-elev', className)}
      {...props}
    >
      <div className="p-5 pb-4">
        <h3 id={labelId} className="text-sm font-reg text-text-subtle">
          {label}
        </h3>
        <p className="mt-2 text-h2 font-semibold tabular-nums tracking-[-0.02em] text-text">{value}</p>
        {(delta || sub) && (
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            {delta && <StatDeltaText delta={delta} />}
            {sub && <span className="whitespace-nowrap text-text-muted">{sub}</span>}
          </p>
        )}
      </div>
      {data && data.length > 1 ? (
        <div className="mt-auto px-5 pb-4">
          <Area data={data} name={chartLabel ?? `${label}, trend`} />
        </div>
      ) : null}
      {href ? (
        <a
          href={href}
          className="group flex min-h-11 items-center justify-between gap-2 border-t border-border px-5 text-sm text-text-muted outline-none transition-colors duration-press ease-out hover:bg-bg-sunken hover:text-text focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <span>
            {linkLabel}
            <span className="sr-only">: {label}</span>
          </span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
            <path d="m9 6 6 6-6 6" />
          </svg>
        </a>
      ) : null}
    </article>
  )
}
