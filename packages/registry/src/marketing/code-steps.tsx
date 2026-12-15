'use client'

import * as React from 'react'
import { cn } from '../blocks/_cn'
import { safeHref } from '../blocks/_url'

// Code steps: the "up and running in three steps" section of a developer tool's page. The steps sit on the left as a
// vertical tab list (number, title, one line), and the right shows the step's real code in a bounded block with the
// file or language named above it, a Copy button, and an optional line under the code with what the step gives you
// ("Prints the URL of your first deploy"). Arrow keys move between steps, Home and End jump to the ends, and a Next
// step button under the code walks through them in order. Nothing advances on its own. The code is the only text in
// the code face; the labels stay in the interface face (AC-09), and there are no window dots (CMP-07).
// Follows patterns/step-workflow-section and patterns/language-playground (code a reader can copy, beside the words).
// Written for this registry; idea from the code stepper hero of Dev Tool Landing Page by mokshithgujjeti on 21st.dev,
// https://21st.dev/@mokshithgujjeti/components/dev-tool-landing-page, MIT as listed but with no source repository to
// trace, so no code was taken. Left out on purpose: the animation library and the hover cards with diagnostics.

export interface CodeStep {
  id: string
  title: string
  description?: string
  code: string
  /** Above the code, for example "Terminal" or "app/config.ts". */
  file?: string
  /** One line under the code on what the step gives you. */
  result?: string
}

export interface CodeStepsProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  title: string
  lead?: React.ReactNode
  steps: CodeStep[]
  cta?: { label: string; href: string }
  labels?: { copy?: string; copied?: string; next?: string; again?: string }
}

export function CodeSteps({ title, lead, steps, cta, labels, className, ...props }: CodeStepsProps) {
  const titleId = React.useId()
  const base = React.useId()
  const [at, setAt] = React.useState(0)
  const [copied, setCopied] = React.useState(false)
  const tabs = React.useRef<(HTMLButtonElement | null)[]>([])
  const n = steps.length
  const cur = steps[at]
  const ctaHref = safeHref(cta?.href)

  function go(i: number, focus = false) {
    const k = ((i % n) + n) % n
    setAt(k)
    setCopied(false)
    if (focus) tabs.current[k]?.focus()
  }

  function onKey(e: React.KeyboardEvent) {
    const map: Record<string, number> = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: n - 1 }
    if (!(e.key in map)) return
    e.preventDefault()
    go(map[e.key], true)
  }

  async function copy() {
    if (!cur) return
    try {
      await navigator.clipboard?.writeText(cur.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      /* the code can still be selected by hand */
    }
  }

  return (
    <section aria-labelledby={titleId} className={cn('grid min-w-0 gap-8 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-12', className)} {...props}>
      <div className="min-w-0">
        <h2 id={titleId} className="text-h1 font-semibold text-text">
          {title}
        </h2>
        {lead ? <p className="mt-3 text-body text-text-muted">{lead}</p> : null}
        <div role="tablist" aria-orientation="vertical" aria-labelledby={titleId} onKeyDown={onKey} className="mt-6 flex flex-col gap-1">
          {steps.map((s, i) => {
            const on = i === at
            return (
              <button
                key={s.id}
                ref={(el) => {
                  tabs.current[i] = el
                }}
                id={`${base}-tab-${i}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`${base}-panel`}
                tabIndex={on ? 0 : -1}
                onClick={() => go(i)}
                className={cn(
                  'flex min-h-11 flex-col items-start rounded-md px-3 py-3 text-left outline-none transition-colors duration-press ease-out focus-visible:ring-2 focus-visible:ring-ring',
                  on ? 'bg-bg-sunken' : 'hover:bg-bg-sunken',
                )}
              >
                <span className={cn('text-sm font-medium', on ? 'text-text' : 'text-text-muted')}>
                  <span className="tabular-nums">{i + 1}.</span> {s.title}
                </span>
                {s.description ? <span className="mt-0.5 text-sm text-text-muted">{s.description}</span> : null}
              </button>
            )
          })}
        </div>
        {cta && ctaHref ? (
          <a
            href={ctaHref}
            className="mt-6 inline-flex min-h-11 items-center rounded-md bg-accent px-5 text-sm font-medium text-accent-fg outline-none transition-[opacity,transform] duration-press ease-out hover:opacity-90 active:scale-press focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg desk:min-h-10"
          >
            {cta.label}
          </a>
        ) : null}
      </div>

      {cur ? (
        <div id={`${base}-panel`} role="tabpanel" aria-labelledby={`${base}-tab-${at}`} className="flex min-w-0 flex-col self-start rounded-card border border-border bg-bg-elev">
          <div className="flex min-h-11 items-center gap-3 border-b border-border pl-4 pr-1">
            <span className="mr-auto truncate text-sm text-text-muted">{cur.file ?? cur.title}</span>
            <button
              type="button"
              onClick={copy}
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-text-muted outline-none transition-colors duration-press ease-out hover:bg-bg-sunken hover:text-text focus-visible:ring-2 focus-visible:ring-ring desk:min-h-8"
            >
              {copied ? labels?.copied ?? 'Copied' : labels?.copy ?? 'Copy'}
            </button>
          </div>
          <pre tabIndex={0} className="max-h-80 overflow-auto px-4 py-4 text-label leading-relaxed text-text outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
            <code>{cur.code}</code>
          </pre>
          <div className="flex flex-wrap items-center gap-3 border-t border-border px-4 py-2">
            {cur.result ? <p className="mr-auto min-w-0 text-sm text-text-muted">{cur.result}</p> : <span className="mr-auto" />}
            {n > 1 ? (
              <button
                type="button"
                onClick={() => go(at + 1)}
                className="inline-flex min-h-11 items-center rounded-md border border-border px-3 text-sm text-text outline-none transition-colors duration-press ease-out hover:bg-bg-sunken focus-visible:ring-2 focus-visible:ring-ring desk:min-h-8"
              >
                {at === n - 1 ? labels?.again ?? 'Start over' : labels?.next ?? 'Next step'}
              </button>
            ) : null}
          </div>
          <p aria-live="polite" className="sr-only">
            {copied ? labels?.copied ?? 'Copied' : ''}
          </p>
        </div>
      ) : null}
    </section>
  )
}
