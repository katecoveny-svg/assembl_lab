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
  const mirrorState = { enabled: true, renders: 0, skipped: 0, n: 0 };
  const berth = uniform(new THREE.Vector4(1000,0,1,0));
  const draft = uniform(new THREE.Vector4(.2,0,0,.94));
  const gelcoat = uniform(new THREE.Color(0x102740));
  let displaced=()=>false;
  let refl = null, refresh = true;
  if (!low) {
    refl = reflector({ resolutionScale, bounces: false });
    refl.target.rotateX(-Math.PI / 2);
    refl.target.position.y = wl;
    // The reflected hull and its waterline must move together. Retain a
    // mirror on alternate frames only while the camera is stationary.
    const base = refl.reflector, orig = base.updateBefore.bind(base);
    const eye = new THREE.Vector3(), angle = new THREE.Quaternion();
    const lens=new THREE.Matrix4();
    displaced=cam=>eye.distanceToSquared(cam.position)>1e-5 ||
      Math.abs(angle.dot(cam.quaternion))<.999999995 || !lens.equals(cam.projectionMatrix);
    base.updateBefore = (frame) => {
      if (!mirrorState.enabled) return;
      const cam=frame.camera;
      if ((mirrorState.n++ & 1) && !refresh && !displaced(cam)) { mirrorState.skipped++; return; }
      eye.copy(cam.position); angle.copy(cam.quaternion);
      lens.copy(cam.projectionMatrix); refresh=false;
      mirrorState.renders++;
      // r180 copies the asymmetric frustum directly, but flips the
      // texture horizontally. With the 6% editorial camera offset this
      // moves the reflection a full 12% away from the hull. Later Three
      // revisions negate this entry on their virtual camera themselves.
      const matrix=cam.projectionMatrix.elements, offset=matrix[8];
      if (THREE.REVISION!=='180' || !offset) return orig(frame);
      try { matrix[8]=-offset; return orig(frame); }
      finally { matrix[8]=offset; }
    };
  }
  const p = positionWorld;
  // 3-octave scrolling wave normals: broad harbour swell, mid chop and fine capillary ripples
  const n1 = texture(normTex, p.xz.mul(0.075).add(vec2(time.mul(0.011), time.mul(0.007)))).rgb;
  const n2 = texture(normTex, p.xz.mul(0.19).sub(vec2(time.mul(0.014), time.mul(0.019)))).rgb;
  const n3 = texture(normTex, p.xz.mul(0.46).add(vec2(time.mul(-0.022), time.mul(0.016)))).rgb;
  const nm = n1.mul(0.46).add(n2.mul(0.36)).add(n3.mul(0.18)).mul(2.0).sub(1.0);
  const dist = length(cameraPosition.sub(p));
  // Half beams at the seven waterline stations of the refitted launch.
  // 'draft' follows its current heave, pitch, roll and uniform scale.
  const keel=q=>{
    const x=dot(q,vec2(berth.z,berth.w.negate())).div(draft.w);
    const z=dot(q,berth.wz).div(draft.w);
    const dz=draft.x.sub(.2).add(z.mul(draft.y)).sub(x.mul(draft.z));
    const beam=float(1.935).add(z.add(9).mul(.07636))
      .sub(max(0,z.add(6.8)).mul(.05636))
      .sub(max(0,z.add(2.6)).mul(.05396))
      .sub(max(0,z.sub(2.2)).mul(.15045))
      .sub(max(0,z.sub(5.6)).mul(.13213))
      .sub(max(0,z.sub(8.2)).mul(.114))
      .add(dz.mul(.39));
    return max(abs(x).sub(beam),abs(z.sub(.235)).sub(9.235)).mul(draft.w);
  };
  const local=p.xz.sub(berth.xy), gap=keel(local);
  const contact=smoothstep(-.042,.6,gap);
  if (refl) {
    // ripple the mirror: stronger close up, calmer far off (where the ripples are below a pixel), so far shores read crisp
    // Calm the reflected normal at the contact edge. A fully displaced
    // reflection cut a travelling strip of sky beneath the stem.
    const k = float(0.026).div(dist.mul(0.06).add(1.0)).mul(contact.mul(.94).add(.06));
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
    let fakeMirror = mix(sky.mul(0.86), bankTint, bankShadow.mul(0.76));
    // Keel shadow stays on the water when the launch rolls. On phones
    // approximate the hull reflection by testing the rippled ray against
    // two sections of its loft instead of rendering a second camera.
    const reflectedPaint=gelcoat.mul(.36).add(vec3(.004,.013,.021)).mul(ru.day.mul(.74).add(.26));
    if (low) {
      const ray = R.xz.div(max(.1,R.y));
      const chine = keel(local.add(ray.mul(.52)));
      const rail = keel(local.add(ray.mul(1.31)));
      const obscured = smoothstep(-.33,.23,chine.min(rail).min(gap));
      fakeMirror = mix(reflectedPaint,fakeMirror,obscured);
    }
    const reflected = refl ? mix(fakeMirror, refl.rgb, uMirror) : fakeMirror;
    const mirror=mix(reflectedPaint,reflected,smoothstep(-.08,.155,gap));
    const H = normalize(ru.sunDir.add(V));
    const nh = max(dot(N, H), 0.0);
    // Retain a tight near glint and roll it into a broader distant sheen
    // as the ripples become too fine to resolve at the camera.
    const farWater = smoothstep(12., 43., dist);
    const focus = mix(float(385.), float(126.), farWater);
    const spec = pow(nh, focus).mul(mix(float(3.65), float(1.13), farWater))
      .add(pow(nh, 34.0).mul(.065)).mul(ru.day);

    // body: Beer-Lambert from the bank-shape depth; clear green over the shallows, dark green-blue in the channel
    const d = depthAt(p);
    const shallowCol = mix(vec3(0.02, 0.07, 0.06), vec3(0.09, 0.27, 0.22), ru.day);
    const deepCol = mix(vec3(0.004, 0.018, 0.026), vec3(0.008, 0.05, 0.07), ru.day);
    // The refracted ray travels farther at grazing angles. Red light
    // attenuates more rapidly than the remaining blue-green channels.
    const path = max(0., d).mul(float(1.).add(float(1.).sub(ndv).mul(.43)));
    const transmission = exp(vec3(-1.12,-.68,-.54).mul(path));
    const body = mix(deepCol, shallowCol, transmission);
    // sunlit caustics on the shallow bed (two Worley layers, as the pool studio). Worley noise is the costly part of
    // this shader, so it is only evaluated where it can show: over the shallows and within 48 m of the eye.
    const shallowCaust = causticAt(p, nm, d, dist).mul(ru.day);
    // the caustic light lies on the bed, so it shows through the clear water whatever the body's own opacity
    const bedLight = vec3(0.72, 0.95, 0.89).mul(shallowCaust).mul(1.78);

    // how much the water hides the bed: clear over the shallows, opaque in the channel
    const aBody = clamp(mix(float(0.16), float(0.95), smoothstep(0.05, 2.4, d)), 0.12, 0.96);
    // mirror weight: physical Fresnel, a touch lifted so even the near water carries the scene
    const fR = clamp(F.mul(1.05).add(0.03), 0.03, 0.97);
    // lap line where the water meets rock and sand
    const foamN = mx_noise_float(vec3(p.x.mul(2.4), p.z.mul(2.4), time.mul(0.55))).mul(0.5).add(0.5);
    const foam = float(1).sub(smoothstep(0.02, 0.24, d)).mul(smoothstep(0.35, 0.75, foamN)).mul(0.38).mul(ru.day.mul(0.75).add(0.25));
    // premultiplied pieces: what the water itself adds, and how much of the bed shows through
    const a = float(1.0).sub(float(1.0).sub(aBody).mul(float(1.0).sub(fR)));
    let rgb = body.mul(aBody).add(bedLight.mul(float(1.0).sub(aBody.mul(0.7)))).mul(float(1.0).sub(fR)).add(mirror.mul(fR)).add(ru.sunCol.mul(spec));
    rgb = mix(rgb, vec3(0.82, 0.88, 0.88).mul(a), foam);
    rgb = rgb.mul(contact.mul(.47).add(.53));
    const wash=float(1).sub(smoothstep(.008,.095,abs(gap.sub(.026))));
    rgb=rgb.add(vec3(.058,.104,.117).mul(wash).mul(foamN).mul(ru.day));
    // The water under and just outside the cave mouth lies in the cliff's shade. This used to be switched by the scroll
    // (uCave: full while the eye was in the cave, fading to none over p 0.125 to 0.155), so the whole foreground changed
    // colour as the punt left the cave. It is now a fixed gradient on the water itself: the eye glides out of the shade.
    const nearMouth = smoothstep(mouthZ - 16, mouthZ - 1, p.z).mul(0.7);
    rgb = rgb.mul(float(1.0).sub(nearMouth.mul(0.75)));
    return { rgb, a };
  };

  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true, fog: true });
  const q = parts();
  mat.colorNode = q.rgb.div(max(q.a, 0.001));
  mat.opacityNode = q.a.mul(smoothstep(mouthZ + 12.5, mouthZ - 2.5, p.z));
  const seen = new WeakSet();   // instanced meshes known to stand tall enough for the mirror (markMirror)
  const mirror = {
    state: mirrorState,
    dock(boat) {
      const {x,z} = boat.position, {y} = boat.rotation;
      if (z!==berth.value.y) refresh=true;
      berth.value.set(x,z,Math.cos(y),Math.sin(y));
      if (boat.userData.draft) draft.value=boat.userData.draft;
      if (boat.userData.gelcoat) gelcoat.value=boat.userData.gelcoat;
    },
    // enabled: whether the mirror pass is drawn this frame. mix: how much of the real mirror the water shows (0 = the
    // analytic sky and bank tint only). They are separate so that a frame without the pass keeps the last reflection
    // instead of flicking to the analytic one.
    set enabled(v) {
      if (!v) refresh=true;
      mirrorState.enabled = !!refl && !!v;
    },
    get enabled() { return mirrorState.enabled; },
    set mix(k) { uMirror.value = refl ? Math.min(1, Math.max(0, k)) : 0; },
    get mix() { return uMirror.value; },
    // true when the next frame will redraw the mirror (main.js keeps the shadow map's redraw off those frames)
    get due() { return mirrorState.enabled && (refresh || !(mirrorState.n & 1)); },
    // The virtual camera draws layer 4 only, and markMirror puts on layer 4 everything that can show in the reflection
    // (every object keeps layer 0, so the main camera, shadows and picking are unchanged). Left out: the cave's black
    // mirror water and the mist (layer 1), the cave behind the eye, the house interior's aquarium and the Franklin model
    // behind glass, and small fittings that are too small to read in the rippled reflection; the mirror pass costs less.
    sync(camera) {
      if (!refl) return;
      if (displaced(camera)) refresh=true;
      refl.reflector.getVirtualCamera(camera).layers.set(4);
    },
    // [S1] Fewer things in the mirror. Only what can read in a rippled reflection at 0.3 resolution is drawn: the ground,
    // banks, rock and headlands, plants that stand at least 1.1 m tall, and single pieces at least 2 m across (roof,
    // walls, decks). Left out as before: the cave, the aquarium, the Franklin model, layer-1 things; and now also low
    // groundcover and flowers (their reflection is a few pixels at the water's edge) and the house's small fittings.
    // skip: objects whose whole subtree can never show in the inlet (the harbour beyond the house)
    markMirror(scene, skip = null) {
      if (!refl) return 0;
      const v = new THREE.Vector3(), m4 = new THREE.Matrix4();
      let n = 0;
      const tall = (o, min) => {
        if (seen.has(o)) return true;
        const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
        let sy = 0; const step = Math.max(1, Math.floor(o.count / 8));
        for (let i = 0; i < o.count; i += step) { o.getMatrixAt(i, m4); v.setFromMatrixScale(m4); sy = Math.max(sy, v.y, v.x); }
        o.getWorldScale(v);
        const ok = (g.boundingBox.max.y - Math.min(0, g.boundingBox.min.y)) * sy * v.y >= min;
        if (ok) seen.add(o);   // a plant still growing in (scale 0) is looked at again next time
        return ok;
      };
      // a single piece reads in the mirror if it is a surface (roof, wall, pane, deck, ground), not a stick or a fitting:
      // at least 2.5 m long and 1 m across its second side
      const surface = (o) => {
        const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
        o.getWorldScale(v);
        const bb = g.boundingBox, d = [(bb.max.x - bb.min.x) * v.x, (bb.max.y - bb.min.y) * v.y, (bb.max.z - bb.min.z) * v.z].sort((a, b) => a - b);
        return d[2] >= 2.5 && d[1] >= 1.0;
      };
      const walk = (o) => {
        // [S1] the mirror's camera sees layer 4 only, and three lights each pass with the lights its camera can see. With
        // the lights on layer 4 too, the mirror pass is lit like the main pass and shares its programs (stills at p 0.235
        // before and after show no visible difference in the water).
        if (o.isLight) { if (o.layers.mask & 1) o.layers.enable(4); if (o.shadow) o.shadow.camera.layers.enable(4); }   // (the shadow pass keeps its full set)
        const nm = o.name || '';
        if (nm === 'cave' || nm === 'showcase-aquarium' || nm.startsWith('Franklin') || (o.layers.mask & 3) === 2 || (skip && skip.includes(o))) return;   // whole subtree stays out
        let keep = true;
        if (o.isInstancedMesh) keep = o.count > 0 && (/rock|stone|boulder/i.test(nm) || tall(o, /-bloom$/.test(nm) ? 1.8 : 1.1));
        else if (o.isMesh && o.geometry) keep = surface(o);
        else if (o.isSprite || o.isPoints || o.isLine) keep = false;
        if (keep && (o.layers.mask & 1)) { if (!(o.layers.mask & 16)) n++; o.layers.enable(4); }
        for (const c of o.children) walk(c);
      };
      walk(scene);
      return n;
    },
  };
  if (!refl) uMirror.value = 0;
  return { mat, refl, mirror };
}
