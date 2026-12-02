// The typeface gate: no draft or preview in a default or system font. A builder's face is checked against TYP-01,
// TYP-02 and the system faces, Korean copy needs a Hangul face, and the Taster default is a placeholder, not a choice.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkTypeface } from '../brand.mjs';
import { launch } from '../diagnose.mjs';
import { composeSystem, readPage, tuneSystem, typefaceStatus } from '../system.mjs';

const fixture = (name) => fileURLToPath(new URL(`./fixtures/system/${name}.html`, import.meta.url));
async function readSharp() {
  const browser = await launch();
  try {
    return await readPage(browser, fixture('sharp-and-dense'));
  } finally {
    await browser.close();
  }
}

test('typeface: a default, system or flagged face is refused; Korean copy needs a Hangul face', () => {
  for (const [stack, code] of [
    ['', 'none'],
    ['system-ui, sans-serif', 'system'],
    ['Arial, sans-serif', 'system'],
    ['Inter, sans-serif', 'TYP-01'],
    ["'Geist', sans-serif", 'TYP-02'],
    ["'Space Grotesk'", 'TYP-02'],
  ]) {
    const c = checkTypeface(stack);
    assert.equal(c.ok, false, stack);
    assert.equal(c.problems[0].code, code, stack);
  }
  assert.equal(checkTypeface("'Fraunces', serif").ok, true);
  assert.equal(checkTypeface("'Fraunces', serif", { lang: 'ko' }).problems[0].code, 'hangul');
  assert.equal(checkTypeface("'Fraunces', 'Pretendard', serif", { lang: 'ko-KR' }).ok, true);
  assert.throws(() => composeSystem({ intent: { typeface: 'Inter' } }), /Typeface refused: Inter/);
  assert.throws(() => composeSystem({ intent: { typeface: "'Fraunces'", lang: 'ko' } }), /Hangul/);
});

test('typeface: the Taster default is a placeholder, a builder or brand face is settled and reaches --font', { timeout: 90000 }, async () => {
  const plain = composeSystem({});
  assert.equal(typefaceStatus(plain).settled, false);
  assert.equal(typefaceStatus(plain).from, 'default');
  const set = composeSystem({ intent: { typeface: "'Pretendard', 'Fraunces', sans-serif", lang: 'ko' } });
  assert.equal(set.tokens['--font'], "'Pretendard', 'Fraunces', sans-serif");
  assert.deepEqual(typefaceStatus(set), { settled: true, stack: set.tokens['--font'], first: 'Pretendard', from: 'builder', problems: [] });
  assert.match(set.css, /\.theme-dark, \.theme-light \{\n {2}--font: 'Pretendard'/, 'nested scopes keep the chosen face');
  // The face survives a tune.
  assert.equal(tuneSystem(set, { roundness: 0.75 }).tokens['--font'], set.tokens['--font']);
  const sharp = await readSharp();
  const fromBrand = composeSystem({ brand: sharp });
  assert.equal(typefaceStatus(fromBrand).from, 'brand');
  assert.equal(typefaceStatus(fromBrand).settled, true);
});
