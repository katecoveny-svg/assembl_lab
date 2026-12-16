// The inlet's open water: a real planar mirror of the world (the house, the pōhutukawa, the banks and the sky, rippled by
// the swell), Fresnel-weighted like real water, over clear shallows that show the rock and sand below with sunlit
// caustics, deepening to dark green-blue in the channel. Phones (low) keep the analytic sky reflection, no mirror pass.

import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
const {
  uniform, float, vec2, vec3, positionWorld, cameraPosition, mix, max, clamp, smoothstep, exp, pow, length, normalize,
  dot, reflect, abs, refract, time, texture, screenUV, reflector,
} = THREE.TSL;

// Real water: Schlick with F0 = 0.02 (n = 1.33)
const fresnel = (ndv) => float(0.02).add(float(0.98).mul(pow(float(1.0).sub(ndv), 5.0)));

// A periodic 2.7 m bed of shingle in linear light. Bake the caustic
// network into the spare channel once, instead of evaluating two
// 3D Worley fields per fragment. Wrapped edges keep the mip chain seamless.
function shingle(){
  let seed=42996;
  const rng=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296};
  const size=256,bytes=new Uint8Array(size*size*4)
  for(let i=0;i<bytes.length;i+=4){
    const v=28+36*rng()
    bytes[i]=v;bytes[i+1]=v*.91;bytes[i+2]=v*.71;bytes[i+3]=255
  }
  for(let i=0;i<2600;i++){
    const cx=rng()*size,cz=rng()*size
    const r=1.3+Math.pow(i/2600,3)*(3+8*rng()),h=r*(.44+.51*rng())
    const a=rng()*Math.PI,c=Math.cos(a),s=Math.sin(a)
    const warm=rng(),tone=18+Math.pow(rng(),1.6)*114,cut=rng()*.58
    for(let z=Math.floor(cz-r-1);z<=cz+r+1;z++)for(let x=Math.floor(cx-r-1);x<=cx+r+1;x++){
      const dx=x-cx,dz=z-cz,u=(dx*c+dz*s)/r,v=(dz*c-dx*s)/h
      const l=u*u+v*v+cut*u*v*(u-v)*.46
      const j=4*((x&255)+size*(z&255))
      if(l>1.31)continue
      if(l>1){for(let k=0;k<3;k++)bytes[j+k]*=.71+.91*(l-1);continue}
      const lift=.39+.5*Math.sqrt(1-l)+.32*dz/r+.22*rng()
      const g=tone*lift
      bytes[j]=g*(.86+.3*warm);bytes[j+1]=g;bytes[j+2]=g*(.94-.37*warm)
    }
  }

  const sites=Float32Array.from({length:8*8*2},()=>.1+.8*rng());
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const u=x/32,v=z/32;
    let a=4,b=4;
    for(let j=(z>>5)-1;j<=(z>>5)+1;j++)for(let i=(x>>5)-1;i<=(x>>5)+1;i++){
      const k=2*((i&7)+8*(j&7));
      const dx=u-i-sites[k],dz=v-j-sites[k+1],dist=dx*dx+dz*dz;
      if(dist<a){b=a;a=dist;}else if(dist<b)b=dist;
    }
    const gap=(Math.sqrt(b)-Math.sqrt(a))*11;
    bytes[(x+size*z)*4+3]=255/(1+gap*gap);
  }
  const tile=new THREE.DataTexture(bytes,size,size);
  tile.wrapS=tile.wrapT=THREE.RepeatWrapping;
  tile.generateMipmaps=true;
  tile.minFilter=THREE.LinearMipmapLinearFilter;
  tile.magFilter=THREE.LinearFilter;
  tile.needsUpdate=true;
  return tile;
}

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

  const gravel=shingle();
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
    const focus = mix(float(534.), float(126.), farWater);
    const spec = pow(nh, focus).mul(mix(float(1.72), float(.83), farWater))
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

    // Snell's law for the first intersection with a locally level bed.
    // Displace the light patterns in opposing directions around that
    // point. Both are modulated by stone albedo so they cannot glow white.
    const rayDown=refract(V.negate(),N,1/1.333);
    const bedUV=p.xz.add(rayDown.xz.mul(d.div(max(.5,rayDown.y.negate())))).mul(.369);
    const stone=texture(gravel,bedUV);
    const flow=bedUV.add(nm.xy.mul(.053));
    const ca=texture(gravel,flow.add(vec2(.019,-.013).mul(time))).a;
    const cb=texture(gravel,flow.yx.mul(1.36).add(vec2(.017,.026).mul(time))).a;
    const rays=ca.add(cb).mul(.35).add(ca.mul(cb).mul(.66));
    const lit=ru.day.mul(smoothstep(.02,.22,d)).mul(float(1).sub(smoothstep(8,32,dist)));
    const sand=stone.rgb.mul(vec3(.85,.96,.81)).mul(ru.day.mul(.84).add(.16))
      .mul(rays.mul(lit).add(.84));
    const bed=mix(deepCol,sand,transmission);
    // Continue to see underwater geometry through the gravel tint.
    const cover=float(1).sub(smoothstep(.45,2.75,d)).mul(.78);
    const aBody = clamp(mix(float(0.16), float(0.95), smoothstep(0.05, 2.4, d)), 0.12, 0.96);
    const layer=mix(aBody,float(1),cover);
    const floorLight=body.mul(aBody).mul(float(1).sub(cover)).add(bed.mul(cover));
    // mirror weight: physical Fresnel, a touch lifted so even the near water carries the scene
    const fR = clamp(F.mul(1.05).add(0.03), 0.03, 0.97);
    // lap line where the water meets rock and sand
    const foamN=ca.mul(.21).add(cb.mul(.15)).add(nm.y.mul(.91)).add(.25);
    const foam = float(1).sub(smoothstep(0.02, 0.24, d)).mul(smoothstep(0.35, 0.75, foamN)).mul(0.21).mul(ru.day.mul(0.75).add(0.25));
    // premultiplied pieces: what the water itself adds, and how much of the bed shows through
    const a = float(1.0).sub(float(1.0).sub(layer).mul(float(1.0).sub(fR)));
    let rgb = floorLight.mul(float(1.0).sub(fR)).add(mirror.mul(fR)).add(ru.sunCol.mul(spec));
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
  mat.addEventListener("dispose", () => gravel.dispose());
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
