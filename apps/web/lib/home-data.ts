// What the home page shows that comes from the repository: the measured rules, the Metricly example's findings, the swaps
// the "how it works" panel walks through and the components the showcase runs live. Read at build time, server side
// only; the client components get plain arrays.
import rules from '../../../data/rules/rules.json';
import patterns from '../../../data/patterns/INDEX.json';
import { CATALOG } from './catalog';

type Rule = { id: string; name: string; detect: { level: string }; fix_patterns?: string[] };
const RULES = rules.rules as Rule[];
const byId = new Map(RULES.map((r) => [r.id, r]));
const ruleName = (id: string) => {
  const rule = byId.get(id);
  if (!rule) throw new Error(`lib/home-data.ts names rule ${id}, which data/rules/rules.json does not have`);
  return rule.name;
};

/** Every rule the detector measures, for the strip under the hero. */
export const MEASURED_RULES = RULES.filter((r) => r.detect.level !== 'manual').map((r) => ({ id: r.id, name: r.name }));

// examples/metricly/before.html diagnosed with `node packages/engine/cli.mjs examples/metricly/before.html --widths
// 1440,390`: 16 rules, in the order the report lists them, with the count at each width. Run it again and update this
// list when the page or the rules change; the home page says 16 because this list has 16 entries.
const METRICLY_FINDINGS: [string, number, number][] = [
  ['AC-15', 20, 20], ['AC-01', 8, 8], ['CMP-03', 6, 6], ['AC-03', 1, 1], ['BG-01', 1, 1], ['CMP-01', 1, 1], ['LAY-01', 1, 1],
  ['TYP-03', 1, 1], ['AC-09', 6, 6], ['CMP-02', 6, 6], ['RSP-06', 0, 5], ['AC-08', 1, 1], ['AC-17', 0, 1], ['TYP-04', 1, 0],
  ['MOT-01', 5, 5], ['CMP-10', 1, 1],
];
export const METRICLY_BEFORE = METRICLY_FINDINGS.map(([id, wide, narrow]) => ({ id, name: ruleName(id), wide, narrow }));

// Rule, the pattern that fixes it and a component that pattern uses, for four of Metricly's findings. Checked against
// rules.json (fix_patterns) and data/patterns/INDEX.json (components) here, so the panel never shows a pairing the
// catalog does not make.
const SWAP_PICKS: [string, string, string][] = [
  ['LAY-01', 'asymmetric-product-hero', 'marketing/product-hero'],
  ['MOT-01', 'count-up-number', 'blocks/kpi'],
  ['AC-08', 'gauge-and-meter', 'blocks/meter'],
  ['AC-03', 'hairline-accordion-faq', 'blocks/accordion'],
];
type Pattern = { id: string; name: string; components?: string[] };
const PATTERNS = new Map((patterns as Pattern[]).map((p) => [p.id, p]));
export const SWAPS = SWAP_PICKS.map(([rule, pattern, component]) => {
  const fixes = byId.get(rule)?.fix_patterns || [];
  const p = PATTERNS.get(pattern);
  if (!fixes.includes(pattern) || !p?.components?.includes(component)) {
    throw new Error(`lib/home-data.ts: ${rule} -> ${pattern} -> ${component} is not a pairing the catalog makes`);
  }
  return { rule, ruleName: ruleName(rule), pattern, patternName: p.name, component };
});

// The showcase: components from the registry, most of them redrawn after a 21st.dev listing (their credit is on each
// component's page). The first one is the large frame.
const SHOWCASE_IDS = [
  'blocks/coverflow-carousel',
  'marketing/step-showcase',
  'motion/thinking-orb',
  'chat/approval-step',
  'blocks/glass-folder',
  'marketing/index-testimonial',
  'motion/wireframe-form',
];
export const SHOWCASE = SHOWCASE_IDS.map((id) => {
  const item = CATALOG.find((c) => c.id === id);
  if (!item) throw new Error(`lib/home-data.ts: ${id} is not in packages/registry/registry.json`);
  return { id, name: item.name, group: item.group, slug: item.slug, summary: item.summary, credit: item.credit };
});
export const COMPONENT_COUNT = CATALOG.length;
