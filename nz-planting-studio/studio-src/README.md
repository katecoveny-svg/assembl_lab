# assembl. Studio v6 — Cloudflare Pages Ready (Three.js r187 WebGPU + TSL)

Interactive 3D New Zealand architecture, pool F9 compliance, and planting designer built on **Three.js r187 WebGPU (`three/webgpu`)** and **TSL (`three/tsl`)** with automatic WebGL 2 fallback and live **LINZ Data Service** parcel/building integration.

## Cloudflare Pages Deployment (`assembl_lab`)

Unzip `Assembl-Studio-v6-Cloudflare-Ready.zip` directly into the root of your `assembl_lab` repository:

- `functions/api/linz.js` — Cloudflare Pages Function proxying `/api/linz?layer=50772|101290&bbox=...` using `env.LINZ_API_KEY` (GeoJSON `EPSG:4326`, CORS enabled, 1-hour edge cache).
- `nz-planting-studio/index.html` — Pre-built standalone single-file bundle served immediately at `/nz-planting-studio/` with zero build step.

Set your `LINZ_API_KEY` secret in **Cloudflare Pages → Settings → Environment Variables**. When running locally (e.g., `file://` or `npm run dev` without Cloudflare Pages Functions), the app automatically falls back to the optional LINZ API key input in the UI.

## Local Development (Vite)

```bash
cd nz-planting-studio
npm install
npm run dev
```

Build standalone single-file output:

```bash
npm run build
```
