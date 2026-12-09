// assembl lab home · what LiDAR is, shown at the end of the flight. One laser pulse drops onto the one tree in Auckland
// Domain: a point lights where it meets the crown (the first return) and another where it reaches the ground (the last
// return), and the gap between them is the tree's height. The numbers are LINZ's own at that tree, as baked into
// landing/meta.json (tree.top from the surface model, tree.ground from the bare-ground model, tree.height the gap).
// Then a few short, timed captions on why that matters here, and a "What is LiDAR?" panel with the NASA and LINZ sources.
// Words stay small and few, and can be put away. Framing follows NASA's GEDI explainers (see the panel for links); the
// words and pictures are assembl's own.
import * as THREE from 'three';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (v, a, b) => clamp((v - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);

const V = 18;          // how fast the drawn pulse travels, metres a second (light is about 17 million times faster)
const ABOVE = 22;      // the pulse appears this many metres above the crown (just above the top of the picture)
const CYCLE = 7.5;     // seconds between pulses while the tree is in view
const CAPTION_MS = 6000;

// the "What is LiDAR?" panel: a dialog. Wired as soon as the page runs, whether or not WebGL works; without script the
// link opens it as an in-page target instead (landing.css).
export function wireAbout(stage) {
  const dlg = stage.querySelector('.fl__about');
  if (!dlg) return;
  let opener = null;
  for (const a of stage.querySelectorAll('[data-open-about]')) a.addEventListener('click', (e) => {
    if (typeof dlg.showModal !== 'function') return;
    e.preventDefault(); opener = a; dlg.showModal(); dlg.querySelector('.fl__about-x')?.focus();
  });
  dlg.querySelector('.fl__about-x')?.addEventListener('click', (e) => { e.preventDefault(); dlg.close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { opener?.focus(); if (location.hash === '#lidar-about') history.replaceState(null, '', location.pathname + location.search); });
}

export function createExplainer({ scene, meta, E0, N0, stage, reduced, still, embed, dpr }) {
  const T = meta.tree, pl = meta.places.tree;
  const x = pl.e - E0, z = N0 - pl.n, top = T.top, gnd = T.ground, y1 = top + ABOVE;
  const tTop = (y1 - top) / V, tGnd = (y1 - gnd) / V;
  const shared = { uT: { value: 99 }, uA: { value: 0 }, uDpr: { value: dpr } };

  // the beam: one upright strip turned to face the camera; its shader draws the pulse going down and the echoes coming
  // back up, as a function of the time since the pulse fired
  const bg = new THREE.PlaneGeometry(1, y1 - gnd + 0.6); bg.translate(0, (y1 + gnd) / 2 - 0.3, 0);
  const beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uTop: { value: top }, uGnd: { value: gnd }, uY1: { value: y1 }, uV: { value: V } },
    vertexShader: `varying vec2 vUv; varying float vY; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uT, uA, uTop, uGnd, uY1, uV; varying vec2 vUv; varying float vY;
      float g(float x, float s){ return exp(-x * x / (s * s)); }
      void main(){
        float t = uT, y = vY;
        float tTop = (uY1 - uTop) / uV, tGnd = (uY1 - uGnd) / uV, tBack = tGnd + (uY1 - uGnd) / uV;
        float head = max(uY1 - uV * t, uGnd);
        // the path the pulse has taken: faint above the crown, fainter through it (only part of the light gets through)
        float path = step(head, y) * step(y, uY1) * step(uGnd - 0.2, y) * mix(0.07, 0.13, step(uTop, y));
        path *= 1.0 - 0.6 * smoothstep(tBack, tBack + 1.4, t);
        // the pulse itself: bright until it meets the leaves, dimmer below them
        float pulse = t < tGnd + 0.15 ? g(y - head, 0.8) * mix(0.45, 1.0, step(uTop, head)) : 0.0;
        // the echoes going back up: a strong one off the crown, a weak one off the ground
        float e1 = t > tTop ? g(y - (uTop + uV * (t - tTop)), 0.7) * 0.6 * step(y, uY1) : 0.0;
        float e2 = t > tGnd ? g(y - (uGnd + uV * (t - tGnd)), 0.7) * 0.35 * step(y, uY1) : 0.0;
        float a = (path + pulse * 1.2 + e1 + e2) * uA;
        float across = g(vUv.x - 0.5, 0.16);
        float core = g(vUv.x - 0.5, 0.05);
        vec3 col = mix(vec3(1.0, 0.93, 0.78), vec3(1.0), core);
        gl_FragColor = vec4(col, clamp(a * (across * 0.75 + core * 0.6), 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
  }));
  beam.position.set(x, 0, z); beam.frustumCulled = false; beam.renderOrder = 10; beam.visible = false;

  // the two returns: a lit point at the crown and one at the ground, each with a small ring as it is hit
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute([x, top, z, x, gnd + 0.15, z], 3));
  rg.setAttribute('aK', new THREE.Float32BufferAttribute([0, 1], 1));
  const marks = new THREE.Points(rg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    uniforms: { ...shared, uTTop: { value: tTop }, uTGnd: { value: tGnd }, uSeen: { value: 0 } },
    vertexShader: `attribute float aK; uniform float uT, uA, uTTop, uTGnd, uDpr, uSeen; varying float vK; varying float vOn; varying float vRing;
      void main(){
        vK = aK; float th = aK < 0.5 ? uTTop : uTGnd;
        float since = uT - th;
        vOn = max(step(0.0, since), step(aK + 0.5, uSeen)) * uA;
        vRing = since >= 0.0 ? clamp(since / 0.9, 0.0, 1.0) : 1.0;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
        gl_PointSize = 46.0 * uDpr;
      }`,
    fragmentShader: `varying float vK; varying float vOn; varying float vRing;
      void main(){
        if (vOn < 0.01) discard;
        float r = length(gl_PointCoord - 0.5) * 2.0;           // 0 at the middle, 1 at the sprite's edge
        float dot = 1.0 - smoothstep(0.2, 0.26, r);
        float halo = exp(-r * r * 14.0) * 0.55;
        float rr = mix(0.3, 0.98, vRing), ring = (1.0 - smoothstep(0.0, 0.05, abs(r - rr))) * (1.0 - vRing) * 0.9;
        vec3 c = vK < 0.5 ? vec3(1.0, 0.94, 0.6) : vec3(1.0, 0.98, 0.94);
        vec3 edge = vec3(0.14, 0.05, 0.13);
        float rim = (1.0 - smoothstep(0.26, 0.33, r)) - dot;
        float a = max(max(dot, rim * 0.85), max(halo, ring)) * vOn;
        vec3 col = mix(c, edge, rim * 0.9 * (1.0 - dot));
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`,
  }));
  marks.frustumCulled = false; marks.renderOrder = 11; marks.visible = false;
  scene.add(beam, marks);

  // words beside the picture: three tiny tags placed on the tree each frame (aria-hidden; the caption and panel say it)
  const pin = stage.querySelector('.fl__pin');
  const layer = document.createElement('div'); layer.className = 'fl__xp'; layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = `<svg class="fl__xp-svg"><line class="fl__xp-line"/><line class="fl__xp-tick"/><line class="fl__xp-tick"/></svg>
    <span class="fl__xp-tag fl__xp-tag--top">First return · crown</span>
    <span class="fl__xp-tag fl__xp-tag--gnd">Last return · ground</span>
    <span class="fl__xp-h">${T.height.toFixed(1)} m</span>`;
  if (!embed) pin.appendChild(layer);
  const [ln, tk1, tk2] = layer.querySelectorAll('line');
  const tagTop = layer.querySelector('.fl__xp-tag--top'), tagGnd = layer.querySelector('.fl__xp-tag--gnd'), hLab = layer.querySelector('.fl__xp-h');
  const vA = new THREE.Vector3(), vB = new THREE.Vector3();

  // captions: timed, one at a time, put away with the close button
  const tail = stage.querySelector('.fl__tail');
  const caps = tail ? [...tail.querySelectorAll('.fl__cap')] : [];
  let off = false;
  try { off = sessionStorage.getItem('fl-xp-off') === '1'; } catch {}
  if (off) stage.classList.add('xp-off');
  tail?.querySelector('.fl__x')?.addEventListener('click', () => {
    off = true; stage.classList.add('xp-off'); try { sessionStorage.setItem('fl-xp-off', '1'); } catch {}
    stage.querySelector('.fl__about-chip')?.focus();
  });
  let capOn = -1, capT0 = 0;
  const showCap = (i) => { if (i === capOn) return; capOn = i; caps.forEach((c, k) => c.classList.toggle('is-on', k === i)); tail?.classList.toggle('has-cap', i >= 0); };

  let active = false, t0 = 0, seen = 0;
  return {
    objects: [beam, marks],
    // p: flight progress; time: ms; camera: the frame's camera (view offset applied); W, H: CSS pixels
    update(p, time, camera, W, H) {
      if (embed) return false;
      const want = !off && p >= 0.84;
      if (want && !active) { active = true; t0 = time; seen = 0; capT0 = time; }
      if (!want && active && p < 0.8) { active = false; showCap(-1); }
      const a = off ? 0 : smooth(range(p, 0.84, 0.9));
      if (!active && a <= 0) { beam.visible = marks.visible = false; layer.style.opacity = '0'; return false; }
      // seconds since this pulse fired; held for stills (?pulse=<seconds>), still for less motion
      let t = (time - t0) / 1000;
      if (still !== null) t = still; else if (reduced) t = 99;
      else if (t > CYCLE) { seen = 2; t = t % CYCLE; }
      if (t > tGnd) seen = Math.max(seen, 2); else if (t > tTop) seen = Math.max(seen, 1);
      shared.uT.value = t; shared.uA.value = a; shared.uDpr.value = dpr;
      marks.material.uniforms.uSeen.value = seen;
      beam.visible = marks.visible = a > 0.001;
      // the strip faces the camera, a few pixels wide whatever the distance
      beam.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z);
      const d = camera.position.distanceTo(vA.set(x, (top + gnd) / 2, z));
      beam.scale.x = clamp(d * 0.009, 0.14, 5);
      // the tags, the height and its measuring line
      vA.set(x, top, z).project(camera); vB.set(x, gnd, z).project(camera);
      const ax = (vA.x + 1) / 2 * W, ay = (1 - vA.y) / 2 * H, bx = (vB.x + 1) / 2 * W, by = (1 - vB.y) / 2 * H;
      const len = Math.hypot(bx - ax, by - ay) || 1, nx = (by - ay) / len, ny = -(bx - ax) / len;    // to the right of the line
      const off2 = 30, la = [ax - nx * off2, ay - ny * off2], lb = [bx - nx * off2, by - ny * off2];
      const sTop = seen >= 1 || t > tTop ? 1 : 0, sGnd = seen >= 2 || t > tGnd ? 1 : 0;
      const grow = seen >= 2 ? 1 : smooth(range(t, tGnd + 0.2, tGnd + 0.9));
      ln.setAttribute('x1', la[0]); ln.setAttribute('y1', la[1]); ln.setAttribute('x2', la[0] + (lb[0] - la[0]) * grow); ln.setAttribute('y2', la[1] + (lb[1] - la[1]) * grow);
      for (const [tk, q, on] of [[tk1, la, 1], [tk2, lb, grow >= 1]]) {
        tk.setAttribute('x1', q[0] - nx * 6); tk.setAttribute('y1', q[1] - ny * 6); tk.setAttribute('x2', q[0] + nx * 6); tk.setAttribute('y2', q[1] + ny * 6);
        tk.style.opacity = on ? '1' : '0';
      }
      ln.parentNode.style.opacity = String(sGnd);
      tagTop.style.transform = `translate3d(${Math.round(ax + 16)}px, ${Math.round(ay)}px, 0) translateY(-50%)`; tagTop.style.opacity = String(sTop);
      tagGnd.style.transform = `translate3d(${Math.round(bx + 16)}px, ${Math.round(by)}px, 0) translateY(-50%)`; tagGnd.style.opacity = String(sGnd);
      hLab.style.transform = `translate3d(${Math.round((la[0] + lb[0]) / 2 - 10)}px, ${Math.round((la[1] + lb[1]) / 2)}px, 0) translate(-100%, -50%)`;
      hLab.style.opacity = String(grow >= 1 ? 1 : 0);
      layer.style.opacity = String(a);
      // captions: one every few seconds after the pulse has landed, once through; held at the first for stills
      if (caps.length && tail) {
        if (still !== null || reduced) showCap(0);
        else { const k = Math.floor((time - capT0 - 600) / CAPTION_MS); showCap(k >= 0 && k < caps.length ? k : k < 0 ? -1 : -2); }
      }
      return active && !reduced && still === null;   // true: keep drawing frames while the pulse runs
    },
  };
}
