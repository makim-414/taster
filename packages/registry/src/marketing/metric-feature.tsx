import * as React from 'react'
import { cn } from '../blocks/_cn'
import { safeHref } from '../blocks/_url'

// Metric feature: a section built on one number that matters. The number large, the sentence that says what it
// means, and where it comes from right under it, beside a photo of the work behind it; under both, a few supporting
// figures at body size with their own source each. One number leads, so the section never becomes a row of big
// numbers of equal weight, and a figure without a source is a sign it should not be there. The figures are a
// description list, so each reads as a value and what it counts. The photo is optional; without it the text takes the
// width.
// Follows patterns/sourced-metric-band (a real number, its source next to it, one number at a time).
// Written for this registry; idea from Bold Stats by uilayout.contact (UI Layouts) on 21st.dev,
// https://21st.dev/@uilayout.contact/components/stats-bold, MIT as listed but with no source repository to trace, so
// no code was taken. Left out on purpose: the row of equally large key figures under the headline metric.

export interface SupportingFigure {
  id: string
  /** The figure as shown, for example "38%". */
  value: string
  /** What it counts. */
  label: string
  /** Where it comes from. */
  source?: string
  lang?: string
}

export interface MetricFeatureProps extends React.HTMLAttributes<HTMLElement> {
  /** The headline number as shown, for example "4.2 days". */
  metric: string
  /** The sentence that says what the number means; this is the section's heading. */
  claim: string
  /** Where the number comes from, as text. */
  source?: string
  /** A link to the full source or study. */
  sourceLink?: { label: string; href: string }
  image?: string
  alt?: string
  figures?: SupportingFigure[]
}

export function MetricFeature({ metric, claim, source, sourceLink, image, alt = '', figures, className, ...props }: MetricFeatureProps) {
  const id = React.useId()
  const href = safeHref(sourceLink?.href)
  return (
    <section aria-labelledby={id} className={cn('min-w-0', className)} {...props}>
      <div className={cn('grid min-w-0 gap-8', image && 'sm:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] sm:items-end')}>
        <div className="min-w-0">
          <p className="font-display text-[length:calc(var(--t-display)*1.6)] md:text-[length:calc(var(--t-display)*2.2)] font-semibold leading-none tracking-tight tabular-nums text-text" aria-hidden="true">
            {metric}
          </p>
          <h2 id={id} className="mt-4 max-w-xl text-h2 font-semibold text-text">
            <span className="sr-only">{metric}: </span>
            {claim}
          </h2>
          {source || (sourceLink && href) ? (
            <p className="mt-3 text-sm text-text-muted">
              {source}
              {sourceLink && href ? (
                <>
                  {source ? ' ' : null}
                  <a href={href} className="text-text underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {sourceLink.label}
                  </a>
                </>
              ) : null}
            </p>
          ) : null}
        </div>
        {image ? (
          <div className="aspect-[4/3] min-w-0 overflow-hidden rounded-lg bg-bg-sunken sm:aspect-[4/5]">
            <img src={image} alt={alt} loading="lazy" className="size-full object-cover" />
          </div>
        ) : null}
      </div>
      {figures?.length ? (
        <dl className="mt-10 grid min-w-0 gap-x-8 gap-y-6 border-t border-border pt-6 sm:grid-cols-2 lg:grid-cols-3">
          {figures.map((f) => (
            <div key={f.id} lang={f.lang} className="flex min-w-0 flex-col">
              <dt className="order-2 mt-1 text-sm text-text-muted">{f.label}</dt>
              <dd className="order-1 text-title font-semibold tabular-nums text-text">{f.value}</dd>
              {f.source ? <dd className="order-3 mt-1 text-caption text-text-subtle">{f.source}</dd> : null}
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  )
}
