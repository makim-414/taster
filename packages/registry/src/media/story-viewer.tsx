'use client'

import * as React from 'react'
import { cn } from '../blocks/_cn'
import { useReducedMotion } from '../motion/_motion'

// Story viewer: one person's short story, a tall frame that plays its slides one after another. A thin segment per
// slide across the top fills while the slide shows, so the viewer knows how many there are and how far along they
// are. The left third of the frame goes back, the rest goes forward, and both are real buttons with names; pressing
// and holding either one holds the slide, a Pause button in the header does the same for keyboard and screen reader
// users, and the arrow keys step while the frame has focus. The timer stops while the frame is off screen or the tab
// is hidden. Under reduced motion nothing advances on its own: the current segment shows full and the slides change
// only when asked. The position ("2 of 5") is in words in a polite live region.
// Follows patterns/focus-card-carousel (one item in focus, a position readout, a way to stop the motion).
// Written for this registry; idea from story-viewer by osiris-balonga on 21st.dev,
// https://21st.dev/@osiris-balonga/components/story-viewer, license unknown, so no code was taken. Left out on
// purpose: the animation library, the swipe-to-close gesture and the colored ring around the avatar.

export interface StorySlide {
  id: string
  /** The picture, about 9 by 16. */
  image: string
  /** What the picture shows, for assistive tech. */
  alt: string
  /** One line over the bottom of the picture. */
  caption?: string
  /** Milliseconds this slide shows. Default from the viewer. */
  duration?: number
  lang?: string
}

export interface StoryViewerProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Whose story it is. */
  author: string
  /** A small picture of the author, about 32px. */
  avatar?: string
  /** When it was posted, as you want it read, for example "2 h ago". */
  time?: string
  slides: StorySlide[]
  /** Milliseconds per slide when a slide does not set its own. Default 5000. */
  duration?: number
  /** Called after the last slide ends, for example to open the next person's story. */
  onEnd?: () => void
  labels?: { previous?: string; next?: string; pause?: string; of?: string }
}

const ROUND =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-pill text-on-scrim outline-none transition-opacity duration-press ease-out ' +
  'hover:opacity-80 focus-visible:ring-2 focus-visible:ring-on-scrim'

export function StoryViewer({ author, avatar, time, slides, duration = 5000, onEnd, labels, className, ...props }: StoryViewerProps) {
  const L = { previous: 'Previous slide', next: 'Next slide', pause: 'Pause', of: 'of', ...labels }
  const reduced = useReducedMotion()
  const root = React.useRef<HTMLDivElement | null>(null)
  const fill = React.useRef<HTMLSpanElement | null>(null)
  const pressAt = React.useRef(0)
  const wasHold = React.useRef(false)
  const [index, setIndex] = React.useState(0)
  const [stopped, setStopped] = React.useState(false)
  const [held, setHeld] = React.useState(false)
  const [onScreen, setOnScreen] = React.useState(false)
  const [tabHidden, setTabHidden] = React.useState(false)
  const n = slides.length
  const cur = slides[Math.min(index, n - 1)]
  const running = !reduced && !stopped && !held && onScreen && !tabHidden && n > 0

  React.useEffect(() => {
    const el = root.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setOnScreen(true)
      return
    }
    const io = new IntersectionObserver(([e]) => setOnScreen(Boolean(e?.isIntersecting)), { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  React.useEffect(() => {
    const sync = () => setTabHidden(document.visibilityState === 'hidden')
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  // Time spent on the current slide survives a pause: the loop starts again from where it stopped.
  const spent = React.useRef(0)

  const go = React.useCallback(
    (to: number) => {
      if (to >= n) {
        onEnd?.()
        return
      }
      spent.current = 0
      setIndex(Math.max(0, to))
    },
    [n, onEnd],
  )

  React.useEffect(() => {
    if (!running || !cur) return
    const total = cur.duration ?? duration
    let last = performance.now()
    let raf = 0
    const tick = (now: number) => {
      spent.current += now - last
      last = now
      const p = Math.min(spent.current / total, 1)
      if (fill.current) fill.current.style.transform = `scaleX(${p})`
      if (p >= 1) {
        go(index + 1)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [running, cur, duration, index, go])

  function down() {
    pressAt.current = performance.now()
    setHeld(true)
  }
  function up() {
    if (pressAt.current) wasHold.current = performance.now() - pressAt.current > 300
    pressAt.current = 0
    setHeld(false)
  }
  function cancel() {
    pressAt.current = 0
    wasHold.current = false
    setHeld(false)
  }
  // A press longer than a tap was a hold: it paused, so it does not also step. Enter and Space always step.
  function tap(to: number) {
    const hold = wasHold.current
    wasHold.current = false
    if (!hold) go(to)
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      go(index + 1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      go(index - 1)
    }
  }

  if (!cur) return null
  const startFill = reduced ? 1 : spent.current / (cur.duration ?? duration)

  return (
    <div
      ref={root}
      role="group"
      aria-roledescription="story"
      aria-label={author}
      tabIndex={-1}
      onKeyDown={onKey}
      className={cn('relative mx-auto aspect-[9/16] w-full max-w-xs overflow-hidden rounded-xl bg-bg-sunken outline-none', className)}
      {...props}
    >
      {slides.map((s, i) => (
        <img
          key={s.id}
          src={s.image}
          alt={i === index ? s.alt : ''}
          aria-hidden={i === index ? undefined : true}
          className={cn('absolute inset-0 size-full object-cover', i === index ? 'opacity-100' : 'opacity-0')}
          loading={i === index ? 'eager' : 'lazy'}
        />
      ))}

      <div className="absolute inset-x-0 top-0 p-3" style={{ background: 'linear-gradient(var(--scrim), transparent)' }}>
        <div className="flex gap-1" aria-hidden="true">
          {slides.map((s, i) => (
            <span key={s.id} className="relative h-0.5 flex-1 overflow-hidden rounded-pill">
              <span className="absolute inset-0 bg-on-scrim opacity-40" />
              <span
                ref={i === index ? fill : undefined}
                className="relative block h-full origin-left bg-on-scrim"
                style={{ transform: `scaleX(${i < index ? 1 : i > index ? 0 : startFill})` }}
              />
            </span>
          ))}
        </div>
        <div className="relative z-10 mt-2 flex items-center gap-2">
          {avatar ? <img src={avatar} alt="" width={32} height={32} className="size-8 shrink-0 rounded-pill object-cover" /> : null}
          <span className="min-w-0 flex-1 truncate text-sm text-on-scrim">
            <span className="font-medium">{author}</span>
            {time ? <span className="text-on-scrim-muted"> {time}</span> : null}
          </span>
          <button
            type="button"
            className={ROUND}
            aria-pressed={stopped}
            aria-label={L.pause}
            onClick={() => setStopped((v) => !v)}
            hidden={reduced}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {stopped ? <path d="M7 5v14l12-7z" /> : <path d="M8 5v14M16 5v14" />}
            </svg>
          </button>
        </div>
      </div>

      <button
        type="button"
        aria-label={L.previous}
        disabled={index === 0}
        onPointerDown={down}
        onPointerUp={up}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onClick={() => tap(index - 1)}
        className="absolute bottom-0 left-0 top-24 w-1/3 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-on-scrim disabled:cursor-default"
      />
      <button
        type="button"
        aria-label={L.next}
        onPointerDown={down}
        onPointerUp={up}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onClick={() => tap(index + 1)}
        className="absolute bottom-0 right-0 top-24 w-2/3 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-on-scrim"
      />

      {cur.caption ? (
        <p
          lang={cur.lang}
          className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-5 pt-12 text-sm text-on-scrim"
          style={{ background: 'linear-gradient(transparent, var(--scrim))' }}
        >
          {cur.caption}
        </p>
      ) : null}
      <span className="sr-only" aria-live="polite">
        {index + 1} {L.of} {n}
      </span>
    </div>
  )
}
