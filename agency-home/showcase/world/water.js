// The inlet's open water: a real planar mirror of the world (the house, the pōhutukawa, the banks and the sky, rippled by
// the swell), Fresnel-weighted like real water, over clear shallows that show the rock and sand below with sunlit
// caustics, deepening to dark green-blue in the channel. Phones (low) keep the analytic sky reflection, no mirror pass.
// The caustics follow the lab pool studio's Worley caustics (nz-planting-studio/studio-src/src/extras/caustics.js).
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
const {
  uniform, float, vec2, vec3, positionWorld, cameraPosition, mix, max, clamp, smoothstep, exp, pow, length, normalize,
  dot, reflect, abs, mx_noise_float, mx_worley_noise_float, time, texture, screenUV, reflector,
} = THREE.TSL;

// Real water: Schlick with F0 = 0.02 (n = 1.33)
const fresnel = (ndv) => float(0.02).add(float(0.98).mul(pow(float(1.0).sub(ndv), 5.0)));

export function makeInletWater({ ru, normTex, depthAt, low = false, wl = 0, mouthZ = 72, uCave = uniform(0), resolutionScale = 0.5 }) {
  const uMirror = uniform(1);   // 0 turns the mirror off (it then shows the sky only); main.js keeps it on while the water is in view
  let refl = null;
  if (!low) {
    refl = reflector({ resolutionScale, bounces: false });
    refl.target.rotateX(-Math.PI / 2);
    refl.target.position.y = wl;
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

  const parts = () => {
    const N = normalize(vec3(nm.x.mul(0.16), 1.0, nm.y.mul(0.16)));
    const V = normalize(cameraPosition.sub(p));
    const ndv = max(dot(N, V), 0.0);
    const F = fresnel(ndv);
    const R = reflect(V.negate(), N);
    const sky = mix(mix(ru.skyH, ru.skyM, clamp(R.y.mul(2.4), 0.0, 1.0)), ru.skyZ, clamp(R.y.sub(0.35).mul(1.5), 0.0, 0.75));
    const mirror = refl ? mix(sky, refl.rgb, uMirror) : sky.mul(0.9);
    const H = normalize(ru.sunDir.add(V));
    const nh = max(dot(N, H), 0.0);
    const spec = pow(nh, 260.0).mul(3.2).add(pow(nh, 40.0).mul(0.1)).mul(ru.day);

    // body: Beer-Lambert from the bank-shape depth; clear green over the shallows, dark green-blue in the channel
    const d = depthAt(p);
    const shallowCol = mix(vec3(0.02, 0.07, 0.06), vec3(0.09, 0.27, 0.22), ru.day);
    const deepCol = mix(vec3(0.004, 0.018, 0.026), vec3(0.008, 0.05, 0.07), ru.day);
    let body = mix(deepCol, shallowCol, exp(d.mul(-0.75)));
    // sunlit caustics on the shallow bed (two Worley layers, as the pool studio)
    const cUv = p.xz.mul(1.25).add(nm.xy.mul(0.35));
    const ca1 = mx_worley_noise_float(vec3(cUv.x, cUv.y, time.mul(0.34)));
    const ca2 = mx_worley_noise_float(vec3(cUv.x.mul(1.37).add(3.1), cUv.y.mul(1.37).sub(1.7), time.mul(0.43).add(5.0)));
    const net1 = smoothstep(0.3, 0.82, ca1), net2 = smoothstep(0.3, 0.82, ca2);
    const caust = pow(net1.mul(net2), 1.35).mul(2.0).add(net1.add(net2).mul(0.12));
    const shallowCaust = caust.mul(exp(d.mul(-0.78))).mul(smoothstep(0.02, 0.18, d)).mul(smoothstep(36.0, 8.0, dist)).mul(ru.day);
    // the caustic light lies on the bed, so it shows through the clear water whatever the body's own opacity
    const bedLight = vec3(0.62, 0.86, 0.78).mul(shallowCaust).mul(0.95);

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
  return { mat, refl, uMirror };
}
