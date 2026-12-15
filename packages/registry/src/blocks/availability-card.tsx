import * as React from 'react'
import { cn } from './_cn'
import { safeHref } from './_url'

// Availability card: how much time a person or a team has left to give, for a freelancer profile, a studio page or a
// resourcing view. Who it is, then one number (the hours still open over the period) with what it is out of, then a
// column per day: the filled part is booked, the empty track above it is open, and a full day is read out as Full.
// Every day is a list item that says its date and its hours in words, so the columns are not color alone; the next
// open day and one action (book, ask) close the card. Nothing moves: the listing's animated chart became a still one.
// Follows patterns/kpi-stat-tile (one number first, with what it is out of and over what period).
// Written for this registry; idea from Freelancer Stats Card by ravikatiyar162 on 21st.dev,
// https://21st.dev/@ravikatiyar162/components/stats-card, license unknown, so no code was taken. Left out on purpose:
// the animation library, the ranking badge and the pulsing availability dot.

export interface AvailabilityDay {
  id: string
  /** Short label under the column, for example "Mo 3". */
  label: string
  /** The date as it should be read, for example "Monday 3 March". Default the label. */
  name?: string
  booked: number
  capacity: number
}

export interface AvailabilityCardProps extends React.HTMLAttributes<HTMLElement> {
  name: string
  role?: string
  avatar?: string
  days: AvailabilityDay[]
  /** The period the days cover, as read after the total, for example "over the next two weeks". */
  period?: string
  /** Unit after a number of hours. Default "h". */
  unit?: string
  /** Text for the next open day, for example "Next full day free: Thursday 13 March". */
  next?: string
  action?: { label: string; href: string }
  labels?: { open?: string; of?: string; booked?: string; full?: string; off?: string }
}

export function AvailabilityCard({ name, role, avatar, days, period, unit = 'h', next, action, labels, className, ...props }: AvailabilityCardProps) {
  const L = { open: 'open', of: 'of', booked: 'booked', full: 'Full', off: 'Off', ...labels }
  const id = React.useId()
  const cap = days.reduce((a, d) => a + d.capacity, 0)
  const free = days.reduce((a, d) => a + Math.max(0, d.capacity - d.booked), 0)
  const top = Math.max(1, ...days.map((d) => d.capacity))
  const href = safeHref(action?.href)

  return (
    <article aria-labelledby={id} className={cn('min-w-0 rounded-card border border-border bg-bg-elev p-5', className)} {...props}>
      <div className="flex items-center gap-3">
        {avatar ? <img src={avatar} alt="" width={40} height={40} className="size-10 shrink-0 rounded-pill object-cover" /> : null}
        <div className="min-w-0">
          <h3 id={id} className="truncate text-sm font-medium text-text">
            {name}
          </h3>
          {role ? <p className="truncate text-sm text-text-muted">{role}</p> : null}
        </div>
      </div>

      <p className="mt-5 text-h1 font-semibold tabular-nums text-text">
        {free} {unit} <span className="text-title font-medium text-text-muted">{L.open}</span>
      </p>
      <p className="mt-1 text-sm text-text-muted">
        {L.of} {cap} {unit}
        {period ? ` ${period}` : ''}
      </p>

      <ul className="mt-5 flex gap-1.5">
        {days.map((d) => {
          const full = d.capacity > 0 && d.booked >= d.capacity
          const off = d.capacity === 0
          return (
            <li key={d.id} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
              <span aria-hidden="true" className="relative flex h-20 w-full max-w-6 flex-col justify-end overflow-hidden rounded-sm bg-bg-sunken">
                <span className="w-full bg-text-subtle" style={{ height: `${(Math.min(d.booked, d.capacity) / top) * 100}%` }} />
                {d.capacity < top ? <span className="absolute inset-x-0 top-0 bg-bg-elev" style={{ height: `${((top - d.capacity) / top) * 100}%` }} /> : null}
              </span>
              <span aria-hidden="true" className={cn('text-micro tabular-nums', full || off ? 'text-text-subtle' : 'text-text-muted')}>
                {d.label}
              </span>
              <span className="sr-only">
                {d.name ?? d.label}: {off ? L.off : full ? L.full : `${d.booked} ${L.of} ${d.capacity} ${unit} ${L.booked}`}
              </span>
            </li>
          )
        })}
      </ul>

      {next || (action && href) ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border-soft pt-4">
          {next ? <p className="text-sm text-text-muted">{next}</p> : <span />}
          {action && href ? (
            <a href={href} className="inline-flex h-11 items-center rounded-md bg-accent px-4 text-sm font-medium text-accent-fg outline-none transition-opacity duration-press ease-out hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring desk:h-9">
              {action.label}
            </a>
          ) : null}
        </div>
      ) : null}
    </article>
  )
}
