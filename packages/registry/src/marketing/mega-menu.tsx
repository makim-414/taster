'use client'

import * as React from 'react'
import { cn } from '../blocks/_cn'
import { safeHref } from '../blocks/_url'
import { useStyleOnce } from '../motion/_motion'

// Mega menu: the top level of a site with many products, where a menu word opens one wide panel of grouped links
// instead of a long dropdown. Each group has a small heading and links with one line under each, and a panel can end
// with one featured link set apart by a hairline above it (a guide, a changelog), never a promo card. The menu words
// are buttons with aria-expanded that open on click, Enter or Space, and with a mouse also on a short hover; Escape
// closes the panel and puts focus back on its word, and moving focus or the pointer out of the menu closes it. A plain
// link sits in the same row as a link. On narrow screens the same groups sit in a Menu disclosure as native details, so
// every link is reachable with no hover. The panel fades in on the dropdown duration and appears at once under reduced
// motion. The panel spans the nav's own width, so give the nav the width of the bar. Text only: no icon tiles beside
// the links.
// Follows patterns/site-header (normal case words at 14px, at least 20px between them, a text-led menu panel).
// Written for this registry; idea from Mega Menu by ln-dev7 (lndev-ui) on 21st.dev,
// https://21st.dev/@ln-dev7/components/mega-menu, license unknown, so no code was taken. Left out on purpose: the
// animation library, the icon in a box beside every link and the panel that slides between menu words.

export interface MegaLink {
  label: string
  href: string
  description?: string
}

export interface MegaGroup {
  title: string
  links: MegaLink[]
}

export interface MegaItem {
  id: string
  label: string
  /** A plain link when the item opens no panel. */
  href?: string
  current?: boolean
  groups?: MegaGroup[]
  /** One link set apart at the end of the panel. */
  feature?: MegaLink
}

export interface MegaMenuProps extends React.HTMLAttributes<HTMLElement> {
  items: MegaItem[]
  /** Name of the navigation. Default "Main". */
  label?: string
  /** The word on the narrow screen disclosure. Default "Menu". */
  menuLabel?: string
  /** Id of a panel open at first, for a demo or a still. */
  defaultOpen?: string
}

const IN = `@keyframes tmm-in{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion: no-preference){.tmm-in{animation:tmm-in var(--dur-dropdown) var(--ease-out)}}`

const WORD =
  'inline-flex h-11 items-center gap-1 rounded-sm px-3 text-sm font-medium text-text-muted outline-none transition-colors duration-press ease-out ' +
  'hover:text-text focus-visible:ring-2 focus-visible:ring-ring aria-expanded:text-text aria-[current=page]:text-text desk:h-9'
const LINK = 'block rounded-sm py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring'

function Groups({ item }: { item: MegaItem }) {
  const feature = item.feature && safeHref(item.feature.href)
  return (
    <>
      {item.groups?.map((g) => (
        <div key={g.title} className="min-w-0">
          <p className="text-caption font-medium text-text-subtle">{g.title}</p>
          <ul className="mt-2">
            {g.links.map((l) => {
              const href = safeHref(l.href)
              const body = (
                <>
                  <span className="block text-sm font-medium text-text underline-offset-4 group-hover:underline">{l.label}</span>
                  {l.description ? <span className="mt-0.5 block text-sm text-text-muted">{l.description}</span> : null}
                </>
              )
              return <li key={l.label}>{href ? <a href={href} className={cn(LINK, 'group')}>{body}</a> : <span className={LINK}>{body}</span>}</li>
            })}
          </ul>
        </div>
      ))}
      {item.feature && feature ? (
        <div className="col-span-full min-w-0 border-t border-border pt-4">
          <a href={feature} className={LINK}>
            <span className="block text-sm font-medium text-text underline underline-offset-4">{item.feature.label}</span>
            {item.feature.description ? <span className="mt-1 block text-sm text-text-muted">{item.feature.description}</span> : null}
          </a>
        </div>
      ) : null}
    </>
  )
}

export function MegaMenu({ items, label = 'Main', menuLabel = 'Menu', defaultOpen, className, ...props }: MegaMenuProps) {
  useStyleOnce('taster-mega-menu', IN)
  const id = React.useId()
  const nav = React.useRef<HTMLElement | null>(null)
  const words = React.useRef<Record<string, HTMLButtonElement | null>>({})
  const timer = React.useRef<number | undefined>(undefined)
  const [open, setOpen] = React.useState<string | null>(defaultOpen ?? null)

  React.useEffect(() => () => window.clearTimeout(timer.current), [])
  React.useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (nav.current && !nav.current.contains(e.target as Node)) setOpen(null)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  const later = (fn: () => void, ms: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(fn, ms)
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key !== 'Escape' || !open) return
    e.preventDefault()
    const word = words.current[open]
    setOpen(null)
    word?.focus()
  }

    return (
    <nav
      ref={nav}
      aria-label={label}
      onKeyDown={onKey}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOpen(null)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && later(() => setOpen(null), 200)}
      onPointerEnter={() => window.clearTimeout(timer.current)}
      className={cn('relative min-w-0', className)}
      {...props}
    >
      <ul className="hidden items-center sm:flex">
        {items.map((it) => {
          const href = safeHref(it.href)
          if (!it.groups?.length) {
            return (
              <li key={it.id}>
                {href ? (
                  <a href={href} aria-current={it.current ? 'page' : undefined} className={WORD}>
                    {it.label}
                  </a>
                ) : null}
              </li>
            )
          }
          const isOpen = open === it.id
          return (
            <li key={it.id} onPointerEnter={(e) => e.pointerType === 'mouse' && later(() => setOpen(it.id), open ? 0 : 120)}>
              <button
                ref={(el) => {
                  words.current[it.id] = el
                }}
                type="button"
                aria-expanded={isOpen}
                aria-controls={`${id}-${it.id}`}
                aria-current={it.current ? 'page' : undefined}
                onClick={() => setOpen(isOpen ? null : it.id)}
                className={WORD}
              >
                {it.label}
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn('transition-transform duration-dropdown ease-out', isOpen && 'rotate-180')}>
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
            </li>
          )
        })}
      </ul>
      {items.map((it) =>
        it.groups?.length ? (
          <div
            key={it.id}
            id={`${id}-${it.id}`}
            hidden={open !== it.id}
            className="tmm-in absolute inset-x-0 top-full z-20 mt-2 hidden rounded-lg border border-border bg-bg-popover p-6 shadow-pop sm:block [&[hidden]]:hidden"
          >
            <div
              className="grid gap-6 sm:grid-cols-2 lg:[grid-template-columns:var(--mm-cols)]"
              style={{ '--mm-cols': `repeat(${Math.max(it.groups.length, 1)}, minmax(0, 1fr))` } as React.CSSProperties}
            >
              <Groups item={it} />
            </div>
          </div>
        ) : null,
      )}

      <details className="sm:hidden">
        <summary className={cn(WORD, 'cursor-pointer list-none text-text [&::-webkit-details-marker]:hidden')}>{menuLabel}</summary>
        <ul className="mt-2 divide-y divide-border-soft border-t border-border-soft">
          {items.map((it) => {
            const href = safeHref(it.href)
            return (
              <li key={it.id}>
                {it.groups?.length ? (
                  <details>
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-medium text-text outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                      {it.label}
                      <span aria-hidden="true" className="text-text-subtle">+</span>
                    </summary>
                    <div className="grid gap-4 pb-4">
                      <Groups item={it} />
                    </div>
                  </details>
                ) : href ? (
                  <a href={href} aria-current={it.current ? 'page' : undefined} className="flex min-h-11 items-center text-sm font-medium text-text outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {it.label}
                  </a>
                ) : null}
              </li>
            )
          })}
        </ul>
      </details>
    </nav>
  )
}
