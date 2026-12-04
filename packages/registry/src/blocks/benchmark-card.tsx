import * as React from 'react'
import { cn } from './_cn'

// Benchmark card: one measure of yours against a benchmark and named competitors. Your value is the large number
// with its rank beside it ("2nd of 5"), then one row per entry, best first, each with its name, a bar from zero
// and its value in tabular figures. Your bar is the accent and the others one neutral step, so the color says
// "this one is you" and nothing else (AC-13). The benchmark is a thin tick across every bar with its name and value
// in the legend under them. lowerIsBetter flips the order for times, costs and error rates.
// Rows are a real list with the values in text, so a screen reader reads names and numbers, not bar lengths.
// Follows patterns/ranked-bar-chart (axis from zero, best first, one hue).
// Written for this registry; idea from Performance Benchmark Card by kavikatiyar on 21st.dev,
// https://21st.dev/@kavikatiyar/components/performance-benchmark-card, license not confirmed (no code taken). Left out
// on purpose: the green and red verdict colors, the glowing progress ring and the gradient background.

export interface BenchmarkEntry {
  name: string
  value: number
  /** The entry the card is about. One entry should have it. */
  you?: boolean
}

export interface BenchmarkCardProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** The measure and its period, for example "Median page load, March". */
  title: string
  entries: BenchmarkEntry[]
  /** A reference value drawn as a tick across the bars, for example the industry median. */
  benchmark?: { label: string; value: number }
  format?: (n: number) => string
  /** Sort ascending and rank the smallest first: times, costs, error rates. */
  lowerIsBetter?: boolean
  /** One plain sentence under the number, for example what the rank means. */
  verdict?: React.ReactNode
  /** Where the numbers come from. */
  source?: React.ReactNode
  /** Words around the rank and the own entry. */
  labels?: { you?: string; rank?: (rank: number, total: number) => string }
}

function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'
  return `${n}${s}`
}

export function BenchmarkCard({
  title,
  entries,
  benchmark,
  format = (n) => String(n),
  lowerIsBetter = false,
  verdict,
  source,
  labels,
  className,
  ...props
}: BenchmarkCardProps) {
  const titleId = React.useId()
  const youWord = labels?.you ?? 'you'
  const rankText = labels?.rank ?? ((r: number, t: number) => `${ordinal(r)} of ${t}`)
  const sorted = [...entries].sort((a, b) => (lowerIsBetter ? a.value - b.value : b.value - a.value))
  const youIndex = sorted.findIndex((e) => e.you)
  const you = sorted[youIndex]
  const max = Math.max(...entries.map((e) => e.value), benchmark?.value ?? 0) || 1
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`

  return (
    <section
      aria-labelledby={titleId}
      className={cn('flex min-w-0 flex-col gap-5 rounded-card border border-border bg-bg-elev p-5', className)}
      {...props}
    >
      <div>
        <h3 id={titleId} className="text-sm font-reg text-text-subtle">
          {title}
        </h3>
        {you ? (
          <p className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-h2 font-semibold tabular-nums tracking-[-0.02em] text-text">{format(you.value)}</span>
            <span className="text-sm tabular-nums text-text-muted">{rankText(youIndex + 1, sorted.length)}</span>
          </p>
        ) : null}
        {verdict ? <p className="mt-1 text-sm text-text-muted">{verdict}</p> : null}
      </div>

      <ol className="flex flex-col gap-3">
        {sorted.map((e) => (
          <li key={e.name} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
            <span className={cn('truncate', e.you ? 'font-medium text-text' : 'text-text-muted')}>
              {e.name}
              {e.you ? <span className="sr-only"> ({youWord})</span> : null}
            </span>
            <svg aria-hidden="true" width="100%" height="12" className="block overflow-visible">
              <rect x="0" y="0" height="12" width={pct(e.value)} rx={2} className={e.you ? 'fill-accent' : 'fill-chart-4'} />
              {benchmark ? <line x1={pct(benchmark.value)} x2={pct(benchmark.value)} y1={-4} y2={16} strokeWidth={1} className="stroke-text-subtle" /> : null}
            </svg>
            <span className={cn('text-right tabular-nums', e.you ? 'font-medium text-text' : 'text-text-muted')}>
              {format(e.value)}
            </span>
          </li>
        ))}
      </ol>

      {benchmark || source ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-label text-text-muted">
          {benchmark ? (
            <span className="inline-flex items-center gap-2">
              <svg aria-hidden="true" width="1" height="14" className="block shrink-0">
                <line x1={0.5} x2={0.5} y1={0} y2={14} strokeWidth={1} className="stroke-text-subtle" />
              </svg>
              <span>
                {benchmark.label}, <span className="tabular-nums">{format(benchmark.value)}</span>
              </span>
            </span>
          ) : null}
          {source ? <span className="text-text-subtle">{source}</span> : null}
        </div>
      ) : null}
    </section>
  )
}
