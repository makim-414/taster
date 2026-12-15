'use client'

import * as React from 'react'
import { cn } from './_cn'
import { useReducedMotion, useStyleOnce } from '../motion/_motion'

// Log stream: the live log of a deploy, a job or a device, in a bounded panel that follows the newest line. Each line
// is the time in tabular figures, the level as a word ("Error", "Warn", "Info") and the message in the code face; an
// error line is the danger color in words and text, a warning the warning color, everything else neutral, so no line
// leans on a colored dot (AC-08). Scrolling up to read stops the follow and shows "N new lines, jump to latest";
// Pause freezes the view while lines keep arriving and counts them. A filter keeps all lines, warnings and errors,
// or errors only. The panel is role="log", read politely, and silent while paused. A new line slides 4px up and
// brightens in once; under reduced motion it is simply there. No window chrome and no traffic light dots (CMP-07):
// this is a panel inside the product, not a hero.
// Follows patterns/live-step-list (what a running job is doing now, newest at the end).
// Written for this registry; idea from Data Stream by educalvolpz on 21st.dev,
// https://21st.dev/@educalvolpz/components/data-stream, no license stated (no code taken). Left out on purpose: the
// status dots colored by type and the terminal styling.

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface LogLine {
  id: string
  /** Time as it should read, for example "14:02:07". */
  time: string
  level: LogLevel
  message: string
  /** The service or step that wrote the line. */
  source?: string
}

export interface LogStreamProps extends React.HTMLAttributes<HTMLElement> {
  label: string
  lines: LogLine[]
  /** Height of the scrolling panel in px. Default 320. */
  height?: number
  labels?: {
    level?: Record<LogLevel, string>
    pause?: string
    resume?: string
    newLines?: (n: number) => string
    filters?: { all: string; warn: string; error: string }
    empty?: string
  }
}

const CSS = `@keyframes taster-log-in{from{opacity:.35;transform:translateY(4px)}to{opacity:1;transform:none}}`
const RANK: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 }
const TONE: Record<LogLevel, string> = { debug: 'text-text-subtle', info: 'text-text-muted', warn: 'text-warning', error: 'text-danger' }

export function LogStream({ label, lines, height = 320, labels, className, ...props }: LogStreamProps) {
  useStyleOnce('taster-log-stream', CSS)
  const headId = React.useId()
  const reduced = useReducedMotion()
  const panel = React.useRef<HTMLDivElement | null>(null)
  const seen = React.useRef<Set<string> | null>(null)
  if (seen.current === null) seen.current = new Set(lines.map((l) => l.id))
  const [paused, setPaused] = React.useState(false)
  const [frozen, setFrozen] = React.useState<LogLine[]>(lines)
  const [follow, setFollow] = React.useState(true)
  const [min, setMin] = React.useState<LogLevel>('debug')
  const [unread, setUnread] = React.useState(0)
  const prevCount = React.useRef(lines.length)

  const shown = (paused ? frozen : lines).filter((l) => RANK[l.level] >= RANK[min])
  const levelWord = { debug: 'Debug', info: 'Info', warn: 'Warn', error: 'Error', ...labels?.level }
  const filters = labels?.filters ?? { all: 'All', warn: 'Warnings', error: 'Errors' }

  React.useEffect(() => {
    const added = lines.length - prevCount.current
    prevCount.current = lines.length
    if (added <= 0) return
    if (paused || !follow) setUnread((n) => n + added)
  }, [lines.length, paused, follow])

  React.useLayoutEffect(() => {
    const el = panel.current
    if (el && follow && !paused) el.scrollTop = el.scrollHeight
  }, [shown.length, follow, paused])

  React.useEffect(() => {
    const t = window.setTimeout(() => lines.forEach((l) => seen.current?.add(l.id)), 400)
    return () => window.clearTimeout(t)
  }, [lines])

  function onScroll() {
    const el = panel.current
    if (!el) return
    const atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 24
    setFollow(atEnd)
    if (atEnd && !paused) setUnread(0)
  }

  function jump() {
    setPaused(false)
    setFollow(true)
    setUnread(0)
  }

  const BTN =
    'inline-flex min-h-11 items-center rounded-md px-3 text-sm outline-none transition-colors duration-press ease-out focus-visible:ring-2 focus-visible:ring-ring desk:min-h-8'

  return (
    <section aria-labelledby={headId} className={cn('flex min-w-0 flex-col rounded-card border border-border bg-bg-elev', className)} {...props}>
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2">
        <h3 id={headId} className="mr-auto text-sm font-semibold text-text">
          {label}
        </h3>
        <div role="group" aria-label="Show" className="flex gap-1">
          {(['debug', 'warn', 'error'] as LogLevel[]).map((lv) => (
            <button
              key={lv}
              type="button"
              aria-pressed={min === lv}
              onClick={() => setMin(lv)}
              className={cn(BTN, min === lv ? 'bg-bg-sunken text-text' : 'text-text-muted hover:text-text')}
            >
              {lv === 'debug' ? filters.all : lv === 'warn' ? filters.warn : filters.error}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-pressed={paused}
          onClick={() => {
            if (paused) jump()
            else {
              setFrozen(lines)
              setPaused(true)
            }
          }}
          className={cn(BTN, 'border border-border text-text hover:bg-bg-sunken')}
        >
          {paused ? labels?.resume ?? 'Resume' : labels?.pause ?? 'Pause'}
        </button>
      </div>

      <div className="relative">
        <div
          ref={panel}
          role="log"
          aria-labelledby={headId}
          aria-live={paused ? 'off' : 'polite'}
          tabIndex={0}
          onScroll={onScroll}
          className="overflow-y-auto overscroll-contain px-4 py-2 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          style={{ height }}
        >
          {shown.length ? (
            shown.map((l) => (
              <div
                key={l.id}
                className="grid grid-cols-[auto_3.5rem_minmax(0,1fr)] items-baseline gap-x-3 py-1 text-sm"
                style={!reduced && !seen.current?.has(l.id) ? { animation: 'taster-log-in var(--dur-dropdown) var(--ease-out) both' } : undefined}
              >
                <span className="tabular-nums text-text-subtle">{l.time}</span>
                <span className={TONE[l.level]}>{levelWord[l.level]}</span>
                <code className={cn('min-w-0 break-words text-label', l.level === 'error' ? 'text-danger' : 'text-text')}>
                  {l.source ? <span className="text-text-muted">{l.source} </span> : null}
                  {l.message}
                </code>
              </div>
            ))
          ) : (
            <p className="py-6 text-center text-sm text-text-muted">{labels?.empty ?? 'No lines yet'}</p>
          )}
        </div>
        {unread > 0 ? (
          <button
            type="button"
            onClick={jump}
            className="absolute bottom-3 left-1/2 inline-flex min-h-11 -translate-x-1/2 items-center rounded-pill border border-border bg-bg-popover px-4 text-sm text-text shadow-pop outline-none hover:bg-bg-sunken focus-visible:ring-2 focus-visible:ring-ring desk:min-h-9"
          >
            {(labels?.newLines ?? ((n: number) => `${n} new ${n === 1 ? 'line' : 'lines'}, jump to latest`))(unread)}
          </button>
        ) : null}
      </div>
    </section>
  )
}
