'use client'

import * as React from 'react'
import { cn } from './_cn'
import { safeHref } from './_url'

// Setup checklist: the "get started" card of a new account. A title, a count in words ("2 of 5 done") over a bar of
// one segment per task, and the tasks in order. A done task is a check and muted text; an open task is a row that
// unfolds to one line of help and the one action that does it ("Connect a data source"). The first open task starts
// unfolded, so the card always says what to do next. When every task is done, an optional Hide button lets the
// person put the card away. The bar is a progressbar with the same words as its value text; each task says done or
// not done to a screen reader, and each row is a 44px target on touch screens.
// Follows patterns/onboarding-wizard (a first-run flow you can do in any order) and patterns/stage-dot-progress (the
// segmented bar).
// Written for this registry; idea from Onboard Card by amanshakya307 on 21st.dev, https://21st.dev/@amanshakya307/components/onboard-card,
// license not confirmed (no code taken). Left out on purpose: the gradient progress ring, the confetti and the
// colored icon tile on each task.

export interface ChecklistAction {
  label: string
  /** http, https or mailto, or a relative path. Any other scheme falls back to onClick. */
  href?: string
  onClick?: () => void
}

export interface ChecklistTask {
  id: string
  title: string
  description?: string
  done: boolean
  action?: ChecklistAction
  lang?: string
}

export interface SetupChecklistProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  title: string
  tasks: ChecklistTask[]
  /** Called by the Hide button, which shows once every task is done. */
  onDismiss?: () => void
  dismissLabel?: string
  labels?: { progress?: (done: number, total: number) => string; done?: string; notDone?: string }
}

function Check({ done }: { done: boolean }) {
  return done ? (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-text-muted">
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.5 2.5 2.5L16 9.5" />
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true" className="shrink-0 text-text-subtle">
      <circle cx="12" cy="12" r="9" />
    </svg>
  )
}

const ACTION =
  'inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-medium text-accent-fg outline-none transition-[opacity,transform] duration-press ease-out ' +
  'hover:opacity-90 active:scale-press focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg-elev desk:min-h-9'

export function SetupChecklist({ title, tasks, onDismiss, dismissLabel = 'Hide', labels, className, ...props }: SetupChecklistProps) {
  const titleId = React.useId()
  const baseId = React.useId()
  const done = tasks.filter((t) => t.done).length
  const total = tasks.length
  const progress = (labels?.progress ?? ((d: number, t: number) => `${d} of ${t} done`))(done, total)
  const [open, setOpen] = React.useState<string | null>(() => tasks.find((t) => !t.done)?.id ?? null)

  return (
    <section aria-labelledby={titleId} className={cn('min-w-0 rounded-card border border-border bg-bg-elev p-5', className)} {...props}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={titleId} className="text-title font-semibold text-text">
          {title}
        </h3>
        <span className="shrink-0 text-sm tabular-nums text-text-muted">{progress}</span>
      </div>
      <div
        role="progressbar"
        aria-labelledby={titleId}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={progress}
        className="mt-3 flex gap-1"
      >
        {tasks.map((t, i) => (
          <span key={t.id} className={cn('h-1 flex-1 rounded-pill transition-colors duration-dropdown', i < done ? 'bg-accent' : 'bg-bg-sunken')} />
        ))}
      </div>

      <ul className="mt-4 divide-y divide-border-soft">
        {tasks.map((t) => {
          const state = <span className="sr-only">, {t.done ? labels?.done ?? 'done' : labels?.notDone ?? 'not done'}</span>
          if (t.done)
            return (
              <li key={t.id} lang={t.lang} className="flex min-h-11 items-center gap-3 py-2">
                <Check done />
                <span className="min-w-0 text-sm text-text-muted">
                  {t.title}
                  {state}
                </span>
              </li>
            )
          const isOpen = open === t.id
          const panelId = `${baseId}-${t.id}`
          const href = safeHref(t.action?.href)
          return (
            <li key={t.id} lang={t.lang}>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : t.id)}
                className="flex min-h-11 w-full items-center gap-3 rounded-sm py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Check done={false} />
                <span className="min-w-0 flex-1 text-sm font-medium text-text">
                  {t.title}
                  {state}
                </span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn('shrink-0 text-text-subtle transition-transform duration-dropdown ease-out', isOpen && 'rotate-180')}>
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              <div id={panelId} hidden={!isOpen} className="pb-4 pl-7">
                {t.description ? <p className="text-sm text-text-muted">{t.description}</p> : null}
                {t.action ? (
                  href ? (
                    <a href={href} className={cn(ACTION, t.description && 'mt-3')}>
                      {t.action.label}
                    </a>
                  ) : (
                    <button type="button" onClick={t.action.onClick} className={cn(ACTION, t.description && 'mt-3')}>
                      {t.action.label}
                    </button>
                  )
                ) : null}
              </div>
            </li>
          )
        })}
      </ul>

      {onDismiss && done === total && total > 0 ? (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-text-muted outline-none transition-colors duration-press ease-out hover:bg-bg-sunken hover:text-text focus-visible:ring-2 focus-visible:ring-ring desk:min-h-9"
          >
            {dismissLabel}
          </button>
        </div>
      ) : null}
    </section>
  )
}
