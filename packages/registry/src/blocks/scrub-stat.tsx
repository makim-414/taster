'use client'

import * as React from 'react'
import { cn } from './_cn'
import { StatDeltaText, type StatDeltaDir } from './kpi'
import { useInViewOnce, useReducedMotion } from '../motion/_motion'

// Scrub stat: a KPI card whose headline follows the chart. The card opens on the latest value and its change since
// the first point; pointing along the line, dragging a finger across it, or pressing the arrow keys once the chart
// has focus moves a marker, and the headline, the date under it and the change all switch to that point. Leaving the
// chart goes back to the latest value. The highest point carries a small ring and the word "Peak" in its tooltip, so
// the best day is found without scrubbing. The line draws itself in once, left to right, the first time the card is
// seen (a clip-path, no layout), and is simply there under reduced motion. One tab stop, a slider for assistive tech
// (Home and End jump to the ends), with the point in words as its value text.
// Follows patterns/kpi-stat-tile and patterns/line-area-chart.
// Written for this registry; idea from Market Card and Peak Chart by louisstudios on 21st.dev,
// https://21st.dev/@louisstudios/components/market-card and https://21st.dev/@louisstudios/components/peak-chart,
// MIT as listed but with no source repository to trace, so no code was taken. Left out on purpose: the navy card,
// the blue glow that follows the marker, the pulsing peak dot and the rolling digits.

export interface ScrubPoint {
  /** The point's date or period in words, for example "12 Mar". */
  label: string
  value: number
}

export interface ScrubStatProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  label: string
  data: ScrubPoint[]
  /** Formats a value, for example (n) => `$${n.toFixed(2)}`. */
  format?: (n: number) => string
  /** For metrics where up is not simply good: the change keeps its sign and loses its color. */
  neutral?: boolean
  /** Marks the highest point. Default true. */
  peak?: boolean
  /** Height of the chart in px. Default 96. */
  height?: number
  labels?: { since?: (first: string) => string; peak?: string }
}

const W = 300

export function ScrubStat({ label, data, format = (n) => n.toLocaleString(), neutral, peak = true, height = 96, labels, className, ...props }: ScrubStatProps) {
  const labelId = React.useId()
  const n = data.length
  const last = n - 1
  const [active, setActive] = React.useState<number | null>(null)
  const plot = React.useRef<HTMLDivElement | null>(null)
  const seen = useInViewOnce(plot)
  const reduced = useReducedMotion()
  if (!n) return null

  const values = data.map((d) => d.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const peakAt = values.indexOf(max)
  const x = (i: number) => (n === 1 ? W / 2 : (i / last) * W)
  const y = (v: number) => height - 6 - ((v - min) / span) * (height - 12)
  const path = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)},${y(d.value).toFixed(2)}`).join(' ')

  const i = active ?? last
  const cur = data[i]
  const diff = cur.value - data[0].value
  const pct = data[0].value ? (diff / Math.abs(data[0].value)) * 100 : 0
  const dir: StatDeltaDir = Math.abs(pct) < 0.05 ? 'flat' : diff > 0 ? 'up' : 'down'
  const since = (labels?.since ?? ((f: string) => `since ${f}`))(data[0].label)
  const peakWord = labels?.peak ?? 'Peak'
  const valueText = `${cur.label}, ${format(cur.value)}${i === peakAt && peak ? `, ${peakWord.toLowerCase()}` : ''}`

  function fromPointer(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const t = Math.min(1, Math.max(0, (e.clientX - r.left) / (r.width || 1)))
    setActive(Math.round(t * last))
  }

  function onKey(e: React.KeyboardEvent<HTMLDivElement>) {
    const map: Record<string, number> = { ArrowLeft: i - 1, ArrowDown: i - 1, ArrowRight: i + 1, ArrowUp: i + 1, Home: 0, End: last }
    if (!(e.key in map)) return
    e.preventDefault()
    setActive(Math.min(last, Math.max(0, map[e.key])))
  }

  const draw = seen && !reduced
  return (
    <section aria-labelledby={labelId} className={cn('min-w-0 rounded-card border border-border bg-bg-elev p-5', className)} {...props}>
      <p id={labelId} className="text-sm text-text-muted">
        {label}
      </p>
      <p className="mt-1 text-h1 font-semibold tabular-nums tracking-[-0.02em] text-text">{format(cur.value)}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-sm">
        <StatDeltaText delta={{ value: `${Math.abs(pct).toFixed(1)}%`, dir, neutral }} />
        <span className="text-text-muted">{since}</span>
        <span className="ml-auto tabular-nums text-text-subtle">{cur.label}</span>
      </p>

      <div
        ref={plot}
        role="slider"
        tabIndex={0}
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={i}
        aria-valuetext={valueText}
        onPointerMove={fromPointer}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId)
          fromPointer(e)
        }}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
        onPointerUp={(e) => e.pointerType !== 'mouse' && setActive(null)}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
        className="relative mt-4 touch-pan-y rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-bg-elev"
        style={{ height }}
      >
        <svg
          viewBox={`0 0 ${W} ${height}`}
          preserveAspectRatio="none"
          width="100%"
          height={height}
          aria-hidden="true"
          className="block overflow-visible"
          style={reduced ? undefined : { clipPath: draw ? 'inset(-8px -8px -8px -8px)' : 'inset(-8px 100% -8px -8px)', transition: 'clip-path 900ms var(--ease-out)' }}
        >
          <path
            d={path}
            fill="none"
            strokeWidth={1.75}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="stroke-accent"
          />
          {active !== null ? <line x1={x(i)} x2={x(i)} y1={0} y2={height} strokeWidth={1} vectorEffect="non-scaling-stroke" className="stroke-border" /> : null}
        </svg>
        {peak ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-pill border-2 border-text bg-bg-elev"
            style={{ left: `${(x(peakAt) / W) * 100}%`, top: y(max) }}
          />
        ) : null}
        <span
          aria-hidden="true"
          className={cn('pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-pill bg-accent', active === null && 'opacity-0')}
          style={{ left: `${(x(i) / W) * 100}%`, top: y(cur.value) }}
        />
        {active !== null ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-sm border border-border bg-bg-popover px-2 py-1 text-label tabular-nums text-text shadow-pop"
            style={{ left: `clamp(3rem, ${(x(i) / W) * 100}%, calc(100% - 3rem))` }}
          >
            {cur.label}
            {i === peakAt && peak ? `, ${peakWord}` : ''}
          </span>
        ) : null}
      </div>
    </section>
  )
}
