import{Cr as e,Wt as t,Yn as n,_ as r,c as i,l as a}from"./three.core-CNMQb0cp.js";import{p as o}from"./fish-shadow-BeRHfayQ.js";import{n as s}from"./quality-CLzVfoMz.js";import{n as c,r as l}from"./shaft-CvCdFvUn.js";var u=`
uniform float uTime; uniform float uFocus; uniform float uAperture; uniform float uPx;
uniform vec3 uLight; uniform vec3 uLightDir; uniform float uCone; uniform float uWater;
${c}
// 光の筋（water.ts の WaterPass と同じ計算。shaft.ts）：照明の円すいの中で、水面の揺らぎが集めた光の筋の中だけ明るい
float shaftAt(vec3 p) {
  vec3 ld = normalize(p - uLight);
  float cone = shaftCone(dot(ld, uLightDir), uCone);
  float dw = uWater - p.y;
  vec2 q = p.xz - ld.xz * (dw / max(-ld.y, 0.2));
  return cone * shaftLight(q, dw, uTime) * exp(-uShFade * dw);
}
uniform vec3 uMin; uniform vec3 uMax;
attribute vec4 aSeed;
varying float vA; varying float vSoft;
void main(){
  vec3 size = uMax - uMin;
  vec3 p = position;
  // ゆっくり漂う（少し沈み、横に揺れる）
  p.y -= uTime * (0.002 + 0.004 * aSeed.x);
  p.x += sin(uTime * 0.21 + aSeed.y * 30.0) * 0.02 + uTime * 0.003;
  p.z += cos(uTime * 0.17 + aSeed.z * 30.0) * 0.015;
  p = uMin + mod(p - uMin, size);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float dist = -mv.z;
  float coc = abs(dist - uFocus) / max(dist, 0.05) * uAperture;
  float base = (0.0007 + 0.0012 * aSeed.w) * uPx / dist;
  float s = base + coc * uPx * 0.012;
  gl_PointSize = clamp(s, 1.0, 90.0);
  // ぼけるほど薄く（光の量は同じ）
  vA = (0.35 + 0.65 * aSeed.w) * clamp((base * base + 1.5) / (s * s + 1.5), 0.02, 1.0);
  // 上からの光：上ほど明るい、奥は暗い
  // 粒は光の筋の中でだけ光る（筋の外はほとんど見えない）
  vA *= 0.12 + 0.95 * shaftAt(p);
  vA *= smoothstep(-0.4, 0.15, p.z);
  vSoft = clamp(coc * 3.0, 0.0, 1.0);
  gl_Position = projectionMatrix * mv;
}`,d=`
uniform vec3 uColor;
varying float vA; varying float vSoft;
void main(){
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = length(q);
  // ピントが合うと小さな点、外れると縁が少し明るい円（レンズのぼけ）
  float sharp = smoothstep(1.0, 0.2, r);
  float bokeh = smoothstep(1.0, 0.85, r) * (0.75 + 0.25 * smoothstep(0.5, 0.95, r));
  float a = mix(sharp, bokeh, vSoft) * vA;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor * a, a);
}`;function f(c,f,p,m){let{w:h,d:g,water:_}=o,v=Math.round(2600*s.particles),y=new Float32Array(v*3),b=new Float32Array(v*4);for(let e=0;e<v;e++)y[e*3]=(Math.random()-.5)*h,y[e*3+1]=.05+Math.random()*(_-.06),y[e*3+2]=(Math.random()-.5)*g,b[e*4]=Math.random(),b[e*4+1]=Math.random(),b[e*4+2]=Math.random(),b[e*4+3]=Math.random()**3;let x=new a;x.setAttribute(`position`,new i(y,3)),x.setAttribute(`aSeed`,new i(b,4));let S=new n({uniforms:{uTime:f,uFocus:c.dist,uAperture:c.aperture,uPx:p,uMin:{value:new e(-h/2,.05,-g/2)},uMax:{value:new e(h/2,_-.01,g/2)},uLight:{value:m.position},uLightDir:{value:m.target.position.clone().sub(m.position).normalize()},uCone:{value:Math.cos(m.angle)},uWater:{value:_},...l,uColor:{value:new r().setRGB(.75,.8,1)}},vertexShader:u,fragmentShader:d,transparent:!0,depthWrite:!1,blending:2}),C=new t(x,S);return C.frustumCulled=!1,C.userData.noDepth=!0,C}export{f as t};