// Regenerated from the live studio-v9.2 bundle (see studio-src/README.md).
import { Color, DoubleSide, FrontSide, Vector2, Vector3, Vector4 } from 'three';
import { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, clamp, cos, dot, float, fract, max, min, mix, mx_noise_float, normalMap as of_, normalViewGeometry, normalWorld, normalize, positionLocal, positionWorld, pow, sin, smoothstep as smoothstep$1, texture, time, uniform, uv as uv$1, vec2, vec3 } from 'three/tsl';

function createSharedUniforms() {
  return {
    uMonth: uniform(11.4),
    uYear: uniform(4),
    uWindStrength: uniform(0.85),
    uWindDir: uniform(new Vector2(0.82, 0.57)),
    uSunDir: uniform(new Vector3(0.45, 0.72, -0.52).normalize()),
    uPhotoMode: uniform(0),
    uModelMode: uniform(0),
    // paint studios: mown stripes and broad tonal drift on the lawn (0 keeps the plain v9.2 lawn)
    uLawnRich: uniform(document.documentElement.classList.contains('pui') ? 1 : 0)
  };
}
function createBotanicalCardMaterial(plant, atlasTex, shared, speciesTintHex = "#ffffff") {
  const leafRough = typeof plant.leafRoughness == "number" ? Math.max(0.66, plant.leafRoughness) : plant.category === "architectural" ? 0.68 : 0.84;
  const mat = new MeshStandardNodeMaterial({
    roughness: leafRough,
    metalness: 0,
    envMapIntensity: plant.category === "architectural" ? 0.025 : 0.015,
    side: DoubleSide,
    alphaTest: 0.5,
    transparent: false
  });
  const uBloomStart = uniform(plant.bloomStart);
  const uBloomEnd = uniform(plant.bloomEnd);
  const uDeciduous = uniform(plant.deciduous);
  const uWinterTint = uniform(new Color(plant.winterColor));
  const uSpeciesTint = uniform(new Color(speciesTintHex));
  const uLeafRoughness = uniform(leafRough);
  const uGrowthCurve = uniform(new Vector4(plant.growth[0], plant.growth[1], plant.growth[2], plant.growth[3]));
  const aTipness = attribute("aTipness", "float");
  const aPartType = attribute("aPartType", "float");
  const aInstVar = attribute("aInstVar", "vec4");
  const aInstRoot = attribute("aInstRoot", "vec3");
  const getYearScale = Fn(() => {
    const y = shared.uYear;
    const s13 = mix(uGrowthCurve.x, uGrowthCurve.y, clamp(y.sub(1).div(2), 0, 1));
    const s35 = mix(uGrowthCurve.y, uGrowthCurve.z, clamp(y.sub(3).div(2), 0, 1));
    const s510 = mix(uGrowthCurve.z, uGrowthCurve.w, clamp(y.sub(5).div(5), 0, 1));
    const s1015 = mix(uGrowthCurve.w, float(1), clamp(y.sub(10).div(5), 0, 1));
    const low = mix(s13, s35, smoothstep$1(2.9, 3.1, y));
    const mid = mix(low, s510, smoothstep$1(4.9, 5.1, y));
    return mix(mid, s1015, smoothstep$1(9.9, 10.1, y));
  });
  const getBloomFactor = Fn(() => {
    const m = shared.uMonth;
    const wraps = uBloomStart.greaterThan(uBloomEnd);
    const inNormal = smoothstep$1(uBloomStart.sub(0.9), uBloomStart.add(0.4), m).mul(float(1).sub(smoothstep$1(uBloomEnd.sub(0.4), uBloomEnd.add(0.9), m)));
    const inWrapA = smoothstep$1(uBloomStart.sub(0.9), uBloomStart.add(0.4), m);
    const inWrapB = float(1).sub(smoothstep$1(uBloomEnd.sub(0.4), uBloomEnd.add(0.9), m));
    const inWrap = clamp(inWrapA.add(inWrapB), 0, 1);
    return uBloomStart.lessThan(float(12.5)).select(wraps.select(inWrap, inNormal), float(0));
  });
  const getWinterFactor = Fn(() => {
    const distFromJuly = shared.uMonth.sub(6.5).abs();
    return float(1).sub(smoothstep$1(1.2, 3.6, distFromJuly));
  });
  mat.positionNode = Fn(() => {
    const yearScale = getYearScale();
    const winter = getWinterFactor();
    let rel = positionLocal.sub(aInstRoot);
    rel = rel.mul(yearScale);
    const winterShrink = float(1).sub(winter.mul(uDeciduous).mul(0.28));
    rel = rel.mul(winterShrink);
    const flex = aTipness.mul(aTipness).mul(shared.uWindStrength);
    const phase = aInstVar.z.mul(6.2831);
    const anchorXZ = vec2(aInstVar.x, aInstVar.y);
    const gustCoord = anchorXZ.mul(0.18).sub(shared.uWindDir.mul(time.mul(0.62)));
    const gust = mx_noise_float(gustCoord).mul(0.5).add(0.5);
    const primary = sin(time.mul(1.85).add(phase).add(anchorXZ.x.mul(0.45))).mul(0.072);
    const crossOsc = cos(time.mul(2.6).add(phase.mul(1.3)).add(anchorXZ.y.mul(0.55))).mul(0.026);
    const flutter = sin(time.mul(7.8).add(rel.x.mul(6.5)).add(rel.z.mul(6.5)).add(phase)).mul(0.015);
    const dispX = shared.uWindDir.x.mul(gust.mul(0.105).add(primary).add(flutter)).sub(shared.uWindDir.y.mul(crossOsc)).mul(flex);
    const dispZ = shared.uWindDir.y.mul(gust.mul(0.105).add(primary).add(flutter)).add(shared.uWindDir.x.mul(crossOsc)).mul(flex);
    const bendSq = dispX.mul(dispX).add(dispZ.mul(dispZ));
    const displacedRel = vec3(rel.x.add(dispX), max(float(-0.02), rel.y.sub(bendSq.mul(0.24))), rel.z.add(dispZ));
    return aInstRoot.add(displacedRel);
  })();
  const texSample = texture(atlasTex, uv$1());
  const isCard = smoothstep$1(0.25, 0.75, aPartType);
  const cardViewDir = normalize(cameraPosition.sub(positionWorld));
  const cardEdgeFade = smoothstep$1(float(0.14), float(0.38), dot(normalWorld, cardViewDir).abs());
  mat.opacityNode = mix(float(1), texSample.a.mul(cardEdgeFade), isCard);
  mat.colorNode = Fn(() => {
    const winter = getWinterFactor();
    const bloom = getBloomFactor();
    const trunkGrain = mx_noise_float(vec2(uv$1().x.mul(18), uv$1().y.mul(36))).mul(0.18);
    const trunkCol = vec3(0.21, 0.15, 0.11).mul(float(0.92).add(trunkGrain));
    const richLeaf = pow(clamp(texSample.rgb, 0, 1), vec3(1.22, 1.18, 1.24)).mul(uSpeciesTint);
    let col = mix(trunkCol, richLeaf, isCard);
    const hue = aInstVar.w;
    const warmShift = vec3(float(1).add(hue.mul(0.08)), float(1).add(hue.mul(0.04)), float(1).sub(hue.mul(0.06)));
    col = col.mul(warmShift);
    const bloomBoost = float(0.92).add(bloom.mul(0.14));
    col = col.mul(mix(float(1), bloomBoost, isCard));
    col = mix(col, col.mul(uWinterTint.add(vec3(0.45, 0.45, 0.45))), winter.mul(isCard).mul(0.12));
    const baseAO = mix(float(0.36), float(0.92), smoothstep$1(0, 0.4, aTipness));
    return col.mul(baseAO);
  })();
  mat.roughnessNode = Fn(() => {
    const leafR = clamp(uLeafRoughness.sub(aTipness.mul(0.08)), 0.22, 0.86);
    const barkR = float(0.92);
    return mix(barkR, leafR, isCard);
  })();
  mat.emissiveNode = Fn(() => {
    const viewDir = normalize(cameraPosition.sub(positionWorld));
    const backLight = pow(clamp(dot(viewDir, shared.uSunDir.negate()), 0, 1), float(2.5));
    const wrapLight = clamp(dot(normalWorld, shared.uSunDir).mul(0.5).add(0.5), 0, 1);
    const sssStrength = backLight.mul(0.14).add(wrapLight.mul(0.03)).mul(aTipness.mul(0.55).add(0.45));
    return pow(clamp(texSample.rgb, 0, 1), vec3(1.2)).mul(uSpeciesTint).mul(vec3(0.92, 0.96, 0.54)).mul(sssStrength);
  })();
  return mat;
}
function createProceduralBotanicalMaterial(plant, shared, petalAttachment, paint = false) {
  const mat = new MeshStandardNodeMaterial({
    roughness: 0.8,
    metalness: 0,
    envMapIntensity: 0.14,
    side: DoubleSide
  });
  const uBloomStart = uniform(plant.bloomStart);
  const uBloomEnd = uniform(plant.bloomEnd);
  const uDeciduous = uniform(plant.deciduous);
  const uWinterTint = uniform(new Color(plant.winterColor));
  const uGrowthCurve = uniform(new Vector4(plant.growth[0], plant.growth[1], plant.growth[2], plant.growth[3]));
  const aColor = attribute("color", "vec3");
  const aTipness = attribute("aTipness", "float");
  const aPartType = attribute("aPartType", "float");
  const aInstVar = attribute("aInstVar", "vec4");
  const getYearScale = Fn(() => {
    const y = shared.uYear;
    const s13 = mix(uGrowthCurve.x, uGrowthCurve.y, clamp(y.sub(1).div(2), 0, 1));
    const s35 = mix(uGrowthCurve.y, uGrowthCurve.z, clamp(y.sub(3).div(2), 0, 1));
    const s510 = mix(uGrowthCurve.z, uGrowthCurve.w, clamp(y.sub(5).div(5), 0, 1));
    const s1015 = mix(uGrowthCurve.w, float(1), clamp(y.sub(10).div(5), 0, 1));
    const low = mix(s13, s35, smoothstep$1(2.9, 3.1, y));
    const mid = mix(low, s510, smoothstep$1(4.9, 5.1, y));
    return mix(mid, s1015, smoothstep$1(9.9, 10.1, y));
  });
  const getBloomFactor = Fn(() => {
    const m = shared.uMonth;
    const wraps = uBloomStart.greaterThan(uBloomEnd);
    const inNormal = smoothstep$1(uBloomStart.sub(0.9), uBloomStart.add(0.4), m).mul(float(1).sub(smoothstep$1(uBloomEnd.sub(0.4), uBloomEnd.add(0.9), m)));
    const inWrapA = smoothstep$1(uBloomStart.sub(0.9), uBloomStart.add(0.4), m);
    const inWrapB = float(1).sub(smoothstep$1(uBloomEnd.sub(0.4), uBloomEnd.add(0.9), m));
    const inWrap = clamp(inWrapA.add(inWrapB), 0, 1);
    return uBloomStart.lessThan(float(12.5)).select(wraps.select(inWrap, inNormal), float(0));
  });
  const getWinterFactor = Fn(() => {
    const distFromJuly = shared.uMonth.sub(6.5).abs();
    return float(1).sub(smoothstep$1(1.2, 3.6, distFromJuly));
  });
  mat.positionNode = Fn(() => {
    const yearScale = getYearScale();
    const winter = getWinterFactor();
    const bloom = getBloomFactor();
    const isFlower = smoothstep$1(1.5, 1.9, aPartType);
    const flowerScale = mix(float(1), float(0.62).add(bloom.mul(0.44)), isFlower);
    const winterShrink = float(1).sub(winter.mul(uDeciduous).mul(0.28));
    // three r187 applies the instance matrix before positionNode, so positionLocal is already placed: grow and
    // shrink about the plant's own root (aInstRoot), not the scene origin (that pulled every plant towards the
    // middle of the garden by up to 40% of its distance at the default growth)
    const aInstRoot = attribute("aInstRoot", "vec3");
    const local = positionLocal.sub(aInstRoot);
    const rel = (petalAttachment ? local.add(attribute("aPetalOffset", "vec3").mul(flowerScale.sub(1))) : local.mul(flowerScale)).mul(yearScale).mul(winterShrink);
    const flex = aTipness.mul(aTipness).mul(shared.uWindStrength);
    const phase = aInstVar.z.mul(6.2831);
    const anchorXZ = vec2(aInstVar.x, aInstVar.y);
    const gustCoord = anchorXZ.mul(0.18).sub(shared.uWindDir.mul(time.mul(0.62)));
    const gust = mx_noise_float(gustCoord).mul(0.5).add(0.5);
    const primary = sin(time.mul(1.85).add(phase).add(anchorXZ.x.mul(0.45))).mul(0.056);
    const crossOsc = cos(time.mul(2.5).add(phase.mul(1.3)).add(anchorXZ.y.mul(0.55))).mul(0.02);
    const dispX = sin(time.mul(7.4).add(rel.x.mul(5.8)).add(rel.z.mul(5.8)).add(phase.mul(1.7))).mul(0.014).mul(smoothstep$1(float(0.35), float(1), aTipness));
    const dispX_2 = shared.uWindDir.x.mul(gust.mul(0.085).add(primary).add(dispX)).sub(shared.uWindDir.y.mul(crossOsc)).mul(flex);
    const dispZ = shared.uWindDir.y.mul(gust.mul(0.085).add(primary).add(dispX)).add(shared.uWindDir.x.mul(crossOsc)).mul(flex);
    const bendSq = dispX_2.mul(dispX_2).add(dispZ.mul(dispZ));
    return vec3(rel.x.add(dispX_2), max(float(-0.015), rel.y.sub(bendSq.mul(0.22))), rel.z.add(dispZ)).add(aInstRoot);
  })();
  mat.colorNode = Fn(() => {
    const winter = getWinterFactor();
    const bloom = getBloomFactor();
    const isFoliage = smoothstep$1(0.4, 0.8, aPartType);
    const isFlower = smoothstep$1(1.5, 1.9, aPartType);
    const isFoliage_2 = isFoliage.mul(float(1).sub(isFlower));
    let col = aColor;
    const hue = aInstVar.w;
    const warmShift = vec3(float(1).add(hue.mul(0.06)), float(1).add(hue.mul(0.03)), float(1).sub(hue.mul(0.05)));
    col = col.mul(warmShift);
    const w_ = vec3(0.76, 0.82, 0.8);
    const S_ = vec3(1.1, 1.07, 0.9);
    const M_ = mix(w_, S_, smoothstep$1(float(0.1), float(0.92), aTipness));
    col = col.mul(mix(vec3(1, 1, 1), M_, isFoliage_2));
    col = col.mul(mix(float(1), float(0.95).add(bloom.mul(0.16)), isFlower));
    col = mix(col, col.mul(uWinterTint.add(vec3(0.42, 0.42, 0.42))), winter.mul(isFoliage_2).mul(0.12));
    const baseAO = mix(float(0.5), float(1), smoothstep$1(0, 0.4, aTipness));
    // paint studios: bark keeps its own colour (the deep root shading turned trunks black)
    if (paint) return col.mul(mix(baseAO, mix(float(0.8), float(1), smoothstep$1(0, 0.25, aTipness)), float(1).sub(smoothstep$1(0.2, 0.6, aPartType))));
    return col.mul(baseAO);
  })();
  // paint studios, feature trees ('canopy'): leaves are lit from whichever side faces the camera (soft, translucent
  // canopies, no black backs). The geometry normals are already bent outward from the crown.
  if (paint === 'canopy') mat.normalNode = normalViewGeometry;
  mat.roughnessNode = Fn(() => {
    const isBark = float(1).sub(smoothstep$1(0.2, 0.6, aPartType));
    const leafR = clamp(float(0.86).sub(aTipness.mul(0.14)), 0.72, 0.86);
    return mix(leafR, float(0.92), isBark);
  })();
  mat.emissiveNode = Fn(() => {
    const m_ = smoothstep$1(0.4, 0.85, aPartType);
    const isBark = smoothstep$1(1.5, 1.9, aPartType);
    const A_ = normalize(cameraPosition.sub(positionWorld));
    const y_ = pow(clamp(dot(A_, shared.uSunDir.negate()), 0, 1), float(2.8));
    const x_ = clamp(dot(normalWorld, shared.uSunDir).mul(0.45).add(0.45), 0, 1);
    const b_ = aTipness.mul(0.65).add(0.35);
    const v_ = y_.mul(0.11).add(x_.mul(0.025)).mul(b_).mul(m_);
    const T_ = mix(vec3(0.82, 0.94, 0.48), vec3(1, 0.96, 0.92), isBark);
    return aColor.mul(T_).mul(v_);
  })();
  return mat;
}
function createTerrainNodeMaterial(splatTexA, splatTexB, splatTexC, surfaceTextures, terrainSize, shared, normalTextures = null) {
  const mat = new MeshStandardNodeMaterial({
    roughness: 0.92,
    metalness: 0.01,
    envMapIntensity: 0.25,
    alphaTest: 0.08,
    transparent: false
  });
  const tileScale = float(terrainSize / 3.2);
  const chipScale = float(terrainSize / 2.6);
  const paverScale = float(terrainSize / 2.4);
  mat.colorNode = Fn(() => {
    const st = uv$1();
    const tiledUV = st.mul(tileScale);
    const chipUV = st.mul(chipScale);
    const paverUV = st.mul(paverScale);
    const wA = texture(splatTexA, st);
    const wB = texture(splatTexB, st);
    const wC = texture(splatTexC, st);
    const c0LawnBase = texture(surfaceTextures.lawn, tiledUV).rgb;
    const lawnRich = shared && shared.uLawnRich ? shared.uLawnRich : float(0);
    const lawnXZ = vec2(positionWorld.x, positionWorld.z);
    const stripe = smoothstep$1(float(-0.3), float(0.3), sin(positionWorld.x.add(positionWorld.z.mul(0.22)).mul(2.4))).mul(2).sub(1);
    const lawnN1 = mx_noise_float(lawnXZ.mul(0.33));
    const lawnN2 = mx_noise_float(lawnXZ.mul(0.07)).mul(0.5).add(0.5);
    const lawnTone = mix(vec3(0.88, 0.98, 0.95), vec3(1.07, 1.03, 0.84), lawnN2).mul(float(1).add(stripe.mul(0.065)).add(lawnN1.mul(0.08)));
    const lawnCol = c0LawnBase.mul(lawnTone);
    const lawnLum = dot(lawnCol, vec3(0.3, 0.59, 0.11));
    const c0Lawn = mix(c0LawnBase, mix(vec3(lawnLum), lawnCol, 0.82), lawnRich);
    const uModelIvory = uniform(new Color(16250354));
    const uModelGrid = uniform(new Color(14209996));
    const uModelMajor = uniform(new Color(12959670));
    const gx = abs(fract(positionWorld.x.add(0.5)).sub(0.5));
    const gz = abs(fract(positionWorld.z.add(0.5)).sub(0.5));
    const gMin = min(gx, gz);
    const line1m = float(1).sub(smoothstep$1(float(0.008), float(0.022), gMin));
    const gx5 = abs(fract(positionWorld.x.mul(0.2).add(0.5)).sub(0.5));
    const gz5 = abs(fract(positionWorld.z.mul(0.2).add(0.5)).sub(0.5));
    const line5m = float(1).sub(smoothstep$1(float(0.002), float(0.006), min(gx5, gz5)));
    const gridCol = mix(mix(uModelIvory, uModelGrid, line1m.mul(0.92)), uModelMajor, line5m.mul(0.55));
    const c0 = mix(c0Lawn, gridCol, shared && shared.uModelMode ? shared.uModelMode : float(0));
    const c1 = texture(surfaceTextures.mulch, tiledUV.mul(1.25)).rgb;
    const c2 = texture(surfaceTextures.pine_bark, tiledUV.mul(1.15)).rgb;
    const c3 = texture(surfaceTextures.woodchip, tiledUV.mul(1.25)).rgb;
    const c4 = texture(surfaceTextures.greywacke, chipUV.mul(1.35)).rgb;
    const c5 = texture(surfaceTextures.limestone, chipUV.mul(1.3)).rgb;
    const c6 = texture(surfaceTextures.pebbles, tiledUV.mul(1.3)).rgb;
    const c7 = texture(surfaceTextures.black_stones, tiledUV.mul(1.3)).rgb;
    const c8 = texture(surfaceTextures.pavers, paverUV).rgb;
    const c9 = texture(surfaceTextures.schist, paverUV.mul(0.85)).rgb;
    const c10 = texture(surfaceTextures.kwila, paverUV.mul(0.9)).rgb;
    const nonZeroW = wA.g.add(wA.b).add(wA.a).add(wB.r).add(wB.g).add(wB.b).add(wB.a).add(wC.r).add(wC.g).add(wC.b);
    const wLawnEff = wA.r.mul(float(1).sub(shared.uPhotoMode));
    const total = max(wLawnEff.add(nonZeroW), float(0.001));
    const blended = c0.mul(wLawnEff).add(c1.mul(wA.g)).add(c2.mul(wA.b)).add(c3.mul(wA.a)).add(c4.mul(wB.r)).add(c5.mul(wB.g)).add(c6.mul(wB.b)).add(c7.mul(wB.a)).add(c8.mul(wC.r)).add(c9.mul(wC.g)).add(c10.mul(wC.b)).div(total);
    const isModel = shared && shared.uModelMode ? shared.uModelMode : float(0);
    const macro = mx_noise_float(vec2(positionWorld.x, positionWorld.z).mul(0.14)).mul(0.08).mul(float(1).sub(isModel.mul(wLawnEff)));
    const slopeBlend = clamp(float(1).sub(normalWorld.y), 0, 1);
    const steepEarth = vec3(0.26, 0.23, 0.18);
    return mix(blended, steepEarth, smoothstep$1(0.18, 0.55, slopeBlend).mul(wLawnEff).mul(float(1).sub(isModel)).mul(0.35)).mul(float(1).add(macro));
  })();
  if (normalTextures && normalTextures.mulch && normalTextures.greywacke && normalTextures.pavers && normalTextures.kwila) {
    const blendedNormalRGB = Fn(() => {
      const st = uv$1();
      const tiledUV = st.mul(tileScale);
      const chipUV = st.mul(chipScale);
      const paverUV = st.mul(paverScale);
      const wA = texture(splatTexA, st);
      const wB = texture(splatTexB, st);
      const wC = texture(splatTexC, st);
      const flatN = vec3(0.5, 0.5, 1);
      const nMulch = texture(normalTextures.mulch, tiledUV.mul(1.25)).rgb;
      const nChip = texture(normalTextures.greywacke, chipUV.mul(1.35)).rgb;
      const nPaver = texture(normalTextures.pavers, paverUV).rgb;
      const nKwila = texture(normalTextures.kwila, paverUV.mul(0.9)).rgb;
      const wBark = wA.g.add(wA.b).add(wA.a);
      const wAgg = wB.r.add(wB.g).add(wB.b).add(wB.a);
      const wPav = wC.r.add(wC.g);
      const wDeck = wC.b;
      const wOther = max(float(0), float(1).sub(wBark.add(wAgg).add(wPav).add(wDeck)));
      const total = max(wBark.add(wAgg).add(wPav).add(wDeck).add(wOther), float(0.001));
      return flatN.mul(wOther).add(nMulch.mul(wBark)).add(nChip.mul(wAgg)).add(nPaver.mul(wPav)).add(nKwila.mul(wDeck)).div(total);
    })();
    mat.normalNode = of_(blendedNormalRGB, vec2(0.85, 0.85));
  }
  mat.roughnessNode = Fn(() => {
    const st = uv$1();
    const wA = texture(splatTexA, st);
    const wB = texture(splatTexB, st);
    const wC = texture(splatTexC, st);
    const nonZeroW = wA.g.add(wA.b).add(wA.a).add(wB.r).add(wB.g).add(wB.b).add(wB.a).add(wC.r).add(wC.g).add(wC.b);
    const wLawnEff = wA.r.mul(float(1).sub(shared.uPhotoMode));
    const total = max(wLawnEff.add(nonZeroW), float(0.001));
    return wLawnEff.mul(0.94).add(wA.g.mul(0.95)).add(wA.b.mul(0.92)).add(wA.a.mul(0.93)).add(wB.r.mul(0.84)).add(wB.g.mul(0.82)).add(wB.b.mul(0.68)).add(wB.a.mul(0.3)).add(wC.r.mul(0.78)).add(wC.g.mul(0.76)).add(wC.b.mul(0.56)).div(total);
  })();
  mat.opacityNode = Fn(() => {
    const st = uv$1();
    const wA = texture(splatTexA, st);
    const wB = texture(splatTexB, st);
    const wC = texture(splatTexC, st);
    const nonBase = wA.g.add(wA.b).add(wA.a).add(wB.r).add(wB.g).add(wB.b).add(wB.a).add(wC.r).add(wC.g).add(wC.b);
    const paintedAlpha = smoothstep$1(float(0.06), float(0.22), nonBase);
    return mix(float(1), paintedAlpha, shared && shared.uPhotoMode ? shared.uPhotoMode : float(0));
  })();
  return mat;
}
function createFenestraParallaxMaterial(shared) {
  const mat = new MeshPhysicalNodeMaterial({
    roughness: 0.06,
    metalness: 0.08,
    ior: 1.52,
    envMapIntensity: 0.95,
    side: FrontSide
  });
  mat.colorNode = Fn(() => {
    const st = uv$1();
    const viewDir = normalize(cameraPosition.sub(positionWorld));
    const roomDepth = float(0.62);
    const parUV = clamp(st.sub(vec2(viewDir.x, viewDir.y).mul(roomDepth.mul(0.32))), 0, 1);
    const oakPlanks = sin(parUV.y.mul(48)).mul(0.04).add(0.96);
    const floorCol = vec3(0.56, 0.42, 0.27).mul(oakPlanks);
    const slatLines = sin(parUV.x.mul(62)).mul(0.07).add(0.93);
    const ceilCol = vec3(0.38, 0.29, 0.22).mul(slatLines);
    const distLamp = parUV.sub(vec2(0.5, 0.72)).length();
    const lampGlow = pow(clamp(float(1).sub(distLamp.mul(1.85)), 0, 1), float(2.2));
    const wallCol = mix(vec3(0.52, 0.48, 0.43), vec3(0.84, 0.78, 0.7), parUV.y).add(vec3(0.45, 0.34, 0.2).mul(lampGlow.mul(0.65)));
    let interior = mix(floorCol, wallCol, smoothstep$1(float(0.22), float(0.26), parUV.y));
    interior = mix(interior, ceilCol, smoothstep$1(float(0.8), float(0.84), parUV.y));
    const curtainMask = smoothstep$1(float(0.22), float(0.08), st.x).add(smoothstep$1(float(0.78), float(0.92), st.x));
    const curtainFold = sin(st.x.mul(72)).mul(0.08).add(0.92);
    const curtainCol = vec3(0.88, 0.85, 0.8).mul(curtainFold);
    interior = mix(interior, curtainCol, clamp(curtainMask, 0, 1).mul(0.72));
    const edgeVig = smoothstep$1(float(0), float(0.14), st.x).mul(smoothstep$1(float(1), float(0.86), st.x)).mul(smoothstep$1(float(0), float(0.12), st.y)).mul(smoothstep$1(float(1), float(0.88), st.y));
    interior = interior.mul(edgeVig.mul(0.35).add(0.65));
    const ndv = clamp(dot(normalWorld, viewDir).abs(), 0, 1);
    const fresnel = pow(float(1).sub(ndv), float(3.2));
    const skyTint = vec3(0.66, 0.82, 0.94);
    return mix(interior, skyTint, fresnel.mul(0.58));
  })();
  mat.emissiveNode = Fn(() => {
    const lampDist = uv$1().sub(vec2(0.5, 0.72)).length();
    const warmGlow = pow(clamp(float(1).sub(lampDist.mul(2)), 0, 1), float(2.5));
    return vec3(0.95, 0.76, 0.48).mul(warmGlow.mul(0.18));
  })();
  return mat;
}

export { createBotanicalCardMaterial, createFenestraParallaxMaterial, createProceduralBotanicalMaterial, createSharedUniforms, createTerrainNodeMaterial };
