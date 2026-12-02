// The weighting triangle of the design system: brand, references and builder intent, each a share of every axis.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { AXIS_IDS, DEFAULTS, snapValue, validateAxes } from '../../../data/taxonomy/axes.mjs';
import { launch } from '../diagnose.mjs';
import { composeSystem, readPage, tuneSystem } from '../system.mjs';

const fixture = (name) => fileURLToPath(new URL(`./fixtures/system/${name}.html`, import.meta.url));
const assertValid = (system) => assert.deepEqual(validateAxes(system.axes), [], 'every system passes validateAxes');

// The two fixtures read once: sharp-and-dense as the brand site, round-and-airy as the reference.
let pages;
async function read() {
  if (pages) return pages;
  const browser = await launch();
  try {
    pages = { sharp: await readPage(browser, fixture('sharp-and-dense')), airy: await readPage(browser, fixture('round-and-airy')) };
  } finally {
    await browser.close();
  }
  return pages;
}

test('without weights nothing changes: first match, intent pinned, no new keys in the system', { timeout: 90000 }, async () => {
  const { sharp, airy } = await read();
  const plain = composeSystem({ brand: sharp, references: [airy] });
  const nulled = composeSystem({ brand: sharp, references: [airy], weights: null });
  assert.deepEqual(nulled, plain);
  for (const key of ['weights', 'intent']) assert.ok(!(key in plain), `${key} is not written without weights`);
  assert.ok(AXIS_IDS.every((a) => plain.axisNotes[a].source === 'reference'), 'the references win every axis they measured');
  assert.ok(!plain.notes.some((n) => n.startsWith('Weights: ')));
});

test('one corner at 100% gives that source alone', { timeout: 90000 }, async () => {
  const { sharp, airy } = await read();
  const brandOnly = composeSystem({ brand: sharp, references: [airy], weights: { brand: 1 } });
  const brandFirst = composeSystem({ brand: sharp });
  assert.deepEqual(brandOnly.axes, brandFirst.axes, 'brand 100% is the brand site read alone');
  assert.ok(AXIS_IDS.every((a) => ['brand', 'default'].includes(brandOnly.axisNotes[a].source)));
  const refsOnly = composeSystem({ brand: sharp, references: [airy], weights: { references: 100 } });
  assert.deepEqual(refsOnly.axes, composeSystem({ brand: sharp, references: [airy] }).axes, 'references 100% is today\'s reference result');
  assert.deepEqual(brandOnly.weights, { brand: 1, references: 0, intent: 0 });
  assertValid(brandOnly);
  assertValid(refsOnly);
});

test('a 50/50 blend is the weighted mean per axis, snapped, then balanced, and the notes say how', { timeout: 90000 }, async () => {
  const { sharp, airy } = await read();
  const s = composeSystem({ brand: sharp, references: [airy], weights: { brand: 50, references: 50 } });
  assert.deepEqual(s.weights, { brand: 0.5, references: 0.5, intent: 0 });
  const brandAxes = s.measured.brand.axes;
  const refAxes = s.measured.references[0].axes;
  let blended = 0;
  for (const a of AXIS_IDS) {
    const note = s.axisNotes[a];
    const b = brandAxes[a].value;
    const r = refAxes[a].value;
    if (b == null || r == null) continue;
    blended++;
    assert.equal(note.source, 'blend', `${a} names both sources`);
    assert.deepEqual(note.contributions.map((c) => [c.source, c.share]), [['references', 0.5], ['brand', 0.5]]);
    assert.match(note.from, /weighted mean/);
    const expected = snapValue(a, (b + r) / 2);
    if (!note.moved) assert.equal(s.axes[a], expected, `${a}: the mean of ${b} and ${r}, snapped`);
    else assert.equal(note.moved.from, expected, `${a}: balance moved it from the snapped mean`);
  }
  assert.ok(blended >= 6, `both fixtures measure most axes (${blended})`);
  assert.ok(s.notes.some((n) => n.startsWith('Weights: brand 50%, references 50%, intent 0%')));
  assertValid(s);
});

test('intent is one corner: 20% of it moves an axis a step, not to the builder\'s value', () => {
  const sources = composeSystem({});
  // A system whose measurements are known exactly: the reference says density 0 (airy), the builder wants 1 (compact).
  const measured = {
    brand: null,
    references: [{ source: 'ref.html', scheme: 'light', axes: Object.fromEntries(AXIS_IDS.map((a) => [a, { value: a === 'density' ? 0 : null, evidence: 'test' }])) }],
  };
  const base = { ...sources, measured, source: { brand: null, references: ['ref.html'] } };
  const s = tuneSystem(base, {}, { weights: { references: 80, intent: 20 } });
  // Nothing recorded as intent yet, so only the reference counts: density 0.
  assert.equal(s.axes.density, 0);
  const moved = tuneSystem(s, { density: 1 }, { weights: { references: 80, intent: 20 } });
  assert.equal(moved.axes.density, 1, 'an axis moved in this call is held where the builder put it');
  // Re-blend later with the same weights and no new move: intent 20% at 1, reference 80% at 0, mean 0.2, snapped to 0.25.
  const later = tuneSystem(moved, {}, { weights: { references: 80, intent: 20 } });
  assert.equal(later.axes.density, 0.25);
  assert.deepEqual(later.axisNotes.density.contributions, [{ source: 'intent', share: 0.2, value: 1 }, { source: 'references', share: 0.8, value: 0 }]);
  assert.equal(later.axisNotes.contrast.source, 'default', 'an axis no weighted source measured takes the default');
  assert.equal(later.axes.contrast, DEFAULTS.contrast);
  assert.deepEqual(later.intent, { axes: { density: 1 } });
  assert.match(later.tuned.at(-1).summary[0], /^weights brand 0%, references 80%, intent 20%$/);
  assertValid(later);
});

test('weights are checked', () => {
  const base = composeSystem({});
  assert.throws(() => composeSystem({ weights: { brand: -1 } }), /0 or more/);
  assert.throws(() => composeSystem({ weights: { brand: 0, references: 0 } }), /above 0/);
  assert.throws(() => composeSystem({ weights: { taste: 1 } }), /Unknown weight taste/);
  assert.throws(() => tuneSystem(base, {}, { weights: [1, 2, 3] }), /object/);
});
