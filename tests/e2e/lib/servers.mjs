import net from 'node:net';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

export const LAB_ROOT = process.env.E2E_LAB_ROOT || '/Users/kateharland/.gemini/antigravity/scratch/assembl-lab';
export const ARCH_ROOT = process.env.E2E_ARCH_ROOT || '/Users/kateharland/.gemini/antigravity/scratch/assembl-nz-arch';
export const ARTIFACTS_DIR = process.env.E2E_ARTIFACTS_DIR || '/tmp/assembl-e2e-artifacts';
export const SCREENSHOTS_DIR = join(ARTIFACTS_DIR, 'screenshots');

export function ensureArtifactsDirs() {
  mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

export function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForHttpReady(url, { timeoutMs = 25000, child = null, logs = [] } = {}) {
  const start = Date.now();
  let lastErr = null;
  while (Date.now() - start < timeoutMs) {
    if (child && child.exitCode !== null) {
      throw new Error(`Server exited early with code ${child.exitCode} while waiting for ${url}\nLogs:\n${logs.join('')}`);
    }
    try {
      const res = await fetch(url, { redirect: 'manual' });
      if (res.status >= 200 && res.status < 500) {
        return;
      }
      lastErr = new Error(`HTTP ${res.status}`);
    } catch (e) {
      lastErr = e;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for ${url} (${lastErr?.message || lastErr})\nLogs:\n${logs.join('')}`);
}

async function killChild(child) {
  if (!child || child.exitCode !== null) return;
  child.kill('SIGTERM');
  const exited = await new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), 2500);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve(true);
    });
  });
  if (!exited && child.exitCode === null) {
    child.kill('SIGKILL');
    await new Promise((resolve) => child.once('exit', resolve));
  }
}

export async function startLabServer({ mode = 'dev', root = LAB_ROOT } = {}) {
  if (process.env.E2E_LAB_URL) {
    const baseUrl = process.env.E2E_LAB_URL.replace(/\/+$/, '');
    return { baseUrl, port: null, external: true, getLogs: () => '', stop: async () => {} };
  }

  if (mode === 'preview') {
    execFileSync('npm', ['run', 'build'], { cwd: root, stdio: 'pipe', timeout: 120000 });
  }

  const port = await getFreePort();
  const cmdArgs = mode === 'preview'
    ? ['vite', 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1']
    : ['vite', '--port', String(port), '--strictPort', '--host', '127.0.0.1'];

  const logs = [];
  const child = spawn('npx', cmdArgs, {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, FORCE_COLOR: '0' },
  });
  child.stdout?.on('data', (d) => logs.push(String(d)));
  child.stderr?.on('data', (d) => logs.push(String(d)));

  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await waitForHttpReady(`${baseUrl}/`, { timeoutMs: 25000, child, logs });
  } catch (err) {
    await killChild(child);
    throw err;
  }

  return {
    baseUrl,
    port,
    external: false,
    getLogs: () => logs.join(''),
    stop: () => killChild(child),
  };
}

export async function startArchServer({ dir = '.', root = ARCH_ROOT, readyPath = '/landscape/' } = {}) {
  const externalUrl = process.env.E2E_BASE_URL || process.env.E2E_ARCH_URL;
  if (externalUrl) {
    const baseUrl = externalUrl.replace(/\/+$/, '');
    return { baseUrl, port: null, external: true, getLogs: () => '', stop: async () => {} };
  }

  const port = await getFreePort();
  const persistDir = `/tmp/assembl-e2e-wrangler-${process.pid}-${port}`;
  mkdirSync(persistDir, { recursive: true });

  const logs = [];
  const child = spawn(
    'npx',
    [
      'wrangler',
      'pages',
      'dev',
      dir,
      '--ip',
      '127.0.0.1',
      '--port',
      String(port),
      '--compatibility-date=2026-07-21',
      '--persist-to',
      persistDir,
      '--show-interactive-dev-session=false',
      '--log-level',
      'warn',
    ],
    {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, WRANGLER_SEND_METRICS: 'false', FORCE_COLOR: '0' },
    }
  );
  child.stdout?.on('data', (d) => logs.push(String(d)));
  child.stderr?.on('data', (d) => logs.push(String(d)));

  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await waitForHttpReady(`${baseUrl}${readyPath}`, { timeoutMs: 30000, child, logs });
  } catch (err) {
    await killChild(child);
    rmSync(persistDir, { recursive: true, force: true });
    throw err;
  }

  return {
    baseUrl,
    port,
    persistDir,
    external: false,
    getLogs: () => logs.join(''),
    stop: async () => {
      await killChild(child);
      rmSync(persistDir, { recursive: true, force: true });
    },
  };
}
