import * as React from 'react'
import { cn } from '../blocks/_cn'
import { useReducedMotion, useStyleOnce } from './_motion'

// Circuit trace: labeled nodes joined by right-angle traces, with a short brand-colored pulse running along each trace.
// Made to sit across a whole hero or beside the copy, the 3D and wire kind of patterns/hero-effect-catalogue.md, for
// infrastructure, hardware, payments and data products that want to show how parts connect.
// Written for this registry after "Circuit Board" by harshjadhavconnect on 21st.dev, bookmarked by the owner. Its
// license could not be confirmed, so no code was taken; only the idea of pulses on right-angle traces was kept.
// Changed on purpose: positions are percentages so the board stretches edge to edge at any size, the pulse is one CSS
// stroke animation (no motion library, no blur glow: COL-03), traces and nodes come from tokens, a visible pause button,
// the animation stops off screen and in a hidden tab, and under reduced motion every pulse holds still mid-trace.
// Original code, MIT.

export interface CircuitNode {
  id: string
  /** Left, 0 to 100 percent of the board. */
  x: number
  /** Top, 0 to 100 percent of the board. */
  y: number
  /** Short name drawn under the node. */
  label?: string
}

export interface CircuitLink {
  from: string
  to: string
}

export interface CircuitTraceProps extends React.HTMLAttributes<HTMLDivElement> {
  nodes?: CircuitNode[]
  links?: CircuitLink[]
  /** Seconds for one pulse to cross a trace. Default 2.4. */
  speed?: number
  /** Pulse ink. Default var(--brand). */
  color?: string
  /** Show the pause and play button. On by default. */
  controls?: boolean
  pauseLabel?: string
  playLabel?: string
  /** Content drawn above the board. */
  children?: React.ReactNode
}

// A board that fills a wide hero: an input column, two stages and an output, plus side branches.
const NODES: CircuitNode[] = [
  { id: 'a', x: 8, y: 50, label: 'Intake' },
  { id: 'b', x: 30, y: 22, label: 'Match' },
  { id: 'c', x: 30, y: 78, label: 'Check' },
  { id: 'd', x: 55, y: 50, label: 'Ledger' },
  { id: 'e', x: 76, y: 24, label: 'Report' },
  { id: 'f', x: 76, y: 76, label: 'Audit' },
  { id: 'g', x: 93, y: 50, label: 'Close' },
]
const LINKS: CircuitLink[] = [
  { from: 'a', to: 'b' }, { from: 'a', to: 'c' }, { from: 'b', to: 'd' }, { from: 'c', to: 'd' },
  { from: 'd', to: 'e' }, { from: 'd', to: 'f' }, { from: 'e', to: 'g' }, { from: 'f', to: 'g' },
]

const CSS = `
@keyframes dsg-circuit{from{stroke-dashoffset:112}to{stroke-dashoffset:0}}
.dsg-circuit-pulse{stroke-dasharray:12 100;stroke-dashoffset:56;animation:dsg-circuit var(--ct-dur,2.4s) linear infinite}
.dsg-circuit[data-paused="true"] .dsg-circuit-pulse{animation-play-state:paused}
@media (prefers-reduced-motion:reduce){.dsg-circuit-pulse{animation:none}}
`

// Horizontal first when the run is wider than tall, then vertical, then horizontal: the right-angle trace.
// Coordinates are in pixels of the measured board, so strokes and dashes keep their size at any width.
function route(a: CircuitNode, b: CircuitNode, w: number, h: number): string {
  const [ax, ay, bx, by] = [(a.x * w) / 100, (a.y * h) / 100, (b.x * w) / 100, (b.y * h) / 100]
  if (Math.abs(bx - ax) >= Math.abs(by - ay)) {
    const mid = (ax + bx) / 2
    return `M ${ax} ${ay} H ${mid} V ${by} H ${bx}`
  }
  const mid = (ay + by) / 2
  return `M ${ax} ${ay} V ${mid} H ${bx} V ${by}`
}

export function CircuitTrace({
  nodes = NODES, links = LINKS, speed = 2.4, color = 'var(--brand)', controls = true, pauseLabel = 'Pause', playLabel = 'Play',
  className, style, children, ...props
}: CircuitTraceProps) {
  useStyleOnce('dsg-circuit', CSS)
  const wrap = React.useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const [stopped, setStopped] = React.useState(false)
  const [away, setAway] = React.useState(false)
  const [size, setSize] = React.useState({ w: 1000, h: 500 })

  React.useEffect(() => {
    const el = wrap.current
    if (!el) return
    const measure = () => setSize({ w: Math.max(1, el.clientWidth), h: Math.max(1, el.clientHeight) })
    measure()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((e) => setAway(!e.some((x) => x.isIntersecting) || document.hidden))
      : null
    io?.observe(el)
    const onVis = () => setAway(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => { ro?.disconnect(); io?.disconnect(); document.removeEventListener('visibilitychange', onVis) }
  }, [])

  const byId = new Map(nodes.map((n) => [n.id, n]))
  const paths = links
    .map((l) => { const a = byId.get(l.from); const b = byId.get(l.to); return a && b ? route(a, b, size.w, size.h) : null })
    .filter((d): d is string => !!d)

  return (
    <div
      ref={wrap}
      className={cn('dsg-circuit relative isolate overflow-hidden', className)}
      data-paused={stopped || away}
      style={{ ...style, ['--ct-dur' as string]: `${Math.max(0.6, speed)}s` }}
      {...props}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${size.w} ${size.h}`}>
          {paths.map((d, i) => (
            <g key={i}>
              <path d={d} fill="none" stroke="var(--text-subtle)" strokeOpacity={0.45} strokeWidth={1.5} strokeLinejoin="round" />
              <path
                d={d}
                pathLength={100}
                className="dsg-circuit-pulse"
                fill="none"
                stroke={color}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ animationDelay: `${-(i * 0.37) % speed}s` }}
              />
            </g>
          ))}
        </svg>
        {nodes.map((n) => (
          <div key={n.id} className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1" style={{ left: `${n.x}%`, top: `${n.y}%` }}>
            <span className="block h-3.5 w-3.5 rounded-sm border-2 bg-bg" style={{ borderColor: color }} />
            {n.label && <span className="whitespace-nowrap rounded-sm bg-bg px-1 text-xs text-text-muted">{n.label}</span>}
          </div>
        ))}
      </div>
      {children}
      {controls && !reduce && (
        <button
          type="button"
          aria-pressed={stopped}
          onClick={() => setStopped((s) => !s)}
          className="absolute bottom-2 right-2 z-10 min-h-11 rounded-md bg-bg px-2 py-1 text-sm text-text-muted outline-none transition-colors duration-press hover:text-text focus-visible:ring-2 focus-visible:ring-ring desk:min-h-0"
        >
          {stopped ? playLabel : pauseLabel}
        </button>
      )}
    </div>
  )
}
