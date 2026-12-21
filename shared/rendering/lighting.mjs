// One Three.js instance supplied by the host. Coordinates are metres, Y up.
// Values are authored starting points. Replace them with site readings when available.
const phases = {
  // Beam perpendicular lx, sky lx, sun K, sky K, direction to sun
  dawn:   [  4800, 2300, 3400,  8600, [-1, .16, .35] ],
  day:    [ 82000,18000, 5650,  7600, [.55, .94, .3] ],
  golden: [ 23000, 5400, 3650,  8200, [.8, .26, .42] ],
  blue:   [     0,  230, 4300, 11000, [.8, .05, .42] ]
};
const profiles = {
  architecture: {
    bounce: .32, bounceK: 4400, fixtureK: 3000, lumens: 650,
    reference: {dawn:3500, day:62000, golden:11500, blue:240}
  },
  marine: {
    bounce: .45, bounceK: 6200, fixtureK: 2700, lumens: 400,
    reference: {dawn:4100, day:70000, golden:13500, blue:285}
  }
};
const PI = Math.PI;
const reflectance = .18;
const luminance = (r,g,b) => .2126*r + .7152*g + .0722*b;
const activeRenderers = new WeakSet();
const activeScenes = new WeakSet();

function range(name, n, min = 0, max = 1e6) {
  if (!Number.isFinite(n) || n < min || n > max)
    throw new RangeError(`${name} must be between ${min} and ${max}`);
  return n;
}
function vector(v, direction = false) {
  if (!v?.isVector3 || !Number.isFinite(v.lengthSq()) || (direction && v.lengthSq() < 1e-12))
    throw new TypeError(direction ? 'Expected a nonzero Vector3 direction' : 'Expected a finite Vector3 position');
  return direction ? v.clone().normalize() : v.clone();
}

// Planckian xy fit (Kang et al. 2002), XYZ to linear sRGB. Keep Y=1 so a
// colour-temperature adjustment does not silently dim or brighten a lamp.
export function kelvinRGB(kelvin) {
  const t = 1000 / range('kelvin', kelvin, 2000, 25000);
  const x = kelvin <= 4000
    ? ((-.2661239*t-.2343589)*t+.8776956)*t+.17991
    : ((-3.0258469*t+2.1070379)*t+.2226347)*t+.24039;
  const y = kelvin <= 2222 ? ((-1.1063814*x-1.3481102)*x+2.18555832)*x-.20219683
    : kelvin <= 4000 ? ((-.9549476*x-1.37418593)*x+2.09137015)*x-.16748867
    : ((3.081758*x-5.8733867)*x+3.75112997)*x-.37001483;
  const X = x / y, Z = (1-x-y) / y;
  const rgb = [3.2406*X-1.5372-.4986*Z, -.9689*X+1.8758+.0415*Z, .0557*X-.204+1.057*Z]
    .map(c => Math.max(0,c));
  const Y = luminance(...rgb);
  return rgb.map(c => c / Y);
}

// Incident meter constant C=250. A dark reading is valid, but has no finite EV.
export function incidentEV(lux) {
  range('lux', lux, 0, Number.MAX_VALUE);
  return lux === 0 ? null : Math.log2(lux / 2.5);
}

export function createLighting(T, {
  scene, renderer, profile='architecture', phase='day', target=new T.Vector3(),
  sunDirection=null, span=20, shadowSize=0, environment=scene?.environment,
  normalise=false, toneMapping=T.ACESFilmicToneMapping, evBias=0, referenceLux=null,
  sunLux=null, skyLux=null, sunK=null, skyK=null, groundLux=null,
  environmentShare=.35, environmentMean=1, replaceLights=[]
}={}) {
  if (!scene?.isScene || !renderer || !('toneMappingExposure' in renderer))
    throw new TypeError('A Three.js scene and renderer are required');
  if (activeRenderers.has(renderer) || activeScenes.has(scene))
    throw new Error('Dispose the current lighting rig first');
  range('span',span,.1,10000);
  range('shadowSize',shadowSize,0,Math.min(4096, renderer.capabilities?.maxTextureSize ?? 4096));
  if (!Number.isInteger(shadowSize) || (shadowSize && (shadowSize & (shadowSize-1))))
    throw new RangeError('shadowSize must be zero or a power of two');
  if (shadowSize && !renderer.shadowMap) throw new Error('Shadow map support is required');
  const muted = new Map();
  for (const light of replaceLights) {
    if (!light?.isLight) throw new TypeError('replaceLights expects existing Three.js lights');
    muted.set(light,light.visible);
  }
  const original = {
    toneMapping:renderer.toneMapping, exposure:renderer.toneMappingExposure,
    environment:scene.environment, intensity:scene.environmentIntensity,
    shadows:renderer.shadowMap?.enabled, dirty:renderer.shadowMap?.needsUpdate
  };
  const sun = new T.DirectionalLight(), sky = new T.HemisphereLight();
  sun.name='Assembl daylight';
  sky.name='Assembl sky and bounce';
  sun.target.position.copy(vector(target));
  sky.position.set(0,1,0);
  if (shadowSize) {
    sun.castShadow=true;
    sun.shadow.mapSize.set(shadowSize,shadowSize);
    const s=span*.5;
    Object.assign(sun.shadow.camera, {left:-s, right:s, top:s, bottom:-s, near:.05, far:span*3});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias=Math.min(.025,span/shadowSize*.6);
  }
  const fixtures = new Map(), cards = new Set();
  let state = {profile,phase,sunDirection,evBias,referenceLux,environment,environmentShare,
    environmentMean,sunLux,skyLux,sunK,skyK,groundLux};
  let live = true, current;
  function check() { if (!live) throw new Error('Lighting rig disposed'); }

  function set(patch={}) {
    check();
    for (const k of Object.keys(patch)) if (!Object.hasOwn(state,k)) throw new TypeError('Unknown lighting setting '+k);
    const s = {...state,...patch};
    if (!Object.hasOwn(profiles,s.profile) || !Object.hasOwn(phases,s.phase))
      throw new RangeError('Unknown lighting profile or phase');
    const p = profiles[s.profile];
    const [beam, diffuse, beamK, diffuseK, direction]=phases[s.phase];
    if (s.sunDirection!=null) s.sunDirection=vector(s.sunDirection,true);
    const toSun=s.sunDirection ?? new T.Vector3(...direction).normalize();
    const sunLux=range('sunLux',s.sunLux ?? beam);
    const skyLux=range('skyLux',s.skyLux ?? diffuse);
    const groundLux=range('groundLux',s.groundLux ?? skyLux*p.bounce);
    const sunColour=kelvinRGB(s.sunK ?? beamK), skyColour=kelvinRGB(s.skyK ?? diffuseK);
    const ref=range('referenceLux',s.referenceLux ?? p.reference[s.phase],.001);
    const unitScale=normalise ? PI/ref : 1;
    const exposure=PI*2**range('evBias',s.evBias,-12,12)/(ref*unitScale);
    if (s.environment!=null && !s.environment.isTexture) throw new TypeError('Pass a texture, not a render target');
    if (s.environment && original.intensity===undefined)
      throw new Error('Scene.environmentIntensity required for IBL calibration');
    range('environmentShare',s.environmentShare,0,1);
    range('environmentMean',s.environmentMean,.00001);
    const ibl=s.environment ? s.environmentShare : 0;
    // Leave the supplied PMREM and its ownership with the host. Budget the
    // diffuse contribution of a unit-mean IBL instead of stacking a second sky.
    scene.environment=s.environment ?? null;
    if (s.environment) scene.environmentIntensity=unitScale*skyLux*ibl/(PI*s.environmentMean);
    else if (original.intensity!==undefined) scene.environmentIntensity=original.intensity;
    const position=sun.target.position.clone().addScaledVector(toSun,span*1.3);
    const moved=!current || !position.equals(sun.position);
    sun.position.copy(position);
    sun.color.setRGB(...sunColour);
    sun.intensity=sunLux*unitScale;
    if (moved) sun.shadow.needsUpdate=true;
    sky.color.setRGB(...skyColour);
    sky.intensity=skyLux*(1-ibl)*unitScale;
    // Ground colour is multiplied by hemisphere intensity in WebGL.
    if (!sky.intensity && groundLux>0) {
      sky.intensity=groundLux*unitScale;
      sky.color.setRGB(0,0,0);
    }
    sky.groundColor.setRGB(...kelvinRGB(p.bounceK)).multiplyScalar(
      sky.intensity ? groundLux*unitScale/sky.intensity : 0
    );
    renderer.toneMapping=toneMapping;
    renderer.toneMappingExposure=exposure;
    if (shadowSize) {
      renderer.shadowMap.enabled=true;
      if (moved) renderer.shadowMap.needsUpdate=true;
    }
    state=s;
    current={profile:s.profile,phase:s.phase,referenceLux:ref,ev100:incidentEV(ref),
      evBias:s.evBias,exposure,unitScale,sunLux,skyLux,groundLux,environmentShare:ibl};
    for (const [light,details] of fixtures) light.power=details.lumens*unitScale;
    return {...current};
  }

  function configure(light,{lumens,kelvin,position}) {
    const prior=fixtures.get(light) ?? {};
    const p=profiles[state.profile];
    const lm=range('lumens',lumens ?? prior.lumens ?? p.lumens);
    const k=kelvin ?? prior.kelvin ?? p.fixtureK;
    const colour=kelvinRGB(k);
    if (position!==undefined || !fixtures.has(light)) light.position.copy(vector(position));
    light.color.setRGB(...colour);
    light.power=lm*current.unitScale;
    fixtures.set(light,{lumens:lm,kelvin:k});
    return light;
  }
  function addFixture({parent=scene,...options}) {
    check();
    if (!parent?.isObject3D) throw new TypeError('Expected an Object3D fixture parent');
    const light=configure(new T.PointLight(0xffffff,1,0,2),options);
    light.name='Assembl practical';
    parent.add(light);
    return light;
  }
  function setFixture(light,options) {
    check();
    if (!fixtures.has(light)) throw new Error('Unknown fixture');
    return configure(light,options);
  }
  function removeFixture(light) {
    if (fixtures.delete(light)) { light.removeFromParent(); light.dispose?.(); }
  }

  // Analytic estimate. Optional occluders are opaque and applied to direct
  // rays only. Window transmission, interreflection & IBL need a card reading.
  function meter(position,normal,{occluders=[]}={}) {
    check();
    const point=vector(position), n=vector(normal,true);
    const ray=occluders.length ? new T.Raycaster() : null;
    if (ray) for (const obj of occluders) obj.updateWorldMatrix(true,true);
    function incidence(toward, distance=Infinity) {
      const cosine=Math.max(0,n.dot(toward));
      if (ray && cosine>0) {
        ray.set(point,toward);
        ray.near=.001;
        ray.far=distance-.001;
        if (ray.intersectObjects(occluders,true).length) return 0;
      }
      return cosine;
    }
    const direct=sun.visible ? current.sunLux*incidence(sun.position.clone().sub(sun.target.position).normalize()) : 0;
    const weight=.5*(1+n.y);
    const skyFill=sky.visible ? weight*current.skyLux*(1-current.environmentShare)+(1-weight)*current.groundLux : 0;
    const environmentFill=current.skyLux*current.environmentShare;
    let practical=0;
    for (const light of fixtures.keys()) {
      let root=light;
      while (root && root!==scene && root.visible) root=root.parent;
      if (root!==scene) continue;
      const d=light.getWorldPosition(new T.Vector3()).sub(point);
      const r=d.length();
      if (r>0) practical+=light.intensity/current.unitScale*incidence(d.normalize(),r)/Math.max(.01,r*r);
    }
    const lux=direct+skyFill+environmentFill+practical;
    return {lux,ev100:incidentEV(lux),direct,skyFill,environmentFill,practical,estimated:true};
  }

  function greyCard(position,normal,size=.3) {
    check();
    const pos=vector(position), n=vector(normal,true);
    range('size',size,.01,10);
    const card=new T.Mesh(new T.PlaneGeometry(size,size), new T.MeshPhysicalMaterial({
      color:new T.Color().setRGB(reflectance,reflectance,reflectance),
      roughness:1,metalness:0,specularIntensity:0,fog:false
    }));
    card.name='18% grey reference';
    card.position.copy(pos);
    card.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),n);
    card.receiveShadow=true;
    cards.add(card);
    scene.add(card);
    return card;
  }
  function removeCard(card) {
    if (cards.delete(card)) {
      card.removeFromParent();
      card.geometry.dispose();
      card.material.dispose();
    }
  }
  // On demand only. A tiny orthographic frustum reads scene-linear light
  // before tone mapping. Do not call from animation or onBeforeRender.
  function readCard(card) {
    check();
    if (!cards.has(card) || !card.visible || card.parent!==scene || scene.overrideMaterial)
      throw new Error('Attach an unobstructed, visible reference card first');
    if (!renderer.isWebGLRenderer || !renderer.extensions.has('EXT_color_buffer_float') ||
        renderer.xr?.isPresenting || renderer.getRenderTarget()!==null)
      throw new Error('Read the card between frames on WebGL 2 with float colour buffers, outside XR');
    const camera=new T.OrthographicCamera(-.001,.001,.001,-.001,.002,.008);
    camera.position.copy(card.position);
    camera.quaternion.copy(card.quaternion);
    camera.translateZ(.005);
    const rt=new T.WebGLRenderTarget(1,1,{type:T.FloatType,depthBuffer:false,
      minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false});
    const pixel=new Float32Array(4).fill(NaN);
    try {
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene,camera);
      renderer.readRenderTargetPixels(rt,0,0,1,1,pixel);
    } finally {
      renderer.setRenderTarget(null);
      rt.dispose();
    }
    const Y=luminance(...pixel);
    const lux=PI*Y/(reflectance*current.unitScale);
    return {lux,ev100:incidentEV(lux),linearY:Y,exposedY:Y*renderer.toneMappingExposure,
      rgb:Array.from(pixel.slice(0,3)),estimated:false};
  }
  function calibrate(reading) {
    check();
    return set({referenceLux:range('reading.lux',reading.lux,.001),evBias:0});
  }
  function dispose() {
    if (!live) return;
    live=false;
    for (const card of cards) removeCard(card);
    for (const lamp of fixtures.keys()) removeFixture(lamp);
    sun.removeFromParent();
    sun.target.removeFromParent();
    sky.removeFromParent();
    sun.dispose?.();
    renderer.toneMapping=original.toneMapping;
    renderer.toneMappingExposure=original.exposure;
    if (shadowSize) {
      renderer.shadowMap.enabled=original.shadows;
      renderer.shadowMap.needsUpdate=original.dirty;
    }
    for (const [light,visible] of muted) light.visible=visible;
    scene.environment=original.environment;
    if (original.intensity!==undefined) scene.environmentIntensity=original.intensity;
    activeRenderers.delete(renderer);
    activeScenes.delete(scene);
  }
  set();
  for (const light of muted.keys()) light.visible=false;
  scene.add(sun,sun.target,sky);
  activeRenderers.add(renderer);
  activeScenes.add(scene);
  return {sun,sky,set,addFixture,setFixture,removeFixture,meter,greyCard,readCard,removeCard,
    calibrate,dispose,get settings(){return {...current};}};
}
