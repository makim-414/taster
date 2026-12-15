'use client'

import * as React from 'react'
import { cn } from './_cn'
import { safeHref } from './_url'

// Sign in card: the whole sign in step in one card. A title, the identity providers as full width buttons with the
// one the person used last marked in words ("Last used") and moved to the top, a hairline "or", then email. Email
// signs in with a password or with a one-time link; when both are offered, a two-option switch under the email field
// picks one and the password field comes and goes with it. One error line sits above the submit button and is read
// out when it changes. Every control is 44px tall on touch screens. The card posts a real form (action and method),
// or hands the values to onSubmit; provider buttons are links when they carry an href, buttons otherwise.
// Provider marks are a prop: draw the provider's own asset there, never a redrawn logo (AC-18).
// Follows patterns/sign-in-form.
// Written for this registry; idea from Sign In Form by ruixen.ui on 21st.dev, https://21st.dev/@ruixen.ui/components/sign-in-form,
// license unknown, and Auth Form by deltacomponents, https://21st.dev/@deltacomponents/components/auth-form, no
// license stated (no code taken from either). Left out on purpose: the toast library, the schema library, the tinted
// "last used" badge (it is plain text here, AC-04) and the self-hosted brand icons.

export interface SignInProvider {
  id: string
  /** Full label, for example "Continue with GitHub". */
  label: string
  /** The provider's own mark, 16 to 20px. */
  icon?: React.ReactNode
  /** Where the provider flow starts: http or https, or a relative path. Any other scheme falls back to onClick. */
  href?: string
  onClick?: () => void
}

export type SignInMethod = 'password' | 'link'

export interface SignInValues {
  email: string
  password?: string
  method: SignInMethod
}

export interface SignInCardProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title' | 'onSubmit'> {
  title?: string
  description?: React.ReactNode
  providers?: SignInProvider[]
  /** Id of the provider used last on this device; it moves to the top and is marked. */
  lastUsed?: string
  /** Email methods on offer, in order. Default ['password']. Empty for providers only. */
  methods?: SignInMethod[]
  /** Form action: http or https, or a relative path. Any other scheme leaves the form to onSubmit. */
  action?: string
  method?: 'post' | 'get'
  onSubmit?: (values: SignInValues, event: React.FormEvent<HTMLFormElement>) => void
  /** One line, shown above the submit button and read out. */
  error?: string
  pending?: boolean
  /** Link under the password field, for example the reset page. */
  forgot?: { label: string; href: string }
  /** The line at the foot of the card, for example "No account? Create one". */
  footer?: React.ReactNode
  labels?: {
    or?: string
    email?: string
    password?: string
    lastUsed?: string
    submit?: (method: SignInMethod) => string
    method?: (method: SignInMethod) => string
    pending?: string
  }
}

const FIELD =
  'block h-11 w-full rounded-md border border-border-input bg-bg px-3 text-[length:var(--t-input)] text-text outline-none transition-colors duration-press ease-out ' +
  'placeholder:text-text-subtle focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring aria-[invalid=true]:border-danger desk:h-10 desk:text-sm'

const PROVIDER =
  'flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-border bg-bg px-4 text-sm font-medium text-text outline-none ' +
  'transition-[background-color,transform] duration-press ease-out hover:bg-bg-sunken active:scale-press focus-visible:ring-2 focus-visible:ring-ring desk:min-h-10'

export function SignInCard({
  title = 'Sign in',
  description,
  providers = [],
  lastUsed,
  methods = ['password'],
  action,
  method = 'post',
  onSubmit,
  error,
  pending = false,
  forgot,
  footer,
  labels,
  className,
  ...props
}: SignInCardProps) {
  const titleId = React.useId()
  const emailId = React.useId()
  const passId = React.useId()
  const errId = React.useId()
  const [mode, setMode] = React.useState<SignInMethod>(methods[0] ?? 'password')
  const safeAction = safeHref(action)
  const ordered = lastUsed ? [...providers].sort((a, b) => Number(b.id === lastUsed) - Number(a.id === lastUsed)) : providers
  const methodLabel = labels?.method ?? ((m: SignInMethod) => (m === 'password' ? 'Password' : 'Email me a link'))
  const submitLabel = labels?.submit ?? ((m: SignInMethod) => (m === 'password' ? 'Sign in' : 'Send sign in link'))

  function submit(e: React.FormEvent<HTMLFormElement>) {
    if (!onSubmit) return
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    onSubmit({ email: String(data.get('email') ?? ''), password: mode === 'password' ? String(data.get('password') ?? '') : undefined, method: mode }, e)
  }

  return (
    <section aria-labelledby={titleId} className={cn('w-full min-w-0 max-w-sm rounded-card border border-border bg-bg-elev p-6', className)} {...props}>
      <h2 id={titleId} className="text-h2 font-semibold text-text">
        {title}
      </h2>
      {description ? <p className="mt-1 text-sm text-text-muted">{description}</p> : null}

      {ordered.length ? (
        <ul className="mt-5 flex flex-col gap-2">
          {ordered.map((p) => {
            const href = safeHref(p.href)
            const inner = (
              <>
                {p.icon ? <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center">{p.icon}</span> : null}
                <span>{p.label}</span>
                {p.id === lastUsed ? <span className="ml-auto pl-2 text-label font-normal text-text-muted">{labels?.lastUsed ?? 'Last used'}</span> : null}
              </>
            )
            return (
              <li key={p.id}>
                {href ? (
                  <a href={href} className={cn(PROVIDER, p.id === lastUsed && 'border-text-subtle')}>
                    {inner}
                  </a>
                ) : (
                  <button type="button" onClick={p.onClick} className={cn(PROVIDER, p.id === lastUsed && 'border-text-subtle')}>
                    {inner}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      ) : null}

      {ordered.length && methods.length ? (
        <div className="my-5 flex items-center gap-3 text-label text-text-subtle" role="separator" aria-label={labels?.or ?? 'or'}>
          <span aria-hidden="true" className="h-px flex-1 bg-border" />
          <span aria-hidden="true">{labels?.or ?? 'or'}</span>
          <span aria-hidden="true" className="h-px flex-1 bg-border" />
        </div>
      ) : null}

      {methods.length ? (
        <form action={safeAction} method={method} onSubmit={submit} noValidate={false} className={cn('flex flex-col gap-4', !ordered.length && 'mt-5')}>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={emailId} className="text-sm font-medium text-text">
              {labels?.email ?? 'Email'}
            </label>
            <input
              id={emailId}
              name="email"
              type="email"
              autoComplete="email"
              required
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errId : undefined}
              className={FIELD}
            />
          </div>

          {methods.length > 1 ? (
            <div role="radiogroup" aria-label="Sign in with" className="grid grid-cols-2 gap-1 rounded-md bg-bg-sunken p-1">
              {methods.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={cn(
                    'min-h-11 rounded-sm px-2 text-sm outline-none transition-colors duration-press ease-out focus-visible:ring-2 focus-visible:ring-ring desk:min-h-8',
                    mode === m ? 'bg-bg text-text' : 'text-text-muted hover:text-text',
                  )}
                >
                  {methodLabel(m)}
                </button>
              ))}
            </div>
          ) : null}

          {mode === 'password' ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor={passId} className="text-sm font-medium text-text">
                  {labels?.password ?? 'Password'}
                </label>
                {forgot && safeHref(forgot.href) ? (
                  <a href={safeHref(forgot.href)} className="inline-flex min-h-11 items-center text-sm text-text-muted underline-offset-4 outline-none hover:text-text hover:underline focus-visible:ring-2 focus-visible:ring-ring desk:min-h-0">
                    {forgot.label}
                  </a>
                ) : null}
              </div>
              <input
                id={passId}
                name="password"
                type="password"
                autoComplete="current-password"
                required
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errId : undefined}
                className={FIELD}
              />
            </div>
          ) : null}

          <p id={errId} role="alert" className={cn('text-sm text-danger', !error && 'sr-only')}>
            {error ?? ''}
          </p>

          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-accent px-4 text-sm font-medium text-accent-fg outline-none transition-[opacity,transform] duration-press ease-out hover:opacity-90 active:scale-press disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg-elev desk:min-h-10"
          >
            {pending ? labels?.pending ?? 'Signing in' : submitLabel(mode)}
          </button>
        </form>
      ) : null}

      {footer ? <div className="mt-5 text-center text-sm text-text-muted">{footer}</div> : null}
    </section>
  )
}
