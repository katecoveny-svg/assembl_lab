// Cloudflare Pages build for www.assembl.co.nz (project connected to this repo).
// Build command: node agency-home/tools/cf-pages-build.mjs   ·   Output directory: agency-home-dist
// Runs the syntax check (a homepage that does not parse is never published), the reference check, builds the reviewed bundle (build-public.mjs + public-files.json), verifies it,
// and leaves only the public files in agency-home-dist. Nothing outside the allowlist is published.
import { execFileSync } from 'node:child_process';
import { rmSync, renameSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../..');
const work = resolve(root, '.agency-home-build'), out = resolve(root, 'agency-home-dist');
for (const d of [work, out]) if (existsSync(d)) rmSync(d, { recursive: true, force: true });
const run = (file, ...args) => execFileSync(process.execPath, [resolve(here, file), ...args], { cwd: root, stdio: 'inherit' });
run('check-syntax.mjs');
run('check-refs.mjs');
// Keep indirect imports of the Lab furniture in the reviewed static bundle.
run('scroll.test.mjs');
run('configurator.test.mjs');
run('build-public.mjs', 'build', work);
run('build-public.mjs', 'verify', work);
renameSync(resolve(work, 'public'), out);
rmSync(work, { recursive: true, force: true });
console.log('Homepage bundle ready in agency-home-dist');

// Keep review checks on the CI runner. The deployed bundle is unchanged.
if (process.env.GITHUB_ACTIONS === 'true') run('cinema.test.mjs', out);
