import { defineConfig } from 'vite';
import path from 'node:path';
const nm = path.resolve('node_modules');
export default defineConfig({
  base: './',
  resolve: {
    alias: [
      { find: /^three$/, replacement: nm + '/three/build/three.module.js' },
      { find: /^three\/(.*)$/, replacement: nm + '/three/$1' },
      { find: '@manu', replacement: '/home/claude/assembl_lab/manu/src/src' },
      { find: '@plant', replacement: '/home/claude/assembl_lab/nz-planting-studio/studio-src/src' },
    ],
    dedupe: ['three'],
  },
  server: { fs: { allow: ['/home/claude'] } },
  build: { outDir: '/home/claude/wt-world3/world/coast', emptyOutDir: true, target: 'es2020', chunkSizeWarningLimit: 2000, assetsInlineLimit: 0 },
});
