import * as THREE from 'three/webgpu';
import { App, type Project } from './app';
import { applyPageLook } from './practiceLook';

// Which twin this page shows comes from <body data-project>; each project module is loaded on demand.
const loaders: Record<string, () => Promise<Project>> = {
  '16a': async () => (await import('./project16a')).project16a,
  cafe: async () => (await import('./projectCafe')).projectCafe,
  plan: async () => (await import('./projectPlan')).projectPlan,
};

// the page's own small scripts draw with the same copy of three.js (drop/served-three-adapter.mjs): they take it from here, by name
(window as unknown as { __twinThree?: unknown }).__twinThree = { Group: THREE.Group, BufferGeometry: THREE.BufferGeometry, Float32BufferAttribute: THREE.Float32BufferAttribute, LineSegments: THREE.LineSegments, LineBasicMaterial: THREE.LineBasicMaterial, Sprite: THREE.Sprite, SpriteMaterial: THREE.SpriteMaterial, CanvasTexture: THREE.CanvasTexture, SRGBColorSpace: THREE.SRGBColorSpace };

async function boot() {
  try { applyPageLook(); } catch { /* the default look */ }   // opened from a practice's workspace: its look on the page's chrome
  const key = new URLSearchParams(location.search).get('project') ?? document.body.dataset.project ?? '16a';
  const status = document.getElementById('status')!;
  if (!('gpu' in navigator)) status.textContent = 'No WebGPU in this browser: starting the WebGL 2 fallback…';
  try {
    const project = await loaders[key]();
    const app = new App(project, document.getElementById('c') as HTMLCanvasElement);
    (window as unknown as { __twin?: App }).__twin = app;
    await app.start();
    if(key==='16a') (await import('./garden.js')).mountGarden(app);
  } catch (err) {
    console.error(err);
    status.textContent = `The twin could not start: ${(err as Error).message}`;
  }
}
void boot();
