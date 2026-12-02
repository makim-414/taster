// The annotated pictures of the build and swap loop: show the screen, point at the part, then ask. The boxes must land on
// the sections the page really has, the labels must be readable and set in the system's typeface, and no picture is
// drawn in a default or system font.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { contrast } from '../brand.mjs';
import { launch } from '../diagnose.mjs';
import { compareSection, pictureTypeface, showSections } from '../sections.mjs';

const example = (name) => fileURLToPath(new URL(`../../../examples/rebuild/${name}.html`, import.meta.url));
const FONT_CSS = fileURLToPath(new URL('./fixtures/fonts/local-serif.css', import.meta.url));
const FACE = { typeface: "'Taster Test Serif', serif", fontCss: [FONT_CSS] };
const hex = (rgb) => `#${rgb.match(/\d+/g).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;

// Reads pixels of a PNG in a browser canvas: the color at each point, as [r, g, b].
async function pixels(file, points) {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    return await page.evaluate(
      async ({ src, points }) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        return { width: c.width, height: c.height, at: points.map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data].slice(0, 3)) };
      },
      { src: `data:image/png;base64,${readFileSync(file).toString('base64')}`, points },
    );
  } finally {
    await browser.close();
  }
}

test('the boxes land on the sections of the page, numbered in reading order, the current one marked', { timeout: 120000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'taster-annotate-'));
  try {
    const shot = await showSections(example('after'), { ...FACE, current: 'Close your books', out: dir, name: 'after', proposals: [{ section: 2, does: 'Says what the product is', change: 'Tighten the panel', components: ['marketing/product-hero'] }] });
    assert.deepEqual(shot.sections.map((s) => [s.n, s.kind]), [[1, 'header'], [2, 'section'], [3, 'footer']]);
    assert.match(shot.sections[1].heading, /^Close your books/, 'a band is named by its h1, not by a side panel h2 above it');
    assert.equal(shot.current, 2);
    // Measured apart from the tool: the page's own header, main and footer are where the sections say.
    const browser = await launch();
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.goto(`file://${example('after')}`);
      const own = await page.evaluate(() => ['header', 'main', 'footer'].map((sel) => {
        const r = document.querySelector(sel).getBoundingClientRect();
        return { y: Math.round(r.top + scrollY), h: Math.round(r.height) };
      }));
      for (const [i, r] of own.entries()) {
        const s = shot.sections[i].rect;
        assert.ok(s.y >= r.y - 1 && s.y + s.h <= r.y + r.h + 1, `section ${i + 1} (${s.y}+${s.h}) is not inside the page's own ${['header', 'main', 'footer'][i]} (${r.y}+${r.h})`);
      }
    } finally {
      await browser.close();
    }
    assert.ok(statSync(shot.file).size > 10000);
    const { capture, boxes, cards } = shot.measured;
    assert.equal(boxes.length, shot.sections.length);
    for (const box of boxes) {
      const s = shot.sections[box.n - 1];
      // Each box sits on its section's rect, scaled into the capture, to the pixel.
      for (const [got, want] of [[box.rect.x, capture.x + 1 + s.rect.x * shot.scale], [box.rect.y, capture.y + 1 + s.rect.y * shot.scale], [box.rect.w, s.rect.w * shot.scale], [box.rect.h, s.rect.h * shot.scale]]) {
        assert.ok(Math.abs(got - want) <= 2, `box ${box.n}: ${got} vs ${want}`);
      }
      assert.equal(box.now, box.n === 2);
    }
    // Readable: the labels are in the system's face, big enough, and dark on light at AA or better.
    for (const card of cards) {
      assert.match(card.title.fontFamily, /Taster Test Serif/);
      assert.ok(card.title.fontSize >= 16 && card.text.fontSize >= 14, `card ${card.n} type is too small`);
      assert.ok(contrast(hex(card.text.color), hex(card.background)) >= 4.5, `card ${card.n} text contrast`);
    }
    for (const box of boxes) assert.ok(box.badge.fontSize >= 14 && /Taster Test Serif/.test(box.badge.fontFamily));
    // Cards never overlap, and each starts no higher than its box (it is pushed down, not up).
    for (let i = 1; i < cards.length; i++) assert.ok(cards[i].rect.y >= cards[i - 1].rect.y + cards[i - 1].rect.h, 'cards overlap');
    // In the PNG itself: the box edges are drawn in ink where the measurements say.
    const read = await pixels(shot.file, boxes.map((b) => [b.rect.x + 1, b.rect.y + Math.round(b.rect.h / 2)]));
    for (const [i, rgb] of read.at.entries()) assert.ok(rgb.every((v) => v < 60), `box ${boxes[i].n} edge is not ink in the PNG: ${rgb}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the swap route draws the diagnose outlines under the boxes', { timeout: 120000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'taster-annotate-'));
  try {
    const plain = await showSections(example('before'), { ...FACE, out: dir, name: 'plain' });
    const outlined = await showSections(example('before'), { ...FACE, out: dir, name: 'outlined', outlines: true });
    assert.equal(plain.sections.length, outlined.sections.length);
    assert.notDeepEqual(readFileSync(plain.capture), readFileSync(outlined.capture), 'the findings are outlined on the capture');
    assert.match(plain.sections[0].heading, /^Close your books/, 'a header that holds the h1 is the hero section');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('before and after: one section cropped from each page, side by side, in the typeface', { timeout: 120000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'taster-annotate-'));
  try {
    const c = await compareSection(example('before'), example('after'), { section: 1, afterSection: 'Close your books', ...FACE, out: dir });
    assert.equal(c.before.section.n, 1);
    assert.equal(c.after.section.n, 2);
    assert.equal(c.font.loaded, true);
    const { width } = await pixels(c.file, [[1, 1]]);
    assert.ok(width >= 1500);
    await assert.rejects(compareSection(example('before'), example('after'), { section: 'No such heading', ...FACE, out: dir }), /No section No such heading on the before page/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('no picture in a default or system font', { timeout: 120000 }, async () => {
  assert.throws(() => pictureTypeface({}), /never drawn in a default or system font/);
  assert.throws(() => pictureTypeface({ typeface: 'system-ui, sans-serif' }), /refused/);
  assert.throws(() => pictureTypeface({ typeface: 'Inter' }), /TYP-01/);
  assert.throws(() => pictureTypeface({ system: { tokens: {}, identity: null } }), /not settled/);
  await assert.rejects(showSections(example('after'), { typeface: "'Taster Nowhere Face', serif" }), /did not load for the picture/);
});
