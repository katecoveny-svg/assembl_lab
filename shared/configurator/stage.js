// assembl configurator kit: stage.
// One object, centre stage, on a calm warm-ivory ground. A studio softbox environment lights it, a soft contact
// shadow sits it on the ground, and the camera orbits gently within limits. The canvas is transparent: the page's
// own background (a CSS gradient) is the sky, so day and dusk are a CSS change plus a light change.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HorizontalBlurShader } from 'three/addons/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/addons/shaders/VerticalBlurShader.js';

export const reducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A softbox studio as an environment map: a warm room with one big overhead box, a long strip at the front-left,
 * a rim at the back-right and a bright floor bounce. `tint` warms or cools the boxes; `level` dims the lot.
 */
export function softboxEnvironment(renderer, { tint = '#fff6ec', room = '#d9d0c8', floor = '#efe7df', level = 1 } = {}) {
  const env = new THREE.Scene();
  const roomMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(room).multiplyScalar(0.55 * level), side: THREE.BackSide });
  env.add(new THREE.Mesh(new THREE.BoxGeometry(30, 16, 30), roomMat));
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color(floor).multiplyScalar(0.8 * level) }));
  floorMesh.rotation.x = -Math.PI / 2; floorMesh.position.y = -7.9; env.add(floorMesh);
  const box = (w, h, intensity, pos, look) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(intensity * level), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); env.add(m);
  };
  box(10, 7, 5.5, [0, 7.8, 1], [0, 0, 0]);       // overhead key
  box(3, 11, 3.2, [-13, 2, 6], [0, 0, 0]);       // front-left strip
  box(2.4, 9, 2.4, [12, 3, -9], [0, 0, 0]);      // back-right rim
  box(14, 2, 1.4, [0, -2, 14.5], [0, 0, 0]);     // low front bounce
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(env, 0.035).texture;
  pmrem.dispose();
  env.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return tex;
}

/**
 * A contact shadow: the scene seen from below by an orthographic camera, darker where things are near the ground,
 * blurred twice and laid on the ground as a texture. It is rendered only when update() is called (after the model
 * changes), so it costs nothing per frame.
 */
export function contactShadow(stage, { size = 16, height = 1.2, resolution = 512, blur = 2.6, darkness = 1.3, opacity = 0.55, y = 0 } = {}) {
  const { renderer, scene } = stage;
  const group = new THREE.Group(); group.position.y = y;
  const rt = new THREE.WebGLRenderTarget(resolution, resolution); rt.texture.generateMipmaps = false;
  const rtBlur = new THREE.WebGLRenderTarget(resolution, resolution); rtBlur.texture.generateMipmaps = false;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: rt.texture, opacity, transparent: true, depthWrite: false }));
  plane.scale.y = -1; plane.renderOrder = -1; plane.userData.cfgHelper = true;
  group.add(plane);
  const cam = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0, height);
  cam.rotation.x = Math.PI / 2; group.add(cam);
  const depthMat = new THREE.MeshDepthMaterial();
  depthMat.userData.darkness = { value: darkness };
  depthMat.onBeforeCompile = (s) => {
    s.uniforms.darkness = depthMat.userData.darkness;
    s.fragmentShader = 'uniform float darkness;\n' + s.fragmentShader.replace(
      'gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );',
      'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );');
  };
  depthMat.depthTest = depthMat.depthWrite = false;
  const hBlur = new THREE.ShaderMaterial(HorizontalBlurShader); hBlur.depthTest = false;
  const vBlur = new THREE.ShaderMaterial(VerticalBlurShader); vBlur.depthTest = false;
  const blurPlane = new THREE.Mesh(plane.geometry); blurPlane.visible = false; group.add(blurPlane);
  const blurPass = (amount) => {
    blurPlane.visible = true;
    blurPlane.material = hBlur; hBlur.uniforms.tDiffuse.value = rt.texture; hBlur.uniforms.h.value = amount / 256;
    renderer.setRenderTarget(rtBlur); renderer.render(blurPlane, cam);
    blurPlane.material = vBlur; vBlur.uniforms.tDiffuse.value = rtBlur.texture; vBlur.uniforms.v.value = amount / 256;
    renderer.setRenderTarget(rt); renderer.render(blurPlane, cam);
    blurPlane.visible = false;
  };
  scene.add(group);
  return {
    group, plane,
    update() {
      const hidden = [];
      scene.traverse((o) => { if ((o.userData.cfgHelper || o.userData.noContactShadow) && o.visible) { o.visible = false; hidden.push(o); } });
      const bg = scene.background, ov = scene.overrideMaterial, clear = renderer.getClearAlpha();
      scene.background = null; scene.overrideMaterial = depthMat; renderer.setClearAlpha(0);
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
      scene.overrideMaterial = ov;
      blurPass(blur); blurPass(blur * 0.4);
      renderer.setRenderTarget(null);
      scene.background = bg; renderer.setClearAlpha(clear);
      hidden.forEach((o) => (o.visible = true));
    },
    set opacity(v) { plane.material.opacity = v; },
  };
}

/**
 * createStage(host, { fov, insets() }) -> stage
 * stage = { renderer, scene, camera, controls, sun, ground, reduced, onFrame(fn), setRender(fn), resize(), snapshot(name, bg) }
 * insets() returns { left, right, top, bottom } in CSS pixels: the parts of the stage covered by panels. The camera's
 * centre is moved into the free part (setViewOffset), so the object is never under a panel.
 */
export function createStage(host, { fov = 30, insets = () => ({ left: 0, right: 0, top: 0, bottom: 0 }), maxPixelRatio = 1.75 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) throw new Error('WebGL 2 is needed for this configurator.');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 200);
  camera.position.set(8, 6, 10);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minPolarAngle = 0.12; controls.maxPolarAngle = Math.PI * 0.47;
  controls.minDistance = 2.5; controls.maxDistance = 40;
  controls.enablePan = false;
  controls.zoomSpeed = 0.7; controls.rotateSpeed = 0.6;

  const sun = new THREE.DirectionalLight(0xfff3e4, 2.4);
  sun.position.set(-6, 11, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
  const sc = sun.shadow.camera; sc.left = -10; sc.right = 10; sc.top = 10; sc.bottom = -10; sc.near = 0.5; sc.far = 40;
  scene.add(sun, sun.target);

  // the ground only shows shadows; its colour is the page behind the canvas
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.16, color: 0x3a2433 }));
  ground.receiveShadow = true; ground.userData.cfgHelper = true;
  scene.add(ground);

  const frameFns = new Set();
  let renderFn = () => renderer.render(scene, camera);
  let raf = 0, last = performance.now(), running = true;
  const stage = {
    renderer, scene, camera, controls, sun, ground, host,
    get reduced() { return reducedMotion(); },
    onFrame(fn) { frameFns.add(fn); return () => frameFns.delete(fn); },
    setRender(fn) { renderFn = fn; },
    renderNow() { renderFn(); },
    markShadows() { renderer.shadowMap.needsUpdate = true; },
    resize, snapshot,
    size: { w: 1, h: 1 },
  };

  function resize() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    stage.size = { w, h };
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const i = insets();
    // shift the projection centre into the free rectangle: render a larger virtual frame and crop it
    const dx = ((i.left || 0) - (i.right || 0)) / 2, dy = ((i.top || 0) - (i.bottom || 0)) / 2;
    if (dx || dy) camera.setViewOffset(w, h, -dx, -dy, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    for (const fn of resizeFns) fn(w, h);
  }
  const resizeFns = new Set();
  stage.onResize = (fn) => { resizeFns.add(fn); return () => resizeFns.delete(fn); };
  new ResizeObserver(resize).observe(host);

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    controls.update();
    for (const fn of frameFns) fn(dt, now / 1000);
    renderFn();
  }
  document.addEventListener('visibilitychange', () => { running = !document.hidden; last = performance.now(); });

  /** a PNG of the stage over the page's background colour or gradient stops; downloads it and returns the blob */
  async function snapshot(name = 'assembl-configuration.png', background = ['#F9F6F2']) {
    renderFn();
    const src = renderer.domElement;
    const out = document.createElement('canvas'); out.width = src.width; out.height = src.height;
    const g = out.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, out.height);
    background.forEach((c, i) => grad.addColorStop(background.length === 1 ? 0 : i / (background.length - 1), c));
    g.fillStyle = grad; g.fillRect(0, 0, out.width, out.height);
    g.drawImage(src, 0, 0);
    const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return blob;
  }

  resize();
  raf = requestAnimationFrame(loop);
  return stage;
}
