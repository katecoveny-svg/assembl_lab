import { createViewer, type AnchorId } from './viewer';

// Harness for the stills (scripts/stills.py): one bird, the three-quarter view, a quiet bird
// looking a little toward the camera, and its anchor points as fractions of the frame.
const q = new URLSearchParams(location.search);
const canvas = document.querySelector<HTMLCanvasElement>('canvas')!;
const ids: AnchorId[] = ['bill', 'eye', 'forehead', 'crown', 'ear', 'throat', 'breast', 'shoulder', 'wing', 'tail', 'feet'];
createViewer(canvas, { bird: q.get('bird')!, flora: q.get('flora') as 'kowhai', perchUrl: q.get('perch')!, still: true, paused: false })
  .then(async (v) => {
    // let it settle into its pose for a moment, then stop it
    await new Promise((r) => setTimeout(r, 2500));
    v.setPaused(true);
    await new Promise((r) => setTimeout(r, 300));
    if (q.has('close')) {
      // harness only: close on the head and breast, for checking the plumage surface
      const h = v.bird.headPosition(v.camera.position.clone());
      v.camera.position.set(h.x + 0.95, h.y + 0.02, h.z + 0.45);
      v.camera.lookAt(h.x, h.y - 0.12, h.z);
      v.camera.updateMatrixWorld();
    }
    if (q.has('bare')) {
      // harness only: the body on its own, no feathers
      v.scene.traverse((o) => {
        if (/^bird\.(contour|flight|fuzz)/.test(o.name)) o.visible = false;
        const m = (o as { material?: { color?: { set(c: number): void } } }).material;
        if (o.name === 'bird.skin') m?.color?.set(0xb9a9a0);
      });
    }
    if (q.has('noperch')) v.scene.children.filter((o) => o !== v.bird.root && !('isLight' in o) && o.name !== 'canvas.seal').forEach((o) => (o.visible = false));
    if (q.has('theta')) {
      // harness only: any angle round the bird (0 = from the front, 90 = its left side)
      const t = (Number(q.get('theta')) * Math.PI) / 180;
      const r = Number(q.get('r') ?? 4.4);
      v.camera.position.set(Math.sin(t) * r, 0.62, Math.cos(t) * r);
      v.camera.lookAt(0, 0.5, 0);
      v.camera.updateMatrixWorld();
    }
    v.render();
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const a = v.anchors(ids).map((p) => ({ id: p.id, x: +(p.x / w).toFixed(4), y: +(p.y / h).toFixed(4), front: p.front }));
    Object.assign(window, { __still: { ready: true, anchors: a } });
  })
  .catch((e) => Object.assign(window, { __still: { ready: true, error: String(e) } }));
