import * as React from 'react'
import { cn } from '../blocks/_cn'
import { useReducedMotion, useStyleOnce } from '../motion/_motion'

// Phone scroll hero: the headline on top and a phone below it, tipped back in 3D. As the page scrolls the hero pins,
// the phone stands up flat and climbs over the headline until its screen fills the middle of the view. The scroll
// staging kind of patterns/hero-effect-catalogue.md, for an app whose real screen is the strongest thing it can show.
// Written for this registry after "Phone Scroll Hero" by ruixen.ui on 21st.dev, bookmarked by the owner. Its license
// could not be confirmed, so no code was taken; it was written from the listing's description. Changed on purpose: the
// headline and actions are readable and usable at the first frame (MOT-09) and only fade once the phone covers them,
// the frame is drawn with tokens, the screen is whatever you pass (your own product, not a stock mockup), scroll is read
// once per frame, and under reduced motion nothing pins: the headline and a flat phone simply stack.
// Original code, MIT.

export interface PhoneScrollHeroProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  /** The phone's screen: an image of your app or live markup. Sized to fill a 9 by 19.5 screen. */
  screen: React.ReactNode
  /** How many view heights the hero stays pinned while the phone climbs. Default 1.2. */
  travel?: number
  /** Height of the pinned view, any CSS length. Default 100svh. Use a fixed length inside a frame that sizes itself to its content. */
  viewHeight?: string
}

const CSS = `
.dsg-phero{position:relative}
.dsg-phero-pin{position:sticky;top:0;height:var(--vh);min-height:36rem;overflow:hidden;display:flex;flex-direction:column;align-items:center;perspective:1400px}
.dsg-phero-copy{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:var(--sp-4);max-width:44rem;padding:clamp(var(--sp-12),10vh,var(--sp-16)) var(--sp-4) 0;text-align:center;opacity:calc(1 - clamp(0, (var(--p, 0) - .45) * 2.4, 1))}
.dsg-phero-title{margin:0;font-size:clamp(var(--t-h1),5.2vw,calc(var(--t-display)*1.5));line-height:var(--lh-tight);font-weight:var(--w-semi);color:var(--text);text-wrap:balance}
.dsg-phero-text{margin:0;font-size:var(--t-title);line-height:var(--lh-normal);color:var(--text-muted);text-wrap:pretty}
.dsg-phero-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:var(--sp-3)}
.dsg-phero-device{position:absolute;left:50%;top:0;z-index:2;width:min(19rem,62vw);aspect-ratio:9/19.5;padding:10px;border-radius:calc(var(--r-4xl) * 1.4);background:var(--text);box-shadow:var(--sh-pop);
  transform-origin:50% 0;
  transform:translate(-50%, calc((1 - var(--p, 0)) * var(--vh) * .62 + var(--vh) * .08)) rotateX(calc((1 - var(--p, 0)) * 52deg)) scale(calc(.88 + var(--p, 0) * .12))}
.dsg-phero-screen{position:relative;width:100%;height:100%;overflow:hidden;border-radius:var(--r-4xl);background:var(--bg)}
.dsg-phero-screen > img{display:block;width:100%;height:100%;object-fit:cover}
@media (prefers-reduced-motion:reduce){
  .dsg-phero{height:auto !important}
  .dsg-phero-pin{position:static;height:auto;min-height:0;padding-bottom:var(--sp-16);gap:var(--sp-8)}
  .dsg-phero-copy{opacity:1}
  .dsg-phero-device{position:relative;left:auto;transform:none}
}
`

export function PhoneScrollHero({ title, description, actions, screen, travel = 1.2, viewHeight = '100svh', className, style, ...rest }: PhoneScrollHeroProps) {
  useStyleOnce('dsg-phero', CSS)
  const root = React.useRef<HTMLElement>(null)
  const reduce = useReducedMotion()

  React.useEffect(() => {
    const el = root.current
    if (!el || reduce) return
    let raf = 0
    const read = () => {
      raf = 0
      const r = el.getBoundingClientRect()
      const pin = el.firstElementChild as HTMLElement | null
      const span = Math.max(1, r.height - (pin?.offsetHeight ?? window.innerHeight))
      const p = Math.max(0, Math.min(1, -r.top / span))
      el.style.setProperty('--p', p.toFixed(4))
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read) }
    read()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [reduce])

  return (
    <section
      ref={root}
      className={cn('dsg-phero', className)}
      style={{ ...style, ['--vh' as string]: viewHeight, height: reduce ? undefined : `calc(${viewHeight} * ${1 + Math.max(0.4, travel)})` }}
      {...rest}
    >
      <div className="dsg-phero-pin">
        <div className="dsg-phero-copy">
          <h1 className="dsg-phero-title">{title}</h1>
          {description && <p className="dsg-phero-text">{description}</p>}
          {actions && <div className="dsg-phero-actions">{actions}</div>}
        </div>
        <div className="dsg-phero-device">
          <div className="dsg-phero-screen">{screen}</div>
        </div>
      </div>
    </section>
  )
}
