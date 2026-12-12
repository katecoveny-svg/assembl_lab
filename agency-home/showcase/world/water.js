// The inlet's open water: a real planar mirror of the world (the house, the pōhutukawa, the banks and the sky, rippled by
// the swell), Fresnel-weighted like real water, over clear shallows that show the rock and sand below with sunlit
// caustics, deepening to dark green-blue in the channel. Phones (low) keep the analytic sky reflection, no mirror pass.
// The caustics follow the lab pool studio's Worley caustics (nz-planting-studio/studio-src/src/extras/caustics.js).
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
const {
  Fn, If, uniform, float, vec2, vec3, positionWorld, cameraPosition, mix, max, clamp, smoothstep, exp, pow, length, normalize,
  dot, reflect, abs, mx_noise_float, mx_worley_noise_float, time, texture, screenUV, reflector,
} = THREE.TSL;

// Real water: Schlick with F0 = 0.02 (n = 1.33)
const fresnel = (ndv) => float(0.02).add(float(0.98).mul(pow(float(1.0).sub(ndv), 5.0)));

export function makeInletWater({ ru, normTex, depthAt, low = false, wl = 0, mouthZ = 72, uCave = uniform(0), resolutionScale = 0.3 }) {
  const uMirror = uniform(1);   // 0: the mirror pass is skipped and the water shows the sky only (set by mirror.enabled)
  const mirrorState = { enabled: true, renders: 0, skipped: 0 };
  let refl = null;
  if (!low) {
    refl = reflector({ resolutionScale, bounces: false });
    refl.target.rotateX(-Math.PI / 2);
    refl.target.position.y = wl;
    // The mirror draws the world a second time (at 0.3 of the screen's resolution). When frames are already slow (over
    // 22 ms apart) it is redrawn every other frame: the ripples still move every frame (they distort the lookup), only
    // the reflected view lags one frame. Off entirely while the water is out of view (main.js via inlet.update).
    const base = refl.reflector, orig = base.updateBefore.bind(base);
    let last = 0, odd = false;
    base.updateBefore = (frame) => {
      if (!mirrorState.enabled) return;
      const now = performance.now(), slow = now - last > 22; last = now;
      odd = !odd;
      if (slow && odd && base.hasOutput) { mirrorState.skipped++; return; }
      mirrorState.renders++;
      return orig(frame);
    };
  }
  const p = positionWorld;
  // 3-octave scrolling wave normals: broad harbour swell, mid chop and fine capillary ripples
  const n1 = texture(normTex, p.xz.mul(0.075).add(vec2(time.mul(0.011), time.mul(0.007)))).rgb;
  const n2 = texture(normTex, p.xz.mul(0.19).sub(vec2(time.mul(0.014), time.mul(0.019)))).rgb;
  const n3 = texture(normTex, p.xz.mul(0.46).add(vec2(time.mul(-0.022), time.mul(0.016)))).rgb;
  const nm = n1.mul(0.46).add(n2.mul(0.36)).add(n3.mul(0.18)).mul(2.0).sub(1.0);
  const dist = length(cameraPosition.sub(p));
  if (refl) {
    // ripple the mirror: stronger close up, calmer far off (where the ripples are below a pixel), so far shores read crisp
    const k = float(0.028).div(dist.mul(0.06).add(1.0));
    refl.uvNode = screenUV.flipX().add(vec2(nm.x, nm.y).mul(k));
  }

  const causticAt = Fn(([pp, nn, dd, ds]) => {
    const c = float(0).toVar();
    If(dd.greaterThan(0.02).and(dd.lessThan(5.0)).and(ds.lessThan(48.0)), () => {
      const cUv = pp.xz.mul(1.5).add(nn.xy.mul(0.35));
      const ca1 = mx_worley_noise_float(vec3(cUv.x, cUv.y, time.mul(0.34)));
      const ca2 = mx_worley_noise_float(vec3(cUv.x.mul(1.37).add(3.1), cUv.y.mul(1.37).sub(1.7), time.mul(0.43).add(5.0)));
      const net1 = smoothstep(0.3, 0.82, ca1), net2 = smoothstep(0.3, 0.82, ca2);
      const caust = pow(net1.mul(net2), 1.2).mul(2.4).add(net1.add(net2).mul(0.16));
      c.assign(caust.mul(exp(dd.mul(-0.78))).mul(smoothstep(0.02, 0.18, dd)).mul(smoothstep(48.0, 10.0, ds)));
    });
    return c;
  });

  const parts = () => {
    const N = normalize(vec3(nm.x.mul(0.16), 1.0, nm.y.mul(0.16)));
    const V = normalize(cameraPosition.sub(p));
    const ndv = max(dot(N, V), 0.0);
    const F = fresnel(ndv);
    const R = reflect(V.negate(), N);
    const sky = mix(mix(ru.skyH, ru.skyM, clamp(R.y.mul(2.4), 0.0, 1.0)), ru.skyZ, clamp(R.y.sub(0.35).mul(1.5), 0.0, 0.75));
    // phones: no mirror pass; the banks' dark bush and the sky are suggested in the reflection as before
    const bankShadow = smoothstep(4.2, 11.5, abs(p.x)).mul(smoothstep(0.38, 0.02, R.y));
    const bankTint = mix(vec3(0.022, 0.055, 0.032), vec3(0.065, 0.115, 0.058), ru.day);
    const fakeMirror = mix(sky.mul(0.86), bankTint, bankShadow.mul(0.76));
    const mirror = refl ? mix(fakeMirror, refl.rgb, uMirror) : fakeMirror;
    const H = normalize(ru.sunDir.add(V));
    const nh = max(dot(N, H), 0.0);
    const spec = pow(nh, 260.0).mul(3.2).add(pow(nh, 40.0).mul(0.1)).mul(ru.day);

    // body: Beer-Lambert from the bank-shape depth; clear green over the shallows, dark green-blue in the channel
    const d = depthAt(p);
    const shallowCol = mix(vec3(0.02, 0.07, 0.06), vec3(0.09, 0.27, 0.22), ru.day);
    const deepCol = mix(vec3(0.004, 0.018, 0.026), vec3(0.008, 0.05, 0.07), ru.day);
    let body = mix(deepCol, shallowCol, exp(d.mul(-0.75)));
    // sunlit caustics on the shallow bed (two Worley layers, as the pool studio). Worley noise is the costly part of
    // this shader, so it is only evaluated where it can show: over the shallows and within 48 m of the eye.
    const shallowCaust = causticAt(p, nm, d, dist).mul(ru.day);
    // the caustic light lies on the bed, so it shows through the clear water whatever the body's own opacity
    const bedLight = vec3(0.7, 0.95, 0.86).mul(shallowCaust).mul(2.1);

    // how much the water hides the bed: clear over the shallows, opaque in the channel
    const aBody = clamp(mix(float(0.16), float(0.95), smoothstep(0.05, 2.4, d)), 0.12, 0.96);
    // mirror weight: physical Fresnel, a touch lifted so even the near water carries the scene
    const fR = clamp(F.mul(1.05).add(0.03), 0.03, 0.97);
    // lap line where the water meets rock and sand
    const foamN = mx_noise_float(vec3(p.x.mul(2.4), p.z.mul(2.4), time.mul(0.55))).mul(0.5).add(0.5);
    const foam = smoothstep(0.24, 0.02, d).mul(smoothstep(0.35, 0.75, foamN)).mul(0.38).mul(ru.day.mul(0.75).add(0.25));
    // premultiplied pieces: what the water itself adds, and how much of the bed shows through
    const a = float(1.0).sub(float(1.0).sub(aBody).mul(float(1.0).sub(fR)));
    let rgb = body.mul(aBody).add(bedLight.mul(float(1.0).sub(aBody.mul(0.7)))).mul(float(1.0).sub(fR)).add(mirror.mul(fR)).add(ru.sunCol.mul(spec));
    rgb = mix(rgb, vec3(0.82, 0.88, 0.88).mul(a), foam);
    const nearMouth = smoothstep(mouthZ - 16, mouthZ - 1, p.z).mul(uCave).mul(0.7);
    rgb = rgb.mul(float(1.0).sub(nearMouth.mul(0.75)));
    return { rgb, a };
  };

  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true, fog: true });
  const q = parts();
  mat.colorNode = q.rgb.div(max(q.a, 0.001));
  mat.opacityNode = q.a.mul(smoothstep(mouthZ + 12.5, mouthZ - 2.5, p.z));
  const mirror = {
    state: mirrorState,
    set enabled(v) { mirrorState.enabled = !!v; uMirror.value = refl && v ? 1 : 0; },
    get enabled() { return mirrorState.enabled; },
    // The virtual camera draws layer 4 only, and markMirror puts on layer 4 everything that can show in the reflection
    // (every object keeps layer 0, so the main camera, shadows and picking are unchanged). Left out: the cave's black
    // mirror water and the mist (layer 1), the cave behind the eye, the house interior's aquarium and the Franklin model
    // behind glass, and small fittings that are too small to read in the rippled reflection; the mirror pass costs less.
    sync(camera) { if (refl) refl.reflector.getVirtualCamera(camera).layers.set(4); },
    markMirror(scene) {
      if (!refl) return 0;
      const v = new THREE.Vector3();
      let n = 0;
      const walk = (o) => {
        if (o.isLight && o.shadow) { o.shadow.camera.layers.enable(4); }   // keeps the shadow pass on its full set
        const nm = o.name || '';
        if (nm === 'cave' || nm === 'showcase-aquarium' || nm.startsWith('Franklin') || (o.layers.mask & 3) === 2) return;   // whole subtree stays out
        let small = false;
        if (o.isMesh && !o.isInstancedMesh && o.geometry) {
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          o.getWorldScale(v);
          small = o.geometry.boundingSphere.radius * Math.max(v.x, v.y, v.z) < 1.2;
        }
        if (!small && (o.layers.mask & 1)) { if (!(o.layers.mask & 16)) n++; o.layers.enable(4); }
        for (const c of o.children) walk(c);
      };
      walk(scene);
      return n;
    },
  };
  if (!refl) uMirror.value = 0;
  return { mat, refl, mirror };
}
