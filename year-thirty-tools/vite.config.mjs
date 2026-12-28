import { defineConfig } from 'vite'
export default defineConfig({ root: '/home/claude/thirty/app', base: './', logLevel: 'warn', build: { target: 'esnext', outDir: 'dist', emptyOutDir: true, minify: process.env.MIN ? 'esbuild' : false, modulePreload: false, chunkSizeWarningLimit: 4000, lib: { entry: '/home/claude/thirty/app/src/main.js', formats: ['es'], fileName: () => 'year.js' } } })
