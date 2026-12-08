// Render the page's own harbour scene to the two stills (no overlays): media/still-wide.webp and media/still-tall.webp.
//   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node waitemata-tides-tools/stills.mjs [ISO time, default 2026-12-08T22:30:00Z]
// Needs ImageMagick (convert) for WebP.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { open, ROOT } from './serve.mjs';
const at = process.argv[2] || '2026-12-08T22:30:00Z';
for (const [name, viewport] of [['still-wide', { width: 1600, height: 900 }], ['still-tall', { width: 786, height: 920 }]]) {
  const { browser, page, errors } = await open({ viewport });
  await page.goto(`https://x.local/waitemata-tides/?view=harbour&clean&still&at=${at}`);
  await page.waitForFunction(() => window.__tidesReady || window.__tidesErr, null, { timeout: 180000 });
  if (await page.evaluate(() => window.__tidesErr)) throw new Error('scene did not draw');
  await page.waitForTimeout(500);
  const png = `/tmp/${name}.png`;
  await page.screenshot({ path: png });
  execFileSync('convert', [png, '-strip', '-quality', '84', '-define', 'webp:method=6', join(ROOT, 'waitemata-tides/media', name + '.webp')]);
  console.log(name, viewport, errors.length ? errors : 'no errors');
  await browser.close();
}
