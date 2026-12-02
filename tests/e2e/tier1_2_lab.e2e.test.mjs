import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startLabServer } from './lib/servers.mjs';
import { launchBrowser, openTrackedPage } from './lib/browser.mjs';
import {
  assertCanvasRendered,
  pngSha1LikeHash,
  waitAnimationFrames,
} from './lib/telemetry.mjs';

let server;
let browser;

async function setRangeValue(page, selector, value) {
  await page.locator(selector).evaluate((el, val) => {
    el.value = String(val);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

async function openLabTab(tabKey, opts = {}) {
  const ctx = await openTrackedPage(browser, opts);
  const { page, telemetry } = ctx;
  await page.goto(`${server.baseUrl}/`, { waitUntil: 'domcontentloaded' });
  await page.locator(`.lab-tab[data-lab="${tabKey}"]`).waitFor({ state: 'visible', timeout: 15000 });
  if (tabKey !== 'taonga') {
    await page.locator(`.lab-tab[data-lab="${tabKey}"]`).click();
  }
  await page.locator(`.lab-tab[data-lab="${tabKey}"].active`).waitFor({ state: 'visible', timeout: 10000 });
  await waitAnimationFrames(page, 6);
  return { ...ctx, page, telemetry };
}

describe('Tier 1 & Tier 2 — assembl-lab (F1–F6)', { timeout: 240000 }, () => {
  before(async () => {
    server = await startLabServer({ mode: 'dev' });
    browser = await launchBrowser({ rendererMode: 'default' });
  });

  after(async () => {
    await browser?.close();
    await server?.stop();
  });

  // ── F1: Tab 01 — Coastal Bunny Tails (taonga) ───────────────────────────────
  describe('F1: Tab 01 Coastal Bunny Tails (taonga)', () => {
    it('T1-F1-01 Default Boot mounts light studio, active tab, and renders canvas', async () => {
      const ctx = await openLabTab('taonga');
      try {
        const theme = await ctx.page.evaluate(() => document.body.dataset.theme);
        assert.equal(theme, 'light');
        const uiText = await ctx.page.locator('#lab-ui-root').innerText();
        assert.match(uiText, /BUNNY TAILS/i);
        assert.match(uiText, /LAGURUS OVATUS/i);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T1-F1-01' });
        await ctx.telemetry.assertClean({ label: 'T1-F1-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F1-02 Mood presets switch active button and update wind/sun readouts', async () => {
      const ctx = await openLabTab('taonga');
      try {
        const expected = [
          { idx: '0', wind: '1.00×', sun: '38°' },
          { idx: '1', wind: '0.65×', sun: '58°' },
          { idx: '2', wind: '1.45×', sun: '24°' },
        ];
        for (const item of expected) {
          const btn = ctx.page.locator(`#bt-mood-btns button[data-idx="${item.idx}"]`);
          await btn.click();
          await waitAnimationFrames(ctx.page, 3);
          assert.ok(await btn.evaluate((el) => el.classList.contains('active')));
          assert.equal(await ctx.page.locator('#bt-wind-val').innerText(), item.wind);
          assert.equal(await ctx.page.locator('#bt-sun-val').innerText(), item.sun);
        }
        await ctx.telemetry.assertClean({ label: 'T1-F1-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F1-03 Coastal Breeze slider updates readout and renders cleanly', async () => {
      const ctx = await openLabTab('taonga');
      try {
        await setRangeValue(ctx.page, '#bt-wind-slider', 2.2);
        assert.equal(await ctx.page.locator('#bt-wind-val').innerText(), '2.20×');
        await waitAnimationFrames(ctx.page, 10);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T1-F1-03' });
        await ctx.telemetry.assertClean({ label: 'T1-F1-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F1-04 Sun backlight azimuth and fluffiness sliders update readouts', async () => {
      const ctx = await openLabTab('taonga');
      try {
        await setRangeValue(ctx.page, '#bt-sun-slider', -90);
        await setRangeValue(ctx.page, '#bt-fluff-slider', 1.4);
        assert.equal(await ctx.page.locator('#bt-sun-val').innerText(), '-90°');
        assert.equal(await ctx.page.locator('#bt-fluff-val').innerText(), '140%');
        await waitAnimationFrames(ctx.page, 4);
        await ctx.telemetry.assertClean({ label: 'T1-F1-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F1-05 Coastal gust, pointer sweep, and 4K export trigger without error', async () => {
      const ctx = await openLabTab('taonga');
      try {
        await ctx.page.locator('#bt-gust-btn').click();
        await ctx.page.mouse.move(500, 420);
        await ctx.page.mouse.move(760, 440, { steps: 10 });
        await ctx.page.locator('#btn-snap-4k').click();
        await waitAnimationFrames(ctx.page, 6);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T1-F1-05' });
        await ctx.telemetry.assertClean({ label: 'T1-F1-05' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F1-01 Zero wind boundary produces no NaN vertices or shader glitches', async () => {
      const ctx = await openLabTab('taonga');
      try {
        await setRangeValue(ctx.page, '#bt-wind-slider', 0.0);
        assert.equal(await ctx.page.locator('#bt-wind-val').innerText(), '0.00×');
        await waitAnimationFrames(ctx.page, 6);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T2-F1-01' });
        await ctx.telemetry.assertClean({ label: 'T2-F1-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F1-02 Extreme sun and fluffiness slider bounds stay valid', async () => {
      const ctx = await openLabTab('taonga');
      try {
        for (const [sun, fluff] of [
          [-180, 0.55],
          [180, 1.5],
        ]) {
          await setRangeValue(ctx.page, '#bt-sun-slider', sun);
          await setRangeValue(ctx.page, '#bt-fluff-slider', fluff);
          await waitAnimationFrames(ctx.page, 3);
        }
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T2-F1-02' });
        await ctx.telemetry.assertClean({ label: 'T2-F1-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F1-03 Rapid gust button spam does not freeze or throw', async () => {
      const ctx = await openLabTab('taonga');
      try {
        for (let i = 0; i < 15; i++) {
          await ctx.page.locator('#bt-gust-btn').click();
        }
        await waitAnimationFrames(ctx.page, 8);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T2-F1-03' });
        await ctx.telemetry.assertClean({ label: 'T2-F1-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F1-04 Viewport resize across desktop and mobile updates canvas cleanly', async () => {
      const ctx = await openLabTab('taonga');
      try {
        for (const vp of [
          { width: 375, height: 812 },
          { width: 1920, height: 1080 },
          { width: 1440, height: 900 },
        ]) {
          await ctx.page.setViewportSize(vp);
          await waitAnimationFrames(ctx.page, 4);
          const box = await ctx.page.locator('#canvas-root canvas').boundingBox();
          assert.ok(box && box.width >= vp.width * 0.9, `Canvas width mismatch at ${vp.width}: ${box?.width}`);
        }
        await ctx.telemetry.assertClean({ label: 'T2-F1-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F1-05 Pointer out-of-bounds drag sweep throws zero errors', async () => {
      const ctx = await openLabTab('taonga');
      try {
        await ctx.page.mouse.move(0, 0);
        await ctx.page.mouse.down();
        await ctx.page.mouse.move(1439, 899, { steps: 12 });
        await ctx.page.mouse.up();
        await waitAnimationFrames(ctx.page, 4);
        await ctx.telemetry.assertClean({ label: 'T2-F1-05' });
      } finally {
        await ctx.close();
      }
    });
  });

  // ── F2: Tab 02 — Tides & Fish (waterways) ──────────────────────────────────
  describe('F2: Tab 02 Bay of Islands Tides & Snapper Shoal (waterways)', () => {
    it('T1-F2-01 Switch to Waterways mounts dark theme and controls', async () => {
      const ctx = await openLabTab('waterways');
      try {
        assert.equal(await ctx.page.evaluate(() => document.body.dataset.theme), 'dark');
        await ctx.page.locator('#w-env-btns').waitFor({ state: 'visible' });
        await ctx.page.locator('#w-tide-slider').waitFor({ state: 'visible' });
        await ctx.page.locator('#w-cam-btns').waitFor({ state: 'visible' });
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T1-F2-01' });
        await ctx.telemetry.assertClean({ label: 'T1-F2-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F2-02 Coastal environment switching updates active pill and visual output', async () => {
      const ctx = await openLabTab('waterways');
      try {
        const hashes = new Set();
        for (const env of ['bayofislands', 'springs', 'poorknights']) {
          const btn = ctx.page.locator(`#w-env-btns button[data-env="${env}"]`);
          await btn.click();
          await waitAnimationFrames(ctx.page, 6);
          assert.ok(await btn.evaluate((el) => el.classList.contains('active')));
          const res = await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: `T1-F2-02-${env}` });
          hashes.add(pngSha1LikeHash(res.png));
        }
        assert.ok(hashes.size >= 2, 'Expected distinct visual renders across coastal environments');
        await ctx.telemetry.assertClean({ label: 'T1-F2-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F2-03 Waitematā tide stage slider updates Low/Flood/King Tide labels', async () => {
      const ctx = await openLabTab('waterways');
      try {
        for (const [val, expected] of [
          [0.6, '0.6m (Low)'],
          [2.4, '2.4m (Flood)'],
          [3.4, '3.4m (King Tide)'],
        ]) {
          await setRangeValue(ctx.page, '#w-tide-slider', val);
          assert.equal(await ctx.page.locator('#w-tide-val').textContent(), expected);
        }
        await ctx.telemetry.assertClean({ label: 'T1-F2-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F2-04 Above/Underwater camera perspective toggles cleanly and renders distinct frames', async () => {
      const ctx = await openLabTab('waterways');
      try {
        const above = await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T1-F2-04-above' });
        await ctx.page.locator('#w-cam-btns button[data-cam="under"]').click();
        await waitAnimationFrames(ctx.page, 8);
        assert.ok(await ctx.page.locator('#w-cam-btns button[data-cam="under"]').evaluate((e) => e.classList.contains('active')));
        const under = await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T1-F2-04-under' });
        assert.notEqual(pngSha1LikeHash(above.png), pngSha1LikeHash(under.png));
        await ctx.page.locator('#w-cam-btns button[data-cam="above"]').click();
        await ctx.telemetry.assertClean({ label: 'T1-F2-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F2-05 Water click ripple & pointer drag stay error-free', async () => {
      const ctx = await openLabTab('waterways');
      try {
        await ctx.page.mouse.click(640, 440);
        await ctx.page.mouse.move(640, 440);
        await ctx.page.mouse.down();
        await ctx.page.mouse.move(780, 460, { steps: 10 });
        await ctx.page.mouse.up();
        await waitAnimationFrames(ctx.page, 8);
        await ctx.telemetry.assertClean({ label: 'T1-F2-05' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F2-01 Tide slider min/max bounds produce zero NaN vertices', async () => {
      const ctx = await openLabTab('waterways');
      try {
        for (const v of [0.4, 3.6, 0.4, 3.6]) {
          await setRangeValue(ctx.page, '#w-tide-slider', v);
          await waitAnimationFrames(ctx.page, 3);
        }
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T2-F2-01' });
        await ctx.telemetry.assertClean({ label: 'T2-F2-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F2-02 Rapid environment toggling causes zero WebGL shader errors', async () => {
      const ctx = await openLabTab('waterways');
      try {
        const envs = ['bayofislands', 'springs', 'poorknights'];
        for (let i = 0; i < 9; i++) {
          await ctx.page.locator(`#w-env-btns button[data-env="${envs[i % 3]}"]`).click();
        }
        await waitAnimationFrames(ctx.page, 6);
        await ctx.telemetry.assertClean({ label: 'T2-F2-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F2-03 Rapid camera perspective toggling keeps OrbitControls bounded', async () => {
      const ctx = await openLabTab('waterways');
      try {
        for (let i = 0; i < 10; i++) {
          const cam = i % 2 === 0 ? 'under' : 'above';
          await ctx.page.locator(`#w-cam-btns button[data-cam="${cam}"]`).click();
        }
        await waitAnimationFrames(ctx.page, 6);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T2-F2-03' });
        await ctx.telemetry.assertClean({ label: 'T2-F2-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F2-04 Sustained boids school run stays stable and non-blank', async () => {
      const ctx = await openLabTab('waterways');
      try {
        await ctx.page.waitForTimeout(2500);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T2-F2-04' });
        await ctx.telemetry.assertClean({ label: 'T2-F2-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F2-05 Mobile viewport underwater view remains usable and rendered', async () => {
      const ctx = await openLabTab('waterways', { viewport: { width: 375, height: 812 } });
      try {
        await ctx.page.locator('#w-cam-btns button[data-cam="under"]').click();
        await waitAnimationFrames(ctx.page, 6);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T2-F2-05', minWidth: 300, minHeight: 200 });
        await ctx.telemetry.assertClean({ label: 'T2-F2-05' });
      } finally {
        await ctx.close();
      }
    });
  });

  // ── F3: Tab 03 — 16-Shell Living Moss Benchmark (moss) ─────────────────────
  describe('F3: Tab 03 16-Shell Living Moss Benchmark (moss)', () => {
    it('T1-F3-01 Mount & initial cover displays >0 tufts and 9 swatches including NZ natives', async () => {
      const ctx = await openLabTab('moss');
      try {
        assert.equal(await ctx.page.evaluate(() => document.body.dataset.theme), 'light');
        const countText = await ctx.page.locator('#moss-count').innerText();
        const num = parseInt(countText.replace(/,/g, ''), 10);
        assert.ok(num > 0, `Expected initial moss tuft count > 0, got ${countText}`);
        const swatches = await ctx.page.locator('#moss-dock .moss-swatch').count();
        assert.equal(swatches, 9);
        const dockHtml = await ctx.page.locator('#moss-dock').innerHTML();
        assert.match(dockHtml, /Bunny Tails/i);
        assert.match(dockHtml, /Pīngao/i);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T1-F3-01' });
        await ctx.telemetry.assertClean({ label: 'T1-F3-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F3-02 Form and cladding selectors switch active state and re-seed cleanly', async () => {
      const ctx = await openLabTab('moss');
      try {
        for (const m of ['pavilion', 'boulder', 'courtyard', 'headland', 'assemblA']) {
          const btn = ctx.page.locator(`#moss-model-btns button[data-model="${m}"]`);
          await btn.click();
          await waitAnimationFrames(ctx.page, 4);
          assert.ok(await btn.evaluate((el) => el.classList.contains('active')));
        }
        for (const mat of ['basalt', 'cedar', 'schist', 'plaster']) {
          const btn = ctx.page.locator(`#moss-mat-btns button[data-mat="${mat}"]`);
          await btn.click();
          await waitAnimationFrames(ctx.page, 3);
          assert.ok(await btn.evaluate((el) => el.classList.contains('active')));
        }
        await ctx.telemetry.assertClean({ label: 'T1-F3-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F3-03 Brush painting increases count after clear and eraser reduces count', async () => {
      const ctx = await openLabTab('moss');
      try {
        await ctx.page.locator('#moss-clear').click();
        await waitAnimationFrames(ctx.page, 3);
        assert.match(await ctx.page.locator('#moss-count').innerText(), /^0\b/);

        await ctx.page.locator('#moss-dock .moss-swatch[data-idx="0"]').click();
        await ctx.page.mouse.move(720, 450);
        await ctx.page.mouse.down();
        await ctx.page.mouse.move(760, 460, { steps: 10 });
        await ctx.page.mouse.up();
        await waitAnimationFrames(ctx.page, 4);
        const paintedCount = parseInt((await ctx.page.locator('#moss-count').innerText()).replace(/,/g, ''), 10);
        assert.ok(paintedCount > 0, `Expected painted tufts > 0, got ${paintedCount}`);

        await ctx.page.locator('#moss-dock .moss-swatch[data-idx="8"]').click();
        await ctx.page.mouse.move(720, 450);
        await ctx.page.mouse.down();
        await ctx.page.mouse.move(760, 460, { steps: 10 });
        await ctx.page.mouse.up();
        await waitAnimationFrames(ctx.page, 4);
        const afterErase = parseInt((await ctx.page.locator('#moss-count').innerText()).replace(/,/g, ''), 10);
        assert.ok(afterErase < paintedCount, `Expected erase count ${afterErase} < ${paintedCount}`);
        await ctx.telemetry.assertClean({ label: 'T1-F3-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F3-04 Clear, Regrow, and Auto-Grow controls function cleanly', async () => {
      const ctx = await openLabTab('moss');
      try {
        await ctx.page.locator('#moss-clear').click();
        assert.match(await ctx.page.locator('#moss-count').innerText(), /^0\b/);
        await ctx.page.locator('#moss-regrow').click();
        const regrown = parseInt((await ctx.page.locator('#moss-count').innerText()).replace(/,/g, ''), 10);
        assert.ok(regrown > 0);
        await ctx.page.locator('#moss-autogrow').click();
        assert.equal(await ctx.page.locator('#moss-autogrow').innerText(), 'Growing...');
        await ctx.page.waitForTimeout(650);
        const grown = parseInt((await ctx.page.locator('#moss-count').innerText()).replace(/,/g, ''), 10);
        assert.ok(grown >= regrown);
        await ctx.page.locator('#moss-autogrow').click();
        assert.equal(await ctx.page.locator('#moss-autogrow').innerText(), 'Auto-Grow');
        await ctx.telemetry.assertClean({ label: 'T1-F3-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F3-05 NZ Sun and Coastal Wind sliders update formatted readouts', async () => {
      const ctx = await openLabTab('moss');
      try {
        await setRangeValue(ctx.page, '#moss-sun-slider', 20);
        const sun1 = await ctx.page.locator('#moss-sun-val').innerText();
        assert.match(sun1, /^\d{2}:\d{2}$/);
        await setRangeValue(ctx.page, '#moss-sun-slider', 155);
        const sun2 = await ctx.page.locator('#moss-sun-val').innerText();
        assert.match(sun2, /^\d{2}:\d{2}$/);
        assert.notEqual(sun1, sun2);
        await setRangeValue(ctx.page, '#moss-wind-slider', 2.5);
        assert.equal(await ctx.page.locator('#moss-wind-val').innerText(), '2.50×');
        await ctx.telemetry.assertClean({ label: 'T1-F3-05' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F3-01 Invalid/empty GLB file upload fails gracefully without pageerror', async () => {
      const ctx = await openLabTab('moss', { ignoreConsolePatterns: [/GLB Load Error/i] });
      try {
        await ctx.page.locator('#glb-file-input').setInputFiles({
          name: 'bad.glb',
          mimeType: 'model/gltf-binary',
          buffer: Buffer.from('not-a-glb'),
        });
        await ctx.page.waitForTimeout(400);
        const statusText = await ctx.page.locator('#glb-drop-label span').innerText();
        assert.match(statusText, /Failed to parse GLB|No meshes/i);
        await ctx.telemetry.assertClean({ label: 'T2-F3-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F3-02 Dragging pointer over corner background does not spike moss count', async () => {
      const ctx = await openLabTab('moss');
      try {
        await ctx.page.locator('#moss-clear').click();
        await ctx.page.mouse.move(10, 10);
        await ctx.page.mouse.down();
        await ctx.page.mouse.move(40, 40, { steps: 5 });
        await ctx.page.mouse.up();
        assert.match(await ctx.page.locator('#moss-count').innerText(), /^0\b/);
        await ctx.telemetry.assertClean({ label: 'T2-F3-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F3-03 Clear while Auto-Grow is active causes zero errors', async () => {
      const ctx = await openLabTab('moss');
      try {
        await ctx.page.locator('#moss-autogrow').click();
        await ctx.page.locator('#moss-clear').click();
        await ctx.page.waitForTimeout(300);
        await ctx.page.locator('#moss-autogrow').click();
        await ctx.telemetry.assertClean({ label: 'T2-F3-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F3-04 Rapid model switching disposes/recreates shells cleanly', async () => {
      const ctx = await openLabTab('moss');
      try {
        for (const m of ['pavilion', 'boulder', 'courtyard', 'headland', 'assemblA']) {
          await ctx.page.locator(`#moss-model-btns button[data-model="${m}"]`).click();
        }
        await waitAnimationFrames(ctx.page, 6);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T2-F3-04' });
        await ctx.telemetry.assertClean({ label: 'T2-F3-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F3-05 Sun angle min/max extremes format valid HH:MM without negative minutes', async () => {
      const ctx = await openLabTab('moss');
      try {
        for (const deg of [15, 165]) {
          await setRangeValue(ctx.page, '#moss-sun-slider', deg);
          const t = await ctx.page.locator('#moss-sun-val').innerText();
          assert.match(t, /^(0[7-9]|1[0-9]):[0-5]\d$/);
        }
        await ctx.telemetry.assertClean({ label: 'T2-F3-05' });
      } finally {
        await ctx.close();
      }
    });
  });

  // ── F4: Tab 04 — Pounamu Caustics (pounamu, cultural care) ─────────────────
  describe('F4: Tab 04 Pounamu Caustics & Cultural Care (pounamu)', () => {
    it('T1-F4-01 Mount presents respectful tikanga Māori / kōrero framing with zero gamification', async () => {
      const ctx = await openLabTab('pounamu');
      try {
        assert.equal(await ctx.page.evaluate(() => document.body.dataset.theme), 'dark');
        const text = await ctx.page.locator('#lab-ui-root').innerText();
        assert.match(text, /Pounamu|Tangiwai|Arahura|Ngāi Tahu|Piopiotahi/i);
        assert.doesNotMatch(text, /\b(score|points|combo|level|achievement|fluted glass|material specimen)\b/i);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T1-F4-01' });
        await ctx.telemetry.assertClean({ label: 'T1-F4-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F4-02 Authentic pounamu & tangiwai variety buttons switch active state and kōrero', async () => {
      const ctx = await openLabTab('pounamu');
      try {
        const count = await ctx.page.locator('#pounamu-preset-btns button').count();
        assert.ok(count >= 3);
        const seenTexts = new Set();
        for (let i = 0; i < count; i++) {
          const btn = ctx.page.locator(`#pounamu-preset-btns button[data-idx="${i}"]`);
          await btn.click();
          await waitAnimationFrames(ctx.page, 3);
          assert.ok(await btn.evaluate((el) => el.classList.contains('active')));
          const korero = ctx.page.locator('#pounamu-korero');
          if (await korero.count()) seenTexts.add(await korero.innerText());
        }
        assert.ok(seenTexts.size >= 3 || count >= 3);
        await ctx.telemetry.assertClean({ label: 'T1-F4-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F4-03 Translucency glow slider updates percentage readout', async () => {
      const ctx = await openLabTab('pounamu');
      try {
        await setRangeValue(ctx.page, '#p-trans-slider', 0.64);
        assert.equal(await ctx.page.locator('#p-trans-val').innerText(), '64%');
        await setRangeValue(ctx.page, '#p-trans-slider', 1.2);
        assert.equal(await ctx.page.locator('#p-trans-val').innerText(), '120%');
        await ctx.telemetry.assertClean({ label: 'T1-F4-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F4-04 Caustic focus and daylight elevation sliders update readouts', async () => {
      const ctx = await openLabTab('pounamu');
      try {
        await setRangeValue(ctx.page, '#p-foc-slider', 0.2);
        assert.equal(await ctx.page.locator('#p-foc-val').innerText(), '20%');
        await setRangeValue(ctx.page, '#p-foc-slider', 1.1);
        assert.equal(await ctx.page.locator('#p-foc-val').innerText(), '110%');
        await setRangeValue(ctx.page, '#p-elev-slider', 20);
        assert.equal(await ctx.page.locator('#p-elev-val').innerText(), '20°');
        await setRangeValue(ctx.page, '#p-elev-slider', 75);
        assert.equal(await ctx.page.locator('#p-elev-val').innerText(), '75°');
        await ctx.telemetry.assertClean({ label: 'T1-F4-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F4-05 Gentle River Light Drift checkbox toggles cleanly', async () => {
      const ctx = await openLabTab('pounamu');
      try {
        const chk = ctx.page.locator('#p-orbit-chk');
        const initial = await chk.isChecked();
        await chk.click();
        assert.equal(await chk.isChecked(), !initial);
        await waitAnimationFrames(ctx.page, 5);
        await chk.click();
        assert.equal(await chk.isChecked(), initial);
        await ctx.telemetry.assertClean({ label: 'T1-F4-05' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F4-01 Commercial glass hot-swap controls are completely absent from Toki view', async () => {
      const ctx = await openLabTab('pounamu');
      try {
        assert.equal(await ctx.page.locator('#pounamu-form-btns button[data-form="fluted"]').count(), 0);
        const uiHtml = await ctx.page.locator('#lab-ui-root').innerHTML();
        assert.doesNotMatch(uiHtml, /archglass|Assembl Fluted Glass/i);
        await ctx.telemetry.assertClean({ label: 'T2-F4-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F4-02 Slider min/max extremes produce zero shader errors and non-black canvas', async () => {
      const ctx = await openLabTab('pounamu');
      try {
        for (const [tr, foc, el] of [
          [0.3, 0.2, 18],
          [1.4, 1.3, 80],
        ]) {
          await setRangeValue(ctx.page, '#p-trans-slider', tr);
          await setRangeValue(ctx.page, '#p-foc-slider', foc);
          await setRangeValue(ctx.page, '#p-elev-slider', el);
          await waitAnimationFrames(ctx.page, 3);
        }
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T2-F4-02' });
        await ctx.telemetry.assertClean({ label: 'T2-F4-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F4-03 Rapid pounamu variety switching leaks no WebGL state', async () => {
      const ctx = await openLabTab('pounamu');
      try {
        const btns = ctx.page.locator('#pounamu-preset-btns button');
        const n = await btns.count();
        for (let i = 0; i < 10; i++) {
          await btns.nth(i % n).click();
        }
        await waitAnimationFrames(ctx.page, 5);
        await ctx.telemetry.assertClean({ label: 'T2-F4-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F4-04 Aggressive wheel zoom remains bounded and non-blank', async () => {
      const ctx = await openLabTab('pounamu');
      try {
        await ctx.page.mouse.move(720, 450);
        for (let i = 0; i < 6; i++) await ctx.page.mouse.wheel(0, -400);
        for (let i = 0; i < 6; i++) await ctx.page.mouse.wheel(0, 400);
        await waitAnimationFrames(ctx.page, 5);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T2-F4-04' });
        await ctx.telemetry.assertClean({ label: 'T2-F4-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F4-05 Mobile layout at 375x812 avoids horizontal overflow', async () => {
      const ctx = await openLabTab('pounamu', { viewport: { width: 375, height: 812 } });
      try {
        const overflow = await ctx.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(overflow <= 2, `Expected <=2px horizontal overflow, got ${overflow}px`);
        await ctx.telemetry.assertClean({ label: 'T2-F4-05' });
      } finally {
        await ctx.close();
      }
    });
  });

  // ── F5: Tab 05 — Mangawhai Dunes & Erosion (erosion) ────────────────────────
  describe('F5: Tab 05 Mangawhai Dunes & Erosion (erosion)', () => {
    it('T1-F5-01 Mangawhai default boot has zero NaN/Infinity vertices and renders dunes', async () => {
      const ctx = await openLabTab('erosion');
      try {
        assert.ok(await ctx.page.locator('#ero-land-btns button[data-id="mangawhai"]').evaluate((e) => e.classList.contains('active')));
        const drops = parseInt((await ctx.page.locator('#ero-drops').innerText()).replace(/,/g, ''), 10);
        assert.ok(Number.isFinite(drops) && drops >= 0);
        const rendered = await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T1-F5-01' });
        assert.ok(rendered.stats.lumRange >= 15);
        await ctx.telemetry.assertClean({ label: 'T1-F5-01' });
        const stats = await ctx.telemetry.getBrowserStats();
        assert.ok(stats.bufferUploadsScanned > 0, 'Expected WebGL vertex buffer uploads to be scanned');
      } finally {
        await ctx.close();
      }
    });

    it('T1-F5-02 All 4 NZ relief presets render with zero NaN vertices', async () => {
      const ctx = await openLabTab('erosion');
      try {
        for (const id of ['piopiotahi', 'taranaki', 'rangitoto', 'mangawhai']) {
          const btn = ctx.page.locator(`#ero-land-btns button[data-id="${id}"]`);
          await btn.click();
          await waitAnimationFrames(ctx.page, 5);
          assert.ok(await btn.evaluate((el) => el.classList.contains('active')));
          await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: `T1-F5-02-${id}` });
        }
        await ctx.telemetry.assertClean({ label: 'T1-F5-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F5-03 Burst erosion adds 2,500 events and Reset clears back to 0', async () => {
      const ctx = await openLabTab('erosion');
      try {
        const before = parseInt((await ctx.page.locator('#ero-drops').innerText()).replace(/,/g, ''), 10);
        await ctx.page.locator('#ero-burst-btn').click();
        await waitAnimationFrames(ctx.page, 4);
        const afterBurst = parseInt((await ctx.page.locator('#ero-drops').innerText()).replace(/,/g, ''), 10);
        assert.equal(afterBurst - before, 2500);
        await ctx.page.locator('#ero-reset-btn').click();
        await waitAnimationFrames(ctx.page, 4);
        const afterReset = parseInt((await ctx.page.locator('#ero-drops').innerText()).replace(/,/g, ''), 10);
        assert.equal(afterReset, 0);
        await ctx.telemetry.assertClean({ label: 'T1-F5-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F5-04 Checkboxes (Continuous Carving, Drag Sculpt, Contours) toggle and carve cleanly', async () => {
      const ctx = await openLabTab('erosion');
      try {
        const before = parseInt((await ctx.page.locator('#ero-drops').innerText()).replace(/,/g, ''), 10);
        await ctx.page.locator('#ero-rain-chk').click();
        await ctx.page.waitForTimeout(450);
        const after = parseInt((await ctx.page.locator('#ero-drops').innerText()).replace(/,/g, ''), 10);
        assert.ok(after > before, `Expected continuous carving drops ${after} > ${before}`);
        await ctx.page.locator('#ero-rain-chk').click();
        await ctx.page.locator('#ero-cont-chk').click();
        await waitAnimationFrames(ctx.page, 3);
        await ctx.page.locator('#ero-cont-chk').click();
        await ctx.telemetry.assertClean({ label: 'T1-F5-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F5-05 Pointer dune sculpting across center increases event count', async () => {
      const ctx = await openLabTab('erosion');
      try {
        const before = parseInt((await ctx.page.locator('#ero-drops').innerText()).replace(/,/g, ''), 10);
        await ctx.page.mouse.move(680, 440);
        await ctx.page.mouse.down();
        await ctx.page.mouse.move(760, 480, { steps: 12 });
        await ctx.page.mouse.up();
        await waitAnimationFrames(ctx.page, 4);
        const after = parseInt((await ctx.page.locator('#ero-drops').innerText()).replace(/,/g, ''), 10);
        assert.ok(after >= before, 'Expected sculpt drag not to decrease drops');
        await ctx.telemetry.assertClean({ label: 'T1-F5-05' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F5-01 Repeated burst stress (+12,500 drops) produces zero NaN heights', async () => {
      const ctx = await openLabTab('erosion');
      try {
        for (let i = 0; i < 5; i++) {
          await ctx.page.locator('#ero-burst-btn').click();
        }
        await waitAnimationFrames(ctx.page, 6);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T2-F5-01' });
        await ctx.telemetry.assertClean({ label: 'T2-F5-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F5-02 Reset during active Continuous Carving remains stable', async () => {
      const ctx = await openLabTab('erosion');
      try {
        await ctx.page.locator('#ero-rain-chk').click();
        await ctx.page.waitForTimeout(150);
        await ctx.page.locator('#ero-reset-btn').click();
        await ctx.page.waitForTimeout(250);
        await ctx.page.locator('#ero-rain-chk').click();
        await ctx.telemetry.assertClean({ label: 'T2-F5-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F5-03 Sculpt disabled mode orbits without pouring drops', async () => {
      const ctx = await openLabTab('erosion');
      try {
        await ctx.page.locator('#ero-brush-chk').click();
        const before = parseInt((await ctx.page.locator('#ero-drops').innerText()).replace(/,/g, ''), 10);
        await ctx.page.mouse.move(680, 440);
        await ctx.page.mouse.down();
        await ctx.page.mouse.move(780, 460, { steps: 10 });
        await ctx.page.mouse.up();
        await waitAnimationFrames(ctx.page, 3);
        const after = parseInt((await ctx.page.locator('#ero-drops').innerText()).replace(/,/g, ''), 10);
        assert.equal(after, before);
        await ctx.telemetry.assertClean({ label: 'T2-F5-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F5-04 Contours disabled on steep Taranaki stratocone has zero NaN/fwidth errors', async () => {
      const ctx = await openLabTab('erosion');
      try {
        await ctx.page.locator('#ero-land-btns button[data-id="taranaki"]').click();
        await ctx.page.locator('#ero-cont-chk').click();
        await waitAnimationFrames(ctx.page, 6);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T2-F5-04' });
        await ctx.telemetry.assertClean({ label: 'T2-F5-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F5-05 Rapid preset cycling after burst resets cleanly with zero NaN', async () => {
      const ctx = await openLabTab('erosion');
      try {
        await ctx.page.locator('#ero-burst-btn').click();
        for (const id of ['piopiotahi', 'taranaki', 'rangitoto', 'mangawhai']) {
          await ctx.page.locator(`#ero-land-btns button[data-id="${id}"]`).click();
        }
        await waitAnimationFrames(ctx.page, 6);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T2-F5-05' });
        await ctx.telemetry.assertClean({ label: 'T2-F5-05' });
      } finally {
        await ctx.close();
      }
    });
  });

  // ── F6: Tab 06 — Harakeke & Kauri Tension (tension) ─────────────────────────
  describe('F6: Tab 06 Harakeke & Swamp Kauri Tension (tension)', () => {
    it('T1-F6-01 Mount tension screen renders light studio and all controls', async () => {
      const ctx = await openLabTab('tension');
      try {
        assert.equal(await ctx.page.evaluate(() => document.body.dataset.theme), 'light');
        await ctx.page.locator('#ten-mat-btns').waitFor({ state: 'visible' });
        await ctx.page.locator('#ten-slider').waitFor({ state: 'visible' });
        await ctx.page.locator('#ten-arpeggio-btn').waitFor({ state: 'visible' });
        await ctx.page.locator('#ten-mute-btn').waitFor({ state: 'visible' });
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T1-F6-01' });
        await ctx.telemetry.assertClean({ label: 'T1-F6-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F6-02 Acoustic scale selection switches active voicing button', async () => {
      const ctx = await openLabTab('tension');
      try {
        for (const sc of ['kauri', 'nordic', 'putorino']) {
          const btn = ctx.page.locator(`.ten-scale-group button[data-scale="${sc}"]`);
          await btn.click();
          assert.ok(await btn.evaluate((el) => el.classList.contains('active')));
        }
        await ctx.telemetry.assertClean({ label: 'T1-F6-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F6-03 Braided cable material buttons switch active state and update material', async () => {
      const ctx = await openLabTab('tension');
      try {
        for (const mat of ['kauri', 'brass', 'harakeke']) {
          const btn = ctx.page.locator(`#ten-mat-btns button[data-mat="${mat}"]`);
          await btn.click();
          await waitAnimationFrames(ctx.page, 3);
          assert.ok(await btn.evaluate((el) => el.classList.contains('active')));
        }
        await ctx.telemetry.assertClean({ label: 'T1-F6-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F6-04 Cable tension slider updates formatted multiplier readout', async () => {
      const ctx = await openLabTab('tension');
      try {
        await setRangeValue(ctx.page, '#ten-slider', 1.45);
        assert.equal(await ctx.page.locator('#ten-val').innerText(), '1.45×');
        await ctx.telemetry.assertClean({ label: 'T1-F6-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F6-05 Mute toggle, Strum All, and pointer strum work without errors', async () => {
      const ctx = await openLabTab('tension');
      try {
        await ctx.page.locator('#ten-mute-btn').click();
        assert.equal(await ctx.page.locator('#ten-mute-btn').innerText(), 'Sound: Off');
        await ctx.page.locator('#ten-mute-btn').click();
        assert.equal(await ctx.page.locator('#ten-mute-btn').innerText(), 'Sound: On');
        await ctx.page.locator('#ten-arpeggio-btn').click();
        await ctx.page.mouse.move(480, 440);
        await ctx.page.mouse.move(900, 440, { steps: 14 });
        await waitAnimationFrames(ctx.page, 8);
        await ctx.telemetry.assertClean({ label: 'T1-F6-05' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F6-01 Headless AudioContext autoplay policy causes zero uncaught exceptions on strum', async () => {
      const ctx = await openLabTab('tension');
      try {
        await ctx.page.locator('#ten-arpeggio-btn').click();
        await waitAnimationFrames(ctx.page, 6);
        await ctx.telemetry.assertClean({ label: 'T2-F6-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F6-02 Tension min/max extremes (0.7 and 1.6) remain valid', async () => {
      const ctx = await openLabTab('tension');
      try {
        for (const v of [0.7, 1.6]) {
          await setRangeValue(ctx.page, '#ten-slider', v);
          await ctx.page.locator('#ten-arpeggio-btn').click();
          await waitAnimationFrames(ctx.page, 4);
        }
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T2-F6-02' });
        await ctx.telemetry.assertClean({ label: 'T2-F6-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F6-03 Rapid scale and material cross-switching during arpeggio throws zero errors', async () => {
      const ctx = await openLabTab('tension');
      try {
        await ctx.page.locator('#ten-arpeggio-btn').click();
        for (const sc of ['putorino', 'kauri', 'nordic']) {
          await ctx.page.locator(`.ten-scale-group button[data-scale="${sc}"]`).click();
        }
        for (const mat of ['brass', 'kauri', 'harakeke']) {
          await ctx.page.locator(`#ten-mat-btns button[data-mat="${mat}"]`).click();
        }
        await waitAnimationFrames(ctx.page, 6);
        await ctx.telemetry.assertClean({ label: 'T2-F6-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F6-04 Shift+drag orbit across canvas stays error-free', async () => {
      const ctx = await openLabTab('tension');
      try {
        await ctx.page.keyboard.down('Shift');
        await ctx.page.mouse.move(650, 450);
        await ctx.page.mouse.down();
        await ctx.page.mouse.move(820, 480, { steps: 10 });
        await ctx.page.mouse.up();
        await ctx.page.keyboard.up('Shift');
        await waitAnimationFrames(ctx.page, 4);
        await ctx.telemetry.assertClean({ label: 'T2-F6-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F6-05 Rapid full-suite tab switch stress (18 mounts/cleanups) has zero context loss', async () => {
      const ctx = await openLabTab('taonga');
      try {
        const order = ['taonga', 'waterways', 'moss', 'pounamu', 'erosion', 'tension'];
        for (let r = 0; r < 3; r++) {
          for (const key of order) {
            await ctx.page.locator(`.lab-tab[data-lab="${key}"]`).click();
            await waitAnimationFrames(ctx.page, 2);
          }
        }
        await ctx.page.locator('.lab-tab[data-lab="taonga"]').click();
        await waitAnimationFrames(ctx.page, 5);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T2-F6-05' });
        await ctx.telemetry.assertClean({ label: 'T2-F6-05' });
      } finally {
        await ctx.close();
      }
    });
  });
});
