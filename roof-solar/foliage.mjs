// The LiDAR gives canopy location, radius and height, not species. These lightweight
// procedural broadleaf forms are illustrative only; they never feed the shade model.
import * as T from "three";

export const seed01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function atlas(seed) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const a = c.getContext("2d");
  a.translate(256, 468);

  function stem(x, y, ex, ey, w, col = "#6a624a") {
    a.beginPath();
    a.moveTo(x, y);
    a.quadraticCurveTo(x * 0.45 + ex * 0.55, y - 54, ex, ey);
    a.strokeStyle = col;
    a.lineWidth = w;
    a.lineCap = "round";
    a.stroke();
  }

  stem(0, 0, -4, -290, 3.8, "#5d5540");

  // Layered NZ broadleaf / pōhutukawa / kānuka foliage: dense bough silhouette calibrated for instanceColor multiplication
  const darkShades = ["#526940", "#5d7449", "#667e51", "#6f8759"];
  const litShades = ["#829861", "#8ea46b", "#9bb075", "#7d9566", "#a7b77d"];
  const total = 420;

  for (let pass = 0; pass < 2; pass++) {
    const shades = pass === 0 ? darkShades : litShades;
    const count = pass === 0 ? 180 : total - 180;
    for (let idx = 0; idx < count; idx++) {
      const i = pass === 0 ? idx * 2 : idx * 2 + 1;
      const t = (i + 2) / (total + 2);
      const k = i * 199 + seed * 17 + pass * 41;
      const cy = -54 - t * 360;
      const side = i % 2 ? -1 : 1;
      const env = Math.sin(Math.pow(t, 0.85) * Math.PI);
      const span = (0.28 + 0.72 * Math.pow(Math.max(0.05, env), 0.55)) * 224;
      const ex = side * span * (0.04 + 0.96 * seed01(k));
      const ey = cy - 4 - 32 * seed01(k + 2);
      if (pass === 0 && idx % 5 === 0 && t < 0.72) stem(0, cy + 28, ex * 0.78, ey + 8, 1.5, "#6a6349");

      const size = (t > 0.8 ? 13 : 15) + 17 * seed01(k + 7);
      const width = size * (0.50 + 0.22 * seed01(k + 6));
      a.save();
      a.translate(ex, ey);
      a.rotate(side * (-1.15 + 1.05 * seed01(k + 9)));

      a.beginPath();
      a.moveTo(0, -size);
      a.bezierCurveTo(width, -size * 0.52, width, size * 0.28, 0, size);
      a.bezierCurveTo(-width, size * 0.36, -width, -size * 0.55, 0, -size);
      a.fillStyle = shades[Math.floor(seed01(k + 22) * shades.length)];
      a.fill();

      // Subtle midrib & leaf edge highlight for sunlit botanical crispness
      if (pass === 1 && idx % 2 === 0) {
        a.strokeStyle = "rgba(196, 214, 152, 0.24)";
        a.lineWidth = 1;
        a.beginPath();
        a.moveTo(0, -size * 0.76);
        a.lineTo(0, size * 0.72);
        a.stroke();
      }
      a.restore();
    }
  }

  const x = new T.CanvasTexture(c);
  x.colorSpace = T.SRGBColorSpace;
  x.anisotropy = 4;
  return x;
}

export function drawCanopy(trees, hi, centre, toScene) {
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
    float swayH = clamp((position.y + 0.35) * 0.45, 0.0, 1.2);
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
    alphaTest: 0.32,
    side: T.DoubleSide,
    roughness: 0.58,
    metalness: 0.0,
    specularIntensity: 0.28,
    envMapIntensity: 0.75,
  });
  leafMat.customProgramCacheKey = () => "nz-leaf-sss-v1";
  leafMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.uniforms.uWindStrength = uniforms.uWindStrength;
    sh.uniforms.uSunDir = uniforms.uSunDir;
    sh.uniforms.uSunWarmth = uniforms.uSunWarmth;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uWindStrength;\nvarying float vLeafY;\nvarying vec3 vLeafWorldPos;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvLeafY = clamp((position.y + 0.35) * 0.45, 0.0, 1.0);\n${WIND_VERTEX_GLSL}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n{\n  vec4 wp = vec4(transformed, 1.0);\n  #ifdef USE_INSTANCING\n    wp = instanceMatrix * wp;\n  #endif\n  wp = modelMatrix * wp;\n  vLeafWorldPos = wp.xyz;\n}`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uSunDir;\nuniform float uSunWarmth;\nvarying float vLeafY;\nvarying vec3 vLeafWorldPos;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= mix(0.80, 1.08, vLeafY);")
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
    alphaTest: 0.32,
    side: T.DoubleSide,
  });
  depth.customProgramCacheKey = () => "nz-leaf-depth-v1";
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

  // Crossed 4-plane volumetric bough cluster (zero edge-on vanishing cards from elevated solar angles)
  const card = (() => {
    const specs = [
      { rx: 0.08, ry: 0.0, ty: 0.68, sy: 1.0 },
      { rx: 0.18, ry: Math.PI / 3, ty: 0.70, sy: 0.96 },
      { rx: -0.18, ry: -Math.PI / 3, ty: 0.70, sy: 0.96 },
      { rx: 1.05, ry: Math.PI / 6, ty: 1.02, sy: 0.86 },
    ];
    const pos = [], norm = [], uv = [], idx = [];
    const m = new T.Matrix4(), qTmp = new T.Quaternion(), eTmp = new T.Euler(), sTmp = new T.Vector3(), pTmp = new T.Vector3(), nTmp = new T.Vector3();
    specs.forEach((sp, si) => {
      const baseV = si * 4;
      m.compose(pTmp.set(0, sp.ty, 0), qTmp.setFromEuler(eTmp.set(sp.rx, sp.ry, 0, "YXZ")), sTmp.set(1, sp.sy, 1));
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
      nTmp.set(0, 0, 1).applyQuaternion(qTmp).normalize();
      for (let c = 0; c < 4; c++) {
        pTmp.set(corners[c][0], corners[c][1], 0).applyMatrix4(m);
        pos.push(pTmp.x, pTmp.y, pTmp.z);
        norm.push(nTmp.x, nTmp.y, nTmp.z);
        uv.push(uvs[c][0], uvs[c][1]);
      }
      idx.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
    });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(norm, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  })();
  const stem = new T.CylinderGeometry(0.40, 1, 1, hi ? 6 : 5, 1).translate(0, 0.5, 0);
  const matrices = [], colours = [], sticks = [];
  const p = new T.Vector3(), s = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), Y = new T.Vector3(0, 1, 0), v = new T.Vector3();
  // soft New Zealand greens (olive, kānuka grey-green, deeper broadleaf), multiplied over the leaf atlas: calm, not neon
  const hues = ["#a9b48f", "#b4bd98", "#9daa86", "#bcc3a0", "#a3ae8a", "#b0b894", "#98a582"].map((x) => new T.Color(x));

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
    const cardCount = big ? (hi ? (near ? 60 : 48) : 28) : hi ? 20 : 14;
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
    for (let j = 0; j < cardCount; j++) {
      const a = yaw + j * 2.39996, h0 = seed01(k + j * 17), h1 = seed01(k + j * 53 + 1), h2 = seed01(k + j * 13 + 20);
      const tier = j / cardCount;
      let fr, radFrac, shadeMul;
      if (j === 0) {
        fr = 0.84; radFrac = 0; shadeMul = 1.15;
      } else if (tier < 0.26) {
        // Inner core wrapping the trunk fork and branch origins
        fr = 0.28 + 0.32 * h0;
        radFrac = 0.04 + 0.34 * Math.sqrt(h1);
        shadeMul = 0.64 + 0.28 * fr;
      } else if (tier < 0.74) {
        // Mid volumetric canopy dome
        fr = 0.30 + 0.48 * h0;
        radFrac = (0.28 + 0.54 * Math.sqrt(h1)) * Math.sqrt(Math.max(0.22, 1 - ((fr - 0.54) / 0.50) ** 2));
        shadeMul = 0.72 + 0.46 * fr + 0.14 * h2;
      } else {
        // Sunlit upper crown cap
        fr = 0.66 + 0.22 * h0;
        radFrac = 0.12 + 0.46 * Math.sqrt(h1);
        shadeMul = 0.88 + 0.34 * fr + 0.14 * h2;
      }
      const r = radFrac * radius;
      const wx = Math.max(radius * (0.36 + 0.20 * h2), Math.min(3.4, height * 0.11));
      const hy = Math.min(wx * 1.4, height * (0.15 + 0.06 * h1), Math.max(0.45, height * (1.02 - fr) / 1.55));
      const yaw2 = a + (h0 - 0.5) * 1.45;
      p.copy(base).add(new T.Vector3(Math.cos(a) * r, height * fr, Math.sin(a) * r));
      q.setFromEuler(e.set((h2 - 0.5) * 0.85, yaw2, (h1 - 0.5) * 0.95, "YXZ"));
      matrices.push(new T.Matrix4().compose(p, q, s.set(wx, hy, wx)));
      colours.push(mainHue.clone().lerp(hues[(i + j * 3) % hues.length], 0.25).multiplyScalar(shadeMul));
    }
  });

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
