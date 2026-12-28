import { defineConfig } from 'vite'
export default defineConfig({ root: '.', base: './', logLevel: 'warn', build: { target: 'esnext', outDir: 'dist', emptyOutDir: true, minify: process.env.MIN ? 'esbuild' : false, modulePreload: false, chunkSizeWarningLimit: 4000, lib: { entry: './src/main.js', formats: ['es'], fileName: () => 'rain.js' } } })
