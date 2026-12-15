import * as React from 'react'
import { cn } from './_cn'

// Share breakdown: one card that answers "how much in all, what is it made of, and how is each part doing". The total
// on top with when and where it was measured, one stacked bar of the shares under it with a legend that says each
// share in words and figures, and an optional list of the parts with their value and change. The bar is a picture of
// the legend and hidden from assistive tech; the legend is a list a screen reader reads in order. Shares take the
// --chart-* ramp in order, neutral steps unless a theme colors the ramp, with a gap of the surface between them so
// they read apart without a border. A change carries its sign and the word up or down, not color alone.
// Follows patterns/kpi-stat-tile (one number first, its source and time with it) and patterns/ranked-bar-chart (the
// parts in order of size, the figure beside each).
// Written for this registry; idea from Stats Card (Crypto Stats Card) by ravikatiyar162 on 21st.dev,
// https://21st.dev/@ravikatiyar162/components/stats-card-2, license unknown, so no code was taken. Left out on
// purpose: the animation library, the coin logos and the green and red tinted change pills.

export interface Share {
  id: string
  name: string
  value: number
  /** The value as shown, when it differs from the plain number. */
  display?: string
}

export interface BreakdownRow {
  id: string
  name: string
  /** A few words under the name, for example a ticker or a team. */
  detail?: string
  /** The figure as shown, for example "$64,210". */
  value: string
  /** Change over the period in percent; leave out when there is none. */
  change?: number
}

export interface ShareBreakdownProps extends React.HTMLAttributes<HTMLElement> {
  title: string
  /** The total as shown, for example "$2.41T". */
  total: string
  /** When and where the total was measured. */
  source?: React.ReactNode
  shares: Share[]
  /** Parts listed under the legend. */
  rows?: BreakdownRow[]
  rowsTitle?: string
  /** Over what the changes run, for example "24 h". */
  period?: string
  labels?: { up?: string; down?: string; flat?: string; share?: string; changeOver?: string }
}

const RAMP = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)']

export function ShareBreakdown({ title, total, source, shares, rows, rowsTitle, period, labels, className, ...props }: ShareBreakdownProps) {
  const L = { up: 'up', down: 'down', flat: 'no change', share: 'share', changeOver: 'Change over', ...labels }
  const titleId = React.useId()
  const sum = shares.reduce((a, s) => a + Math.max(0, s.value), 0) || 1
  const pct = (v: number) => (Math.max(0, v) / sum) * 100

  return (
    <article aria-labelledby={titleId} className={cn('min-w-0 rounded-card border border-border bg-bg-elev p-5', className)} {...props}>
      <h3 id={titleId} className="text-sm font-medium text-text-muted">
        {title}
      </h3>
      <p className="mt-1 text-h1 font-semibold tabular-nums text-text">{total}</p>
      {source ? <p className="mt-1 text-caption text-text-subtle">{source}</p> : null}

      <div aria-hidden="true" className="mt-5 flex h-2 gap-0.5 overflow-hidden rounded-pill">
        {shares.map((s, i) => (
          <span key={s.id} className="h-full min-w-0.5" style={{ width: `${pct(s.value)}%`, background: RAMP[i % RAMP.length] }} />
        ))}
      </div>
      <ul className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">
        {shares.map((s, i) => (
          <li key={s.id} className="flex min-h-8 items-center gap-2 text-sm">
            <span aria-hidden="true" className="size-2.5 shrink-0 rounded-sm" style={{ background: RAMP[i % RAMP.length] }} />
            <span className="min-w-0 flex-1 truncate text-text">{s.name}</span>
            <span className="tabular-nums text-text">
              {pct(s.value).toFixed(1)}%<span className="sr-only"> {L.share}</span>
            </span>
            {s.display ? <span className="tabular-nums text-text-muted">{s.display}</span> : null}
          </li>
        ))}
      </ul>

      {rows?.length ? (
        <>
          {rowsTitle ? <h4 className="mt-5 text-sm font-medium text-text-muted">{rowsTitle}</h4> : null}
          <ul className={cn('divide-y divide-border-soft border-t border-border-soft', rowsTitle ? 'mt-2' : 'mt-5')}>
            {rows.map((r) => {
              const dir = r.change === undefined ? null : r.change > 0 ? 'up' : r.change < 0 ? 'down' : 'flat'
              return (
                <li key={r.id} className="flex min-h-12 items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-text">{r.name}</span>
                    {r.detail ? <span className="block truncate text-caption text-text-subtle">{r.detail}</span> : null}
                  </span>
                  <span className="text-sm tabular-nums text-text">{r.value}</span>
                  {dir ? (
                    <span
                      className={cn(
                        'w-20 text-right text-sm tabular-nums',
                        dir === 'up' ? 'text-delta-up' : dir === 'down' ? 'text-delta-down' : 'text-text-muted',
                      )}
                    >
                      {r.change! > 0 ? '+' : ''}
                      {r.change!.toFixed(1)}%
                      <span className="sr-only">
                        {' '}
                        {L[dir]}
                        {period ? `, ${period}` : ''}
                      </span>
                    </span>
                  ) : null}
                </li>
              )
            })}
          </ul>
          {period ? <p className="mt-2 text-caption text-text-subtle">{L.changeOver} {period}</p> : null}
        </>
      ) : null}
    </article>
  )
}
