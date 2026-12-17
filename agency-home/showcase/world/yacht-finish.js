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
export function refit(launch, u) {
  const {root,materials}=launch;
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
    // The flared hull sees the water below the horizon. Resolve broad
    // reflected patches of sky on the chop, fading into the dark keel.
    const angle=y.add(wave.mul(.055));
    const sea=mix(vec3(.016,.081,.112),vec3(.24,.46,.52),smoothstep(-.76,-.09,angle))
      .mul(wave.mul(.22).add(1));
    const land = mix(sea, vec3(.053,.075,.05),smoothstep(-.026,.005,y));
    const env = mix(land,sky,bank);
    const glancing = smoothstep(-.66,-.50,angle).mul(float(1).sub(smoothstep(-.50,-.22,angle)));
    const f = pow(float(1).sub(abs(dot(V,normalWorld))), 4);
    const gleam = pow(max(dot(u.sunDir,R),0),125);
    const shine = glass ? f.mul(.42).add(.23) : f.mul(.31).add(.069).add(glancing.mul(.135));
    return env.mul(shine).add(u.sunCol.mul(gleam.mul(.78))).mul(u.day);
  })();
  const hull = new THREE.MeshPhysicalNodeMaterial({roughness:.16,clearcoat:1,clearcoatRoughness:.08});
  hull.emissiveNode = reflection(false);
  const {positionLocal,uniform}=THREE.TSL;
  const waterY=uniform(-.56);
  // The boot top is painted into the skin. An offset tube leaves an
  // apparent gap along a tapered bow when viewed from a low camera.
  hull.colorNode=Fn(()=>{
    const z=positionLocal.z, rise=max(z.sub(5.3),0);
    const dy=positionLocal.y.sub(float(.389).add(rise.mul(rise).mul(.009)));
    const boot=float(1).sub(smoothstep(.023,.033,abs(dy)));
    const pin=float(1).sub(smoothstep(.004,.012,abs(dy.sub(.061))));
    const paint=mix(uniform(hull.color),uniform(materials.champagneAccent.color),max(boot,pin.mul(.67)));
    const dry=smoothstep(.004,.169,positionWorld.y.sub(waterY));
    const shade=float(1).sub(smoothstep(1.28,1.67,positionLocal.y).mul(.42));
    return paint.mul(dry.mul(.47).add(.53)).mul(shade);
  })();
  root.userData.gelcoat=hull.color;
  const glass = new THREE.MeshStandardNodeMaterial({
    color:0x081b25, metalness:.32, roughness:.14, transparent:true, opacity:.80, depthWrite:false, side:THREE.DoubleSide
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
  // Hard edges keep each pane optically flat instead of bending the
  // reflected tree line around the cabin corners.
  screen.setIndex(strips);
  const panes=screen.toNonIndexed();
  panes.computeVertexNormals();
  const windowMesh = new THREE.Mesh(panes,glass);
  windowMesh.name = 'raked-saloon';
  for (const o of [...boat.children]) {
    const m=o.material, {x,y,z}=o.position;
    if (m===hullNavy) {
      o.material=hull;
      o.name='launch-hull';
      o.layers.enable(4);
      loft(o);
    }
    if (m===materials.champagneAccent || (o.geometry.type==='TubeGeometry' && o.geometry.parameters.radius===.032)) {
      boat.remove(o);
      o.geometry.dispose();
    }
    if (m?.metalness>.9 && o.geometry.type==='CylinderGeometry' && o.geometry.parameters.height===.58) {
      const top=y+.29;
      o.scale.y=(top-1.911)/.58;
      o.position.y=(top+1.911)/2;
    }
    if (m===materials.glassTinted) {
      if (y>3.5) { o.material=glass; o.scale.set(1,1.51,.046); o.rotation.x=-.46; o.position.set(0,4.011,.858); }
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
  makeBerth(launch,waterY);
  outfit(boat,materials);
  materials.hullNavy=hull;
  materials.glassTinted=glass;
  let prev=-1;
  return e=>{
    if (e!==prev) applyFinish(materials,{a:STEPS[0],b:STEPS[1],e});
    prev=e;
  };
}

// Keep the deck stations of the original asset. Close the stem and
// transom, rake the bow forward and run the keel under every station.
// An unsealed, upright 15 cm bow used to clear the water at peak pitch.
function loft(mesh) {
  const old=mesh.geometry, p=old.attributes.position;
  const pos=[], idx=[], depth=[-.37,-.87,-1.06,-1.14,-1.03,-.91,-.81];
  const section=(x,y,z)=>[x,y,z-Math.max(0,z-8.2)*.156*(1.82-y)];
  for (let i=0;i<depth.length;i++) {
    const a=i*5,w=Math.abs(p.getX(a)),c=Math.abs(p.getX(a+1)),h=p.getY(a+1);
    const z=i===0?9.92:p.getZ(a);
    const ring=[[-w,1.82],[-c,h],[-c*.72,h+(depth[i]-h)*.44],[0,depth[i]],
      [c*.72,h+(depth[i]-h)*.44],[c,h],[w,1.82]];
    for (const [x,y] of ring) pos.push(...section(x,y,z));
    if (i===0) continue;
    const b=i*7;
    for (let k=0;k<6;k++) idx.push(b-7+k,b+k,b-6+k,b-6+k,b+k,b+1+k);
  }
  for (let k=1;k<6;k++) {
    idx.push(0,k,k+1);
    idx.push(42,43+k,42+k);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(idx);
  g.computeVertexNormals();
  mesh.geometry=g;
  old.dispose();
}

// Group the new edges and fittings by finish rather than drawing every
// stanchion, bolt or tread separately. Everything rides the same waterline.
function outfit(boat,mats) {
  const {hullPearl:cream, carbonMat:carbon, teakMat:teak} = mats;
  const fittings = new Map(), V = (x,y,z)=>new THREE.Vector3(x,y,z);
  const steel = boat.children.find(o=>o.material?.metalness>.9).material;
  const seats = boat.children.filter(o=>o.position.y===3.92);
  const hide = seats[0].material;
  cream.color.set(0xe3e4dd);
  cream.roughness=.24;
  steel.roughness=.17;
  steel.emissive.set(0x485258);
  const pad=boat.children.find(o=>o.position.y===2.04 && o.position.z===4.9);
  const linen=pad.material;
  linen.color.set(0xe6d4b8);
  boat.remove(pad);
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
  // The helm and foredeck share the existing leather and teak finishes.
  // Split the berth into real stitched cushions with a low shadow seam.
  block(hide,0,2.018,4.9,2.16,.083,2.66,.03);
  for(const x of [-.713,0,.713])block(linen,x,2.104,4.9,.697,.148,2.61,.055);
  for(const s of [-1,1]){
    block(hide,s*.98,2.209,4.385,.166,.155,1.15,.065);
    // Wrap the wheelhouse glazing with wiper arms and upper gasket.
    const a=[s*.72,2.414,2.627],b=[s*1.05,3.103,2.254];
    tube(carbon,a,b,.019);
    tube(carbon,[s*.98,2.57,2.527],b,.024);
    tube(carbon,[0,3.186,2.244],[s*1.62,3.186,2.152],.032);
    tube(steel,[0,4.323,.704],[s*1.38,4.323,.704],.021);
    tube(steel,[s*1.38,4.323,.704],[s*1.38,3.708,1.01],.019);
    // Rounded satellite domes and contrasting mounting collars.
    add(cream,new THREE.SphereGeometry(.304,16,6,0,Math.PI*2,0,Math.PI/2)
      .scale(1,.94,1).translate(s*.46,5.19,-2));
    add(carbon,new THREE.CylinderGeometry(.313,.319,.058,16).translate(s*.46,5.159,-2));
    block(cream,s*1.01,3.64,1.022,.384,.112,.096,.029);
    // Steel anchor fairlead and recessed, slotted chain guide.
    block(steel,s*.092,1.982,9.226,.039,.128,.521);
  }
  tube(carbon,[0,2.363,2.665],[0,3.204,2.234],.028);
  block(steel,0,1.964,8.969,.351,.046,.747);
  block(carbon,0,1.99,8.984,.115,.036,.401);
  tube(steel,[0,1.958,8.447],[0,2.092,8.447],.135);
  tube(carbon,[0,2.068,8.447],[0,2.129,8.447],.114);
  // Both tables used to have just a top. Seat them to the teak deck.
  for (const [x,z,h] of [[0,6.75,2.264],[-.47,-6.5,2.41],[.47,-6.5,2.41]]) {
    tube(steel,[x,1.97,z],[x,h,z],.055);
    block(steel,x,1.991,z,.244,.022,.228,.01);
  }
  // A full-length cockpit guard, bridge supports and a stainless pulpit.
  for (const s of [-1,1]) {
    const sheer=[[.018,9.91],[1.08,8.2],[1.92,5.6],[2.38,2.2],[2.44,-2.6],[2.32,-6.8],[2.16,-9]];
    for (let j=1;j<sheer.length;j++) {
      const [xa,za]=sheer[j-1],[xb,zb]=sheer[j];
      tube(steel,[s*(xa+.055),1.77,za],[s*(xb+.055),1.77,zb],.024);
    }
    // Bow returns, boarding handrails and low lifeline.
    tube(steel,[s*.18,2.58,9.35],[0,2.58,9.46],.028);
    tube(steel,[s*.18,2.29,9.35],[s*1.18,2.205,6.4],.009);
    tube(steel,[s*1.18,2.205,6.4],[s*2.16,2.164,2.2],.009);
    for (const [x,z,h] of [[.68,7.87,2.53],[1.71,4.3,2.436]]) {
      tube(steel,[s*x,1.907,z],[s*x,h,z],.014);
    }
    for (const [x,z] of [[2.064,-8.38],[2.216,-4.51],[2.128,2.21],[1.083,7.77]]) {
      block(steel,s*x,1.972,z,.104,.036,.3,.012);
      for (const end of [-1,1]) tube(steel,[s*x,1.935,z+end*.072],[s*x,2.045,z+end*.072],.026);
      tube(steel,[s*x,2.045,z-.199],[s*x,2.045,z+.199],.022);
    }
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
  // Aboard, every opaque rigid fitting follows the same transform.
  // Batch the original loose pieces too. Leave glass, hull, lighting and
  // shadow casters untouched, along with the separately moving ropes.
  for (const o of [...boat.children]) {
    if(!o.isMesh || o.castShadow || !fittings.has(o.material))continue;
    o.updateMatrix();
    add(o.material,o.geometry.applyMatrix4(o.matrix));
    boat.remove(o);
  }
  for (const [mat,parts] of fittings) {
    const g=mergeGeometries(parts,false);
    const group = new THREE.Mesh(g,mat);
    group.name='deck-fittings'; group.receiveShadow=true;
    boat.add(group);
  }
}

// Piles belong to the fixed berth. Only their polyester lines follow the
// launch, by an amount that dies away to zero at the fixed end. Three
// batches, including the fenders, irrespective of the number of fittings.
function makeBerth(launch,waterY) {
  const {root}=launch, boat=root.children[0], V=(...v)=>new THREE.Vector3(...v);
  const mooring=new THREE.Group();
  mooring.name='stationary-berth';
  root.add(mooring);
  const dry=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.57,metalness:.05});
  const fixed=[], aboard=[], cable=[], ties=[];
  const add=(set,geo,hex)=>{
    const col=new THREE.Color(hex), dst=new Float32Array(geo.attributes.position.count*3);
    const grain=hex===0x715242||hex===0x5b554b;
    for(let i=0;i<dst.length;i+=3) {
      col.toArray(dst,i);
      if (grain) {
        const a=geo.attributes.position,j=i/3,y=a.getY(j);
        const r=Math.atan2(a.getX(j)-px,a.getZ(j)-pz);
        const shade=(.86+.095*Math.sin(r*17+.41*y)+.073*Math.sin(r*9-.29*y))*
          Math.max(.57,Math.min(1,.42+1.84*y));
        for (let k=0;k<3;k++) dst[i+k]*=shade;
      }
    }
    geo.setAttribute('color',new THREE.BufferAttribute(dst,3));
    set.push(geo);
  };
  const mesh=(set,parent,name)=>{
    const merged=mergeGeometries(set,false);
    const o=new THREE.Mesh(merged,dry);
    o.name=name; o.layers.enable(4);
    parent.add(o);
    return o;
  };
  const cylinder=(set,x,z,y1,y2,r1,r2,color)=>{
    const pile=color===0x715242||color===0x5b554b;
    add(set,new THREE.CylinderGeometry(r2,r1,y2-y1,pile?42:16,pile?3:1).translate(x,(y1+y2)/2,z),color);
  };
  const loop=(set,x,y,z,r,b,hex)=>{
    add(set,new THREE.TorusGeometry(r,b,6,18).rotateX(Math.PI/2).translate(x,y,z),hex);
  };
  const rope=0xb89a70, steel=0x879193, tar=0x243038, linen=0xdad6c7;
  // A single outer mooring pile, driven into the same 2.64 m channel.
  const px=-2.327,pz=5.28;
  cylinder(fixed,px,pz,-3.25,.091,.172,.135,0x293735);
  cylinder(fixed,px,pz,.091,.236,.135,.131,0x5b554b);
  cylinder(fixed,px,pz,.235,1.29,.131,.124,0x715242);
  cylinder(fixed,px,pz,1.28,1.33,.134,.127,steel);
  cylinder(fixed,px,pz,1.33,1.369,.122,.017,tar);
  for (const y of [.31,1.146]) loop(fixed,px,y,pz,.131,.015,tar);
  for (const y of [.896,.937,.977,1.018]) loop(fixed,px,y,pz,.139,.019,rope);
  // The last two inboard pile centres from the existing jetty in
  // waterfront.js. Transform its world anchors to the stationary dock axes.
  function pier(z,above) {
    const l=Math.hypot(.5,6.8),a=.105;
    const x=.35+Math.sin(32.6*.16)*.72-.04+(6.8*1.3-.5*z)/l-4.18;
    const t=32.6+(.5*1.3+6.8*z)/l-47.1;
    return [(Math.cos(a)*x-Math.sin(a)*t)/.94,(above+.058)/.94,
      (Math.sin(a)*x+Math.cos(a)*t)/.94];
  }
  const stern=pier(4.75,.615), quarter=pier(6.45,.918);
  for(const [x,y,z] of [stern,quarter]) {
    for(const dy of [-.035,0,.035]) loop(fixed,x,y+dy,z,.135,.019,rope);
  }
  const material=(start,end,r,color=rope)=>{
    const path=new THREE.LineCurve3(V(...start),V(...end));
    add(aboard,new THREE.TubeGeometry(path,1,r,6,false),color);
  };
  // Fender eyes are tied to the rail. The shoulder is thickest at
  // mid-height, with a soft end and a dark collar at both ends.
  // Hang the forward fender from the actual pulpit curve. Feed its
  // tail over the cap before it drops vertically outside the hull.
  const pulpit=boat.children.find(o=>o.geometry?.parameters?.radius===.028 &&
    o.geometry.parameters.path?.points?.[0].x<0)?.geometry.parameters.path;
  const eye=V(-1.47,2.45,5.28);
  if (pulpit) {
    let lo=0,hi=1;
    for (let j=0;j<14;j++) {
      const f=(lo+hi)/2;
      pulpit.getPoint(f,eye);
      if (eye.z>5.28) lo=f; else hi=f;
    }
  }
  for(const [x,z,rx,ry,lip] of [[-2.403,-8.08,-2.053,2.437,-2.344],[-2.531,-4.20,-2.24,2.43,-2.489],[-2.012,5.28,eye.x,eye.y,-2.059]]){
    const y=1.07;
    cylinder(aboard,x,z,y-.217,y+.217,.166,.166,linen);
    for(const sign of [-1,1]){
      const end=y+sign*.217;
      add(aboard,new THREE.SphereGeometry(.166,12,8).scale(1,.75,1).translate(x,end,z),linen);
      cylinder(aboard,x,z,end+sign*.122-.038,end+sign*.122+.038,
        sign<0?.056:.137,sign<0?.137:.056,tar);
      loop(aboard,x,end-sign*.024,z,.164,.006,0x82949c);
    }
    material([x,1.422,z],[lip,1.963,z],.013,0x8e8a7c);
    material([lip,1.963,z],[rx,ry,z],.013,0x8e8a7c);
    loop(aboard,rx,ry,z,.031,.013,0x8e8a7c);
  }
  const neutral=.058/.94-.2, steps=12,sides=6;
  const line=(cleat,lead,post,sag)=>{
    material(cleat,lead,.017);
    add(aboard,new THREE.BoxGeometry(.12,.064,.175).translate(lead[0]+.053,1.912,lead[2]),steel);
    for(const s of [-1,1])cylinder(aboard,lead[0]+.018,lead[2]+s*.068,1.94,2.003,.013,.017,steel);
    loop(aboard,cleat[0],2.025,cleat[2],.086,.014,rope);
    const a=V(...lead);a.y+=neutral;
    const b=V(...post),m=a.clone().lerp(b,.5);m.y-=sag;
    const u=a.clone().lerp(m,.5),v=b.clone().lerp(m,.5);
    u.y-=sag*.32;v.y-=sag*.32;
    const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a,u,m,v,b]),steps,.018,sides,false);
    add(cable,g,rope);
    ties.push({fairlead:V(...lead),start:a,post:b});
  };
  line([-2.064,2.019,-8.38],[-2.285,1.957,-8.49],stern,.12);
  line([-2.216,2.019,-4.51],[-2.473,1.953,-4.62],quarter,.238);
  line([-2.128,2.019,2.21],[-2.498,1.958,2.36],[px,.919,pz],.16);
  line([-1.083,2.019,7.77],[-1.339,1.959,7.72],[px,.995,pz],.141);
  mesh(fixed,mooring,'jetty-collars');
  const guards=mesh(aboard,boat,'fenders');
  const ropes=mesh(cable,mooring,'mooring-lines');
  const pos=ropes.geometry.attributes.position,coords=pos.array.slice(),delta=V();
  pos.setUsage(THREE.DynamicDrawUsage);
  ropes.userData.ties=ties;
  const state=root.userData.draft=new THREE.Vector4(.2,0,0,.94);
  // Consume the clock the house kit already advances. The old deep-
  // water motion allowed a 14 cm heave plus 18 cm of bow pitch at rest.
  launch.update=t=>{
    const docked=root.position.z>25;
    mooring.visible=guards.visible=docked;
    waterY.value=docked?-.56:-5.05;
    const heave=.015*Math.sin(t*.84)+.004*Math.sin(1.35*t+.83);
    const pitch=.0019*Math.cos(.78*t+.6), roll=.0032*Math.sin(t*1.17+.5);
    const still=(waterY.value-root.position.y)/root.scale.y;
    boat.position.y=(docked?still-.2:0)+heave;
    boat.rotation.set(pitch,0,roll);
    if (!docked) return;
    state.set(still-boat.position.y,pitch,roll,root.scale.y);
    boat.updateMatrix();
    let i=0;
    for(const tie of ties){
      delta.copy(tie.fairlead).applyMatrix4(boat.matrix).sub(tie.start);
      for(let j=0;j<=steps;j++){
        const f=1-j/steps;
        for(let k=0;k<=sides;k++,i+=3){
          pos.array[i]=coords[i]+f*delta.x;
          pos.array[i+1]=coords[i+1]+f*delta.y;
          pos.array[i+2]=coords[i+2]+f*delta.z;
        }
      }
    }
    pos.needsUpdate=true;
  };
}
