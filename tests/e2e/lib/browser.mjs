import { chromium } from 'playwright-core';
import { buildTelemetryInitScript, attachPageTelemetry } from './telemetry.mjs';

export const CHROME_PATH = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export async function launchBrowser({ rendererMode = 'default' } = {}) {
  const args =
    rendererMode === 'swiftshader'
      ? [
          '--use-gl=angle',
          '--use-angle=swiftshader',
          '--enable-webgl',
          '--ignore-gpu-blocklist',
          '--no-first-run',
          '--no-default-browser-check',
        ]
      : [
          '--enable-unsafe-webgpu',
          '--ignore-gpu-blocklist',
          '--no-first-run',
          '--no-default-browser-check',
          '--disable-background-timer-throttling',
          '--disable-renderer-backgrounding',
        ];

  return chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args,
  });
}

export async function openTrackedContext(
  browser,
  {
    webgl2Fallback = false,
    viewport = { width: 1440, height: 900 },
    deviceScaleFactor = 2,
    ignoreHTTPSErrors = false,
  } = {}
) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor,
    ignoreHTTPSErrors,
  });

  await context.addInitScript(buildTelemetryInitScript(), { forceWebGL2: webgl2Fallback });

  return context;
}

export async function openTrackedPage(
  browser,
  {
    webgl2Fallback = false,
    viewport = { width: 1440, height: 900 },
    deviceScaleFactor = 2,
    ignoreConsolePatterns = [],
    allowServerErrors = false,
  } = {}
) {
  const context = await openTrackedContext(browser, { webgl2Fallback, viewport, deviceScaleFactor });
  const page = await context.newPage();
  const telemetry = attachPageTelemetry(page, { ignoreConsolePatterns, allowServerErrors });

  return {
    context,
    page,
    telemetry,
    close: async () => {
      await context.close();
    },
  };
}
