'use client'

import * as React from 'react'
import { cn } from './_cn'
import { safeHref } from './_url'
import { useReducedMotion } from '../motion/_motion'

// Dock nav: a short row of app destinations as icons in one bar, for a tool with five to eight places (a canvas
// editor, a media app, a kiosk). With a mouse, the icons near the pointer grow a little and settle back as it moves
// away, and the one under it shows its name above the bar; with the keyboard, focus shows the same name. On touch
// there is no growing, only the 44px targets and the name on focus. The current place is aria-current="page" and
// carries a short line under its icon, in the text color. Growth is transform: scale from the bottom edge, so the bar
// never relays out, and it is off under reduced motion. Each item is a link when it has an href, a button otherwise,
// and its name is its accessible name, not the tooltip.
// Follows patterns/app-bars (the bar that moves between the app's top level places).
// Written for this registry; idea from Dock Nav by soralabs on 21st.dev, https://21st.dev/@soralabs/components/dock-nav,
// MIT as listed but with no source repository to trace, so no code was taken. Left out on purpose: the motion and
// variant libraries, the spring and the frosted bar.

export interface DockItem {
  id: string
  label: string
  icon: React.ReactNode
  /** http, https or mailto, or a relative path. Any other scheme falls back to onClick. */
  href?: string
  onClick?: () => void
  current?: boolean
}

export interface DockNavProps extends React.HTMLAttributes<HTMLElement> {
  items: DockItem[]
  /** Name of the navigation landmark. Default "Main". */
  label?: string
  /** Largest scale under the pointer. Default 1.4. */
  magnify?: number
}

export function DockNav({ items, label = 'Main', magnify = 1.4, className, ...props }: DockNavProps) {
  const reduced = useReducedMotion()
  const refs = React.useRef<(HTMLElement | null)[]>([])
  const [scales, setScales] = React.useState<number[]>(() => items.map(() => 1))
  const [tip, setTip] = React.useState<string | null>(null)

  function onMove(e: React.PointerEvent<HTMLUListElement>) {
    if (e.pointerType !== 'mouse' || reduced) return
    const extra = Math.max(0, magnify - 1)
    setScales(
      refs.current.map((el) => {
        if (!el) return 1
        const r = el.getBoundingClientRect()
        const d = Math.abs(e.clientX - (r.left + r.width / 2)) / r.width
        return 1 + extra * Math.max(0, 1 - d / 2.2)
      }),
    )
  }

  const rest = () => setScales(items.map(() => 1))

  return (
    <nav aria-label={label} className={cn('flex justify-center', className)} {...props}>
      <ul
        onPointerMove={onMove}
        onPointerLeave={() => {
          rest()
          setTip(null)
        }}
        className="flex max-w-full items-end gap-1 rounded-2xl border border-border bg-bg-elev px-2 pb-2 pt-3"
      >
        {items.map((it, i) => {
          const href = safeHref(it.href)
          const s = scales[i] ?? 1
          const shown = tip === it.id
          const cls = cn(
            'relative flex size-11 items-center justify-center rounded-lg text-text outline-none origin-bottom transition-[transform,background-color] duration-tooltip ease-out',
            'hover:bg-bg-sunken focus-visible:ring-2 focus-visible:ring-ring',
            it.current && 'bg-bg-sunken',
          )
          const inner = (
            <>
              <span aria-hidden="true" className="flex size-6 items-center justify-center">
                {it.icon}
              </span>
              <span className="sr-only">{it.label}</span>
              {it.current ? <span aria-hidden="true" className="absolute -bottom-1.5 left-1/2 h-0.5 w-3 -translate-x-1/2 rounded-pill bg-text" /> : null}
            </>
          )
          const common = {
            ref: (el: HTMLElement | null) => {
              refs.current[i] = el
            },
            className: cls,
            style: { transform: s === 1 ? undefined : `scale(${s.toFixed(3)})` },
            onPointerEnter: () => setTip(it.id),
            onFocus: () => setTip(it.id),
            onBlur: () => setTip((t) => (t === it.id ? null : t)),
          }
          return (
            <li key={it.id} className="relative flex shrink-0 justify-center">
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute bottom-full z-10 mb-3 whitespace-nowrap rounded-sm border border-border bg-bg-popover px-2 py-1 text-label text-text shadow-pop transition-opacity duration-tooltip ease-out',
                  shown ? 'opacity-100' : 'opacity-0',
                )}
              >
                {it.label}
              </span>
              {href ? (
                <a href={href} aria-current={it.current ? 'page' : undefined} {...common}>
                  {inner}
                </a>
              ) : (
                <button type="button" onClick={it.onClick} aria-current={it.current ? 'page' : undefined} {...common}>
                  {inner}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
