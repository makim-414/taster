import * as React from 'react'
import { cn } from '../blocks/_cn'
import { useStyleOnce } from '../motion/_motion'

// Plan steps: the plan an assistant made for a longer task, and where it is in it. One header line (the plan's name
// and "2 of 5 done"), then the steps in order on a thin rail: pending steps are a hollow ring and quiet text, the
// running step is a small spinner, full text and the only step that is open, with its detail and the tool calls it
// made so far, done steps are a check and muted text with their duration, a failed step is a crossed circle and
// says what failed. The marks are shapes, so the state never rests on color (AC-08), and each state is also a word
// for screen readers. A polite live region says once when a new step starts or the plan ends, not on every tick.
// An optional Stop button stays at the bottom while any step runs. The marks are small SVG shapes drawn like the
// ones in chat/tool-call, and the spinner stands still under reduced motion.
// Follows patterns/live-step-list.
// Written for this registry; idea from AI Planning by arunjdass on 21st.dev, https://21st.dev/@arunjdass/components/ai-planning,
// license not confirmed (no code taken). Left out on purpose: the colored status pills, the animated gradient
// border on the running step and the motion library.

export type PlanToolStatus = 'running' | 'done' | 'failed'
export type PlanStepStatus = 'pending' | PlanToolStatus

export interface PlanTool {
  id: string
  status: PlanToolStatus
  /** Human verb and object, for example "Searched the web". */
  title: string
  summary?: string
}

export interface PlanStep {
  id: string
  title: string
  status: PlanStepStatus
  /** One line under the open step: what it is doing, or what failed. */
  detail?: string
  /** Shown for done steps, for example "12 s". */
  duration?: string
  /** Tool calls of this step, shown while it runs or after it failed. */
  tools?: PlanTool[]
}

export interface PlanStepsProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  title?: string
  steps: PlanStep[]
  /** Total time so far, shown in the footer, for example "1 min 20 s". */
  elapsed?: string
  onStop?: () => void
  stopLabel?: string
  labels?: {
    progress?: (done: number, total: number) => string
    state?: Record<PlanStepStatus, string>
    now?: (title: string) => string
    finished?: (total: number) => string
  }
}

const STATE: Record<PlanStepStatus, string> = { pending: 'not started', running: 'running', done: 'done', failed: 'failed' }

const CSS =
  '@keyframes dsg-plan-spin{to{transform:rotate(360deg)}}' +
  '.dsg-plan-spin{transform-origin:12px 12px;transform-box:view-box;animation:dsg-plan-spin 800ms linear infinite}' +
  '@media (prefers-reduced-motion: reduce){.dsg-plan-spin{animation:none}}'

/** A 16px status shape: hollow ring, spinner, check or crossed circle. Never a colored dot. */
function Mark({ status, className }: { status: PlanStepStatus; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn('shrink-0', status === 'pending' ? 'text-text-subtle' : status === 'running' ? 'text-text' : 'text-text-muted', className)}>
      {status === 'pending' ? <circle cx="12" cy="12" r="5" strokeWidth={1.5} /> : null}
      {status === 'running' ? (
        <>
          <circle cx="12" cy="12" r="6.5" className="opacity-25" />
          <path d="M12 5.5a6.5 6.5 0 0 1 6.5 6.5" className="dsg-plan-spin" />
        </>
      ) : null}
      {status === 'done' ? <path d="M5 13l4 4 10-10" /> : null}
      {status === 'failed' ? (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="m9.5 9.5 5 5M14.5 9.5l-5 5" />
        </>
      ) : null}
    </svg>
  )
}

export function PlanSteps({ title = 'Plan', steps, elapsed, onStop, stopLabel = 'Stop', labels, className, ...props }: PlanStepsProps) {
  useStyleOnce('dsg-plan-css', CSS)
  const titleId = React.useId()
  const state = { ...STATE, ...labels?.state }
  const progress = labels?.progress ?? ((d: number, t: number) => `${d} of ${t} done`)
  const nowText = labels?.now ?? ((t: string) => `Now: ${t}`)
  const finished = labels?.finished ?? ((t: number) => `All ${t} steps done`)
  const done = steps.filter((s) => s.status === 'done').length
  const running = steps.find((s) => s.status === 'running')
  const failed = steps.find((s) => s.status === 'failed')
  const spoken = running ? nowText(running.title) : failed ? `${failed.title}, ${state.failed}` : done === steps.length && steps.length ? finished(steps.length) : ''

  return (
    <section aria-labelledby={titleId} className={cn('min-w-0 rounded-card border border-border bg-bg-elev', className)} {...props}>
      <div className="flex items-baseline justify-between gap-3 border-b border-border-soft px-4 py-3">
        <h3 id={titleId} className="min-w-0 truncate text-sm font-medium text-text">
          {title}
        </h3>
        <span className="shrink-0 text-label tabular-nums text-text-muted">{progress(done, steps.length)}</span>
      </div>

      <ol className="px-4 pt-4">
        {steps.map((s, i) => {
          const open = s.status === 'running' || s.status === 'failed'
          const last = i === steps.length - 1
          return (
            <li
              key={s.id}
              aria-current={s.status === 'running' ? 'step' : undefined}
              className={cn(
                'relative pl-7',
                last ? 'pb-4' : 'pb-5',
                // The rail is a pseudo-element, so the list holds no empty boxes.
                !last && 'before:absolute before:bottom-0 before:left-2 before:top-6 before:w-px before:-translate-x-1/2',
                !last && (s.status === 'done' ? 'before:bg-text-subtle' : 'before:bg-border'),
              )}
            >
              <Mark status={s.status} className="absolute left-0 top-0.5" />
              <div className="flex items-baseline justify-between gap-3">
                <p
                  className={cn(
                    'min-w-0 break-keep text-sm [overflow-wrap:break-word]',
                    s.status === 'pending' && 'text-text-subtle',
                    s.status === 'running' && 'font-medium text-text',
                    s.status === 'done' && 'text-text-muted',
                    s.status === 'failed' && 'font-medium text-text',
                  )}
                >
                  {s.title}
                  <span className="sr-only">, {state[s.status]}</span>
                </p>
                {s.status === 'done' && s.duration ? <span className="shrink-0 text-label tabular-nums text-text-subtle">{s.duration}</span> : null}
              </div>
              {open && s.detail ? <p className="mt-1 text-sm text-text-muted">{s.detail}</p> : null}
              {open && s.tools?.length ? (
                <ul className="mt-2 flex flex-col gap-1.5">
                  {s.tools.map((t) => (
                    <li key={t.id} className="flex min-w-0 items-center gap-2 text-label">
                      <Mark status={t.status} />
                      <span className="sr-only">{state[t.status]}: </span>
                      <span className="min-w-0 truncate">
                        <span className="text-text">{t.title}</span>
                        {t.summary ? <span className="ml-2 text-text-muted">{t.summary}</span> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          )
        })}
      </ol>

      {elapsed || (onStop && running) ? (
        <div className="flex items-center justify-between gap-3 border-t border-border-soft py-1 pl-4 pr-1">
          <span className="text-label tabular-nums text-text-subtle">{elapsed}</span>
          {onStop && running ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-text-muted outline-none transition-colors duration-press ease-out hover:bg-bg-sunken hover:text-text focus-visible:ring-2 focus-visible:ring-ring desk:min-h-9"
            >
              {stopLabel}
            </button>
          ) : null}
        </div>
      ) : null}

      <p aria-live="polite" className="sr-only">
        {spoken}
      </p>
    </section>
  )
}
