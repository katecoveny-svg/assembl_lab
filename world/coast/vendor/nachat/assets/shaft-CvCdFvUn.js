import{_ as e}from"./three.core-CNMQb0cp.js";var t={strength:{value:.02},color:new e().setRGB(.55,.62,.95),floor:{value:.2},soft:{value:.45},softDepth:{value:.55},cone:{value:.18},fade:{value:1.6},scale:{value:1},speed:{value:1},blur:{value:1.5}},n={uShFloor:t.floor,uShSoft:t.soft,uShSoftD:t.softDepth,uShCone:t.cone,uShFade:t.fade,uShScale:t.scale,uShSpeed:t.speed},r=`
uniform float uShFloor; uniform float uShSoft; uniform float uShSoftD; uniform float uShCone; uniform float uShFade; uniform float uShScale; uniform float uShSpeed;
float shH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float shN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(shH(i), shH(i + vec2(1,0)), f.x), mix(shH(i + vec2(0,1)), shH(i + vec2(1,1)), f.x), f.y); }
float shaftLight(vec2 q, float depthW, float t) {
  t *= uShSpeed;
  q *= uShScale;
  // k：ぼやけ具合（0〜1）。深いほど細かい揺らぎが消え、筋の境目がなだらかになる
  float k = clamp(uShSoft + uShSoftD * clamp(depthW / 0.5, 0.0, 1.0), 0.0, 1.0);
  float a = shN(q * 7.0 + vec2(t * 0.12, -t * 0.08));
  float b = shN(q * 15.0 - vec2(t * 0.2, t * 0.15) + 3.1);
  float v = a * (0.65 + 0.25 * k) + b * (0.35 - 0.25 * k);
  return uShFloor + (1.0 - uShFloor) * smoothstep(0.46 - 0.2 * k, 0.94, v);
}
float shaftCone(float c, float cosCone) { return smoothstep(cosCone, cosCone + uShCone, c); }
`;export{r as n,n as r,t};