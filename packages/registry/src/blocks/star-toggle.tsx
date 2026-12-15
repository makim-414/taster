'use client'

import * as React from 'react'
import { cn } from './_cn'
import { useStyleOnce } from '../motion/_motion'

// Star toggle: the button that saves, stars or favourites one item. One button with aria-pressed, so its name stays the
// same ("Star") and assistive tech says whether it is on; the outline star fills when it is on and the word on screen
// can change with it ("Starred") while the name read out stays the label. An optional count sits in the button in
// tabular figures and moves by one with the viewer's own star. The star gives one small pop when it turns on, a CSS
// keyframe on transform that does not run under reduced motion; turning it off is quiet. The filled star takes the text
// color, not a yellow of its own, so it follows the theme. 44px tall everywhere, 36px on a wide screen with a mouse.
// Follows patterns/checkbox-and-switch (a toggle says its state) and patterns/action-label-button (the word says the
// action).
// Written for this registry; idea from Star Button by muhammad-binsalman on 21st.dev,
// https://21st.dev/@muhammad-binsalman/components/star-button, license unknown, so no code was taken. Left out on
// purpose: the yellow fill and the burst of particles around the star.

export interface StarToggleProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  /** On or off when the caller keeps the state. */
  pressed?: boolean
  defaultPressed?: boolean
  onPressedChange?: (pressed: boolean) => void
  /** How many others starred it, not counting the viewer. The button adds one while it is on. */
  count?: number
  /** The button's name. Default "Star". */
  label?: string
  /** The word shown while on. Default the label. */
  pressedLabel?: string
  /** Show the star alone; the label stays as the accessible name. */
  iconOnly?: boolean
  format?: (n: number) => string
}

const POP = `@keyframes tst-pop{0%{transform:scale(1)}45%{transform:scale(1.3)}100%{transform:scale(1)}}
@media (prefers-reduced-motion: no-preference){.tst-pop{animation:tst-pop var(--dur-modal) var(--ease-out)}}`

export const StarToggle = React.forwardRef<HTMLButtonElement, StarToggleProps>(function StarToggle(
  { pressed, defaultPressed = false, onPressedChange, count, label = 'Star', pressedLabel, iconOnly, format = (n) => n.toLocaleString(), className, onClick, ...props },
  ref,
) {
  useStyleOnce('taster-star-toggle', POP)
  const [own, setOwn] = React.useState(defaultPressed)
  const [popped, setPopped] = React.useState(0)
  const on = pressed ?? own
  const word = on ? pressedLabel ?? label : label

  return (
    <button
      ref={ref}
      type="button"
      aria-pressed={on}
      aria-label={iconOnly ? label : undefined}
      onClick={(e) => {
        onClick?.(e)
        if (e.defaultPrevented) return
        const next = !on
        if (pressed === undefined) setOwn(next)
        if (next) setPopped((v) => v + 1)
        onPressedChange?.(next)
      }}
      className={cn(
        'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-border bg-bg text-sm font-medium outline-none',
        'transition-[color,background-color,transform] duration-press ease-out hover:bg-bg-sunken focus-visible:ring-2 focus-visible:ring-ring active:scale-press desk:h-9 desk:min-w-9',
        on ? 'text-text' : 'text-text-muted',
        iconOnly ? 'px-0' : 'px-3',
        className,
      )}
      {...props}
    >
      <svg
        key={popped}
        className={popped ? 'tst-pop' : undefined}
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill={on ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9L12 3.5Z" />
      </svg>
      {iconOnly ? null : word === label ? (
        <span>{label}</span>
      ) : (
        <>
          <span aria-hidden="true">{word}</span>
          <span className="sr-only">{label}</span>
        </>
      )}
      {count !== undefined ? (
        <span className={cn('tabular-nums', iconOnly ? 'sr-only' : 'border-l border-border pl-2 text-text-muted')}>{format(count + (on ? 1 : 0))}</span>
      ) : null}
    </button>
  )
})
