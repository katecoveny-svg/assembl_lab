import { defineConfig } from 'vite';
import path from 'node:path';
const nm = path.resolve('node_modules');
export default defineConfig({
  root: 'src',
  base: './',
  resolve: { alias: [
    { find: /^three$/, replacement: nm + '/three/build/three.module.js' },
    { find: /^three\/(.*)$/, replacement: nm + '/three/$1' } ], dedupe: ['three'] },
  build: { outDir: '/home/claude/wt-glow/nz-planting-studio', emptyOutDir: false, assetsDir: 'waitomo-glow', target: 'es2020',
    rollupOptions: { input: path.resolve('src/waitomo-glowworm-caves.html') } },
});
