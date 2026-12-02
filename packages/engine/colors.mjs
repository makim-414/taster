// Brand color candidates for the Brand step: five or six swatches to pick from by eye, around the site's own color, a
// hex the builder gave, or a few words ("deep blue", "차분한 초록"). Deterministic: the same input gives the same
// swatches. Each candidate carries the text color that reads on it and whether it is usable as text on a light and on a
// dark page (WCAG AA, 4.5:1), so the picker can say so next to the swatch.
import { contrast, hexToOklch, oklchToHex } from './brand.mjs';

const HEX = /^#?[0-9a-f]{6}$/i;
const AA = 4.5;

// Hue words, English and Korean, to an OKLCH hue in degrees. Neutral words have no hue.
const HUES = [
  [/navy|남색|네이비/i, 262],
  [/teal|turquoise|청록|틸/i, 195],
  [/cyan|sky|하늘/i, 225],
  [/blue|파랑|파란|블루/i, 258],
  [/indigo|인디고|쪽빛/i, 275],
  [/violet|purple|보라|퍼플/i, 300],
  [/magenta|fuchsia|자홍/i, 335],
  [/pink|분홍|핑크/i, 350],
  [/red|crimson|빨강|빨간|레드/i, 25],
  [/coral|코랄/i, 38],
  [/orange|주황|오렌지/i, 55],
  [/brown|갈색|브라운/i, 55],
  [/yellow|gold|노랑|노란|골드|금색/i, 90],
  [/olive|올리브|카키/i, 115],
  [/lime|연두|라임/i, 130],
  [/green|초록|녹색|그린/i, 150],
  [/mint|민트/i, 170],
];
const NEUTRAL = /black|gray|grey|graphite|ink|검정|검은|회색|그레이|먹/i;
const MOOD = [
  [/deep|dark|rich|진한|짙은|어두운|딥/i, { l: -0.1, c: 0 }],
  [/bright|vivid|electric|밝은|선명|비비드|쨍한/i, { l: 0.05, c: 0.04 }],
  [/soft|pale|light|pastel|연한|파스텔|옅은|부드러운/i, { l: 0.12, c: -0.06 }],
  [/calm|muted|dusty|quiet|차분|톤다운|무채|잔잔/i, { l: 0, c: -0.07 }],
];

/** Read a hue and a mood from a few words. Returns null when no color word is found. */
export function readHint(hint) {
  const text = String(hint || '');
  const hue = HUES.find(([re]) => re.test(text));
  const neutral = NEUTRAL.test(text);
  if (!hue && !neutral) return null;
  const mood = MOOD.filter(([re]) => re.test(text)).reduce((m, [, d]) => ({ l: m.l + d.l, c: m.c + d.c }), { l: 0, c: 0 });
  return { hue: hue ? hue[1] : null, neutral: !hue && neutral, mood };
}

const clampL = (l) => Math.min(0.86, Math.max(0.22, l));
const clampC = (c) => Math.min(0.24, Math.max(0, c));
const swatch = (l, c, h) => oklchToHex({ l: clampL(l), c: clampC(c), h: (h + 360) % 360 });

function describe(hex, name, why) {
  const onWhite = contrast(hex, '#ffffff');
  const onBlack = contrast(hex, '#111111');
  const onText = onWhite >= onBlack ? '#ffffff' : '#111111';
  return {
    hex,
    name,
    why,
    onText,
    onTextContrast: Math.round(Math.max(onWhite, onBlack) * 10) / 10,
    // As text or a link on a light page it needs 4.5:1 against white; on a dark page, against near black.
    textOnLight: onWhite >= AA,
    textOnDark: onBlack >= AA,
  };
}

/**
 * Five or six candidates. From a hex: the color itself first, then deeper, brighter, calmer, and two neighbor hues.
 * From words: a spread around the hue the words name, nudged by the mood words. With neither: six distinct hues.
 * @param {{ hex?: string, hint?: string }} input
 * @returns {{ from: 'hex' | 'hint' | 'spread', base: string | null, hint: string | null, candidates: ReturnType<typeof describe>[] }}
 */
export function brandCandidates({ hex, hint } = {}) {
  if (hex && HEX.test(hex)) {
    const base = `#${hex.replace('#', '').toLowerCase()}`;
    const { l, c, h } = hexToOklch(base);
    const chroma = Math.max(c, 0.02);
    const list = [
      describe(base, 'As given', 'the color as it is now'),
      describe(swatch(l - 0.12, chroma, h), 'Deeper', 'darker, reads as text on a light page'),
      describe(swatch(l + 0.08, chroma + 0.03, h), 'Brighter', 'lighter and more saturated, for a dark page'),
      describe(swatch(l, chroma * 0.55, h), 'Calmer', 'less saturated, quieter next to photos'),
      describe(swatch(l, chroma, h - 14), 'Warmer neighbor', 'the next hue toward warm'),
      describe(swatch(l, chroma, h + 14), 'Cooler neighbor', 'the next hue toward cool'),
    ];
    return { from: 'hex', base, hint: hint || null, candidates: unique(list) };
  }
  const read = readHint(hint);
  if (read && read.hue != null) {
    const L = 0.55 + read.mood.l;
    const C = 0.17 + read.mood.c;
    const h = read.hue;
    const list = [
      describe(swatch(L, C, h), 'Center', 'the hue your words name'),
      describe(swatch(L - 0.13, C - 0.02, h), 'Deep', 'darker, good as text on a light page'),
      describe(swatch(L + 0.1, C + 0.02, h), 'Bright', 'lighter, good on a dark page'),
      describe(swatch(L, C - 0.08, h), 'Muted', 'the same hue, quieter'),
      describe(swatch(L, C, h - 18), 'Warmer', 'shifted toward warm'),
      describe(swatch(L, C, h + 18), 'Cooler', 'shifted toward cool'),
    ];
    return { from: 'hint', base: null, hint, candidates: unique(list) };
  }
  if (read?.neutral) {
    const list = [
      describe('#111111', 'Ink', 'near black, the quietest brand'),
      describe(swatch(0.3, 0.02, 260), 'Graphite blue', 'a cool dark gray'),
      describe(swatch(0.32, 0.02, 60), 'Warm graphite', 'a warm dark gray'),
      describe(swatch(0.45, 0.01, 260), 'Slate', 'a mid gray'),
      describe(swatch(0.36, 0.05, 250), 'Ink blue', 'almost black with a little blue'),
    ];
    return { from: 'hint', base: null, hint, candidates: unique(list) };
  }
  const spread = [
    [258, 'Blue'],
    [150, 'Green'],
    [25, 'Red'],
    [55, 'Orange'],
    [300, 'Violet'],
    [195, 'Teal'],
  ].map(([h, name]) => describe(swatch(0.52, 0.16, h), name, 'one of six distinct hues to start from'));
  return { from: 'spread', base: null, hint: hint || null, candidates: spread };
}

// Two candidates that round to the same hex are one.
function unique(list) {
  const seen = new Set();
  return list.filter((c) => !seen.has(c.hex) && seen.add(c.hex));
}
