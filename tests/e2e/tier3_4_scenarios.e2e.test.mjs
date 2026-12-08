import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import {
  ARCH_ROOT,
  SCREENSHOTS_DIR,
  ensureArtifactsDirs,
  startLabServer,
  startArchServer,
} from './lib/servers.mjs';
import { launchBrowser, openTrackedPage } from './lib/browser.mjs';
import {
  assertCanvasRendered,
  assertZeroSceneObjectNaNs,
  captureManifestScreenshot,
  waitAnimationFrames,
} from './lib/telemetry.mjs';
import {
  installLandscapeHappyMocks,
  installAucklandLiveMocks,
} from './fixtures/mock-upstreams.mjs';

let labServer;
let archServer;
let browser;

describe('Tier 3 & Tier 4 — Cross-Feature Workflows, Real-World Scenarios & Screenshot Manifest', { timeout: 420000 }, () => {
  before(async () => {
    ensureArtifactsDirs();
    if (!process.env.E2E_BASE_URL && !process.env.E2E_ARCH_URL) {
      execFileSync('node', ['scripts/cf-build.mjs'], { cwd: ARCH_ROOT, stdio: 'pipe', timeout: 120000 });
    }
    labServer = await startLabServer({ mode: 'preview' });
    archServer = await startArchServer({ dir: 'dist' });
    browser = await launchBrowser({ rendererMode: 'default' });
  });

  after(async () => {
    await browser?.close();
    await labServer?.stop();
    await archServer?.stop();
  });

  // ── Tier 3: Cross-Feature Combinations ───────────────────────────────────────
  describe('Tier 3: Cross-Feature Combinations', () => {
    it('T3-01 assembl-lab full-suite navigation with per-tab interactions and zero context loss', async () => {
      const ctx = await openTrackedPage(browser);
      try {
        await ctx.page.goto(`${labServer.baseUrl}/`, { waitUntil: 'domcontentloaded' });
        await ctx.page.locator('.lab-tab[data-lab="taonga"].active').waitFor({ state: 'visible' });
        await ctx.page.locator('#bt-gust-btn').click();
        assert.equal(await ctx.page.evaluate(() => document.body.dataset.theme), 'light');

        await ctx.page.locator('.lab-tab[data-lab="waterways"]').click();
        assert.equal(await ctx.page.evaluate(() => document.body.dataset.theme), 'dark');
        await ctx.page.locator('#w-env-btns button[data-env="springs"]').click();
        await ctx.page.locator('#w-cam-btns button[data-cam="under"]').click();
        await waitAnimationFrames(ctx.page, 4);

        await ctx.page.locator('.lab-tab[data-lab="moss"]').click();
        assert.equal(await ctx.page.evaluate(() => document.body.dataset.theme), 'light');
        await ctx.page.locator('#moss-regrow').click();
        await waitAnimationFrames(ctx.page, 4);

        await ctx.page.locator('.lab-tab[data-lab="pounamu"]').click();
        assert.equal(await ctx.page.evaluate(() => document.body.dataset.theme), 'dark');
        await ctx.page.locator('#pounamu-preset-btns button[data-idx="1"]').click();
        await waitAnimationFrames(ctx.page, 4);

        await ctx.page.locator('.lab-tab[data-lab="erosion"]').click();
        await ctx.page.locator('#ero-burst-btn').click();
        await waitAnimationFrames(ctx.page, 4);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T3-01-erosion' });

        await ctx.page.locator('.lab-tab[data-lab="tension"]').click();
        assert.equal(await ctx.page.evaluate(() => document.body.dataset.theme), 'light');
        await ctx.page.locator('.ten-scale-group button[data-scale="kauri"]').click();
        await ctx.page.locator('#ten-arpeggio-btn').click();
        await waitAnimationFrames(ctx.page, 4);

        await ctx.page.locator('.lab-tab[data-lab="taonga"]').click();
        await waitAnimationFrames(ctx.page, 4);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T3-01-return' });
        await ctx.telemetry.assertClean({ label: 'T3-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T3-02 /landscape/ LINZ parcel lookup -> botanical painting -> Plan view -> Quote BOM', async () => {
      const ctx = await openTrackedPage(browser);
      try {
        await installLandscapeHappyMocks(ctx.page);
        await ctx.page.goto(`${archServer.baseUrl}/landscape/`, { waitUntil: 'domcontentloaded' });
        await ctx.page.waitForFunction(() => Boolean(window.__nzStudio), { timeout: 20000 });

        await ctx.page.locator('#stage-btn-site').click();
        await ctx.page.locator('#nz-address').fill('14 Ponsonby Road, Ponsonby');
        await ctx.page.locator('#btn-load-address').click();
        await ctx.page.waitForFunction(
          () => !document.getElementById('site-status')?.textContent?.includes('Auckland Maunga Terrace'),
          { timeout: 15000 }
        );

        await ctx.page.locator('.tab-btn[data-tab="plants"]').click();
        await ctx.page.locator('#cards-rail .card').first().click();
        await ctx.page.locator('.tool-btn[data-tool="paint-plant"]').click();
        await ctx.page.mouse.move(660, 460);
        await ctx.page.mouse.down();
        await ctx.page.mouse.move(760, 500, { steps: 10 });
        await ctx.page.mouse.up();

        await ctx.page.locator('#btn-plan').click();
        await waitAnimationFrames(ctx.page, 4);
        await ctx.page.locator('#stage-btn-garden').click();
        await ctx.page.locator('#chk-include-labour').click();
        assert.ok((await ctx.page.locator('#bom-list > *').count()) > 0);
        await assertZeroSceneObjectNaNs(ctx.page, 'T3-02');
        await ctx.telemetry.assertClean({ label: 'T3-02' });
      } finally {
        await ctx.close();
      }
    });

    it('T3-03 /architecture/ -> #/planting iframe -> mode switches -> per-project Planting tab', async () => {
      const ctx = await openTrackedPage(browser);
      try {
        await ctx.page.goto(`${archServer.baseUrl}/architecture/`, { waitUntil: 'domcontentloaded' });
        await ctx.page.waitForFunction(() => !document.querySelector('#app .opening'), { timeout: 15000 });
        await ctx.page.locator('form[data-form="new-project"] input[name="name"]').fill('Tiritiri Coastal Studio');
        await ctx.page.locator('form[data-form="new-project"] button').click();
        await ctx.page.waitForFunction(() => location.hash.startsWith('#/p/'), { timeout: 10000 });

        await ctx.page.locator('#mods a[href="#/planting"]').click();
        await ctx.page.locator('.pl-os-shell').waitFor({ state: 'visible' });
        const frame = ctx.page.frameLocator('iframe.pl-os-frame');
        await frame.locator('#canvas-wrap canvas').waitFor({ state: 'visible', timeout: 25000 });
        await ctx.page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
        for (const m of ['siteplan', 'photo', 'studio']) {
          await ctx.page.locator(`[data-pl-mode="${m}"]`).click();
          await frame.locator('#canvas-wrap canvas').waitFor({ state: 'visible', timeout: 25000 });
          await waitAnimationFrames(ctx.page, 3);
          await ctx.page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
        }
        await assertCanvasRendered(ctx.page, frame.locator('#canvas-wrap canvas'), { label: 'T3-03' });
        await ctx.telemetry.assertClean({ label: 'T3-03' });
      } finally {
        await ctx.close();
      }
    });

    it('T3-04 /auckland/live/ simultaneous bus-positions & roads failure degrades cleanly', async () => {
      const ctx = await openTrackedPage(browser, { allowServerErrors: true, allowConsoleErrors: true });
      try {
        await ctx.page.route('**/functions/v1/bus-positions*', (r) => r.fulfill({ status: 500, body: 'err' }));
        await ctx.page.route('**/functions/v1/at-live*', (r) => r.fulfill({ status: 503, body: 'off' }));
        await ctx.page.route('**/api/garden-site**', (r) => r.fulfill({ status: 500, body: '{}' }));

        await ctx.page.goto(`${archServer.baseUrl}/auckland/live/?view=3d`, { waitUntil: 'domcontentloaded' });
        await ctx.page.waitForFunction(() => window.liveReady === true, { timeout: 30000 });

        assert.equal(await ctx.page.locator('#truth-live').getAttribute('data-state'), 'sample');
        await ctx.page.locator('#q').fill('Britomart');
        await ctx.page.locator('#results [role="option"]').first().waitFor({ state: 'visible', timeout: 8000 });
        await ctx.page.locator('#results [role="option"]').first().click();
        await ctx.page.locator('[data-mode="ferry"]').click();
        await ctx.page.locator('#light-mode').click();
        await assertCanvasRendered(ctx.page, '#scene', { label: 'T3-04' });
        await ctx.telemetry.assertClean({ label: 'T3-04', allowConsoleErrors: true, allowServer5xx: true });
      } finally {
        await ctx.close();
      }
    });

    it('T3-05 /roof-solar/ 16A Study -> Measured LiDAR Landmark -> Heat/Paths/Play -> Back to Study', async () => {
      const ctx = await openTrackedPage(browser);
      try {
        await ctx.page.goto(`${archServer.baseUrl}/roof-solar/?study=pavilion`, { waitUntil: 'domcontentloaded' });
        await ctx.page.waitForFunction(() => document.documentElement.dataset.ready === '1', { timeout: 30000 });
        await ctx.page.locator('#landmark').click();
        await ctx.page.waitForFunction(
          () => Boolean(window.__roof?.site && window.__roof?.plan && !document.getElementById('roofs').hidden),
          { timeout: 45000 }
        );

        await ctx.page.locator('#opts summary').click(); // layers sit under Options
        await ctx.page.locator('#heat').click();
        await ctx.page.locator('#paths').click();
        await ctx.page.locator('#clay').click();
        await ctx.page.locator('#play').click();
        await ctx.page.waitForTimeout(450);
        await ctx.page.locator('#play').click();

        await ctx.page.locator('#sampleStudy').click();
        await ctx.page.waitForFunction(() => document.documentElement.dataset.ready === '1' && !document.getElementById('twinControls').hidden, { timeout: 30000 });
        await ctx.telemetry.assertClean({ label: 'T3-05' });
      } finally {
        await ctx.close();
      }
    });
  });

  // ── Tier 4: Real-World Scenarios & Screenshot Manifest ───────────────────────
  describe('Tier 4: End-to-End Real-World Scenarios & Visual Screenshot Manifest', () => {
    it('T4-01 Aotearoa Material Studio Review + captures lab01..lab06 manifest PNGs', async () => {
      const ctx = await openTrackedPage(browser);
      try {
        await ctx.page.goto(`${labServer.baseUrl}/`, { waitUntil: 'domcontentloaded' });
        await ctx.page.locator('.lab-tab[data-lab="taonga"].active').waitFor({ state: 'visible' });
        await waitAnimationFrames(ctx.page, 8);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T4-01-taonga' });
        await captureManifestScreenshot(ctx.page, 'lab01-taonga-bunny-tails.png');

        await ctx.page.locator('.lab-tab[data-lab="waterways"]').click();
        await waitAnimationFrames(ctx.page, 8);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T4-01-waterways-surface' });
        await captureManifestScreenshot(ctx.page, 'lab02-waterways-surface.png');

        await ctx.page.locator('#w-cam-btns button[data-cam="under"]').click();
        await waitAnimationFrames(ctx.page, 8);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T4-01-waterways-underwater' });
        await captureManifestScreenshot(ctx.page, 'lab02-waterways-underwater.png');

        await ctx.page.locator('.lab-tab[data-lab="moss"]').click();
        await waitAnimationFrames(ctx.page, 8);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T4-01-moss' });
        await captureManifestScreenshot(ctx.page, 'lab03-moss-benchmark.png');

        await ctx.page.locator('.lab-tab[data-lab="pounamu"]').click();
        await waitAnimationFrames(ctx.page, 8);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T4-01-pounamu' });
        await captureManifestScreenshot(ctx.page, 'lab04-pounamu-toki.png');

        await ctx.page.locator('.lab-tab[data-lab="erosion"]').click();
        await waitAnimationFrames(ctx.page, 8);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T4-01-erosion' });
        await captureManifestScreenshot(ctx.page, 'lab05-erosion-mangawhai.png');

        await ctx.page.locator('.lab-tab[data-lab="tension"]').click();
        await waitAnimationFrames(ctx.page, 8);
        await assertCanvasRendered(ctx.page, '#canvas-root canvas', { label: 'T4-01-tension' });
        await captureManifestScreenshot(ctx.page, 'lab06-tension-harakeke.png');

        await ctx.telemetry.assertClean({ label: 'T4-01' });
      } finally {
        await ctx.close();
      }
    });

    it('T4-02 Auckland Architect Site Feasibility Loop + captures arch manifest PNGs', async () => {
      // 1. /architecture/ wall & planting embed
      const archCtx = await openTrackedPage(browser);
      try {
        await archCtx.page.goto(`${archServer.baseUrl}/architecture/`, { waitUntil: 'domcontentloaded' });
        await archCtx.page.waitForFunction(() => !document.querySelector('#app .opening'), { timeout: 15000 });
        await captureManifestScreenshot(archCtx.page, 'arch-studio-wall.png');

        await archCtx.page.locator('#mods a[href="#/planting"]').click();
        await archCtx.page.locator('iframe.pl-os-frame').waitFor({ state: 'visible' });
        const frame = archCtx.page.frameLocator('iframe.pl-os-frame');
        await frame.locator('#canvas-wrap canvas').waitFor({ state: 'visible', timeout: 25000 });
        await waitAnimationFrames(archCtx.page, 8);
        await captureManifestScreenshot(archCtx.page, 'arch-studio-planting-embed.png');
        await archCtx.telemetry.assertClean({ label: 'T4-02-arch' });
      } finally {
        await archCtx.close();
      }

      // 2. /landscape/ 3D + Plan + WebGL2 fallback screenshots
      const landCtx = await openTrackedPage(browser);
      try {
        await installLandscapeHappyMocks(landCtx.page);
        await landCtx.page.goto(`${archServer.baseUrl}/landscape/`, { waitUntil: 'domcontentloaded' });
        await landCtx.page.waitForFunction(() => Boolean(window.__nzStudio), { timeout: 20000 });
        await waitAnimationFrames(landCtx.page, 8);
        await assertCanvasRendered(landCtx.page, '#canvas-wrap canvas', { label: 'T4-02-landscape-3d' });
        await captureManifestScreenshot(landCtx.page, 'arch-landscape-3d.png');

        await landCtx.page.locator('#btn-plan').click();
        await waitAnimationFrames(landCtx.page, 6);
        await captureManifestScreenshot(landCtx.page, 'arch-landscape-plan.png');
        await landCtx.telemetry.assertClean({ label: 'T4-02-landscape' });
      } finally {
        await landCtx.close();
      }

      const landGlCtx = await openTrackedPage(browser, { webgl2Fallback: true });
      try {
        await landGlCtx.page.goto(`${archServer.baseUrl}/landscape/`, { waitUntil: 'domcontentloaded' });
        await landGlCtx.page.waitForFunction(() => Boolean(window.__nzStudio), { timeout: 20000 });
        assert.equal(await landGlCtx.page.locator('#backend-badge').innerText(), 'WebGL2');
        await waitAnimationFrames(landGlCtx.page, 8);
        await captureManifestScreenshot(landGlCtx.page, 'arch-landscape-webgl2.png');
        await landGlCtx.telemetry.assertClean({ label: 'T4-02-landscape-webgl2' });
      } finally {
        await landGlCtx.close();
      }

      // 3. /roof-solar/ study & measured screenshots
      const solarCtx = await openTrackedPage(browser);
      try {
        await solarCtx.page.goto(`${archServer.baseUrl}/roof-solar/?study=pavilion`, { waitUntil: 'domcontentloaded' });
        await solarCtx.page.waitForFunction(() => document.documentElement.dataset.ready === '1', { timeout: 30000 });
        await waitAnimationFrames(solarCtx.page, 6);
        await captureManifestScreenshot(solarCtx.page, 'arch-roof-solar-study.png');

        await solarCtx.page.locator('#landmark').click();
        await solarCtx.page.waitForFunction(
          () => Boolean(window.__roof?.site && window.__roof?.plan && !document.getElementById('roofs').hidden),
          { timeout: 45000 }
        );
        await waitAnimationFrames(solarCtx.page, 6);
        await captureManifestScreenshot(solarCtx.page, 'arch-roof-solar-measured.png');
        await solarCtx.telemetry.assertClean({ label: 'T4-02-solar' });
      } finally {
        await solarCtx.close();
      }

      // 4. /auckland/live/ 3D screenshot
      const aklCtx = await openTrackedPage(browser);
      try {
        await installAucklandLiveMocks(aklCtx.page, { mode: 'live' });
        await aklCtx.page.goto(`${archServer.baseUrl}/auckland/live/?view=3d`, { waitUntil: 'domcontentloaded' });
        await aklCtx.page.waitForFunction(() => window.liveReady === true, { timeout: 30000 });
        await waitAnimationFrames(aklCtx.page, 8);
        await captureManifestScreenshot(aklCtx.page, 'arch-auckland-live-3d.png');
        await aklCtx.telemetry.assertClean({ label: 'T4-02-auckland' });
      } finally {
        await aklCtx.close();
      }
    });

    it('T4-03 Degraded Field-Site Connectivity Scenario + captures sample fallback PNG', async () => {
      const aklSample = await openTrackedPage(browser, { allowServerErrors: true, allowConsoleErrors: true });
      try {
        await aklSample.page.route('**/functions/v1/bus-positions*', (r) => r.fulfill({ status: 500, body: 'offline' }));
        await aklSample.page.route('**/functions/v1/at-live*', (r) => r.fulfill({ status: 503, body: 'offline' }));
        await aklSample.page.route('**/api/live/**weather**', (r) => r.fulfill({ status: 500, body: '{}' }));
        await aklSample.page.goto(`${archServer.baseUrl}/auckland/live/?view=3d`, { waitUntil: 'domcontentloaded' });
        await aklSample.page.waitForFunction(() => window.liveReady === true, { timeout: 30000 });
        assert.equal(await aklSample.page.locator('#truth-live').getAttribute('data-state'), 'sample');
        await waitAnimationFrames(aklSample.page, 6);
        await captureManifestScreenshot(aklSample.page, 'arch-auckland-live-sample.png');
        await aklSample.telemetry.assertClean({ label: 'T4-03-auckland', allowConsoleErrors: true, allowServer5xx: true });
      } finally {
        await aklSample.close();
      }

      // Verify all 16 manifest PNGs exist on disk and are non-trivial
      const expectedPngs = [
        'lab01-taonga-bunny-tails.png',
        'lab02-waterways-surface.png',
        'lab02-waterways-underwater.png',
        'lab03-moss-benchmark.png',
        'lab04-pounamu-toki.png',
        'lab05-erosion-mangawhai.png',
        'lab06-tension-harakeke.png',
        'arch-landscape-3d.png',
        'arch-landscape-plan.png',
        'arch-landscape-webgl2.png',
        'arch-roof-solar-study.png',
        'arch-roof-solar-measured.png',
        'arch-auckland-live-3d.png',
        'arch-auckland-live-sample.png',
        'arch-studio-wall.png',
        'arch-studio-planting-embed.png',
      ];
      for (const f of expectedPngs) {
        const p = join(SCREENSHOTS_DIR, f);
        assert.ok(existsSync(p), `Missing manifest screenshot ${p}`);
        assert.ok(statSync(p).size > 10000, `Manifest screenshot ${f} unexpectedly small`);
      }
    });
  });
});
