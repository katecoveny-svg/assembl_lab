// Build from a folder outside the repo that holds node_modules (three 0.187, vite) and a COPY of this folder as `src`
// (a symlink makes vite emit a relative page name and fail):
//   rm -rf src && cp -r <repo>/nz-planting-studio/waitomo-glow-src src && OUT=<repo>/nz-planting-studio npx vite build
// Output: <repo>/nz-planting-studio/waitomo-glowworm-caves.html and waitomo-glow/*-<hash>.{js,jpg,webp}
import { defineConfig } from 'vite';
import path from 'node:path';
const nm = path.resolve('node_modules');
const out = process.env.OUT; if (!out) throw new Error('set OUT=<repo>/nz-planting-studio');
export default defineConfig({
  root: 'src',
  base: './',
  resolve: { alias: [
    { find: /^\.\.\/\.\.\/shared\/(.*)$/, replacement: path.resolve(out, '../shared') + '/$1' },
    { find: /^three$/, replacement: nm + '/three/build/three.module.js' },
    { find: /^three\/(.*)$/, replacement: nm + '/three/$1' } ], dedupe: ['three'] },
  build: { outDir: out, emptyOutDir: false, assetsDir: 'waitomo-glow', target: 'es2020', assetsInlineLimit: 0,
    rollupOptions: { input: path.resolve('src/waitomo-glowworm-caves.html') } },
});
