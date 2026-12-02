import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Lab modules that sit beside the built page (nz-planting-studio/*.mjs). They stay as runtime
// imports, resolved relative to the page, so the homepage embed and garden walk keep working.
const LAB_RUNTIME = /^\.\/(coastal-spray|coastal-interior|native-foliage|agency-entry|public-bed)\.mjs(\?.*)?$/;
const labRuntime = {
  name: 'lab-runtime-modules',
  enforce: 'pre',
  resolveId(source) { return LAB_RUNTIME.test(source) ? { id: source, external: true } : null; }
};

export default defineConfig({
  plugins: [labRuntime, viteSingleFile()],
  build: {
    target: 'esnext',
    modulePreload: false,
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 5000,
    outDir: process.env.STUDIO_OUT || 'dist',
    emptyOutDir: true
  }
});
