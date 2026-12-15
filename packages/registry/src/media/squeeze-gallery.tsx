'use client'

import * as React from 'react'
import { cn } from '../blocks/_cn'
import { safeHref } from '../blocks/_url'
import { useReducedMotion } from '../motion/_motion'

// Squeeze gallery: a row of pictures where one is open wide with its title, a line of copy and a link, and the rest
// are squeezed into narrow strips that carry only their names. Choosing a strip opens it and squeezes the one that was
// open; with a mouse, the strip under the pointer widens a little to say it can open. Each strip is a button with
// aria-expanded and its own name, and the arrow keys move between them. Below 640px the row turns into a
// column of the same strips, so nothing scrolls sideways. Only the share of width moves, on the in-out ease token;
// under reduced motion the change is instant. There is no autoplay: the open picture changes only when asked.
// Follows patterns/focus-card-carousel (one item in focus, the others visible as a way to reach it).
// Written for this registry; idea from Squeeze Carousel by yura on 21st.dev,
// https://21st.dev/@yura/components/carousel-squeeze, MIT as listed but with no source repository to trace, so no
// code was taken. Left out on purpose: the autoplay, so the copy in the open panel stays put while it is read.

export interface SqueezeItem {
  id: string
  title: string
  description?: string
  image: string
  /** What the picture shows, when it carries more than the title says. */
  alt?: string
  link?: { label: string; href: string }
  lang?: string
}

export interface SqueezeGalleryProps extends React.HTMLAttributes<HTMLUListElement> {
  items: SqueezeItem[]
  /** Id of the item open at first. Default the first. */
  defaultOpen?: string
  onOpenChange?: (id: string) => void
}

export function SqueezeGallery({ items, defaultOpen, onOpenChange, className, ...props }: SqueezeGalleryProps) {
  const reduced = useReducedMotion()
  const baseId = React.useId()
  const [open, setOpen] = React.useState(defaultOpen ?? items[0]?.id)
  const [hover, setHover] = React.useState<string | null>(null)
  const buttons = React.useRef<(HTMLButtonElement | null)[]>([])

  function choose(id: string) {
    setOpen(id)
    onOpenChange?.(id)
  }

  function onKey(e: React.KeyboardEvent, i: number) {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (i + step + items.length) % items.length
    buttons.current[next]?.focus()
    choose(items[next].id)
  }

  return (
    <ul
      className={cn('flex h-[34rem] min-w-0 flex-col gap-2 sm:h-[26rem] sm:flex-row', className)}
      onPointerLeave={() => setHover(null)}
      {...props}
    >
      {items.map((it, i) => {
        const isOpen = it.id === open
        const panelId = `${baseId}-${i}`
        const href = safeHref(it.link?.href)
        const grow = isOpen ? 10 : hover === it.id ? 1.5 : 1
        return (
          <li
            key={it.id}
            lang={it.lang}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(it.id)}
            className={cn(
              'relative min-h-14 min-w-0 overflow-hidden rounded-lg bg-bg-sunken sm:min-h-0 sm:min-w-14',
              !reduced && 'transition-[flex-grow] duration-modal ease-in-out',
            )}
            style={{ flexGrow: grow, flexBasis: 0 }}
          >
            <img src={it.image} alt={isOpen ? it.alt ?? '' : ''} loading="lazy" className="absolute inset-0 size-full object-cover" />
            <span
              aria-hidden="true"
              className={cn('pointer-events-none absolute inset-0 bg-scrim', !reduced && 'transition-opacity duration-dropdown ease-out', isOpen ? 'opacity-0' : 'opacity-100')}
            />
            <button
              ref={(el) => {
                buttons.current[i] = el
              }}
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => choose(it.id)}
              onKeyDown={(e) => onKey(e, i)}
              className="absolute inset-0 flex items-center px-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-on-scrim sm:items-end sm:justify-center sm:px-0 sm:pb-4"
            >
              <span
                className={cn(
                  'truncate text-sm font-medium text-on-scrim sm:max-h-full sm:[writing-mode:vertical-rl] sm:rotate-180',
                  isOpen && 'sr-only',
                )}
              >
                {it.title}
              </span>
            </button>
            <div
              id={panelId}
              hidden={!isOpen}
              className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-5 pt-16 text-on-scrim"
              style={{ background: 'linear-gradient(transparent, var(--scrim))' }}
            >
              <h3 className="text-title font-semibold">{it.title}</h3>
              {it.description ? <p className="mt-1 max-w-md text-sm text-on-scrim-muted">{it.description}</p> : null}
              {it.link && href ? (
                <a
                  href={href}
                  className="pointer-events-auto relative z-10 mt-2 inline-flex min-h-11 items-center text-sm font-medium text-on-scrim underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-on-scrim"
                >
                  {it.link.label}
                </a>
              ) : null}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
