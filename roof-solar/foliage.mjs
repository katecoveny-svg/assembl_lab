// The LiDAR gives canopy location, radius and height, not species. These lightweight
// procedural broadleaf crowns are illustrative only; they never feed the shade model.
import * as T from "three";

export const seed01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// One spray of leaves seen face on: dark leaves behind, lit ones in front. Near neutral, so each tree's own green tints it.
function atlas(seed) {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const a = c.getContext("2d"); a.translate(128, 128);
  for (let i = 0; i < 74; i++) {
    const k = i * 37 + seed * 11, t = i / 73, r = Math.sqrt(seed01(k)) * 100 * (1 - t * .18), th = seed01(k + 1) * Math.PI * 2;
    const len = 17 + 15 * seed01(k + 2), wide = len * (.34 + .16 * seed01(k + 3)), l = 34 + t * 40 + 13 * seed01(k + 4);
    a.save(); a.translate(Math.cos(th) * r, Math.sin(th) * r); a.rotate(th + Math.PI / 2 + (seed01(k + 5) - .5) * 1.7);
    a.beginPath(); a.moveTo(0, -len); a.bezierCurveTo(wide, -len * .5, wide, len * .35, 0, len); a.bezierCurveTo(-wide, len * .35, -wide, -len * .5, 0, -len);
    const g = a.createLinearGradient(-wide, 0, wide, 0); g.addColorStop(0, `hsl(${76 + 14 * seed01(k + 6)} 16% ${l - 7}%)`); g.addColorStop(.49, `hsl(80 15% ${l}%)`); g.addColorStop(.52, `hsl(72 20% ${l + 12}%)`); g.addColorStop(1, `hsl(78 15% ${l + 3}%)`);
    a.fillStyle = g; a.fill(); a.restore();
  }
  const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4; return x;
}

export function drawCanopy(trees, hi, centre, toScene, aerial = null) {
  const root = new T.Group();
  const tex = atlas(19);
  const uniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 1.0 },
    uSunDir: { value: new T.Vector3(0.5, 0.8, 0.3).normalize() },
    uSunWarmth: { value: 1.0 },
  };
  root.userData.uniforms = uniforms;

  const WIND_VERTEX_GLSL = `
    float swayH = 0.8;
    float phase = 0.0;
    #ifdef USE_INSTANCING
      phase = dot(instanceMatrix[3].xz, vec2(0.37, 0.53));
    #endif
    float w1 = sin(uTime * 1.45 + phase) * 0.65 + cos(uTime * 2.3 + phase * 1.7) * 0.35;
    transformed.x += w1 * swayH * 0.075 * uWindStrength;
    transformed.z += cos(uTime * 1.15 + phase * 0.85) * swayH * 0.05 * uWindStrength;
  `;

  const leafMat = new T.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex,
    alphaTest: 0.42,
    side: T.DoubleSide,
    roughness: 0.52,
    metalness: 0.0,
    specularIntensity: 0.28,
    envMapIntensity: 0.75,
  });
  leafMat.customProgramCacheKey = () => aerial ? "nz-leaf-crown-photo" : "nz-leaf-crown-v2";
  leafMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.uniforms.uWindStrength = uniforms.uWindStrength;
    sh.uniforms.uSunDir = uniforms.uSunDir;
    sh.uniforms.uSunWarmth = uniforms.uSunWarmth;
    if (aerial) Object.assign(sh.uniforms, aerial);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uWindStrength;\nattribute vec4 aCrown;\nvarying float vLeafY;\nvarying vec3 vLeafWorldPos;")
      .replace("#include <defaultnormal_vertex>", "vec3 transformedNormal = normalMatrix * normalize(aCrown.xyz);")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvLeafY = aCrown.w;\n${WIND_VERTEX_GLSL}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n{\n  vec4 wp = vec4(transformed, 1.0);\n  #ifdef USE_INSTANCING\n    wp = instanceMatrix * wp;\n  #endif\n  wp = modelMatrix * wp;\n  vLeafWorldPos = wp.xyz;\n}`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uPhoto; uniform float uPhotoOn, uPhotoHalf;\nuniform vec3 uSunDir;\nuniform float uSunWarmth;\nvarying float vLeafY;\nvarying vec3 vLeafWorldPos;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        ${aerial ? `{ // each crown takes its own colour from the aerial photo, blurred to a few metres; the leaves keep their light and dark
          vec4 seen = textureLod(uPhoto, vLeafWorldPos.xz / (2.*uPhotoHalf) + .5, 4.5); float l = dot(diffuseColor.rgb, vec3(.2126,.7152,.0722)), m = dot(seen.rgb, vec3(.2126,.7152,.0722));
          vec3 own = mix(vec3(m), seen.rgb, 1.5) / max(m, .01); own = clamp(own, vec3(.55), vec3(1.6)); diffuseColor.rgb = mix(diffuseColor.rgb, own * l * clamp(m / .075, .62, 1.35) * vec3(.94, 1.02, .80), .78 * uPhotoOn * seen.a);
        }` : ""}
        diffuseColor.rgb *= mix(0.16, 1.12, vLeafY);`)
      .replace("#include <normal_fragment_begin>", "float faceDirection = 1.0;\nvec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;")
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        {
          vec3 vDir = normalize(cameraPosition - vLeafWorldPos);
          float backLight = pow(clamp(dot(vDir, -normalize(uSunDir)), 0.0, 1.0), 3.0) * smoothstep(0.15, 0.95, vLeafY);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.06, 1.02, 0.76) * backLight * 0.48 * uSunWarmth;
        }`);
  };

  const depth = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    map: tex,
    alphaTest: 0.42,
    side: T.DoubleSide,
  });
  depth.customProgramCacheKey = () => "nz-leaf-depth-v2";
  depth.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.uniforms.uWindStrength = uniforms.uWindStrength;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uWindStrength;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${WIND_VERTEX_GLSL}`);
  };

  const barkMat = new T.MeshStandardMaterial({ color: 0x524638, roughness: 0.94, metalness: 0.0 });
  barkMat.customProgramCacheKey = () => "nz-bark-fissure-v1";
  barkMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBarkPos;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        {
          vec4 bp = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            bp = instanceMatrix * bp;
          #endif
          vBarkPos = (modelMatrix * bp).xyz;
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vBarkPos;
        float bh31(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
        float bvn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(mix(bh31(i),bh31(i+vec3(1,0,0)),f.x), mix(bh31(i+vec3(0,1,0)),bh31(i+vec3(1,1,0)),f.x), f.y),
                     mix(mix(bh31(i+vec3(0,0,1)),bh31(i+vec3(1,0,1)),f.x), mix(bh31(i+vec3(0,1,1)),bh31(i+vec3(1,1,1)),f.x), f.y), f.z); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float furrow = sin(vBarkPos.x * 26.0 + vBarkPos.z * 26.0 + bvn3(vBarkPos * 6.0) * 5.2);
        float grain = bvn3(vec3(vBarkPos.x * 16.0, vBarkPos.y * 3.5, vBarkPos.z * 16.0));
        float fissure = smoothstep(-0.4, 0.75, furrow) * 0.7 + grain * 0.3;
        diffuseColor.rgb *= 0.68 + 0.48 * fissure;`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          float fH = sin(vBarkPos.x * 26.0 + vBarkPos.z * 26.0 + bvn3(vBarkPos * 6.0) * 5.2) * 0.04;
          vec2 dH = vec2(dFdx(fH), dFdy(fH));
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 R1 = cross(sy, normal), R2 = cross(normal, sx);
          float det = dot(sx, R1) * faceDirection;
          normal = normalize(abs(det) * normal - sign(det) * (dH.x * R1 + dH.y * R2));
        }`);
  };

  const card = (() => {
    const g = new T.PlaneGeometry(2, 2, 2, 1), p = g.attributes.position; // folded along its middle, so it never vanishes edge on
    for (let i = 0; i < p.count; i++) p.setZ(i, -Math.abs(p.getX(i)) * .42);
    return g;
  })();
  const stem = new T.CylinderGeometry(0.40, 1, 1, hi ? 16 : 10, 5).translate(0, 0.5, 0);
  const points = stem.attributes.position;
  for (let i=0;i<points.count;i++) {
    const y=points.getY(i), x=points.getX(i), z=points.getZ(i);
    const angle=Math.atan2(z,x);
    const shape=1 + .19*(1-y)**5 + .061*Math.sin(5*angle+2*y);
    points.setXYZ(i, x*shape+.38*Math.sin(y*Math.PI), y, z*shape+.16*Math.sin(2*Math.PI*y));
  }
  stem.computeVertexNormals();
  const matrices = [], colours = [], sticks = [];
  const p = new T.Vector3(), s = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), spin = new T.Quaternion(), v = new T.Vector3();
  // New Zealand broadleaf greens: deep, a little olive, never neon
  const hues = ["#7f9457", "#8a9a5c", "#6d8a52", "#94a068", "#768c58", "#7d8f4c", "#6a8058"].map((x) => new T.Color(x));
  const crown = [];
  const budget = hi ? 105000 : 30000;
  // what every crown would like, then one common share so the total stays inside the budget
  const plan = trees.map((t) => {
    const R = Math.max(.5, t.radius), big = t.kind === "tree", bottom = t.height * (big ? Math.max(.08, .30 - .05 * R) : .04), deep = (t.height - bottom) / 2;
    const boughs = Math.round(Math.min(17, 6 + R * 1.5)), size = Math.min(.62, .20 + R * .085);
    const away = Math.hypot(t.e - centre.e, t.n - centre.n), far = 1 / (1 + Math.max(0, away - 45) / 40);
    return { R, bottom, deep, boughs, size: size / Math.sqrt(Math.max(.3, far)), want: Math.min(2600, 9.5 * R * (R + deep) * 2.2 / (size * size)) * far };
  });
  const share = Math.min(1, budget / Math.max(1, plan.reduce((n, q) => n + q.want, 0)));

  function branch(a, b, w) {
    v.copy(b).sub(a);
    q.setFromUnitVectors(Y, v.clone().normalize());
    sticks.push(new T.Matrix4().compose(a, q, s.set(w, v.length(), w)));
  }

  trees.forEach((t, i) => {
    const base = toScene(t.e, t.n, t.ground - 0.12), height = t.height, radius = t.radius;
    const k = (t.e * 13 + t.n * 7) % 101019, yaw = seed01(k) * Math.PI * 2;
    const distance = Math.hypot(t.e - centre.e, t.n - centre.n), near = distance < 52;
    const big = t.kind === "tree";
    const fork = base.clone().add(new T.Vector3(0.06 * radius, height * (big ? 0.36 : 0.24), -0.05 * radius));
    const mainHue = hues[Math.floor(seed01(k + 12) * hues.length)];
    if (big) branch(base, fork, Math.max(0.065, Math.min(0.36, 0.014 * height ** 1.12)));
    const arms = big ? (hi && near ? 7 : 6) : 0;
    for (let j = 0; j < arms; j++) {
      const a = yaw + j * 2.39996, r = radius * (0.34 + 0.26 * seed01(j + k));
      const end = base.clone().add(new T.Vector3(Math.cos(a) * r, height * (0.48 + 0.20 * seed01(j + k * 2)), Math.sin(a) * r));
      branch(fork, end, Math.max(0.02, height * 0.0072));
      if (hi && near) {
        const a2 = a + 0.68, tip = end.clone().add(new T.Vector3(Math.cos(a2) * radius * 0.15, height * 0.07, Math.sin(a2) * radius * 0.15));
        branch(fork.clone().lerp(end, 0.7), tip, Math.max(0.015, height * 0.0038));
      }
    }
    const { R, bottom, deep, boughs, size, want } = plan[i], squash = deep / R;
    // boughs: overlapping domes that fill the measured height and spread; the leaves sit on their outsides
    const puffs = [];
    for (let j = 0; j < boughs; j++) {
      const a = yaw + j * 2.39996, up = j === 0 ? .52 : -.42 + 1.0 * ((j * .618 + seed01(k + j)) % 1), ring = j === 0 ? 0 : Math.sqrt(Math.max(.05, 1 - up * up)) * (.50 + .20 * seed01(k + j * 7));
      puffs.push([Math.cos(a) * ring * R, up * R * .60, Math.sin(a) * ring * R, R * (.27 + .19 * seed01(k + j * 3 + 2))]);
    }
    const n = Math.max(40, Math.round(want * share)), sz = size * Math.min(1.7, 1 / Math.sqrt(Math.max(.34, share)));
    for (let j = 0, made = 0; made < n && j < n * 4; j++) {
      const u = puffs[j % boughs], y = 1 - 1.5 * seed01(k * 1.7 + j * 1.13), th = seed01(k * 2.3 + j * 2.71) * Math.PI * 2, rr = Math.sqrt(Math.max(0, 1 - y * y));
      const dx = rr * Math.cos(th), dz = rr * Math.sin(th), lift = u[3] * (.86 + .20 * seed01(k + j * 3.1));
      const x = u[0] + dx * lift, h = u[1] + y * lift * .92, z = u[2] + dz * lift;
      let hidden = false;
      for (const w of puffs) if (w !== u && (x - w[0]) ** 2 + (h - w[1]) ** 2 + (z - w[2]) ** 2 < (w[3] * .80) ** 2) { hidden = true; break; }
      if (hidden) continue;
      made++;
      const out = Math.hypot(x, h, z) / R, top = (h / R + 1) / 2;
      p.set(base.x + x, base.y + bottom + deep + h * squash, base.z + z);
      if (p.y > base.y + height) p.y = base.y + height - .05;
      v.set(dx + (seed01(j + k * 3) - .5) * 1.3, y + .25 + (seed01(j * 3 + k) - .5) * 1.1, dz + (seed01(j * 5 + k) - .5) * 1.3).normalize();
      q.setFromUnitVectors(Z, v); spin.setFromAxisAngle(Z, seed01(j * 7 + k) * 6.283); q.multiply(spin);
      const c = sz * (.72 + .55 * seed01(j * 11 + k));
      matrices.push(new T.Matrix4().compose(p, q, s.set(c, c, c)));
      const sky = Math.min(1, Math.max(0, .16 + .52 * top + .46 * (out - .45) + .20 * y + .16 * (seed01(j * 13 + k) - .5)));
      const nl = Math.hypot(dx * .75 + x / R * .5, y * .75 + h / R * .5 + .12, dz * .75 + z / R * .5) || 1;
      crown.push((dx * .75 + x / R * .5) / nl, (y * .75 + h / R * .5 + .12) / nl, (dz * .75 + z / R * .5) / nl, sky);
      colours.push(mainHue.clone().lerp(hues[(i + j) % hues.length], .22).multiplyScalar(.86 + .34 * seed01(j * 17 + k)));
    }
  });

  card.setAttribute("aCrown", new T.InstancedBufferAttribute(new Float32Array(crown), 4));
  const mesh = new T.InstancedMesh(card, leafMat, matrices.length);
  matrices.forEach((m, i) => {
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, colours[i]);
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.customDepthMaterial = depth;
  root.add(mesh);

  if (sticks.length) {
    const wood = new T.InstancedMesh(stem, barkMat, sticks.length);
    sticks.forEach((m, i) => wood.setMatrixAt(i, m));
    wood.castShadow = true;
    wood.receiveShadow = true;
    root.add(wood);
  } else {
    stem.dispose();
    barkMat.dispose();
  }

  return root;
}
