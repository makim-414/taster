'use client'

import * as React from 'react'
import { cn } from './_cn'

// Quick toggles: the settings a person flips many times a day (Wi-Fi, Do not disturb, Location, Dark room) as a grid
// of round buttons with the name and the state in words under each, plus up to two level sliders (brightness,
// volume) under the grid. A toggle on is the accent fill with the accent ink; off is the sunken neutral. The button
// is a real toggle (aria-pressed) and keeps its name when the state changes, so the screen reader says "Wi-Fi,
// pressed". The sliders are native range inputs: arrow keys, Page Up and Down, and a visible value. The press scales
// down a little and back on the duration tokens; nothing swells or glows, and there is no glass behind the panel.
// Every button is a 56px circle, every slider row 44px tall.
// Follows patterns/checkbox-and-switch (a settings switch where the effect is immediate).
// Written for this registry; idea from Quick Panel by louisstudios on 21st.dev,
// https://21st.dev/@louisstudios/components/quick-panel, MIT as listed but with no source repository to trace, so no
// code was taken. Left out on purpose: the deep blue glow, the toggles that swell into lit glass and the knob that
// turns into a lens.

export interface QuickToggle {
  id: string
  label: string
  icon: React.ReactNode
  on: boolean
  /** State in words under the label. Default "On" and "Off". */
  detail?: string
  disabled?: boolean
}

export interface QuickLevel {
  id: string
  label: string
  icon?: React.ReactNode
  value: number
  min?: number
  max?: number
  step?: number
  /** Formats the value beside the slider, for example (n) => `${n}%`. */
  format?: (n: number) => string
}

export interface QuickTogglesProps extends Omit<React.HTMLAttributes<HTMLElement>, 'onChange'> {
  label: string
  toggles: QuickToggle[]
  levels?: QuickLevel[]
  onToggle: (id: string, on: boolean) => void
  onLevel?: (id: string, value: number) => void
  labels?: { on?: string; off?: string }
}

export function QuickToggles({ label, toggles, levels = [], onToggle, onLevel, labels, className, ...props }: QuickTogglesProps) {
  const headId = React.useId()
  return (
    <section aria-labelledby={headId} className={cn('w-full min-w-0 max-w-sm rounded-card border border-border bg-bg-elev p-5', className)} {...props}>
      <h3 id={headId} className="text-title font-semibold text-text">
        {label}
      </h3>
      <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-x-2 gap-y-4">
        {toggles.map((t) => (
          <li key={t.id} className="flex flex-col items-center gap-2 text-center">
            <button
              type="button"
              aria-pressed={t.on}
              aria-describedby={`${headId}-${t.id}`}
              disabled={t.disabled}
              onClick={() => onToggle(t.id, !t.on)}
              className={cn(
                'flex size-14 items-center justify-center rounded-pill outline-none transition-[background-color,color,transform] duration-press ease-out',
                'active:scale-press focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg-elev disabled:opacity-50',
                t.on ? 'bg-accent text-accent-fg' : 'bg-bg-sunken text-text hover:text-text-muted',
              )}
            >
              <span aria-hidden="true" className="flex size-6 items-center justify-center">
                {t.icon}
              </span>
              <span className="sr-only">{t.label}</span>
            </button>
            <span aria-hidden="true" className="max-w-full text-sm leading-tight text-text">
              {t.label}
            </span>
            <span id={`${headId}-${t.id}`} className="-mt-1.5 text-label leading-tight text-text-muted">
              {t.detail ?? (t.on ? labels?.on ?? 'On' : labels?.off ?? 'Off')}
            </span>
          </li>
        ))}
      </ul>
      {levels.length ? (
        <div className="mt-5 flex flex-col gap-1 border-t border-border-soft pt-4">
          {levels.map((l) => {
            const min = l.min ?? 0
            const max = l.max ?? 100
            const shown = (l.format ?? ((n: number) => `${n}%`))(l.value)
            const fill = ((l.value - min) / (max - min || 1)) * 100
            return (
              <label key={l.id} className="flex min-h-11 items-center gap-3">
                {l.icon ? (
                  <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center text-text-muted">
                    {l.icon}
                  </span>
                ) : null}
                <span className="w-24 shrink-0 text-sm text-text">{l.label}</span>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={l.step ?? 1}
                  value={l.value}
                  aria-valuetext={shown}
                  onChange={(e) => onLevel?.(l.id, Number(e.target.value))}
                  className="h-11 min-w-0 flex-1 cursor-pointer appearance-none bg-transparent outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-pill [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-text [&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-pill [&::-moz-range-track]:bg-bg-sunken [&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-pill [&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--accent)_var(--fill),var(--bg-sunken)_var(--fill))] [&::-webkit-slider-thumb]:-mt-2 [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-pill [&::-webkit-slider-thumb]:bg-text"
                  style={{ ['--fill' as string]: `${fill}%` }}
                />
                <span aria-hidden="true" className="w-10 shrink-0 text-right text-sm tabular-nums text-text-muted">
                  {shown}
                </span>
              </label>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}
