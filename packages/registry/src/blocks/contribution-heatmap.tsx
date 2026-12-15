'use client'

import * as React from 'react'
import { cn } from './_cn'

// Contribution heatmap: a year of daily counts as a calendar grid, one column per week and one row per weekday,
// with the totals that the grid alone does not say (total, longest streak, current streak). One hue: a day with
// nothing is the sunken surface, busier days step through the chart ramp in four levels, and a legend under the
// grid shows the ramp from less to more instead of a list of colors. A missing day inside the range is a dashed
// outline, not a zero; days outside the range are left empty.
// When the box is too narrow for every week at a readable cell size, the grid keeps the most recent weeks and the
// caption says how many it shows, instead of scrolling sideways (RSP-05).
// Pointing at a day, or moving through the days with the arrow keys once the grid has focus (left and right by
// week, up and down by day), shows a tooltip with the date and the count; a polite live region reads it too, and
// the description carries the totals, so the grid is one tab stop and not 365.
// Follows patterns/relationship-charts (the heatmap).
// Written for this registry; idea from Contribution 3D Heatmap by kedhareswer on 21st.dev,
// https://21st.dev/@kedhareswer/components/contribution-skyline, license not confirmed (no code taken). Kept flat on
// purpose: the 3D skyline and its colored lighting are left out; the grid, the tooltip and the streaks stay.

export interface HeatmapDay {
  /** ISO date, YYYY-MM-DD. */
  date: string
  count: number
}

export interface ContributionHeatmapProps extends React.HTMLAttributes<HTMLDivElement> {
  /** One entry per day; days that are missing count as no data. */
  days: HeatmapDay[]
  /** Name of the grid, for example "Deploys, April 2025 to March 2026". */
  label: string
  /** Singular and plural of what is counted. Default ['contribution', 'contributions']. */
  unit?: [string, string]
  /** First day of the week: 0 Sunday, 1 Monday. Default 0. */
  weekStart?: 0 | 1
  /** BCP 47 locale for dates. Default 'en'. */
  locale?: string
  /** Shows total, longest and current streak above the grid. Default true. */
  stats?: boolean
  labels?: {
    total?: string
    longest?: string
    current?: string
    days?: (n: number) => string
    less?: string
    more?: string
    showing?: (weeks: number) => string
  }
}

const DAY = 86400000
const LEVEL = ['fill-bg-sunken', 'fill-chart-4', 'fill-chart-3', 'fill-chart-2', 'fill-chart-1']
const MIN_CELL = 10
const MAX_CELL = 14
const GAP = 3
const LABEL_COL = 32

const parse = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))

interface Cell {
  t: number
  /** Inside the range of the data; days before the first and after the last are empty slots. */
  inRange: boolean
  count: number | null
}

export function ContributionHeatmap({
  days,
  label,
  unit = ['contribution', 'contributions'],
  weekStart = 0,
  locale = 'en',
  stats = true,
  labels,
  className,
  ...props
}: ContributionHeatmapProps) {
  const L = {
    total: 'Total',
    longest: 'Longest streak',
    current: 'Current streak',
    days: (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`,
    less: 'Less',
    more: 'More',
    showing: (w: number) => `Last ${w} weeks`,
    ...labels,
  }
  const descId = React.useId()
  const box = React.useRef<HTMLDivElement | null>(null)
  const [width, setWidth] = React.useState(0)
  const [active, setActive] = React.useState<{ w: number; d: number } | null>(null)
  const [spoken, setSpoken] = React.useState('')

  React.useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setWidth(el.clientWidth)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const model = React.useMemo(() => {
    const counts = new Map(days.map((d) => [parse(d.date), d.count]))
    const ts = [...counts.keys()].sort((a, b) => a - b)
    if (!ts.length) return { weeks: [] as Cell[][], max: 1, total: 0, longest: 0, current: 0 }
    const first = ts[0]
    const last = ts[ts.length - 1]
    const lead = (new Date(first).getUTCDay() - weekStart + 7) % 7
    const weeks: Cell[][] = []
    for (let t = first - lead * DAY; t <= last; t += 7 * DAY) {
      weeks.push(
        Array.from({ length: 7 }, (_, i) => {
          const day = t + i * DAY
          const inRange = day >= first && day <= last
          return { t: day, inRange, count: inRange ? counts.get(day) ?? null : null }
        }),
      )
    }
    let total = 0
    let longest = 0
    let run = 0
    for (let t = first; t <= last; t += DAY) {
      const c = counts.get(t) ?? 0
      total += c
      run = c > 0 ? run + 1 : 0
      longest = Math.max(longest, run)
    }
    return { weeks, max: Math.max(...counts.values(), 1), total, longest, current: run }
  }, [days, weekStart])

  const fit = width ? Math.max(1, Math.floor((width - LABEL_COL + GAP) / (MIN_CELL + GAP))) : model.weeks.length
  const weeks = model.weeks.slice(-fit)
  const cut = weeks.length < model.weeks.length
  const cell = width ? Math.min(MAX_CELL, Math.floor((width - LABEL_COL + GAP) / Math.max(weeks.length, 1) - GAP)) : MAX_CELL
  const level = (c: number) => (c <= 0 ? 0 : Math.min(4, Math.ceil((c / model.max) * 4)))
  const dateText = (t: number, long = false) =>
    new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'short', day: 'numeric', ...(long ? { weekday: 'short', year: 'numeric' } : {}) }).format(t)
  const countText = (c: number) => `${c.toLocaleString(locale)} ${c === 1 ? unit[0] : unit[1]}`
  const say = (c: Cell) => `${c.count === null ? 'No data' : countText(c.count)}, ${dateText(c.t, true)}`

  // Month names over the first week that holds the 1st, skipped when the previous name is too close.
  const months: { col: number; text: string }[] = []
  weeks.forEach((wk, i) => {
    const firstOfMonth = wk.find((c) => c.inRange && new Date(c.t).getUTCDate() === 1)
    if (!firstOfMonth && i !== 0) return
    const t = firstOfMonth ? firstOfMonth.t : wk[0].t
    if (months.length && i - months[months.length - 1].col < 3) {
      if (firstOfMonth) months[months.length - 1] = { col: i, text: new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'short' }).format(t) }
      return
    }
    months.push({ col: i, text: new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'short' }).format(t) })
  })
  const weekdays = Array.from({ length: 7 }, (_, d) =>
    new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short' }).format(Date.UTC(2024, 0, 7 + ((d + weekStart) % 7))),
  )

  const lastDay = () => {
    for (let w = weeks.length - 1; w >= 0; w--)
      for (let d = 6; d >= 0; d--) if (weeks[w][d].inRange) return { w, d }
    return { w: 0, d: 0 }
  }
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const a = active ?? lastDay()
    const move: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    let next: { w: number; d: number } | null = null
    if (move[e.key]) next = { w: a.w + move[e.key][0], d: a.d + move[e.key][1] }
    else if (e.key === 'Home') next = { w: 0, d: a.d }
    else if (e.key === 'End') next = lastDay()
    else if (e.key === 'Escape') setActive(null)
    if (!next) return
    e.preventDefault()
    next = { w: Math.max(0, Math.min(weeks.length - 1, next.w)), d: Math.max(0, Math.min(6, next.d)) }
    if (!weeks[next.w][next.d].inRange) return
    setActive(next)
    setSpoken(say(weeks[next.w][next.d]))
  }

  const tip = active && weeks[active.w] ? weeks[active.w][active.d] : null
  const step = cell + GAP
  const tipLeft = active ? LABEL_COL + active.w * step + cell / 2 : 0
  const tipShift = active ? (active.w < 6 ? '-15%' : active.w > weeks.length - 7 ? '-85%' : '-50%') : '-50%'

  return (
    <div className={cn('flex min-w-0 flex-col gap-4', className)} {...props}>
      {stats ? (
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          {[
            [L.total, countText(model.total)],
            [L.longest, L.days(model.longest)],
            [L.current, L.days(model.current)],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-label text-text-subtle">{k}</dt>
              <dd className="mt-0.5 text-sm font-medium tabular-nums text-text">{v}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div ref={box} className="relative min-w-0">
        <div aria-hidden="true" className="relative mb-1 h-4 text-micro text-text-subtle" style={{ marginLeft: LABEL_COL }}>
          {months.map((mo) => (
            <span key={mo.col} className="absolute top-0 whitespace-nowrap" style={{ left: mo.col * step }}>
              {mo.text}
            </span>
          ))}
        </div>
        <div className="flex">
          <div aria-hidden="true" className="relative shrink-0 text-micro leading-none text-text-subtle" style={{ width: LABEL_COL }}>
            {weekdays.map((wd, d) =>
              d % 2 === 1 ? (
                <span key={d} className="absolute left-0 flex items-center" style={{ top: d * step, height: cell }}>
                  {wd}
                </span>
              ) : null,
            )}
          </div>
          <div
            role="group"
            tabIndex={0}
            aria-label={label}
            aria-describedby={descId}
            onKeyDown={onKeyDown}
            onFocus={(e) => {
              if (e.currentTarget.matches(':focus-visible')) setActive((a) => a ?? lastDay())
            }}
            onBlur={() => setActive(null)}
            onPointerLeave={() => setActive(null)}
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              const w = Math.floor((e.clientX - r.left) / step)
              const d = Math.floor((e.clientY - r.top) / step)
              const c = weeks[w]?.[d]
              if (c?.inRange && (active?.w !== w || active?.d !== d)) setActive({ w, d })
            }}
            className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          >
            {/* One SVG for the whole grid: a year is 371 cells, and rects keep it one element to lay out. */}
            <svg aria-hidden="true" width={weeks.length * step - GAP} height={7 * step - GAP} className="block">
              {weeks.map((wk, w) =>
                wk.map((c, d) =>
                  c.inRange ? (
                    <rect
                      key={c.t}
                      x={w * step + (c.count === null ? 0.5 : 0)}
                      y={d * step + (c.count === null ? 0.5 : 0)}
                      width={c.count === null ? cell - 1 : cell}
                      height={c.count === null ? cell - 1 : cell}
                      rx={2}
                      strokeDasharray={c.count === null ? '2 2' : undefined}
                      className={c.count === null ? 'fill-none stroke-border' : LEVEL[level(c.count)]}
                    />
                  ) : null,
                ),
              )}
              {tip && active ? (
                <rect x={active.w * step - 1.5} y={active.d * step - 1.5} width={cell + 3} height={cell + 3} rx={3} strokeWidth={1.5} className="fill-none stroke-text" />
              ) : null}
            </svg>
          </div>
        </div>
        {tip && active ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-border bg-bg-popover px-2 py-1 text-caption shadow-pop"
            style={{ left: tipLeft, top: 20 + active.d * step - 6, transform: `translate(${tipShift}, -100%)` }}
          >
            <span className="font-medium tabular-nums text-text">{tip.count === null ? 'No data' : countText(tip.count)}</span>
            <span className="ml-2 text-text-muted">{dateText(tip.t)}</span>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-label text-text-subtle">
        <span>{cut ? L.showing(weeks.length) : ''}</span>
        <span aria-hidden="true" className="inline-flex items-center gap-1.5">
          {L.less}
          <svg width={LEVEL.length * (MIN_CELL + GAP) - GAP} height={MIN_CELL} className="block">
            {LEVEL.map((cls, i) => (
              <rect key={cls} x={i * (MIN_CELL + GAP)} y={0} width={MIN_CELL} height={MIN_CELL} rx={2} className={cls} />
            ))}
          </svg>
          {L.more}
        </span>
      </div>

      <p id={descId} className="sr-only">
        {`${L.total} ${countText(model.total)}. ${L.longest} ${L.days(model.longest)}. ${L.current} ${L.days(model.current)}.`}
        {cut ? ` ${L.showing(weeks.length)}.` : ''}
      </p>
      <p aria-live="polite" className="sr-only">
        {spoken}
      </p>
    </div>
  )
}
