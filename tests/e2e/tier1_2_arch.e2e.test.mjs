import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startArchServer } from './lib/servers.mjs';
import { launchBrowser, openTrackedPage } from './lib/browser.mjs';
import {
  assertCanvasRendered,
  assertZeroSceneObjectNaNs,
  waitAnimationFrames,
} from './lib/telemetry.mjs';
import {
  installLandscapeHappyMocks,
  installLandscapeFailureMocks,
  installRoofSolarAddressMocks,
  installAucklandLiveMocks,
} from './fixtures/mock-upstreams.mjs';

let server;
let browser;

async function setRangeValue(page, selector, value) {
  await page.locator(selector).evaluate((el, val) => {
    el.value = String(val);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

describe('Tier 1 & Tier 2 — assembl-nz-arch (F7–F10)', { timeout: 600000 }, () => {
  before(async () => {
    server = await startArchServer({ dir: '.' });
    browser = await launchBrowser({ rendererMode: 'default' });
  });

  after(async () => {
    await browser?.close();
    await server?.stop();
  });

  // ── F7: /landscape/ ─────────────────────────────────────────────────────────
  describe('F7: /landscape/ NZ Species, LINZ Parcel Lookup & Painting', () => {
    async function openLandscape(opts = {}) {
      const ctx = await openTrackedPage(browser, opts);
      await ctx.page.goto(`${server.baseUrl}/landscape/`, { waitUntil: 'domcontentloaded' });
      await ctx.page.locator('#backend-badge').waitFor({ state: 'visible', timeout: 20000 });
      await ctx.page.waitForFunction(() => Boolean(window.__nzStudio), { timeout: 20000 });
      await waitAnimationFrames(ctx.page, 6);
      return ctx;
    }

    it('T1-F7-01 Interface contract DOM IDs, window.updateNZSun, backend badge, and zero exotic species errors', async () => {
      const ctx = await openLandscape();
      try {
        for (const sel of ['#site-status', '#btn-plan', '#btn-3d', '#btn-load-address', '#sun-slider', '#season-slider']) {
          assert.equal(await ctx.page.locator(sel).count(), 1, `Missing contract selector ${sel}`);
        }
        const badge = await ctx.page.locator('#backend-badge').innerText();
        assert.match(badge, /^(WebGPU|WebGL2)$/);
        const hasUpdateNZSun = await ctx.page.evaluate(() => typeof window.updateNZSun === 'function');
        assert.ok(hasUpdateNZSun, 'Expected window.updateNZSun function per Interface Contract');
        await assertCanvasRendered(ctx.page, '#canvas-wrap canvas', { label: 'T1-F7-01' });
        await assertZeroSceneObjectNaNs(ctx.page, 'T1-F7-01');
        await ctx.telemetry.assertClean({ label: 'T1-F7-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F7-02 Plan / 3D view toggle and solar azimuth slider update cleanly', async () => {
      const ctx = await openLandscape();
      try {
        await ctx.page.locator('#btn-plan').click();
        assert.ok(await ctx.page.locator('#btn-plan').evaluate((e) => e.classList.contains('active')));
        assert.ok(!(await ctx.page.locator('#btn-3d').evaluate((e) => e.classList.contains('active'))));
        await ctx.page.locator('#btn-3d').click();
        assert.ok(await ctx.page.locator('#btn-3d').evaluate((e) => e.classList.contains('active')));
        await setRangeValue(ctx.page, '#sun-slider', 17.5);
        assert.equal(await ctx.page.locator('#sun-time-lbl').innerText(), '17:30');
        await assertZeroSceneObjectNaNs(ctx.page, 'T1-F7-02');
        await ctx.telemetry.assertClean({ label: 'T1-F7-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F7-03 LINZ address & parcel lookup updates #site-status and #slope-readout', async () => {
      const ctx = await openLandscape();
      try {
        await installLandscapeHappyMocks(ctx.page);
        await ctx.page.locator('#stage-btn-site').click();
        await ctx.page.locator('#nz-address').fill('14 Ponsonby Road, Ponsonby');
        await ctx.page.locator('#btn-load-address').click();
        await ctx.page.waitForFunction(
          () => !document.getElementById('site-status')?.textContent?.includes('Auckland Maunga Terrace'),
          { timeout: 15000 }
        );
        const slopeText = await ctx.page.locator('#slope-readout').innerText();
        assert.match(slopeText, /Avg \d+\.\d°/);
        await assertZeroSceneObjectNaNs(ctx.page, 'T1-F7-03');
        await ctx.telemetry.assertClean({ label: 'T1-F7-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F7-04 Paint NZ native plants onto terrain and verify BOM / Quote update', async () => {
      const ctx = await openLandscape();
      try {
        await ctx.page.locator('.tab-btn[data-tab="plants"]').click();
        await ctx.page.locator('#cards-rail .card').first().waitFor({ state: 'visible' });
        const cardCount = await ctx.page.locator('#cards-rail .card').count();
        assert.ok(cardCount >= 10, `Expected NZ plants in rail, got ${cardCount}`);
        await ctx.page.locator('#cards-rail .card').first().click();
        await ctx.page.locator('.tool-btn[data-tool="paint-plant"]').click();

        const beforeQuote = await ctx.page.locator('#top-quote-val').innerText();
        await ctx.page.mouse.move(650, 460);
        await ctx.page.mouse.down();
        await ctx.page.mouse.move(740, 490, { steps: 10 });
        await ctx.page.mouse.up();
        await waitAnimationFrames(ctx.page, 4);

        await ctx.page.locator('#stage-btn-garden').click();
        const bomCount = await ctx.page.locator('#bom-list > *').count();
        assert.ok(bomCount > 0, 'Expected populated BOM list in Stage 4');
        const afterQuote = await ctx.page.locator('#top-quote-val').innerText();
        assert.ok(afterQuote.length > 0 && (afterQuote !== beforeQuote || afterQuote !== '$0 incl. GST'));
        await assertZeroSceneObjectNaNs(ctx.page, 'T1-F7-04');
        await ctx.telemetry.assertClean({ label: 'T1-F7-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F7-05 Seasonal growth timeline and multi-year maturity projection update cleanly', async () => {
      const ctx = await openLandscape();
      try {
        await setRangeValue(ctx.page, '#season-slider', 6.5);
        const lbl = await ctx.page.locator('#season-label').innerText();
        assert.match(lbl, /Takurua|Winter|Jul/i);
        await ctx.page.locator('.yr-btn[data-year="12"]').click();
        assert.ok(await ctx.page.locator('.yr-btn[data-year="12"]').evaluate((e) => e.classList.contains('active')));
        await ctx.page.locator('#btn-play-season').click();
        await ctx.page.waitForTimeout(250);
        await ctx.page.locator('#btn-play-season').click();
        await ctx.telemetry.assertClean({ label: 'T1-F7-05' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F7-01 Forced WebGL2 fallback renders cleanly with WebGL2 badge', async () => {
      const ctx = await openLandscape({ webgl2Fallback: true });
      try {
        const badge = await ctx.page.locator('#backend-badge').innerText();
        assert.equal(badge, 'WebGL2');
        await assertCanvasRendered(ctx.page, '#canvas-wrap canvas', { label: 'T2-F7-01' });
        await assertZeroSceneObjectNaNs(ctx.page, 'T2-F7-01');
        await ctx.telemetry.assertClean({ label: 'T2-F7-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F7-02 Empty/whitespace address query shows helpful prompt without crashing', async () => {
      const ctx = await openLandscape();
      try {
        await ctx.page.locator('#stage-btn-site').click();
        await ctx.page.locator('#nz-address').fill('   ');
        await ctx.page.locator('#btn-load-address').click();
        await ctx.page.waitForTimeout(200);
        assert.equal(await ctx.page.locator('#btn-load-address').isDisabled(), false);
        const status = await ctx.page.locator('#site-status').innerText();
        assert.ok(status.length > 0);
        await ctx.telemetry.assertClean({ label: 'T2-F7-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F7-03 Unknown/non-NZ address query re-enables Load button cleanly', async () => {
      const ctx = await openLandscape();
      try {
        await ctx.page.route('**/nominatim.openstreetmap.org/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
        await ctx.page.route('**/api/live/**', (r) =>
          r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ feeds: { address: { id: 'address', values: { matches: [] } } } }) })
        );
        await ctx.page.route('**/api/garden-site**', (r) =>
          r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ matches: [] }) })
        );
        await ctx.page.locator('#stage-btn-site').click();
        await ctx.page.locator('#nz-address').fill('99999 Nonexistent Street Mars');
        await ctx.page.locator('#btn-load-address').click();
        await ctx.page.waitForFunction(() => !document.getElementById('btn-load-address')?.disabled, { timeout: 10000 });
        await assertCanvasRendered(ctx.page, '#canvas-wrap canvas', { label: 'T2-F7-03' });
        await ctx.telemetry.assertClean({ label: 'T2-F7-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F7-04 LINZ/Open-Meteo HTTP 500 outage degrades gracefully with zero pageerrors', async () => {
      const ctx = await openLandscape({ allowServerErrors: true, allowConsoleErrors: true });
      try {
        await installLandscapeFailureMocks(ctx.page, { status: 500 });
        await ctx.page.locator('#stage-btn-site').click();
        await ctx.page.locator('#nz-address').fill('14 Ponsonby Road, Ponsonby');
        await ctx.page.locator('#btn-load-address').click();
        await ctx.page.waitForFunction(() => !document.getElementById('btn-load-address')?.disabled, { timeout: 10000 });
        await assertCanvasRendered(ctx.page, '#canvas-wrap canvas', { label: 'T2-F7-04' });
        await ctx.telemetry.assertClean({ label: 'T2-F7-04', allowConsoleErrors: true, allowServer5xx: true });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F7-05 Pool F9 slider adjustments, AUP badge, and Undo/Redo work without NaN', async () => {
      const ctx = await openLandscape();
      try {
        await ctx.page.locator('#stage-btn-pool').click();
        await setRangeValue(ctx.page, '#pool-x', -1.0);
        await setRangeValue(ctx.page, '#pool-z', -4.0);
        const f9 = await ctx.page.locator('#f9-badge').innerText();
        assert.match(f9, /F9/i);
        await ctx.page.locator('#stage-btn-house').click();
        const imp = await ctx.page.locator('#lbl-imp-pct').innerText();
        assert.match(imp, /^\d+%$/);

        await ctx.page.locator('.tool-btn[data-tool="paint-plant"]').click();
        await ctx.page.mouse.click(720, 450);
        await ctx.page.locator('#btn-undo').click();
        await ctx.page.locator('#btn-redo').click();
        await assertZeroSceneObjectNaNs(ctx.page, 'T2-F7-05');
        await ctx.telemetry.assertClean({ label: 'T2-F7-05' });
      } finally {
        await ctx.close();
      }
    });
  });

  // ── F8: /roof-solar/ ────────────────────────────────────────────────────────
  describe('F8: /roof-solar/ Default Study, Measured LiDAR & Fallback', () => {
    async function openRoofSolar(query = '', opts = {}) {
      const maxAttempts = /\bstudy=landmark\b/.test(query) ? 2 : 1;
      const ctx = await openTrackedPage(browser, opts);
      try {
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          await ctx.page.goto(`${server.baseUrl}/roof-solar/${query}`, { waitUntil: 'domcontentloaded' });
          await ctx.page.waitForFunction(
            () => document.documentElement.dataset.ready === '1' || Boolean(document.querySelector('#result [role="alert"]')),
            { timeout: 45000 }
          );
          const ready = await ctx.page.evaluate(() => document.documentElement.dataset.ready === '1');
          if (ready) {
            await ctx.page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
            await waitAnimationFrames(ctx.page, 4);
            return ctx;
          }
          const alertText = await ctx.page.locator('#result [role="alert"]').first().innerText().catch(() => '');
          if (attempt < maxAttempts) {
            ctx.telemetry.reset();
            continue;
          }
          throw new Error(`/roof-solar/${query} failed with alert before ready: ${alertText || 'unknown alert'}`);
        }
      } catch (err) {
        await ctx.close();
        throw err;
      }
      return ctx;
    }

    it('T1-F8-01 Timber pavilion study boots ready with non-uniform 3D canvas', async () => {
      const ctx = await openRoofSolar('?study=pavilion');
      try {
        assert.equal(await ctx.page.evaluate(() => document.documentElement.dataset.ready), '1');
        const badge = await ctx.page.locator('#badge').innerText();
        assert.notEqual(badge, 'Starting');
        const resText = await ctx.page.locator('#result').innerText();
        assert.ok(resText.length > 20);
        await assertCanvasRendered(ctx.page, ctx.page.frameLocator('#twinView iframe').locator('canvas'), { label: 'T1-F8-01' });
        await ctx.telemetry.assertClean({ label: 'T1-F8-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F8-02 Study camera & sun controls update study sun readout', async () => {
      const ctx = await openRoofSolar('?study=pavilion');
      try {
        await ctx.page.locator('#twinControls').waitFor({ state: 'visible' });
        await ctx.page.locator('#roofView').click();
        await ctx.page.locator('#houseView').click();
        await ctx.page.locator('#siteView').click();
        await ctx.page.locator('#twinControls .opts summary').click(); // layers sit under Options
        await ctx.page.locator('#showSolar').click();
        await ctx.page.locator('#showSolar').click();
        await setRangeValue(ctx.page, '#studySun', 10);
        assert.equal(await ctx.page.locator('#studySunTime').innerText(), '10:00');
        await ctx.telemetry.assertClean({ label: 'T1-F8-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F8-03 Public landmark measured LiDAR loads roof planes and kWh estimate', async () => {
      const ctx = await openRoofSolar();
      try {
        await ctx.page.locator('#landmark').click();
        await ctx.page.waitForFunction(
          () => Boolean(window.__roof?.site && window.__roof?.plan && !document.getElementById('roofs').hidden),
          { timeout: 45000 }
        );
        assert.equal(await ctx.page.locator('#roofs').isHidden(), false);
        assert.match(await ctx.page.locator('#result').innerText(), /kWh|panels/i);
        await assertCanvasRendered(ctx.page, '#gl', { label: 'T1-F8-03' });
        await assertZeroSceneObjectNaNs(ctx.page, 'T1-F8-03');
        await ctx.telemetry.assertClean({ label: 'T1-F8-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F8-04 Measured solstice, heat overlay, paths, and LiDAR surface controls update readout', async () => {
      const ctx = await openRoofSolar('?study=landmark');
      try {
        await ctx.page.waitForFunction(
          () => Boolean(window.__roof?.site && window.__roof?.plan && !document.getElementById('roofs').hidden),
          { timeout: 45000 }
        );
        await ctx.page.locator('#measuredControls').waitFor({ state: 'visible', timeout: 15000 });
        await ctx.page.locator('#opts summary').click(); // days and layers sit under Options
        await ctx.page.locator('[data-doy="355"]').click();
        const r1 = await ctx.page.locator('#readout').innerText();
        await ctx.page.locator('[data-doy="172"]').click();
        const r2 = await ctx.page.locator('#readout').innerText();
        assert.notEqual(r1, r2);
        await ctx.page.locator('#heat').click();
        await ctx.page.locator('#paths').click();
        await ctx.page.locator('#clay').click();
        await waitAnimationFrames(ctx.page, 4);
        await ctx.telemetry.assertClean({ label: 'T1-F8-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F8-05 Address combobox search shows options and triggers measured load on pick', async () => {
      const ctx = await openRoofSolar();
      try {
        await installRoofSolarAddressMocks(ctx.page, { status: 200 });
        await ctx.page.locator('#addr').fill('14 Ponsonby');
        await ctx.page.locator('#addrList li[role="option"]').first().waitFor({ state: 'visible', timeout: 8000 });
        await ctx.page.locator('#addrList li[role="option"]').first().dispatchEvent('mousedown');
        await ctx.page.waitForFunction(
          () => Boolean(window.__roof?.site && window.__roof?.plan && !document.getElementById('roofs').hidden),
          { timeout: 45000 }
        );
        await ctx.telemetry.assertClean({ label: 'T1-F8-05' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F8-01 Short query (<4 chars) keeps #addrList hidden', async () => {
      const ctx = await openRoofSolar();
      try {
        await ctx.page.locator('#addr').fill('14');
        await ctx.page.waitForTimeout(450);
        assert.equal(await ctx.page.locator('#addrList').isHidden(), true);
        await ctx.telemetry.assertClean({ label: 'T2-F8-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F8-02 Address search HTTP 500 displays honest fallback message cleanly', async () => {
      const ctx = await openRoofSolar('', { allowServerErrors: true, allowConsoleErrors: true });
      try {
        await installRoofSolarAddressMocks(ctx.page, { status: 500 });
        await ctx.page.locator('#addr').fill('14 Ponsonby');
        await ctx.page.waitForFunction(() => /not answering/i.test(document.getElementById('addrMsg')?.textContent || ''), { timeout: 8000 });
        await ctx.telemetry.assertClean({ label: 'T2-F8-02', allowConsoleErrors: true, allowServer5xx: true });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F8-03 Outlines/LiDAR 500 failure shows honest alert with zero fabricated estimates', async () => {
      const ctx = await openRoofSolar('', { allowServerErrors: true, allowConsoleErrors: true });
      try {
        await ctx.page.route('**/services.arcgis.com/**', (r) => r.fulfill({ status: 500, body: 'fail' }));
        await ctx.page.locator('#landmark').click();
        await ctx.page.waitForFunction(() => document.getElementById('badge')?.textContent === 'Could not read this place', { timeout: 20000 });
        assert.equal(await ctx.page.locator('#measuredControls').isHidden(), true);
        const alertText = await ctx.page.locator('#result').innerText();
        assert.match(alertText, /Nothing is estimated in its place/i);
        await ctx.telemetry.assertClean({ label: 'T2-F8-03', allowConsoleErrors: true, allowServer5xx: true });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F8-04 /api/garden-site 500 failure does not block measured solar calculation', async () => {
      const ctx = await openRoofSolar('', { allowServerErrors: true, allowConsoleErrors: true });
      try {
        await ctx.page.route('**/api/garden-site**', (r) => r.fulfill({ status: 500, body: '{"error":"down"}' }));
        await ctx.page.locator('#landmark').click();
        await ctx.page.waitForFunction(
          () => Boolean(window.__roof?.site && window.__roof?.plan && !document.getElementById('roofs').hidden),
          { timeout: 45000 }
        );
        await assertCanvasRendered(ctx.page, '#gl', { label: 'T2-F8-04' });
        await ctx.telemetry.assertClean({ label: 'T2-F8-04', allowConsoleErrors: true, allowServer5xx: true });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F8-05 Map picker opens cleanly and out-of-NZ coords stay safe', async () => {
      const ctx = await openRoofSolar('?lat=51.5&lon=-0.1');
      try {
        await ctx.page.locator('#mapBtn').click();
        assert.equal(await ctx.page.locator('#mapWrap').isHidden(), false);
        await ctx.telemetry.assertClean({ label: 'T2-F8-05' });
      } finally {
        await ctx.close();
      }
    });
  });

  // ── F9: /auckland/live/ ─────────────────────────────────────────────────────
  describe('F9: /auckland/live/ 3D City, Live IoT Feeds & Sample Fallback', () => {
    async function openAuckland(query = '?view=3d', opts = {}, setupRoutes = null) {
      const ctx = await openTrackedPage(browser, opts);
      if (setupRoutes) await setupRoutes(ctx.page);
      await ctx.page.goto(`${server.baseUrl}/auckland/live/${query}`, { waitUntil: 'domcontentloaded' });
      await ctx.page.waitForFunction(() => window.liveReady === true, { timeout: 30000 });
      await waitAnimationFrames(ctx.page, 6);
      return ctx;
    }

    it('T1-F9-01 3D city & harbour boots liveReady with rendered canvas and populated truth bar', async () => {
      const ctx = await openAuckland('?view=3d', {}, (p) => installAucklandLiveMocks(p, { mode: 'live' }));
      try {
        const truth = await ctx.page.locator('#truth-live').innerText();
        assert.doesNotMatch(truth, /Positions: loading/i);
        await assertCanvasRendered(ctx.page, '#scene', { label: 'T1-F9-01' });
        await assertZeroSceneObjectNaNs(ctx.page, 'T1-F9-01');
        await ctx.telemetry.assertClean({ label: 'T1-F9-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F9-02 Mode filter buttons update aria-pressed and display numeric counts', async () => {
      const ctx = await openAuckland('?view=3d', {}, (p) => installAucklandLiveMocks(p, { mode: 'live' }));
      try {
        for (const m of ['bus', 'train', 'ferry']) {
          const txt = await ctx.page.locator(`[data-count="${m}"]`).innerText();
          assert.match(txt, /^\d+$/);
        }
        await ctx.page.locator('[data-mode="ferry"]').click();
        assert.equal(await ctx.page.locator('[data-mode="ferry"]').getAttribute('aria-pressed'), 'true');
        await ctx.page.locator('[data-mode="all"]').click();
        assert.equal(await ctx.page.locator('[data-mode="all"]').getAttribute('aria-pressed'), 'true');
        await ctx.telemetry.assertClean({ label: 'T1-F9-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F9-03 Route/stop search opens results and detail panel', async () => {
      const ctx = await openAuckland('?view=3d', {}, (p) => installAucklandLiveMocks(p, { mode: 'live' }));
      try {
        await ctx.page.locator('#q').fill('NX1');
        await ctx.page.locator('#results [role="option"]').first().waitFor({ state: 'visible', timeout: 8000 });
        await ctx.page.locator('#results [role="option"]').first().click();
        assert.equal(await ctx.page.locator('#panel').isHidden(), false);
        const detail = await ctx.page.locator('#detail').innerText();
        assert.ok(detail.length > 10);
        await ctx.telemetry.assertClean({ label: 'T1-F9-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F9-04 Camera presets and sky lighting cycle work without errors', async () => {
      const ctx = await openAuckland('?view=3d', {}, (p) => installAucklandLiveMocks(p, { mode: 'live' }));
      try {
        for (const v of ['harbour', 'ferry-building', 'city', 'region']) {
          await ctx.page.locator(`[data-view="${v}"]`).click();
          await waitAnimationFrames(ctx.page, 3);
        }
        const sky0 = await ctx.page.locator('#light-mode').innerText();
        await ctx.page.locator('#light-mode').click();
        const sky1 = await ctx.page.locator('#light-mode').innerText();
        assert.notEqual(sky0, sky1);
        await assertCanvasRendered(ctx.page, '#scene', { label: 'T1-F9-04' });
        await ctx.telemetry.assertClean({ label: 'T1-F9-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F9-05 List view mode (?view=list) mounts list-only panel cleanly', async () => {
      const ctx = await openAuckland('?view=list', {}, (p) => installAucklandLiveMocks(p, { mode: 'live' }));
      try {
        assert.ok(await ctx.page.evaluate(() => document.body.classList.contains('list-only')));
        const detail = await ctx.page.locator('#detail').innerText();
        assert.match(detail, /Routes in this snapshot/i);
        await ctx.telemetry.assertClean({ label: 'T1-F9-05' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F9-01 Supabase bus-positions 500 falls back cleanly to SAVED SAMPLE', async () => {
      const ctx = await openAuckland(
        '?view=3d',
        { allowServerErrors: true, allowConsoleErrors: true },
        async (p) => {
          await p.route('**/functions/v1/bus-positions*', (r) => r.fulfill({ status: 500, body: 'err' }));
          await p.route('**/functions/v1/at-live*', (r) => r.fulfill({ status: 503, body: 'off' }));
        }
      );
      try {
        const state = await ctx.page.locator('#truth-live').getAttribute('data-state');
        assert.equal(state, 'sample');
        assert.match(await ctx.page.locator('#truth-live').innerText(), /SAVED SAMPLE/i);
        const busCount = parseInt(await ctx.page.locator('[data-count="bus"]').innerText(), 10);
        assert.ok(busCount > 0, 'Expected sample-positions.json to populate buses');
        await ctx.telemetry.assertClean({ label: 'T2-F9-01', allowConsoleErrors: true, allowServer5xx: true });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F9-02 Supabase at-live 503 disables delay feed gracefully without crash', async () => {
      const ctx = await openAuckland(
        '?view=3d',
        { allowServerErrors: true, allowConsoleErrors: true },
        async (p) => {
          await installAucklandLiveMocks(p, { mode: 'live' });
          await p.unroute('**/functions/v1/at-live**');
          await p.route('**/functions/v1/at-live**', (r) => r.fulfill({ status: 503, body: 'off' }));
        }
      );
      try {
        const truth = await ctx.page.locator('#truth-live').innerText();
        assert.match(truth, /no delay feed|not switched on/i);
        await ctx.telemetry.assertClean({ label: 'T2-F9-02', allowConsoleErrors: true, allowServer5xx: true });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F9-03 /api/live/?feeds=weather 500 hides weather chip without crashing city', async () => {
      const ctx = await openAuckland(
        '?view=3d',
        { allowServerErrors: true, allowConsoleErrors: true },
        async (p) => {
          await installAucklandLiveMocks(p, { mode: 'live' });
          await p.route('**/api/live/**weather**', (r) => r.fulfill({ status: 500, body: '{}' }));
        }
      );
      try {
        assert.equal(await ctx.page.locator('#weather').isHidden(), true);
        await assertCanvasRendered(ctx.page, '#scene', { label: 'T2-F9-03' });
        await ctx.telemetry.assertClean({ label: 'T2-F9-03', allowConsoleErrors: true, allowServer5xx: true });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F9-04 /api/garden-site roads 500 failure keeps stop selection usable', async () => {
      const ctx = await openAuckland(
        '?view=3d',
        { allowServerErrors: true, allowConsoleErrors: true },
        async (p) => {
          await installAucklandLiveMocks(p, { mode: 'live' });
          await p.route('**/api/garden-site**', (r) => r.fulfill({ status: 500, body: '{}' }));
        }
      );
      try {
        await ctx.page.locator('#q').fill('Britomart');
        await ctx.page.locator('#results [role="option"]').first().waitFor({ state: 'visible', timeout: 8000 });
        await ctx.page.locator('#results [role="option"]').first().click();
        await ctx.page.waitForTimeout(400);
        assert.equal(await ctx.page.locator('#panel').isHidden(), false);
        await ctx.telemetry.assertClean({ label: 'T2-F9-04', allowConsoleErrors: true, allowServer5xx: true });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F9-05 Nonexistent query displays #search-empty cleanly', async () => {
      const ctx = await openAuckland('?view=3d', {}, (p) => installAucklandLiveMocks(p, { mode: 'live' }));
      try {
        await ctx.page.locator('#q').fill('zzzz9999');
        await ctx.page.locator('#search-empty').waitFor({ state: 'visible', timeout: 5000 });
        assert.match(await ctx.page.locator('#search-empty').innerText(), /No match/i);
        await ctx.telemetry.assertClean({ label: 'T2-F9-05' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F9-06 0x0 resize preserves finite camera projection and Photo 3D resolves single Three.js instance', async () => {
      const consoleWarnings = [];
      const ctx = await openAuckland('?view=3d', {}, async (p) => {
        await installAucklandLiveMocks(p, { mode: 'live' });
        await p.route('https://tile.googleapis.com/**', (r) =>
          r.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              asset: { version: '1.0' },
              geometricError: 1000,
              root: { boundingVolume: { box: [0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 10] }, geometricError: 0 },
            }),
          })
        );
      });
      ctx.page.on('console', (msg) => {
        if (msg.type() === 'warning') consoleWarnings.push(msg.text());
      });
      try {
        await ctx.page.evaluate(() => {
          const el = document.getElementById('scene');
          el.style.width = '0px';
          el.style.height = '0px';
        });
        await waitAnimationFrames(ctx.page, 4);
        const camCheck = await ctx.page.evaluate(() => ({
          aspectFinite: Number.isFinite(window.liveWorld.camera.aspect),
          projFinite: Array.from(window.liveWorld.camera.projectionMatrix.elements).every(Number.isFinite),
        }));
        assert.equal(camCheck.aspectFinite, true, 'camera.aspect must stay finite on 0x0 resize');
        assert.equal(camCheck.projFinite, true, 'camera.projectionMatrix must stay finite on 0x0 resize');
        await ctx.page.evaluate(() => {
          const el = document.getElementById('scene');
          el.style.width = '';
          el.style.height = '';
        });
        await waitAnimationFrames(ctx.page, 2);

        await ctx.page.locator('#photo-3d-btn').click();
        await ctx.page.locator('#p3d-key').fill('AIzaTestKey123456');
        await ctx.page.locator('#p3d-connect').click();
        await ctx.page.waitForFunction(
          () => {
            const txt = document.getElementById('p3d-msg')?.textContent || '';
            return /Photo 3D streaming|Could not load tiles/i.test(txt);
          },
          { timeout: 20000 }
        );
        const msg = await ctx.page.locator('#p3d-msg').innerText();
        assert.doesNotMatch(msg, /Failed to resolve module specifier|Could not load tiles/i);
        assert.match(msg, /Photo 3D streaming/i);
        assert.equal(
          consoleWarnings.some((w) => /Multiple instances of Three\.js/i.test(w)),
          false,
          `Unexpected multiple Three.js warning: ${consoleWarnings.join('; ')}`
        );
        await ctx.telemetry.assertClean({ label: 'T2-F9-06' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F9-07 Root / loads tide-choice.mjs cleanly with zero uncaught errors', async () => {
      const ctx = await openTrackedPage(browser);
      try {
        await ctx.page.goto(`${server.baseUrl}/`, { waitUntil: 'domcontentloaded' });
        await waitAnimationFrames(ctx.page, 4);
        await ctx.telemetry.assertClean({ label: 'T2-F9-07' });
      } finally {
        await ctx.close();
      }
    });
  });

  // ── F10: /architecture/ ─────────────────────────────────────────────────────
  describe('F10: /architecture/ Practice Studio, Resilience & /landscape/ Embed', () => {
    async function openArch(hash = '#/', opts = {}, setupRoutes = null) {
      const ctx = await openTrackedPage(browser, opts);
      if (setupRoutes) await setupRoutes(ctx.page);
      await ctx.page.goto(`${server.baseUrl}/architecture/${hash}`, { waitUntil: 'domcontentloaded' });
      await ctx.page.locator('#app').waitFor({ state: 'visible', timeout: 15000 });
      await ctx.page.waitForFunction(() => !document.querySelector('#app .opening'), { timeout: 15000 });
      return ctx;
    }

    async function waitForPlantingFrameSettled(page) {
      const frame = page.frameLocator('iframe.pl-os-frame');
      await frame.locator('#canvas-wrap canvas').waitFor({ state: 'visible', timeout: 25000 });
      await waitAnimationFrames(page, 3);
      await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    }

    it('T1-F10-01 Studio wall boots cleanly with browser-only truth indicator', async () => {
      const ctx = await openArch();
      try {
        const truth = await ctx.page.locator('#truth').innerText();
        assert.match(truth, /Saved in this browser only/i);
        assert.ok((await ctx.page.locator('#app').innerText()).length > 20);
        await ctx.telemetry.assertClean({ label: 'T1-F10-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F10-02 Create new project and navigate stages & settings cleanly', async () => {
      const ctx = await openArch();
      try {
        const input = ctx.page.locator('form[data-form="new-project"] input[name="name"]');
        await input.fill('Test Coastal Bach');
        await ctx.page.locator('form[data-form="new-project"] button').click();
        await ctx.page.waitForFunction(() => location.hash.startsWith('#/p/'), { timeout: 10000 });
        await ctx.page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
        await ctx.page.locator('a[data-core="settings"]').click();
        await ctx.page.waitForFunction(() => location.hash === '#/settings');
        await ctx.page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
        await ctx.page.locator('a[data-core="projects"]').click();
        await ctx.page.waitForFunction(() => location.hash === '#/' || location.hash === '');
        await ctx.page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
        await ctx.telemetry.assertClean({ label: 'T1-F10-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F10-03 Planting OS route (#/planting) embeds /landscape/?embed=os cleanly', async () => {
      const ctx = await openArch();
      try {
        await ctx.page.locator('#mods a[href="#/planting"]').click();
        await ctx.page.locator('.pl-os-shell').waitFor({ state: 'visible', timeout: 10000 });
        const frame = ctx.page.frameLocator('iframe.pl-os-frame');
        await frame.locator('#canvas-wrap canvas').waitFor({ state: 'visible', timeout: 25000 });
        await assertCanvasRendered(ctx.page, frame.locator('#canvas-wrap canvas'), { label: 'T1-F10-03' });
        await ctx.telemetry.assertClean({ label: 'T1-F10-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F10-04 Planting OS mode switcher toggles aria-pressed and iframe src', async () => {
      const ctx = await openArch('#/planting');
      try {
        await ctx.page.locator('.pl-os-shell').waitFor({ state: 'visible', timeout: 10000 });
        await waitForPlantingFrameSettled(ctx.page);
        for (const mode of ['siteplan', 'photo', 'studio']) {
          const btn = ctx.page.locator(`[data-pl-mode="${mode}"]`);
          await btn.click();
          assert.equal(await btn.getAttribute('aria-pressed'), 'true');
          const src = await ctx.page.locator('iframe.pl-os-frame').getAttribute('src');
          if (mode === 'studio') assert.match(src, /\/landscape\/\?embed=os/);
          else assert.match(src, new RegExp(`mode=${mode}`));
          await waitForPlantingFrameSettled(ctx.page);
        }
        await ctx.telemetry.assertClean({ label: 'T1-F10-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T1-F10-05 Per-project Planting tab mounts embedded studio', async () => {
      const ctx = await openArch();
      try {
        await ctx.page.locator('form[data-form="new-project"] input[name="name"]').fill('Kauri Point Bach');
        await ctx.page.locator('form[data-form="new-project"] button').click();
        await ctx.page.waitForFunction(() => location.hash.startsWith('#/p/'), { timeout: 10000 });
        const plantingTab = ctx.page.locator('#tab-planting, [data-tab="planting"], a[href*="/t/planting"]').first();
        await plantingTab.click();
        await ctx.page.locator('.pl-os-shell.is-tab').waitFor({ state: 'visible', timeout: 10000 });
        const src = await ctx.page.locator('iframe.pl-os-frame').getAttribute('src');
        assert.match(src, /\/landscape\/\?embed=os&project=/);
        await waitForPlantingFrameSettled(ctx.page);
        await ctx.telemetry.assertClean({ label: 'T1-F10-05' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F10-01 Supabase auth/cloud unreachable falls back to browserBackend cleanly', async () => {
      const ctx = await openArch(
        '#/',
        { allowRequestFailed: true, allowConsoleErrors: true },
        async (p) => {
          await p.route('**/*.supabase.co/**', (r) => r.abort('failed'));
        }
      );
      try {
        await ctx.page.locator('form[data-form="new-project"] input[name="name"]').fill('Offline Bach');
        await ctx.page.locator('form[data-form="new-project"] button').click();
        await ctx.page.waitForFunction(() => location.hash.startsWith('#/p/'), { timeout: 10000 });
        await ctx.telemetry.assertClean({ label: 'T2-F10-01', allowConsoleErrors: true, allowRequestFailed: true });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F10-02 /api/live 502 on project site lookup degrades without crash', async () => {
      const ctx = await openArch(
        '#/',
        { allowServerErrors: true, allowConsoleErrors: true },
        async (p) => {
          await p.route('**/api/live/**', (r) => r.fulfill({ status: 502, body: '{"error":"bad gateway"}' }));
        }
      );
      try {
        await ctx.page.locator('form[data-form="new-project"] input[name="name"]').fill('Resilience House');
        await ctx.page.locator('form[data-form="new-project"] button').click();
        await ctx.page.waitForFunction(() => location.hash.startsWith('#/p/'), { timeout: 10000 });
        await ctx.telemetry.assertClean({ label: 'T2-F10-02', allowConsoleErrors: true, allowServer5xx: true });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F10-03 Invalid #/planting/bed payload sanitizes hash cleanly', async () => {
      const ctx = await openArch('#/planting/bed/invalid!!payload');
      try {
        assert.equal(await ctx.page.evaluate(() => location.hash), '#/planting');
        await ctx.page.locator('.pl-os-shell').waitFor({ state: 'visible', timeout: 10000 });
        await ctx.telemetry.assertClean({ label: 'T2-F10-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F10-04 Unknown project hash renders graceful fallback without white screen', async () => {
      const ctx = await openArch('#/p/does-not-exist');
      try {
        const text = await ctx.page.locator('#app').innerText();
        assert.ok(text.trim().length > 10);
        await ctx.telemetry.assertClean({ label: 'T2-F10-04' });
      } finally {
        await ctx.close();
      }
    });

    it('T2-F10-05 Mobile viewport (375x812) has zero horizontal overflow', async () => {
      const ctx = await openArch('#/', { viewport: { width: 375, height: 812 } });
      try {
        const overflow = await ctx.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(overflow <= 2, `Expected <=2px overflow, got ${overflow}px`);
        await ctx.telemetry.assertClean({ label: 'T2-F10-05' });
      } finally {
        await ctx.close();
      }
    });
  });
});
