import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ARCH_ROOT, LAB_ROOT, startArchServer } from './lib/servers.mjs';

let server;

function walkFiles(dir, { excludeDirs = new Set(), extRe = /\.(js|mjs|ts|tsx|html|css|json)$/i } = {}) {
  const out = [];
  if (!existsSync(dir)) return out;
  const visit = (cur) => {
    for (const ent of readdirSync(cur, { withFileTypes: true })) {
      if (ent.name === 'node_modules' || ent.name === '.git' || ent.name === 'dist' || excludeDirs.has(ent.name)) continue;
      const full = join(cur, ent.name);
      if (ent.isDirectory()) visit(full);
      else if (extRe.test(ent.name)) out.push(full);
    }
  };
  visit(dir);
  return out;
}

function scanRegex(files, re) {
  const hits = [];
  for (const f of files) {
    const content = readFileSync(f, 'utf8');
    const lines = content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      if (re.test(line)) {
        hits.push(`${f}:${idx + 1}: ${line.trim().slice(0, 120)}`);
      }
    });
  }
  return hits;
}

describe('Tier 1 & Tier 2 — Live APIs & Repo Hygiene (F11–F12)', { timeout: 180000 }, () => {
  before(async () => {
    server = await startArchServer({ dir: '.' });
  });

  after(async () => {
    await server?.stop();
  });

  // ── F11: Live API Contracts ──────────────────────────────────────────────────
  describe('F11: Live API Contracts (/api/linz, /api/garden-site, /api/live)', () => {
    it('T1-F11-01 GET /api/linz layer=50772 returns GeoJSON FeatureCollection', async () => {
      const res = await fetch(`${server.baseUrl}/api/linz?layer=50772&bbox=174.74,-36.86,174.75,-36.85`);
      assert.equal(res.status, 200);
      assert.match(res.headers.get('content-type') || '', /application\/json/i);
      const data = await res.json();
      assert.equal(data.type, 'FeatureCollection');
      assert.ok(Array.isArray(data.features));
    });

    it('T1-F11-02 GET /api/linz layer=101290 returns GeoJSON FeatureCollection', async () => {
      const res = await fetch(`${server.baseUrl}/api/linz?layer=101290&bbox=174.74,-36.86,174.75,-36.85`);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.type, 'FeatureCollection');
      assert.ok(Array.isArray(data.features));
      if (data.layer != null) assert.equal(String(data.layer), '101290');
    });

    it('T1-F11-03 POST /api/garden-site resolves address & parcel context without leaking secrets', async () => {
      const rAddr = await fetch(`${server.baseUrl}/api/garden-site`, {
        method: 'POST',
        headers: { Origin: server.baseUrl, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: '14 Ponsonby Road, Ponsonby' }),
      });
      assert.ok([200, 502].includes(rAddr.status), `Unexpected status ${rAddr.status}`);
      const tAddr = await rAddr.text();
      assert.doesNotMatch(tAddr, /LINZ_API_KEY|Bearer\s+[A-Za-z0-9._-]+/i);
      if (rAddr.status === 200) {
        const j = JSON.parse(tAddr);
        assert.ok(Array.isArray(j.matches));
      }

      const rCtx = await fetch(`${server.baseUrl}/api/garden-site`, {
        method: 'POST',
        headers: { Origin: server.baseUrl, 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: -36.854, lon: 174.748, mode: 'context' }),
      });
      assert.equal(rCtx.status, 200);
      const jCtx = await rCtx.json();
      assert.equal(jCtx.crs, 'EPSG:2193');
    });

    it('T1-F11-04 GET /api/live/?feeds=weather&place=auckland returns valid envelope', async () => {
      const res = await fetch(`${server.baseUrl}/api/live/?feeds=weather&place=auckland`);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.ok(data.feeds && data.feeds.weather);
      const w = data.feeds.weather;
      if (!w.error) {
        assert.equal(typeof w.values?.tempC, 'number');
      } else {
        assert.match(res.headers.get('cache-control') || '', /no-store/i);
      }
    });

    it('T1-F11-05 GET /api/live/?feeds=address,site,footprint returns structured feed metadata', async () => {
      const res = await fetch(
        `${server.baseUrl}/api/live/?feeds=address,site,footprint&q=${encodeURIComponent('14 Ponsonby Road')}&lat=-36.854&lon=174.748`
      );
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.ok(data.feeds);
      for (const k of ['address', 'site', 'footprint']) {
        assert.ok(data.feeds[k], `Missing feed ${k}`);
      }
    });

    it('T2-F11-01 /api/linz rejects missing layer, unknown layer, and malformed/inverted bbox with 400', async () => {
      const badUrls = [
        `${server.baseUrl}/api/linz?bbox=174.74,-36.86,174.75,-36.85`,
        `${server.baseUrl}/api/linz?layer=99999&bbox=174.74,-36.86,174.75,-36.85`,
        `${server.baseUrl}/api/linz?layer=50772&bbox=abc`,
        `${server.baseUrl}/api/linz?layer=50772&bbox=175,-36,174,-37`,
      ];
      for (const u of badUrls) {
        const res = await fetch(u);
        assert.equal(res.status, 400, `Expected 400 for ${u}, got ${res.status}`);
        const j = await res.json();
        assert.ok(j.error);
      }
    });

    it('T2-F11-02 /api/garden-site enforces method (405), Origin (403), Content-Type (415), and body size (413)', async () => {
      const rGet = await fetch(`${server.baseUrl}/api/garden-site`, { method: 'GET' });
      assert.equal(rGet.status, 405);

      const rOrigin = await fetch(`${server.baseUrl}/api/garden-site`, {
        method: 'POST',
        headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: -36.85, lon: 174.75 }),
      });
      assert.equal(rOrigin.status, 403);

      const rCt = await fetch(`${server.baseUrl}/api/garden-site`, {
        method: 'POST',
        headers: { Origin: server.baseUrl, 'Content-Type': 'text/plain' },
        body: '{"lat":-36.85,"lon":174.75}',
      });
      assert.equal(rCt.status, 415);

      const rBig = await fetch(`${server.baseUrl}/api/garden-site`, {
        method: 'POST',
        headers: { Origin: server.baseUrl, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: 'a'.repeat(1100) }),
      });
      assert.equal(rBig.status, 413);
    });

    it('T2-F11-03 /api/garden-site rejects out-of-NZ coordinates with 400', async () => {
      const res = await fetch(`${server.baseUrl}/api/garden-site`, {
        method: 'POST',
        headers: { Origin: server.baseUrl, 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: 51.5, lon: -0.1 }),
      });
      assert.equal(res.status, 400);
      const j = await res.json();
      assert.ok(j.error);
    });

    it('T2-F11-04 /api/live rejects POST (405) and isolates invalid sibling feeds', async () => {
      const rPost = await fetch(`${server.baseUrl}/api/live/`, { method: 'POST' });
      assert.equal(rPost.status, 405);

      const rMix = await fetch(`${server.baseUrl}/api/live/?feeds=weather,nonexistent_feed&place=auckland`);
      assert.equal(rMix.status, 200);
      const j = await rMix.json();
      assert.ok(j.feeds.weather);
    });

    it('T2-F11-05 OPTIONS /api/linz returns 204 CORS preflight headers', async () => {
      const res = await fetch(`${server.baseUrl}/api/linz`, { method: 'OPTIONS' });
      assert.equal(res.status, 204);
      assert.equal(res.headers.get('access-control-allow-origin'), '*');
    });
  });

  // ── F12: Repo Hygiene & cf-build.mjs Isolation ───────────────────────────────
  describe('F12: Repo Hygiene & Build Isolation', () => {
    const BANNED_VIOLET_RE = /#(c7b4f0|d7b3f0|6a50be)\b/i;
    const PRIVATE_CLIENT_STRICT_RE = /\b(Glenbrook Residence|Te Weteriana|weteriana_hub|weteriana_glass|801\s*Paerata|DP\s*566172|Hubert Henderson Place|Studio Pacific)\b|Private\s+working\s+model|Not\s+for\s+publication|confidential\s+to\s+the\s+architect|52-Glenbrook/i;
    const FOUNDER_NOTE_RE = /Kate's/i;

    it('T1-F12-01 Zero banned violet hexes in assembl-lab', () => {
      const files = [join(LAB_ROOT, 'index.html'), ...walkFiles(join(LAB_ROOT, 'src'))];
      const hits = scanRegex(files, BANNED_VIOLET_RE);
      assert.deepEqual(hits, [], `Found banned violet hexes in assembl-lab:\n${hits.join('\n')}`);
    });

    it('T1-F12-02 Zero banned violet hexes in assembl-nz-arch upgraded routes', () => {
      const files = [
        ...walkFiles(join(ARCH_ROOT, 'landscape')),
        ...walkFiles(join(ARCH_ROOT, 'roof-solar')),
        ...walkFiles(join(ARCH_ROOT, 'auckland', 'live'), { excludeDirs: new Set(['data']) }),
        ...walkFiles(join(ARCH_ROOT, 'architecture')),
      ];
      const hits = scanRegex(files, BANNED_VIOLET_RE);
      assert.deepEqual(hits, [], `Found banned violet hexes in assembl-nz-arch:\n${hits.join('\n')}`);
    });

    it('T1-F12-03 Zero private client names in assembl-lab', () => {
      const files = [join(LAB_ROOT, 'index.html'), ...walkFiles(join(LAB_ROOT, 'src'))];
      const hits = [
        ...scanRegex(files, PRIVATE_CLIENT_STRICT_RE),
        ...scanRegex(files, FOUNDER_NOTE_RE),
      ];
      assert.deepEqual(hits, [], `Found private client strings in assembl-lab:\n${hits.join('\n')}`);
    });

    it('T1-F12-04 Zero private client names in assembl-nz-arch public routes & APIs', () => {
      const studioAndApiFiles = [
        ...walkFiles(join(ARCH_ROOT, 'landscape')),
        ...walkFiles(join(ARCH_ROOT, 'roof-solar')),
        ...walkFiles(join(ARCH_ROOT, 'auckland', 'live'), { excludeDirs: new Set(['data']) }),
        ...walkFiles(join(ARCH_ROOT, 'architecture')),
        ...walkFiles(join(ARCH_ROOT, 'functions', 'api')),
        ...walkFiles(join(ARCH_ROOT, 'nz-planting-studio')),
      ];
      const allPublicRouteFiles = [
        join(ARCH_ROOT, 'index.html'),
        ...studioAndApiFiles,
        ...walkFiles(join(ARCH_ROOT, 'plan-studio')),
      ];
      const hits = [
        ...scanRegex(allPublicRouteFiles, PRIVATE_CLIENT_STRICT_RE),
        ...scanRegex(studioAndApiFiles, FOUNDER_NOTE_RE),
      ];
      assert.deepEqual(hits, [], `Found private client strings in assembl-nz-arch:\n${hits.join('\n')}`);
    });

    it('T1-F12-05 vite build + cf-build.mjs succeed cleanly with ZERO tests/ or private models in dist/', () => {
      execFileSync('npm', ['run', 'build'], { cwd: LAB_ROOT, stdio: 'pipe', timeout: 120000 });
      execFileSync('node', ['scripts/cf-build.mjs'], { cwd: ARCH_ROOT, stdio: 'pipe', timeout: 120000 });

      for (const rel of ['landscape/index.html', 'roof-solar/index.html', 'auckland/live/index.html', 'architecture/index.html']) {
        assert.ok(existsSync(join(ARCH_ROOT, 'dist', rel)), `Missing dist/${rel}`);
      }
      assert.equal(existsSync(join(ARCH_ROOT, 'dist', 'tests')), false, 'dist/tests must not exist');
      assert.equal(existsSync(join(ARCH_ROOT, 'dist', 'docs')), false, 'dist/docs must not exist');
      assert.equal(existsSync(join(ARCH_ROOT, 'dist', 'plan-studio', 'twins', 'glenbrook')), false, 'dist/plan-studio/twins/glenbrook must not exist');
      const distFiles = walkFiles(join(ARCH_ROOT, 'dist'), { extRe: /\.(test|spec)\./i });
      assert.deepEqual(distFiles, [], `Found leaked test files in dist/: ${distFiles.join(', ')}`);
    });

    it('T1-F12-06 Zero private client or unpublished model strings in built dist/', () => {
      const distTextFiles = [];
      const distRoot = join(ARCH_ROOT, 'dist');
      const gtfsDir = join(distRoot, 'auckland', 'live', 'data');
      const textExtRe = /\.(js|mjs|ts|tsx|html|css|json|md|txt|svg)$/i;
      const visitDist = (cur) => {
        if (cur === gtfsDir) return;
        for (const ent of readdirSync(cur, { withFileTypes: true })) {
          const full = join(cur, ent.name);
          if (ent.isDirectory()) visitDist(full);
          else if (textExtRe.test(ent.name)) distTextFiles.push(full);
        }
      };
      visitDist(distRoot);
      const hits = scanRegex(distTextFiles, PRIVATE_CLIENT_STRICT_RE);
      assert.deepEqual(hits, [], `Found private client or non-publication strings in dist/:\n${hits.join('\n')}`);
    });

    it('T2-F12-01 Existing Node unit tests pass 100%', () => {
      execFileSync(
        'node',
        ['--test', 'tests/architecture/nz-landscape-painter.test.mjs', 'tests/live/lab-home-tiles.test.mjs', 'tests/live/garden-site.test.mjs'],
        { cwd: ARCH_ROOT, stdio: 'pipe', timeout: 60000 }
      );
    });

    it('T2-F12-02 catalog.mjs and landscape/src/main.mjs showcaseMix species integrity (no lavender/agapanthus/echinacea)', async () => {
      const cat = await import(new URL('../../landscape/catalog.mjs', import.meta.url).href);
      for (const comp of cat.NZ_COMPOSITIONS) {
        for (const entry of comp.mix) {
          assert.ok(cat.SPECIES_BY_ID[entry.id], `Unknown species ${entry.id} in ${comp.id}`);
        }
      }
      const mainSrc = readFileSync(join(ARCH_ROOT, 'landscape', 'src', 'main.mjs'), 'utf8');
      assert.doesNotMatch(mainSrc, /id:\s*['"](lavender|agapanthus|echinacea)['"]/i, 'showcaseMix must not reference exotic species');
    });

    it('T2-F12-03 dist/_redirects, dist/_headers, and dist/404.html exist and are non-empty', () => {
      for (const rel of ['_redirects', '_headers', '404.html']) {
        const p = join(ARCH_ROOT, 'dist', rel);
        assert.ok(existsSync(p), `Missing dist/${rel}`);
        assert.ok(statSync(p).size > 20, `dist/${rel} is unexpectedly empty`);
      }
    });

    it('T2-F12-04 Upgraded route bundles in dist/ are well under Cloudflare 25 MiB limit', () => {
      const limit = 25 * 1024 * 1024;
      for (const rel of ['landscape/assets/landscape-app.js']) {
        const p = join(ARCH_ROOT, 'dist', rel);
        assert.ok(existsSync(p), `Missing dist/${rel}`);
        const size = statSync(p).size;
        assert.ok(size > 1024 && size < limit, `dist/${rel} invalid size ${size}`);
      }
    });

    it('T2-F12-05 Built dist/ route HTMLs have zero broken local script/link asset references', () => {
      const routes = ['landscape', 'roof-solar', 'auckland/live', 'architecture'];
      for (const r of routes) {
        const htmlPath = join(ARCH_ROOT, 'dist', r, 'index.html');
        const html = readFileSync(htmlPath, 'utf8');
        const refs = [...html.matchAll(/(?:src|href)="(\.\/[^"?#]+|\/[^"?#]+\.(?:js|mjs|css))"/g)].map((m) => m[1]);
        for (const ref of refs) {
          const target = ref.startsWith('/') ? join(ARCH_ROOT, 'dist', ref.slice(1)) : join(ARCH_ROOT, 'dist', r, ref);
          assert.ok(existsSync(target), `Broken local asset ref ${ref} in dist/${r}/index.html -> ${target}`);
        }
      }
    });
  });
});
