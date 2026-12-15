import * as React from 'react'
import { cn } from './_cn'

// Gauge: one value on a scale with real ends (a score out of 100, a percentage of a quota), drawn as a half ring of
// short ticks. Ticks up to the value take the accent, the rest stay a quiet neutral, and a tick in the text color
// just outside the ring marks each threshold, so a limit is a mark and a number instead of a green, amber and red
// zone. No needle (a speedometer is a toy for a business number) and no glow. The value sits in the middle in
// tabular figures, with the scale's ends under the ring. role="meter" with min, max, value and a readable value text.
// For a value in a list or a table use blocks/meter, the bar; this is for the one number a detail page leads with.
// Follows patterns/gauge-and-meter (the half ring variant).
// Written for this registry; idea from Gauge by designali-in on 21st.dev, https://21st.dev/@designali-in/components/gauge-1,
// license not confirmed (no code taken). Left out on purpose: the colored zones and the glowing arc.

export interface GaugeProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string
  value: number
  min?: number
  max?: number
  /** Formats one number, for example (n) => `${n}%`. */
  format?: (n: number) => string
  /** Values marked by a tick outside the ring, for example a target. */
  thresholds?: number[]
  /** Number of ticks along the half ring. Default 41. */
  ticks?: number
  /** Widest the gauge grows, in px. Default 240. */
  size?: number
  caption?: React.ReactNode
}

const CX = 100
const CY = 100

function point(t: number, r: number) {
  const a = Math.PI - t * Math.PI
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)] as const
}

export const Gauge = React.forwardRef<HTMLDivElement, GaugeProps>(
  ({ label, value, min = 0, max = 100, format = (n) => String(n), thresholds, ticks = 41, size = 240, caption, className, style, ...props }, ref) => {
    const labelId = React.useId()
    const span = max - min || 1
    const frac = (n: number) => Math.min(1, Math.max(0, (n - min) / span))
    const f = frac(value)
    const count = Math.max(ticks, 2)
    const text = `${format(value)} of ${format(max)}`
    return (
      <div ref={ref} className={cn('flex w-full min-w-0 flex-col items-center gap-2', className)} style={{ maxWidth: size, ...style }} {...props}>
        <div
          role="meter"
          aria-labelledby={labelId}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-valuetext={text}
          className="relative w-full"
        >
          <svg viewBox="-8 -8 216 114" width="100%" aria-hidden="true" className="block overflow-visible">
            {Array.from({ length: count }, (_, i) => {
              const t = i / (count - 1)
              const [x1, y1] = point(t, 80)
              const [x2, y2] = point(t, 94)
              const lit = f > 0 && t <= f + 1e-9
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  className={cn('transition-colors duration-dropdown ease-out', lit ? 'stroke-accent' : 'stroke-chart-5')}
                />
              )
            })}
            {thresholds?.map((v) => {
              const [x1, y1] = point(frac(v), 98)
              const [x2, y2] = point(frac(v), 106)
              return <line key={v} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={2.5} strokeLinecap="round" className="stroke-text" />
            })}
          </svg>
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 flex flex-col items-center">
            <span className="text-h1 font-semibold tabular-nums tracking-[-0.02em] text-text">{format(value)}</span>
          </div>
        </div>
        <div aria-hidden="true" className="flex w-full justify-between px-1 text-label tabular-nums text-text-subtle">
          <span>{format(min)}</span>
          <span>{format(max)}</span>
        </div>
        <div className="flex flex-col items-center gap-0.5 text-center">
          <span id={labelId} className="text-sm text-text">
            {label}
          </span>
          {caption ? <span className="text-label text-text-muted">{caption}</span> : null}
        </div>
      </div>
    )
  },
)
Gauge.displayName = 'Gauge'
