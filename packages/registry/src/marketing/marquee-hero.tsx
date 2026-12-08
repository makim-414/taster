import * as React from 'react'
import { cn } from '../blocks/_cn'
import { Marquee } from '../motion/marquee'
import { TextReveal } from '../motion/text-reveal'
import { useStyleOnce } from '../motion/_motion'

// Marquee hero: a short headline whose words rise in, and under it a full-width band of the owner's pictures that runs
// sideways without end, the cards set at small alternating angles like prints on a table. The moving band kind of
// patterns/hero-effect-catalogue.md, paired with type in motion, for studios, shops, events and portfolios with many
// pictures of real work.
// Written for this registry after "Animated Marquee Hero" (hero-3) by ravikatiyar162 on 21st.dev, bookmarked by the
// owner. Its license could not be confirmed, so no code was taken; only the headline over an endless picture band was
// kept. Built from the registry's own motion/text-reveal and motion/marquee, so it inherits their rules: the sentence is
// read whole by screen readers, the band pauses on hover, on focus and with its visible button, the copy of the track is
// inert, and under reduced motion the words appear without moving and the band stands still.
// Original code, MIT.

export interface MarqueeHeroImage {
  src: string
  /** Read once by screen readers. Empty when the picture is decoration. */
  alt: string
}

export interface MarqueeHeroProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** Plain text, so each word can rise in. */
  title: string
  description?: React.ReactNode
  actions?: React.ReactNode
  images: MarqueeHeroImage[]
  /** Seconds for one loop of the band. Default 40. */
  durationSec?: number
  /** Degrees the cards lean, alternating. Default 3; 0 keeps them straight. */
  tilt?: number
  pauseLabel?: string
  playLabel?: string
}

const CSS = `
.dsg-mqhero{display:flex;flex-direction:column;align-items:center;gap:clamp(var(--sp-8),6vh,var(--sp-16));padding-block:clamp(var(--sp-12),10vh,var(--sp-16));overflow:hidden;text-align:center}
.dsg-mqhero-copy{display:flex;flex-direction:column;align-items:center;gap:var(--sp-4);max-width:46rem;padding-inline:var(--sp-4)}
.dsg-mqhero-title{margin:0;font-size:clamp(var(--t-h1),6vw,calc(var(--t-display)*1.7));line-height:var(--lh-tight);font-weight:var(--w-semi);color:var(--text);text-wrap:balance}
.dsg-mqhero-text{margin:0;font-size:var(--t-title);line-height:var(--lh-normal);color:var(--text-muted);text-wrap:pretty}
.dsg-mqhero-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:var(--sp-3)}
.dsg-mqhero-card{flex:none;width:clamp(10rem,19vw,17rem);aspect-ratio:4/5;margin:var(--sp-4) 0;overflow:hidden;border-radius:var(--r-card);background:var(--bg-sunken);box-shadow:var(--sh-card)}
.dsg-mqhero-card img{display:block;width:100%;height:100%;object-fit:cover;-webkit-user-drag:none;user-select:none}
`

export function MarqueeHero({
  title, description, actions, images, durationSec = 40, tilt = 3, pauseLabel = 'Pause', playLabel = 'Play', className, ...rest
}: MarqueeHeroProps) {
  useStyleOnce('dsg-mqhero', CSS)
  return (
    <section className={cn('dsg-mqhero', className)} {...rest}>
      <div className="dsg-mqhero-copy">
        <TextReveal as="h1" text={title} className="dsg-mqhero-title" />
        {description && <p className="dsg-mqhero-text">{description}</p>}
        {actions && <div className="dsg-mqhero-actions">{actions}</div>}
      </div>
      <Marquee durationSec={durationSec} gap="var(--sp-6)" pauseLabel={pauseLabel} playLabel={playLabel} className="flex-col">
        {images.map((image, i) => (
          <figure key={i} className="dsg-mqhero-card" style={{ transform: `rotate(${i % 2 ? -tilt : tilt}deg)` }}>
            <img src={image.src} alt={image.alt} draggable={false} />
          </figure>
        ))}
      </Marquee>
    </section>
  )
}
