'use client'

import * as React from 'react'
import { cn } from '../blocks/_cn'
import { safeHref } from '../blocks/_url'
import { useReducedMotion } from '../motion/_motion'

// Hover preview list: an index of work, posts or case studies as full width rows (title, a short meta line, the
// year), each one link. On a wide screen with a mouse, a quiet band slides behind the row under the pointer and the
// row's picture opens beside the pointer, following it, so the list stays scannable and the pictures come only when
// asked for. On touch and narrow screens each row carries its own small picture instead, since nothing hovers there.
// The floating picture is a copy of the row's picture and hidden from assistive tech; the row's link text is the
// title, so the list reads as a list of named links. Movement is transform and clip-path only. Under reduced motion
// the picture does not follow the pointer: it sits at the right edge of the row and appears without the opening.
// Follows patterns/list-item-row (scannable rows, one link each) and patterns/media-thumb-strip (pictures as
// previews, not the main content).
// Written for this registry; idea from Interactive List Preview by hyperiux on 21st.dev,
// https://21st.dev/@hyperiux/components/interactive-list-preview, MIT as listed but with no source repository to
// trace, so no code was taken. Left out on purpose: the animation library and the difference blend that inverts
// the text over the picture.

export interface PreviewItem {
  id: string
  title: string
  /** A few words under or beside the title, for example the client and the discipline. */
  meta?: string
  year?: string
  /** http, https or a relative path. */
  href?: string
  image: string
  lang?: string
}

export interface HoverPreviewListProps extends React.HTMLAttributes<HTMLDivElement> {
  items: PreviewItem[]
  /** Size of the floating picture in px, width by height. Default 280 by 200. */
  preview?: [number, number]
}

export function HoverPreviewList({ items, preview = [280, 200], className, ...props }: HoverPreviewListProps) {
  const reduced = useReducedMotion()
  const box = React.useRef<HTMLDivElement | null>(null)
  const rows = React.useRef<(HTMLLIElement | null)[]>([])
  const [active, setActive] = React.useState<number | null>(null)
  const [pos, setPos] = React.useState<[number, number]>([0, 0])
  const [band, setBand] = React.useState<[number, number]>([0, 0])
  const [pw, ph] = preview

  function at(i: number, e?: React.PointerEvent) {
    if (e && e.pointerType !== 'mouse') return
    setActive(i)
    const row = rows.current[i]
    if (row) setBand([row.offsetTop, row.offsetHeight])
    if (!e || !box.current) return
    const r = box.current.getBoundingClientRect()
    setPos([e.clientX - r.left, e.clientY - r.top])
  }

  const cur = active === null ? null : items[active]
  const width = box.current?.clientWidth ?? 0
  const follow: [number, number] = reduced
    ? [width - pw - 16, band[0] + band[1] / 2 - ph / 2]
    : [Math.min(Math.max(pos[0] + 24, 0), Math.max(width - pw, 0)), pos[1] - ph / 2]

  return (
    <div ref={box} className={cn('relative min-w-0', className)} onPointerLeave={() => setActive(null)} {...props}>
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-0 top-0 hidden rounded-md bg-bg-sunken desk:block',
          !reduced && 'transition-[transform,opacity] duration-dropdown ease-out',
          active === null ? 'opacity-0' : 'opacity-100',
        )}
        style={{ height: band[1], transform: `translateY(${band[0]}px)` }}
      />
      <ul className="relative border-t border-border">
        {items.map((it, i) => {
          const href = safeHref(it.href)
          const body = (
            <>
              <img src={it.image} alt="" width={64} height={48} loading="lazy" className="h-12 w-16 shrink-0 rounded-sm object-cover desk:hidden" />
              <span className="min-w-0 flex-1">
                <span className="block text-title font-medium text-text">{it.title}</span>
                {it.meta ? <span className="mt-0.5 block text-sm text-text-muted">{it.meta}</span> : null}
              </span>
              {it.year ? <span className="shrink-0 text-sm tabular-nums text-text-subtle">{it.year}</span> : null}
            </>
          )
          const cls = 'flex min-h-16 items-center gap-4 px-3 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring'
          return (
            <li
              key={it.id}
              lang={it.lang}
              ref={(el) => {
                rows.current[i] = el
              }}
              onPointerEnter={(e) => at(i, e)}
              onPointerMove={(e) => at(i, e)}
              className="border-b border-border"
            >
              {href ? (
                <a href={href} className={cls}>
                  {body}
                </a>
              ) : (
                <div className={cls}>{body}</div>
              )}
            </li>
          )
        })}
      </ul>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 z-10 hidden overflow-hidden rounded-md border border-border bg-bg-sunken shadow-pop desk:block"
        style={{
          width: pw,
          height: ph,
          transform: `translate(${follow[0]}px, ${follow[1]}px)`,
          clipPath: cur ? 'inset(0 0 0 0 round 0)' : 'inset(100% 0 0 0 round 0)',
          transition: reduced ? undefined : 'clip-path var(--dur-modal) var(--ease-out)',
        }}
      >
        {items.map((it, i) => (
          <img
            key={it.id}
            src={it.image}
            alt=""
            width={pw}
            height={ph}
            loading="lazy"
            className={cn('absolute inset-0 size-full object-cover', i === active ? 'opacity-100' : 'opacity-0')}
          />
        ))}
      </div>
    </div>
  )
}
