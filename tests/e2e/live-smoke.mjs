import assert from 'node:assert/strict';
import { launchBrowser, openTrackedPage } from './lib/browser.mjs';
import {
  assertCanvasRendered,
  assertZeroSceneObjectNaNs,
  captureManifestScreenshot,
  waitAnimationFrames,
} from './lib/telemetry.mjs';

const args = process.argv.slice(2);
const baseArg = args.find((a) => a.startsWith('--base-url='))?.split('=')[1];
const baseUrl = (baseArg || process.env.E2E_BASE_URL || 'https://lab.assembl.co.nz').replace(/\/+$/, '');
const captureDirFlag = args.includes('--screenshots');

async function checkEndpoint(path, init = {}) {
  const res = await fetch(`${baseUrl}${path}`, init);
  assert.ok(res.ok, `GET/POST ${path} returned HTTP ${res.status}`);
  return res;
}

async function run() {
  console.log(`[live-smoke] Verifying live deployment at ${baseUrl} ...`);

  // 1. HTTP route & API contract checks
  for (const route of ['/', '/landscape/', '/roof-solar/', '/auckland/live/', '/architecture/']) {
    const r = await checkEndpoint(route);
    const html = await r.text();
    assert.ok(html.length > 200, `${route} returned unexpectedly small HTML`);
  }

  const linzRes = await checkEndpoint('/api/linz?layer=50772&bbox=174.74,-36.86,174.75,-36.85');
  const linzJson = await linzRes.json();
  assert.equal(linzJson.type, 'FeatureCollection');

  const liveRes = await checkEndpoint('/api/live/?feeds=weather&place=auckland');
  const liveJson = await liveRes.json();
  assert.ok(liveJson.feeds?.weather);

  const gardenRes = await checkEndpoint('/api/garden-site', {
    method: 'POST',
    headers: { Origin: baseUrl, 'Content-Type': 'application/json' },
    body: JSON.stringify({ lat: -36.854, lon: 174.748, mode: 'context' }),
  });
  const gardenJson = await gardenRes.json();
  assert.equal(gardenJson.crs, 'EPSG:2193');

  // 2. Real headless browser render & WebGL/WebGPU NaN/error checks on live URLs
  const browser = await launchBrowser({ rendererMode: 'default' });
  try {
    // /landscape/
    {
      const ctx = await openTrackedPage(browser);
      try {
        await ctx.page.goto(`${baseUrl}/landscape/`, { waitUntil: 'domcontentloaded' });
        await ctx.page.waitForFunction(() => Boolean(window.__nzStudio), { timeout: 25000 });
        await waitAnimationFrames(ctx.page, 8);
        await assertCanvasRendered(ctx.page, '#canvas-wrap canvas', { label: 'live:/landscape/' });
        await assertZeroSceneObjectNaNs(ctx.page, 'live:/landscape/');
        if (captureDirFlag) await captureManifestScreenshot(ctx.page, 'live-landscape.png');
        await ctx.telemetry.assertClean({ label: 'live:/landscape/' });
      } finally {
        await ctx.close();
      }
    }

    // /roof-solar/
    {
      const ctx = await openTrackedPage(browser);
      try {
        await ctx.page.goto(`${baseUrl}/roof-solar/`, { waitUntil: 'domcontentloaded' });
        await ctx.page.waitForFunction(() => document.documentElement.dataset.ready === '1', { timeout: 45000 });
        await waitAnimationFrames(ctx.page, 6);
        await assertCanvasRendered(ctx.page, ctx.page.frameLocator('#twinView iframe').locator('canvas'), { label: 'live:/roof-solar/' });
        if (captureDirFlag) await captureManifestScreenshot(ctx.page, 'live-roof-solar.png');
        await ctx.telemetry.assertClean({ label: 'live:/roof-solar/' });
      } finally {
        await ctx.close();
      }
    }

    // /auckland/live/
    {
      const ctx = await openTrackedPage(browser);
      try {
        await ctx.page.goto(`${baseUrl}/auckland/live/?view=3d`, { waitUntil: 'domcontentloaded' });
        await ctx.page.waitForFunction(() => window.liveReady === true, { timeout: 35000 });
        await waitAnimationFrames(ctx.page, 8);
        await assertCanvasRendered(ctx.page, '#scene', { label: 'live:/auckland/live/' });
        await assertZeroSceneObjectNaNs(ctx.page, 'live:/auckland/live/');
        if (captureDirFlag) await captureManifestScreenshot(ctx.page, 'live-auckland.png');
        await ctx.telemetry.assertClean({ label: 'live:/auckland/live/' });
      } finally {
        await ctx.close();
      }
    }

    // /architecture/
    {
      const ctx = await openTrackedPage(browser);
      try {
        await ctx.page.goto(`${baseUrl}/architecture/#/planting`, { waitUntil: 'domcontentloaded' });
        await ctx.page.locator('.pl-os-shell').waitFor({ state: 'visible', timeout: 20000 });
        const frame = ctx.page.frameLocator('iframe.pl-os-frame');
        await frame.locator('#canvas-wrap canvas').waitFor({ state: 'visible', timeout: 25000 });
        await assertCanvasRendered(ctx.page, frame.locator('#canvas-wrap canvas'), { label: 'live:/architecture/#/planting' });
        if (captureDirFlag) await captureManifestScreenshot(ctx.page, 'live-architecture-planting.png');
        await ctx.telemetry.assertClean({ label: 'live:/architecture/#/planting' });
      } finally {
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }

  console.log(`[live-smoke] PASS: All live HTTP/API & headless 3D render checks passed on ${baseUrl}`);
}

run().catch((err) => {
  console.error('[live-smoke] FAIL:', err);
  process.exit(1);
});
