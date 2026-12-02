// Typefaces in pages Taster draws (previews, annotated pictures): load the stylesheets that serve a face, and check that
// the face really drew, so nothing is ever shown in a fallback font while claiming to be the brand's.
import { readFileSync } from 'node:fs';

/** Load each stylesheet into the page: an http(s) URL as a link, a local CSS file (with @font-face) inline. */
export async function loadFontCss(page, fontCss = []) {
  for (const css of fontCss) {
    if (/^https?:\/\//i.test(css)) await page.addStyleTag({ url: css });
    else await page.addStyleTag({ content: readFileSync(css, 'utf8') });
  }
}

// Whether the first face of a font stack drew on the page: the face is known to document.fonts and loaded, or installed
// on the machine (a canvas width test against two generic fallbacks).
export async function fontLoaded(page, stack) {
  const first = String(stack || '').split(',')[0].trim().replace(/^["']|["']$/g, '');
  if (!first) return { family: null, loaded: false };
  const loaded = await page.evaluate(async (family) => {
    await document.fonts.ready;
    const q = `16px "${family}"`;
    try {
      await document.fonts.load(q, 'Aa\uAC00');
    } catch {}
    const faces = [...document.fonts].filter((f) => f.family.replace(/["']/g, '') === family);
    if (faces.some((f) => f.status === 'loaded')) return true;
    const ctx = document.createElement('canvas').getContext('2d');
    const width = (font) => {
      ctx.font = font;
      return ctx.measureText('Hamburgefonstiv 0123 \uAC00\uB098').width;
    };
    return ['serif', 'monospace'].every((g) => width(`32px "${family}", ${g}`) !== width(`32px ${g}`));
  }, first);
  return { family: first, loaded };
}
