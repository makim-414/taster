#!/usr/bin/env node
// Builds packages/engine/apps/parts.json: a static snapshot of a few registry parts (their rendered markup) and the
// stage CSS they read, for the design system widget's live preview. The widget sets the system's tokens on its own
// document, the same way the stage does (packages/registry/demo/src/stage.ts applyLook), so the parts redraw at once as
// the builder moves a slider, with no browser on the server. sourceHash is the stage's, so a test can tell when the
// snapshot is older than the components. Run after npm --prefix packages/registry run build-stage:
//   node packages/engine/apps/build-parts.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from '../diagnose.mjs';

export const PART_IDS = ['blocks/button', 'blocks/card', 'blocks/input', 'blocks/badge', 'blocks/kpi'];
const stage = fileURLToPath(new URL('../../registry/stage/index.html', import.meta.url));
const meta = JSON.parse(readFileSync(new URL('../../registry/stage/meta.json', import.meta.url), 'utf8'));
const out = fileURLToPath(new URL('./parts.json', import.meta.url));

const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  const parts = {};
  let css = '';
  for (const id of PART_IDS) {
    await page.goto(`${pathToFileURL(stage).href}?only=${encodeURIComponent(id)}&look=${encodeURIComponent(JSON.stringify({ theme: 'light' }))}`);
    await page.waitForSelector(`[data-registry-id="${id}"]`, { timeout: 15000 });
    await page.waitForTimeout(800);
    const got = await page.evaluate((rid) => {
      const el = document.querySelector(`[data-registry-id="${rid}"]`);
      // Scripts never come along; the snapshot is markup only.
      for (const s of el.querySelectorAll('script')) s.remove();
      const styles = [...document.querySelectorAll('style')].filter((s) => s.id !== 'stage-look').map((s) => s.textContent).join('\n');
      return { html: el.outerHTML, styles };
    }, id);
    parts[id] = got.html;
    css = got.styles;
  }
  writeFileSync(out, `${JSON.stringify({ sourceHash: meta.sourceHash, ids: PART_IDS, css, parts })}\n`);
  console.log(`PARTS OK ${PART_IDS.length} parts, ${Math.round(Buffer.byteLength(css) / 1024)} KB css, ${Math.round(Buffer.byteLength(JSON.stringify(parts)) / 1024)} KB markup`);
} finally {
  await browser.close();
}
