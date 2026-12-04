'use client'

import * as React from 'react'
import { cn } from './_cn'

// Widget grid: dashboard panels the person can put in their own order. Each panel has one header (title on the
// left, an optional action, a grip button on the right) and its content below; a panel can span two columns. Drag
// the grip with a mouse, pen or finger and the other panels slide out of the way; or focus the grip, press Space
// to pick the panel up, move it with the arrow keys, Space to drop it and Escape to put it back. Each step is
// announced in a polite live region ("Revenue, position 3 of 6"). Only the grip starts a drag, so scrolling a
// phone over a panel still scrolls the page. The order is reported once, on drop, through onOrderChange.
// Panels share one surface and one header style, and the grid keeps one column width, so a customized dashboard
// still reads as one page and not as a bento of mixed boxes (patterns/dashboard-zones, LAY-05).
// Motion is a transform on the moving panels only, with the dropdown duration token, which reduced motion shortens.
// Written for this registry; idea from Draggable Widget Grid by carolinaraulino on 21st.dev,
// https://21st.dev/@carolinaraulino/components/draggable-widget-grid, license not confirmed (no code taken). Left out on
// purpose: the drag library, the tilt and glow while dragging, and drag from anywhere on the card.

export interface Widget {
  id: string
  title: string
  /** Columns the panel spans from the md breakpoint up. Default 1. */
  span?: 1 | 2
  /** A control in the header, left of the grip, for example a period menu. */
  action?: React.ReactNode
  content: React.ReactNode
}

export interface WidgetGridMessages {
  move: (title: string) => string
  hint: string
  picked: (title: string, position: number, total: number) => string
  moved: (title: string, position: number, total: number) => string
  dropped: (title: string, position: number, total: number) => string
  cancelled: (title: string, position: number, total: number) => string
}

export interface WidgetGridProps extends React.HTMLAttributes<HTMLUListElement> {
  widgets: Widget[]
  /** Starting order as widget ids. Ids it leaves out follow in the order of `widgets`. */
  defaultOrder?: string[]
  /** Called with the new order after a drop that changed it. */
  onOrderChange?: (order: string[]) => void
  /** Name of the list. Default "Dashboard panels". */
  label?: string
  messages?: Partial<WidgetGridMessages>
}

const MESSAGES: WidgetGridMessages = {
  move: (t) => `Move ${t}`,
  hint: 'Press Space to pick the panel up, the arrow keys to move it, Space to drop it and Escape to cancel.',
  picked: (t, p, n) => `Picked up ${t}, position ${p} of ${n}.`,
  moved: (t, p, n) => `${t}, position ${p} of ${n}.`,
  dropped: (t, p, n) => `Dropped ${t} at position ${p} of ${n}.`,
  cancelled: (t, p, n) => `Move cancelled, ${t} is back at position ${p} of ${n}.`,
}

const SLIDE = 'transform var(--dur-dropdown) var(--ease-in-out)'

function initialOrder(widgets: Widget[], order?: string[]) {
  const ids = widgets.map((w) => w.id)
  const first = (order ?? []).filter((id) => ids.includes(id))
  return [...first, ...ids.filter((id) => !first.includes(id))]
}

function moveTo(order: string[], id: string, to: number) {
  const next = order.filter((x) => x !== id)
  next.splice(Math.max(0, Math.min(next.length, to)), 0, id)
  return next
}

// The layout box of an element, without the transform it is sliding or being dragged with.
function layoutRect(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  const t = getComputedStyle(el).transform
  const m = t && t !== 'none' ? new DOMMatrixReadOnly(t) : null
  return { left: r.left - (m?.m41 ?? 0), top: r.top - (m?.m42 ?? 0), width: r.width, height: r.height }
}

function GripIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
      <path d="M9 5v14M15 5v14" />
    </svg>
  )
}

export function WidgetGrid({ widgets, defaultOrder, onOrderChange, label = 'Dashboard panels', messages, className, ...props }: WidgetGridProps) {
  const m = { ...MESSAGES, ...messages }
  const [order, setOrder] = React.useState(() => initialOrder(widgets, defaultOrder))
  const [dragging, setDragging] = React.useState<string | null>(null)
  const [grabbed, setGrabbed] = React.useState<string | null>(null)
  const [spoken, setSpoken] = React.useState('')
  const hintId = React.useId()
  const items = React.useRef(new Map<string, HTMLLIElement>())
  const grips = React.useRef(new Map<string, HTMLButtonElement>())
  const rects = React.useRef(new Map<string, { left: number; top: number }>())
  const startOrder = React.useRef<string[]>([])
  const reordering = React.useRef(false)
  const refocus = React.useRef<string | null>(null)
  const handlers = React.useRef<Record<'move' | 'up' | 'cancel', (e: PointerEvent) => void>>({ move: () => {}, up: () => {}, cancel: () => {} })
  const [listeners] = React.useState(() => ({
    move: (e: PointerEvent) => handlers.current.move(e),
    up: (e: PointerEvent) => handlers.current.up(e),
    cancel: (e: PointerEvent) => handlers.current.cancel(e),
  }))
  const drag = React.useRef<{ id: string; pointerId: number; grabX: number; grabY: number; x: number; y: number; tx: number; ty: number } | null>(null)

  // Widgets added or removed by the caller join or leave the order.
  React.useEffect(() => {
    setOrder((o) => {
      const next = initialOrder(widgets, o)
      return next.join() === o.join() ? o : next
    })
  }, [widgets])

  const byId = React.useMemo(() => new Map(widgets.map((w) => [w.id, w])), [widgets])
  const visible = order.filter((id) => byId.has(id))
  const total = visible.length
  const titleOf = (id: string) => byId.get(id)?.title ?? id

  const snapshot = () => {
    items.current.forEach((el, id) => {
      const r = layoutRect(el)
      rects.current.set(id, { left: r.left, top: r.top })
    })
  }

  const follow = () => {
    const d = drag.current
    const el = d && items.current.get(d.id)
    if (!d || !el) return
    const r = el.getBoundingClientRect()
    const baseLeft = r.left - d.tx
    const baseTop = r.top - d.ty
    d.tx = d.x - d.grabX - baseLeft
    d.ty = d.y - d.grabY - baseTop
    el.style.transition = 'none'
    el.style.transform = `translate(${d.tx}px, ${d.ty}px)`
  }

  // After a reorder: panels that moved slide from where they were (FLIP), the dragged one stays under the pointer,
  // and the grip that had focus gets it back, since moving a node in the document drops its focus.
  React.useLayoutEffect(() => {
    items.current.forEach((el, id) => {
      const before = rects.current.get(id)
      if (!before || id === drag.current?.id) return
      const now = layoutRect(el)
      const dx = before.left - now.left
      const dy = before.top - now.top
      if (!dx && !dy) return
      el.style.transition = 'none'
      el.style.transform = `translate(${dx}px, ${dy}px)`
      void el.offsetWidth
      el.style.transition = SLIDE
      el.style.transform = ''
    })
    follow()
    snapshot()
    reordering.current = false
    if (refocus.current) {
      grips.current.get(refocus.current)?.focus({ preventScroll: true })
      refocus.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order])

  // A reorder from the keyboard: the grip that had focus gets it back afterwards.
  const reorder = (next: string[], focusId: string | null) => {
    reordering.current = true
    refocus.current = focusId
    setOrder(next)
  }

  const commit = (next: string[]) => {
    if (next.join() !== startOrder.current.join()) onOrderChange?.(next.filter((id) => byId.has(id)))
  }

  const endDrag = (cancel: boolean) => {
    const d = drag.current
    if (!d) return
    window.removeEventListener('pointermove', listeners.move)
    window.removeEventListener('pointerup', listeners.up)
    window.removeEventListener('pointercancel', listeners.cancel)
    const el = items.current.get(d.id)
    drag.current = null
    snapshot()
    if (el) {
      el.style.transition = SLIDE
      el.style.transform = ''
    }
    setDragging(null)
    if (cancel) reorder(startOrder.current, null)
    else commit(order)
  }

  // Window listeners, not pointer capture: the grip is moved in the document while it is dragged, which would end
  // a capture. The listeners stay the same functions for the whole drag and call this render's handlers.
  const onMove = (e: PointerEvent) => {
    const d = drag.current
    if (!d || e.pointerId !== d.pointerId) return
    d.x = e.clientX
    d.y = e.clientY
    follow()
    let target: string | null = null
    items.current.forEach((el, id) => {
      if (id === d.id || target) return
      const r = layoutRect(el)
      if (e.clientX >= r.left && e.clientX <= r.left + r.width && e.clientY >= r.top && e.clientY <= r.top + r.height) target = id
    })
    if (target) {
      setOrder((o) => {
        const to = o.indexOf(target as string)
        return o.indexOf(d.id) === to ? o : moveTo(o, d.id, to)
      })
    }
  }
  const onUp = (e: PointerEvent) => {
    if (drag.current && e.pointerId === drag.current.pointerId) endDrag(false)
  }
  const onCancel = (e: PointerEvent) => {
    if (drag.current && e.pointerId === drag.current.pointerId) endDrag(true)
  }
  handlers.current = { move: onMove, up: onUp, cancel: onCancel }
  React.useEffect(
    () => () => {
      window.removeEventListener('pointermove', listeners.move)
      window.removeEventListener('pointerup', listeners.up)
      window.removeEventListener('pointercancel', listeners.cancel)
    },
    [listeners],
  )

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>, id: string) => {
    if (e.button !== 0 || grabbed) return
    const el = items.current.get(id)
    if (!el) return
    e.preventDefault()
    const r = el.getBoundingClientRect()
    startOrder.current = order
    snapshot()
    drag.current = { id, pointerId: e.pointerId, grabX: e.clientX - r.left, grabY: e.clientY - r.top, x: e.clientX, y: e.clientY, tx: 0, ty: 0 }
    setDragging(id)
    window.addEventListener('pointermove', listeners.move)
    window.addEventListener('pointerup', listeners.up)
    window.addEventListener('pointercancel', listeners.cancel)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, id: string) => {
    const at = visible.indexOf(id)
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      if (grabbed === id) {
        setGrabbed(null)
        setSpoken(m.dropped(titleOf(id), at + 1, total))
        commit(order)
      } else {
        startOrder.current = order
        snapshot()
        setGrabbed(id)
        setSpoken(m.picked(titleOf(id), at + 1, total))
      }
      return
    }
    if (grabbed !== id) return
    if (e.key === 'Escape') {
      e.preventDefault()
      setGrabbed(null)
      const back = startOrder.current.filter((x) => byId.has(x)).indexOf(id)
      setSpoken(m.cancelled(titleOf(id), back + 1, total))
      reorder(startOrder.current, id)
      return
    }
    const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0
    if (!step) return
    e.preventDefault()
    const to = Math.max(0, Math.min(total - 1, at + step))
    if (to === at) return
    snapshot()
    const target = visible[to]
    reorder(moveTo(order, id, order.indexOf(target)), id)
    setSpoken(m.moved(titleOf(id), to + 1, total))
  }

  const onBlur = (id: string) => {
    // A reorder moves the grip in the document and blurs it for a moment; only a real blur drops the panel.
    if (reordering.current || grabbed !== id) return
    setGrabbed(null)
    commit(order)
  }

  return (
    <>
      <ul aria-label={label} className={cn('grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3', dragging && 'select-none', className)} {...props}>
        {visible.map((id) => {
          const w = byId.get(id) as Widget
          const lifted = dragging === id || grabbed === id
          return (
            <li
              key={id}
              ref={(el) => {
                if (el) items.current.set(id, el)
                else items.current.delete(id)
              }}
              className={cn(
                'flex min-w-0 flex-col rounded-card border',
                w.span === 2 && 'md:col-span-2',
                // A lifted panel is opaque, so the panels it passes over do not show through it.
                lifted ? 'relative z-10 border-text-subtle bg-bg-popover shadow-pop' : 'border-border bg-bg-elev shadow-card',
              )}
            >
              <div className="flex items-center gap-2 border-b border-border-soft py-1 pl-4 pr-1">
                <h3 className="min-w-0 flex-1 truncate text-sm font-medium text-text">{w.title}</h3>
                {w.action}
                <button
                  type="button"
                  ref={(el) => {
                    if (el) grips.current.set(id, el)
                    else grips.current.delete(id)
                  }}
                  aria-label={m.move(w.title)}
                  aria-describedby={hintId}
                  aria-pressed={grabbed === id}
                  onPointerDown={(e) => onPointerDown(e, id)}
                  onKeyDown={(e) => onKeyDown(e, id)}
                  onBlur={() => onBlur(id)}
                  className={cn(
                    'inline-flex size-11 shrink-0 touch-none items-center justify-center rounded-md outline-none transition-colors duration-press ease-out focus-visible:ring-2 focus-visible:ring-ring desk:size-8',
                    lifted ? 'cursor-grabbing bg-bg-sunken text-text' : 'cursor-grab text-text-subtle hover:bg-bg-sunken hover:text-text',
                  )}
                >
                  <GripIcon />
                </button>
              </div>
              <div className="min-w-0 flex-1 p-4">{w.content}</div>
            </li>
          )
        })}
      </ul>
      <p id={hintId} className="sr-only">
        {m.hint}
      </p>
      <p aria-live="polite" className="sr-only">
        {spoken}
      </p>
    </>
  )
}
