import * as React from 'react'
import { cn } from '../blocks/_cn'
import { useReducedMotion, useStyleOnce } from '../motion/_motion'

// Scroll gallery: a full-height view pins while the page scrolls, and each of the owner's pictures wipes up over the
// one before it, edge to edge, while its title rolls in at the bottom. The scroll staging kind of
// patterns/hero-effect-catalogue.md, for portfolios, hotels, venues and estates where a few large pictures carry the
// opening; the first picture and title are the hero.
// Written for this registry after "Scroll Gallery" by soralabs on 21st.dev, bookmarked by the owner. Its license could
// not be confirmed, so no code was taken; only the pinned view and the wipe were kept. Changed on purpose: no scroll
// library (scroll is read once per frame into one CSS variable), titles sit on the scrim token, every picture has its
// own alt text, and under reduced motion nothing pins: the pictures and titles stack as a plain list.
// Original code, MIT.

export interface GallerySlide {
  src: string
  alt: string
  title: string
  /** A short line under the title. */
  note?: React.ReactNode
}

export interface ScrollGalleryProps extends React.HTMLAttributes<HTMLElement> {
  slides: GallerySlide[]
  /** Height of the pinned view, any CSS length. Default 100svh. */
  viewHeight?: string
  /** Heading level of the titles. The first slide's title is the page's h1 when the gallery opens the page. */
  headingLevel?: 1 | 2 | 3
}

const CSS = `
.dsg-sgal{position:relative}
.dsg-sgal-pin{position:sticky;top:0;overflow:hidden;background:var(--bg-sunken)}
.dsg-sgal-slide{position:absolute;inset:0;margin:0;clip-path:inset(calc(var(--w, 1) * 100%) 0 0 0)}
.dsg-sgal-slide img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scale(calc(1 + var(--w, 1) * .12))}
.dsg-sgal-copy{position:absolute;inset:auto 0 0 0;padding:var(--sp-16) clamp(var(--sp-4),5vw,var(--sp-16)) clamp(var(--sp-6),6vh,var(--sp-12));background:linear-gradient(to top,var(--scrim),transparent);color:var(--on-scrim);
  opacity:calc(1 - var(--w, 1) * 1.6);transform:translateY(calc(var(--w, 1) * 2.5rem))}
.dsg-sgal-title{margin:0;font-size:clamp(var(--t-h1),6vw,calc(var(--t-display)*1.6));line-height:var(--lh-tight);font-weight:var(--w-semi);text-wrap:balance}
.dsg-sgal-note{margin:var(--sp-2) 0 0;font-size:var(--t-title);color:var(--on-scrim-muted)}
.dsg-sgal-count{position:absolute;top:var(--sp-4);right:clamp(var(--sp-4),5vw,var(--sp-16));z-index:1;color:var(--on-scrim);font-size:var(--t-sm);font-variant-numeric:tabular-nums;padding:var(--sp-1) var(--sp-2);border-radius:var(--r-sm);background:var(--scrim)}
@media (prefers-reduced-motion:reduce){
  .dsg-sgal{height:auto !important}
  .dsg-sgal-pin{position:static;height:auto !important;display:flex;flex-direction:column;gap:var(--sp-2);background:none}
  .dsg-sgal-slide{position:relative;inset:auto;height:70svh;clip-path:none}
  .dsg-sgal-slide img{transform:none}
  .dsg-sgal-copy{opacity:1;transform:none}
  .dsg-sgal-count{display:none}
}
`

export function ScrollGallery({ slides, viewHeight = '100svh', headingLevel = 2, className, style, ...rest }: ScrollGalleryProps) {
  useStyleOnce('dsg-sgal', CSS)
  const root = React.useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const [current, setCurrent] = React.useState(0)
  const count = slides.length
  const Heading = `h${headingLevel}` as 'h1' | 'h2' | 'h3'

  React.useEffect(() => {
    const el = root.current
    if (!el || reduce || count < 2) return
    const pin = el.firstElementChild as HTMLElement | null
    const items = Array.from(el.querySelectorAll<HTMLElement>('.dsg-sgal-slide'))
    let raf = 0
    const read = () => {
      raf = 0
      const r = el.getBoundingClientRect()
      const span = Math.max(1, r.height - (pin?.offsetHeight ?? window.innerHeight))
      // 0 at the first picture, count - 1 at the last.
      const pos = Math.max(0, Math.min(1, -r.top / span)) * (count - 1)
      items.forEach((item, i) => {
        // How far this slide still is from covering the view: 1 hidden below, 0 fully in. The first is always in.
        const w = i === 0 ? 0 : Math.max(0, Math.min(1, i - pos))
        item.style.setProperty('--w', w.toFixed(4))
      })
      const now = Math.min(count - 1, Math.round(pos))
      setCurrent((c) => (c === now ? c : now))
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
  }, [reduce, count])

  return (
    <section
      ref={root}
      className={cn('dsg-sgal', className)}
      style={{ ...style, height: reduce ? undefined : `calc(${viewHeight} * ${Math.max(1, count)})` }}
      {...rest}
    >
      <div className="dsg-sgal-pin" style={{ height: viewHeight }}>
        {slides.map((s, i) => (
          <figure key={i} className="dsg-sgal-slide" style={{ ['--w' as string]: i === 0 ? 0 : 1 }}>
            <img src={s.src} alt={s.alt} draggable={false} />
            <figcaption className="dsg-sgal-copy">
              <Heading className="dsg-sgal-title">{s.title}</Heading>
              {s.note && <p className="dsg-sgal-note">{s.note}</p>}
            </figcaption>
          </figure>
        ))}
        {count > 1 && !reduce && (
          <p className="dsg-sgal-count" aria-hidden>{String(current + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}</p>
        )}
      </div>
    </section>
  )
}
