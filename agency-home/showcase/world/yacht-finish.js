// Chapter 2: the configurator beat. The option lists are copied from the lab's yacht configurator
// (architecture/yacht-configurator.html, its hull gelcoat, boot stripe and teak arrays); that page is one bundled file,
// so its data is copied here rather than imported. They dress the homepage's own Aotearoa 64 (hero/scene.js
// buildLuxuryMotorYacht), whose materials house-kit.js exposes.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
import { mergeGeometries } from '/pavilion/vendor/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '/pavilion/vendor/RoundedBoxGeometry.js';

export const HULLS = [
  { id: 'white', name: 'Whisper White', hex: '#F0EFEA', metallic: 0.25 },
  { id: 'navy', name: 'Waitematā Navy', hex: '#102740', metallic: 0.72 },
  { id: 'champagne', name: 'Metallic Champagne', hex: '#B8A68E', metallic: 0.78 },
  { id: 'charcoal', name: 'Charcoal Slate', hex: '#262B32', metallic: 0.74 },
  { id: 'silver', name: 'Riviera Silver', hex: '#A5B0BA', metallic: 0.85 },
];
export const STRIPES = [
  { id: 'silver', name: 'Silver Mist', hex: '#D2D8DE' },
  { id: 'gold', name: 'Gold Leaf', hex: '#CFA458' },
  { id: 'red', name: 'Signal Red', hex: '#B42E2A' },
  { id: 'teal', name: 'Waitematā Teal', hex: '#247E88' },
  { id: 'obsidian', name: 'Obsidian Black', hex: '#181A1E' },
];
export const TEAKS = [
  { id: 'aged', name: 'Natural Aged', hex: '#B4A18B' },
  { id: 'honey', name: 'Warm Honey', hex: '#C68A4E' },
  { id: 'oiled', name: 'Dark Oiled', hex: '#7D4F2D' },
];
// the order the beat shows them in: each step is a whole configuration (hull, stripe, teak)
export const STEPS = [
  { hull: 0, stripe: 1, teak: 1 },
  { hull: 1, stripe: 0, teak: 0 },
  { hull: 2, stripe: 4, teak: 2 },
  { hull: 3, stripe: 3, teak: 1 },
  { hull: 4, stripe: 2, teak: 0 },
];

const ca = new THREE.Color(), cb = new THREE.Color();
const lerpHex = (out, a, b, t) => out.copy(ca.set(a)).lerp(cb.set(b), t);

// q: 0..1 through the beat. Each step holds, then blends quickly into the next, so every finish is seen whole.
export function finishAt(q) {
  const n = STEPS.length, x = Math.min(n - 1, Math.max(0, q * (n - 1) * 1.08 - 0.04));
  const i = Math.min(n - 2, Math.floor(x)), f = x - i;
  const t = Math.min(1, Math.max(0, (f - 0.62) / 0.3)), e = t * t * (3 - 2 * t);
  return { a: STEPS[i], b: STEPS[i + 1], e, shown: e < 0.5 ? STEPS[i] : STEPS[i + 1] };
}

export function applyFinish(mats, st) {
  if (!mats) return;
  const { a, b, e } = st;
  const ha = HULLS[a.hull], hb = HULLS[b.hull];
  lerpHex(mats.hullNavy.color, ha.hex, hb.hex, e);
  mats.hullNavy.metalness = 0.04 + 0.26 * (ha.metallic + (hb.metallic - ha.metallic) * e);   // gelcoat: mostly paint under the clear coat
  lerpHex(mats.champagneAccent.color, STRIPES[a.stripe].hex, STRIPES[b.stripe].hex, e);
  lerpHex(mats.teakMat.color, TEAKS[a.teak].hex, TEAKS[b.teak].hex, e);
}

export const label = (st) => `Hull gelcoat · ${HULLS[st.shown.hull].name}`;

// The same launch now passes within a few metres of the camera. Use its
// existing loft and fittings, but give the glazing a continuous raked
// screen, and let the hull pick up the changing inlet and sky.
export function refit({root, materials}, u) {
  const boat = root.children[0];
  const { hullNavy, carbonMat } = materials;
  const { Fn, reflect, dot, normalize, cameraPosition, normalWorld, positionWorld,
    mix, smoothstep, vec3, sin, pow, float, abs, max, time } = THREE.TSL;
  // Analytic reflected horizon, without six cube renders or another PMREM.
  const reflection = glass => Fn(() => {
    const V = normalize(cameraPosition.sub(positionWorld)), R = reflect(V.negate(), normalWorld);
    const y = R.y, p = positionWorld;
    const slope = abs(R.x).mul(.115).add(sin(R.z.mul(13)).mul(.022));
    const bank = smoothstep(slope.sub(.014),slope.add(.012),y);
    const sky = mix(u.skyH,u.skyM,smoothstep(0,.55,y));
    const wave = sin(p.x.mul(3).add(p.y.mul(36)).add(p.z.mul(5)).add(time.mul(1.42)))
      .mul(sin(p.z.mul(8).sub(time).add(y.mul(54))));
    const sea = vec3(.045,.15,.205).mul(wave.mul(.17).add(1));
    const land = mix(sea, vec3(.053,.075,.05),smoothstep(-.026,.005,y));
    const env = mix(land,sky,bank);
    const f = pow(float(1).sub(abs(dot(V,normalWorld))), 4);
    const gleam = pow(max(dot(u.sunDir,R),0),125);
    return env.mul(f.mul(.32).add(glass ? .145 : .071))
      .add(u.sunCol.mul(gleam.mul(.68))).mul(u.day);
  })();
  const hull = new THREE.MeshPhysicalNodeMaterial({roughness:.16,clearcoat:1,clearcoatRoughness:.08});
  hull.emissiveNode = reflection(false);
  const glass = new THREE.MeshStandardNodeMaterial({
    color:0x10222a, metalness:.38, roughness:.11, transparent:true, opacity:.86, depthWrite:false, side:THREE.DoubleSide
  });
  glass.forceSinglePass = true;
  glass.emissiveNode = reflection(true);
  // A single wrap, clear of the window frames. The old overlapping
  // greenhouse box and windscreen left a double horizon and open corners.
  const ribbon = [], A = [
    [-1.77,-5.12,-5.09],[-1.8,.84,.47],[-1.785,2.38,1.93],[-1.61,2.59,2.12],
    [0,2.68,2.21],[1.61,2.59,2.12],[1.785,2.38,1.93],[1.8,.84,.47],[1.77,-5.12,-5.09]
  ];
  for (let i=0;i<A.length;i++) {
    const [x,z0,z1] = A[i];
    ribbon.push(x,2.322,z0, x*.99,3.232,z1);
  }
  const screen = new THREE.BufferGeometry();
  screen.setAttribute('position',new THREE.Float32BufferAttribute(ribbon,3));
  const strips=[];
  for(let i=0;i<A.length;i++) {
    const a=i*2,b=(a+2)%(A.length*2);
    strips.push(a,b,b+1,a,b+1,a+1);
  }
  screen.setIndex(strips);
  screen.computeVertexNormals();
  const windowMesh = new THREE.Mesh(screen,glass);
  windowMesh.name = 'raked-saloon';
  for (const o of [...boat.children]) {
    const m=o.material, {x,y,z}=o.position;
    if (m===hullNavy) o.material=hull;
    if (m===materials.glassTinted) {
      if (y>3.5) { o.material=glass; o.scale.z=.076; o.position.y=3.904; }
      else boat.remove(o);
    }
    if (m===carbonMat && y===2.78) {
      o.position.x=Math.sign(x)*1.813;
      if (z>1) { o.position.z=2.16; o.rotation.x=-.46; o.scale.y=1.13; }
    }
    if (m?.emissiveIntensity>1 && y===1.05) o.material=glass;
    if (y===3.19 || y===4.76) boat.remove(o);
  }
  boat.add(windowMesh);
  outfit(boat,materials);
  materials.hullNavy=hull;
  materials.glassTinted=glass;
  let prev=-1;
  return e=>{
    if (e!==prev) applyFinish(materials,{a:STEPS[0],b:STEPS[1],e});
    prev=e;
  };
}

// Group the new edges and fittings by finish rather than drawing every
// stanchion, bolt or tread separately. Everything rides the same waterline.
function outfit(boat,mats) {
  const {hullPearl:cream, carbonMat:carbon, teakMat:teak} = mats;
  const fittings = new Map(), V = (x,y,z)=>new THREE.Vector3(x,y,z);
  const steel = boat.children.find(o=>o.material?.metalness>.9).material;
  const seats = boat.children.filter(o=>o.position.y===3.92);
  const hide = seats[0].material;
  for (const seat of seats) boat.remove(seat);
  const add = (m,g)=>{
    if (!fittings.has(m)) fittings.set(m,[]);
    fittings.get(m).push(g.index?g.toNonIndexed():g);
  };
  const block=(m,x,y,z,w,h,d,r=0,pitch=0)=>{
    const g=r?new RoundedBoxGeometry(w,h,d,2,r):new THREE.BoxGeometry(w,h,d);
    add(m,g.rotateX(pitch).translate(x,y,z));
  };
  const tube=(m,a,b,r)=>{
    const u=V(...a), v=V(...b), axis=v.clone().sub(u);
    const pipe = new THREE.CylinderGeometry(r,r,axis.length(),8);
    pipe.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),axis.normalize()));
    add(m,pipe.translate(...u.lerp(v,.5).toArray()));
  };
  // Both tables used to have just a top. Seat them to the teak deck.
  for (const [x,z,h] of [[0,6.75,2.264],[-.47,-6.5,2.41],[.47,-6.5,2.41]]) {
    tube(steel,[x,1.97,z],[x,h,z],.055);
    block(steel,x,1.991,z,.244,.022,.228,.01);
  }
  // A full-length cockpit guard, bridge supports and a stainless pulpit.
  for (const s of [-1,1]) {
    const points=[[2.16,2.38,2.2],[2.253,2.425,-1.39],[2.24,2.43,-4.2],[2.15,2.44,-6.8],[2.02,2.44,-8.51]];
    for (let i=1;i<points.length;i++) {
      const [x,y,z]=points[i], [a,b,c]=points[i-1];
      tube(steel,[s*a,b,c],[s*x,y,z],.021);
      tube(steel,[s*x,1.915,z],[s*x,y,z],.016);
      block(steel,s*x,1.93,z,.085,.072,.112,.016);
    }
    block(carbon,s*1.79,2.368,-1.43,.068,.055,7.22,.014);
    block(carbon,s*1.79,3.19,-1.57,.074,.065,7.08,.016);
    tube(carbon,[s*1.334,3.652,.07],[s*1.334,4.809,-.493],.047);
    tube(steel,[s*1.355,3.689,-4.22],[s*1.355,4.812,-3.44],.036);
    tube(steel,[s*1.4,4.04,.43],[s*1.4,4.04,-3.36],.019);
    for (const z of [-3.36,-2.125,-.94,.43]) tube(steel,[s*1.4,3.645,z],[s*1.4,4.04,z],.014);
    // Rolled front to the helm seat, with separate supports and arms.
    const x=s*.52;
    tube(steel,[x,3.65,-.75],[x,3.926,-.75],.082);
    block(hide,x,3.93,-.726,.575,.131,.49,.058);
    block(hide,x,4.164,-.981,.575,.52,.154,.068,-.18);
    block(cream,x,4.354,-1.034,.472,.068,.161,.027,-.18);
    for (const side of [-1,1]) {
      block(steel,x+side*.261,4.01,-.752,.029,.163,.041);
      block(hide,x+side*.261,4.103,-.737,.063,.061,.393,.025);
    }
    // The narrow teak side pods and upper rim bring the bridge into scale.
    block(teak,s*1.495,3.552,-1.965,.079,.058,5.78,.017);
    block(carbon,s*1.53,4.879,-2.2,.061,.043,5.025,.015);
  }
  tube(steel,[-.18,2.58,9.35],[.18,2.58,9.35],.029);
  block(carbon,0,3.918,.207,2.082,.50,.556,.063);
  block(teak,0,4.191,.207,2.09,.054,.556,.018);
  block(cream,0,4.084,-4.47,2.331,.465,.173,.062,-.16);
  for (let j=0;j<6;j++) {
    const z=-10.067+.192*j, y=.69+.23*j;
    block(cream,-1.304,y,z,1.04,.233,.21,.008);
    block(teak,-1.304,y+.124,z,1.052,.022,.225,.006);
  }
  block(steel,0,5.718,-2.645,1.53,.077,.154,.03);
  for (const s of [-1,1]) tube(steel,[s*.574,5.73,-2.645],[s*.611,6.285,-2.73],.014);
  for (const [mat,parts] of fittings) {
    const g=mergeGeometries(parts,false);
    const group = new THREE.Mesh(g,mat);
    group.name='deck-fittings'; group.receiveShadow=true;
    boat.add(group);
  }
}
