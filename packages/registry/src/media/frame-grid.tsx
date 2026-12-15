'use client'

import * as React from 'react'
import { cn } from '../blocks/_cn'
import { safeHref } from '../blocks/_url'
import { useReducedMotion } from '../motion/_motion'

// Frame grid: a wall of pictures in an even grid (three across by default) where the one under the pointer or focus
// takes more room and shows its caption, and the rest of its row and column give way, so the wall stays a wall and one
// picture at a time reads large. The middle one starts large. Only the column and row tracks move, on the in-out ease
// token, and nothing moves on its own. On touch screens and below 640px the grid is two even columns with every caption
// showing, since nothing hovers there. Every frame keeps its title in the page for assistive tech, and a frame with a
// link is one link named by its title. Corners stay small so the wall does not read as a bento of boxes.
// Follows patterns/media-tile-card (picture first, a short caption under it, one link per tile).
// Written for this registry; idea from Dynamic Frame Layout by oeneco on 21st.dev,
// https://21st.dev/@oeneco/components/dynamic-frame-layout, MIT as listed but with no source repository to trace, so
// no code was taken. Left out on purpose: the looping videos in every frame and the decorative frame borders.

export interface FrameItem {
  id: string
  title: string
  /** A few words under the title, for example a place or a year. */
  meta?: string
  image: string
  alt?: string
  href?: string
  lang?: string
}

export interface FrameGridProps extends React.HTMLAttributes<HTMLDivElement> {
  items: FrameItem[]
  /** Frames per row on wide screens. Default 3. */
  columns?: number
  /** How much more room the large frame takes than the others. Default 2. */
  grow?: number
}

export function FrameGrid({ items, columns = 3, grow = 2, className, style, ...props }: FrameGridProps) {
  const reduced = useReducedMotion()
  const rows = Math.ceil(items.length / columns)
  const start = Math.min(Math.floor(rows / 2) * columns + Math.floor(columns / 2), items.length - 1)
  const [active, setActive] = React.useState(start)
  const ac = active % columns
  const ar = Math.floor(active / columns)
  const track = (count: number, on: number) => Array.from({ length: count }, (_, i) => (i === on ? `${grow}fr` : '1fr')).join(' ')

  return (
    <div
      className={cn('grid min-w-0 grid-cols-2 gap-2 [@media(min-width:640px)_and_(not_(pointer:coarse))]:h-[25rem] lg:h-[36rem] [@media(min-width:640px)_and_(not_(pointer:coarse))]:[grid-template-columns:var(--fg-cols)] [@media(min-width:640px)_and_(not_(pointer:coarse))]:[grid-template-rows:var(--fg-rows)]', className)}
      style={
        {
          '--fg-cols': track(columns, ac),
          '--fg-rows': track(rows, ar),
          transition: reduced ? undefined : 'grid-template-columns var(--dur-modal) var(--ease-in-out), grid-template-rows var(--dur-modal) var(--ease-in-out)',
          ...style,
        } as React.CSSProperties
      }
      onPointerLeave={() => setActive(start)}
      {...props}
    >
      {items.map((it, i) => {
        const href = safeHref(it.href)
        const on = i === active
        const body = (
          <>
            <span className="relative block aspect-[4/3] min-h-0 overflow-hidden rounded-md bg-bg-sunken [@media(min-width:640px)_and_(not_(pointer:coarse))]:aspect-auto [@media(min-width:640px)_and_(not_(pointer:coarse))]:flex-1">
              <img src={it.image} alt={it.alt ?? ''} loading="lazy" className="absolute inset-0 size-full object-cover" />
            </span>
            <span
              className={cn(
                'mt-2 block min-w-0 [@media(min-width:640px)_and_(not_(pointer:coarse))]:absolute [@media(min-width:640px)_and_(not_(pointer:coarse))]:inset-x-0 [@media(min-width:640px)_and_(not_(pointer:coarse))]:bottom-0 [@media(min-width:640px)_and_(not_(pointer:coarse))]:mt-0 [@media(min-width:640px)_and_(not_(pointer:coarse))]:px-3 [@media(min-width:640px)_and_(not_(pointer:coarse))]:pb-3 [@media(min-width:640px)_and_(not_(pointer:coarse))]:pt-8 [@media(min-width:640px)_and_(not_(pointer:coarse))]:text-on-scrim',
                !reduced && '[@media(min-width:640px)_and_(not_(pointer:coarse))]:transition-opacity [@media(min-width:640px)_and_(not_(pointer:coarse))]:duration-dropdown [@media(min-width:640px)_and_(not_(pointer:coarse))]:ease-out',
                on ? '[@media(min-width:640px)_and_(not_(pointer:coarse))]:opacity-100' : '[@media(min-width:640px)_and_(not_(pointer:coarse))]:opacity-0',
              )}
              style={{ backgroundImage: 'var(--fg-scrim)' }}
            >
              <span className="block truncate text-sm font-medium">{it.title}</span>
              {it.meta ? <span className="block truncate text-caption text-text-muted [@media(min-width:640px)_and_(not_(pointer:coarse))]:text-on-scrim-muted">{it.meta}</span> : null}
            </span>
          </>
        )
        const cls = 'relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-md text-text outline-none focus-visible:ring-2 focus-visible:ring-ring'
        return (
          <div
            key={it.id}
            lang={it.lang}
            className="min-h-0 min-w-0 [--fg-scrim:none] [@media(min-width:640px)_and_(not_(pointer:coarse))]:[--fg-scrim:linear-gradient(transparent,var(--scrim))]"
            onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
          >
            {href ? (
              <a href={href} className={cn(cls, '[@media(min-width:640px)_and_(not_(pointer:coarse))]:h-full')} onFocus={() => setActive(i)}>
                {body}
              </a>
            ) : (
              <div className={cn(cls, '[@media(min-width:640px)_and_(not_(pointer:coarse))]:h-full')}>{body}</div>
            )}
          </div>
        )
      })}
    </div>
  )
}
