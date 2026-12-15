import * as React from 'react'
import { cn } from './_cn'
import { useInViewOnce } from '../motion/_motion'

// Mini bars: a small column chart for the inside of a card, one bar per hour or day. The bar that matters (the
// latest by default) is the accent, the rest one neutral step of the chart ramp. Pointing at a bar, or moving
// along the bars with the arrow keys once the chart has focus, shows a one-line tooltip with its label and value,
// and a polite live region reads the same words. New data animates each bar's height through transform only, so
// a live chart updates without relaying out (MOT-05); `stagger` grows the bars in one after another the first time
// the chart scrolls into view, from a sliver and not from nothing (MOT-03), and holds still under reduced motion.
// The chart needs a name: label, or aria-label or aria-labelledby. Every value is also in its description.
// Written for this registry; idea from Mini Chart by jatin-yadav05 on 21st.dev, https://21st.dev/@jatin-yadav05/components/mini-chart,
// license not confirmed (no code taken). Left out on purpose: the motion library, the colored glow under the
// active bar and the gradient fill; the tooltip reads by keyboard too.

export interface MiniBarDatum {
  label: string
  value: number
}

type ChartName =
  | { label: string }
  | { label?: undefined; 'aria-label': string }
  | { label?: undefined; 'aria-labelledby': string }

export type MiniBarsProps = Omit<React.HTMLAttributes<HTMLDivElement>, 'aria-label' | 'aria-labelledby'> & {
  data: MiniBarDatum[]
  /** Height of the bars in px. Default 64. */
  height?: number
  /** Index of the bar drawn in the accent. Default the last one; null for none. */
  highlight?: number | null
  /** Formats a value, for example (n) => `${n} h`. */
  format?: (n: number) => string
  /** Prints the first and last label under the bars. Default true. */
  axis?: boolean
  /** Grows the bars in one after another the first time the chart is seen. */
  stagger?: boolean
} & ChartName

export const MiniBars = React.forwardRef<HTMLDivElement, MiniBarsProps>((allProps, ref) => {
    const {
      data,
      height = 64,
      highlight,
      format = (n: number) => String(n),
      axis = true,
      stagger = false,
      label,
      'aria-label': ariaLabel,
      'aria-labelledby': labelledBy,
      className,
      ...props
    } = allProps as MiniBarsProps & { 'aria-label'?: string; 'aria-labelledby'?: string }
    const plot = React.useRef<HTMLDivElement | null>(null)
    const seen = useInViewOnce(plot)
    const [active, setActive] = React.useState<number | null>(null)
    const [spoken, setSpoken] = React.useState('')
    const descId = React.useId()
    const n = data.length
    const hi = highlight === undefined ? n - 1 : highlight
    const max = Math.max(...data.map((d) => d.value), 0) || 1
    const grown = !stagger || seen
    // A week or a year of months: wider gaps, and every label under its bar.
    const few = n <= 12
    const say = (i: number) => `${data[i].label}, ${format(data[i].value)}`

    const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!n) return
      const from = active ?? hi ?? n - 1
      const next =
        e.key === 'ArrowLeft' ? from - 1 : e.key === 'ArrowRight' ? from + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null
      if (next === null) {
        if (e.key === 'Escape') setActive(null)
        return
      }
      e.preventDefault()
      const i = Math.max(0, Math.min(n - 1, next))
      setActive(i)
      setSpoken(say(i))
    }

    // Near the edges the tooltip sits on the bar's side instead of centered over it, so it never leaves the chart.
    const place = (i: number) => {
      const center = ((i + 0.5) / n) * 100
      const shift = i < n * 0.2 ? '0%' : i >= n * 0.8 ? '-100%' : '-50%'
      const left = i < n * 0.2 ? (i / n) * 100 : i >= n * 0.8 ? ((i + 1) / n) * 100 : center
      return { left: `${left}%`, transform: `translateX(${shift})` }
    }

    return (
      <div ref={ref} className={cn('relative min-w-0', className)} {...props}>
        <div
          ref={plot}
          role="group"
          tabIndex={0}
          aria-label={label ?? ariaLabel}
          aria-labelledby={label ? undefined : labelledBy}
          aria-describedby={descId}
          onKeyDown={onKeyDown}
          onFocus={() => setActive((a) => a ?? hi ?? n - 1)}
          onBlur={() => setActive(null)}
          onPointerLeave={() => setActive(null)}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            const i = Math.floor(((e.clientX - r.left) / Math.max(r.width, 1)) * n)
            if (i >= 0 && i < n && i !== active) setActive(i)
          }}
          className="relative rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg-elev"
          style={{ height }}
        >
          {/* The bars are SVG rects placed in percent, so the chart follows its box without measuring it. */}
          <svg width="100%" height="100%" aria-hidden="true" className="block overflow-visible">
            {data.map((d, i) => {
              const slot = 100 / Math.max(n, 1)
              const w = slot * (few ? 0.72 : 0.78)
              return (
                <rect
                  key={i}
                  x={`${i * slot + (slot - w) / 2}%`}
                  y="0"
                  width={`${w}%`}
                  height="100%"
                  rx={1.5}
                  className={cn(
                    'origin-bottom transition-[transform,fill] duration-modal ease-out [transform-box:fill-box]',
                    i === hi ? 'fill-accent' : active === i ? 'fill-chart-2' : 'fill-chart-4',
                  )}
                  style={{
                    transform: `scaleY(${grown ? Math.max(d.value, 0) / max : 0.04})`,
                    transitionDelay: stagger ? `calc(var(--stagger-step) * ${i})` : undefined,
                  }}
                />
              )
            })}
          </svg>
          {active !== null && data[active] ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-full z-10 mb-2 flex items-baseline gap-2 whitespace-nowrap rounded-md border border-border bg-bg-popover px-2 py-1 text-caption shadow-pop"
              style={place(active)}
            >
              <span className="text-text-muted">{data[active].label}</span>
              <span className="font-medium tabular-nums text-text">{format(data[active].value)}</span>
            </div>
          ) : null}
        </div>
        {axis && n > 1 ? (
          few ? (
            <div aria-hidden="true" className="mt-1.5 flex gap-1 text-micro text-text-subtle">
              {data.map((d, i) => (
                <span key={i} className={cn('min-w-0 flex-1 truncate text-center', i === hi && 'text-text')}>
                  {d.label}
                </span>
              ))}
            </div>
          ) : (
            <div aria-hidden="true" className="mt-1.5 flex justify-between gap-2 text-micro text-text-subtle">
              <span>{data[0].label}</span>
              <span>{data[n - 1].label}</span>
            </div>
          )
        ) : null}
        <p id={descId} className="sr-only">
          {data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}
        </p>
        <p aria-live="polite" className="sr-only">
          {spoken}
        </p>
      </div>
    )
})
MiniBars.displayName = 'MiniBars'
