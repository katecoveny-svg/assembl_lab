const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./vr-DkrVF7YF.js","./three.module-DNR_swuI.js","./three.core-CNMQb0cp.js","./GLTFLoader-C2LkNheZ.js","./BufferGeometryUtils-rHtXEACi.js"])))=>i.map(i=>d[i]);
import{o as e}from"./site-BOLqZVQX.js";import{B as t,Cr as n,Ct as r,D as i,Dr as a,K as o,M as s,Sr as c,Tt as l,Yn as u,_ as d,k as f,o as p}from"./three.core-CNMQb0cp.js";import{n as m,t as h}from"./Pass-DUkuvmmA.js";import{p as g,u as _}from"./fish-shadow-BeRHfayQ.js";import{n as v,t as y}from"./quality-CLzVfoMz.js";import{n as b,r as x,t as S}from"./shaft-CvCdFvUn.js";import{t as C}from"./preload-helper-DclECHGd.js";var w=class extends m{scene;camera;rt;quad;copy;constructor(e,n){super(),this.scene=e,this.camera=n,this.rt=new a(1,1,{type:o,samples:v.msaa,depthTexture:new s(1,1,t)}),this.copy=new u({uniforms:{tDiffuse:{value:this.rt.texture}},vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,fragmentShader:`uniform sampler2D tDiffuse; varying vec2 vUv;
        float ok(float v){ return (v >= 0.0 && v < 6e4) ? v : (v >= 6e4 ? 6e4 : 0.0); }
        void main(){ vec4 c = texture2D(tDiffuse, vUv); gl_FragColor = vec4(ok(c.r), ok(c.g), ok(c.b), 1.0); }`,depthTest:!1,depthWrite:!1}),this.quad=new h(this.copy)}setSize(e,t){this.rt.setSize(e,t)}lean=v.leanPost;render(e,t){e.setRenderTarget(this.rt),e.clear(),e.render(this.scene,this.camera),this.lean?this.needsSwap=!1:(e.setRenderTarget(this.renderToScreen?null:t),this.quad.render(e))}dispose(){this.rt.dispose(),this.copy.dispose(),this.quad.dispose()}},T=class extends m{camera;focus;depthRT;frame=0;maxR=.022;mat;quad;constructor(e,t,n){super(),this.camera=e,this.focus=t,this.depthRT=n,this.mat=new u({uniforms:{tDiffuse:{value:null},tDepth:{value:n.depthTexture},uNear:{value:.02},uFar:{value:20},uFocus:t.dist,uAperture:t.aperture,uRes:{value:new c(1,1)},uMaxR:{value:.02}},vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,fragmentShader:`
        #include <packing>
        uniform sampler2D tDiffuse; uniform sampler2D tDepth;
        uniform float uNear; uniform float uFar; uniform float uFocus; uniform float uAperture; uniform vec2 uRes; uniform float uMaxR;
        varying vec2 vUv;
        float zAt(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar); }
        // ぼけの半径（ピクセル）
        float cocAt(float z){ return min(uMaxR * uRes.y, abs(z - uFocus) / z * uAperture * uRes.y); }
        void main(){
          vec3 c0 = texture2D(tDiffuse, vUv).rgb;
          float z0 = zAt(vUv);
          float r0 = cocAt(z0);
          float R = uMaxR * uRes.y;
          // ぼかさない場面（全体）は、そのまま
          if (R < 0.5) { gl_FragColor = vec4(c0, 1.0); return; }
          // まわりの点は、ここまでぼけが届く割合だけ混ぜる。届かない点も数に入れ、そのときは「それまでの平均」を足す（Gustafsson の 1 回で描くぼけ）。
          // 前は届かない点を数に入れず（重みの和で割る）、手前のぼけた葉や魚の点が 1 つでも届くと、ここの色がほとんどそれになった。
          // 届くかどうかは決まった渦巻きの点の並びで決まるので、ピントの合った魚に重なる、ぼけた葉の先やふちが、のこぎりの歯のようにガビガビした
          // （使う人の意見。点ごとに渦巻きを回す案は、ざらつきになったのでやめた。ぼけの円の広さで割る案は、ピントの合った魚の細かい模様までぼけた）
          vec3 acc = c0;
          float tot = 1.0;
          const float GA = 2.39996323;
          // 集める点の数（低画質は 16。quality.ts）
          const int N = ${v.dofTaps};
          for (int i = 1; i < N; i++) {
            float fi = float(i);
            float rr = sqrt((fi - 0.5) / float(N)) * R;
            vec2 uv = vUv + vec2(cos(fi * GA), sin(fi * GA)) * rr / uRes;
            float z = zAt(uv);
            float r = cocAt(z);
            // 奥の点は、ここ（手前）のぼけより大きくぼけない（ピントの合った物の上へにじまない）
            if (z > z0) r = min(r, r0 * 2.0 + 1.0);
            float w = smoothstep(rr - 1.0, rr + 1.0, r);
            acc += mix(acc / tot, texture2D(tDiffuse, uv).rgb, w);
            tot += 1.0;
          }
          gl_FragColor = vec4(acc / tot, 1.0);
        }`}),this.quad=new h(this.mat)}setSize(e,t){this.mat.uniforms.uRes.value.set(e,t)}wanted(){return v.dof&&(!v.leanPost||this.focus.aperture.value>5e-4)}ensureDepth(e){}render(e,t,n){let r=this.mat.uniforms;r.uNear.value=this.camera.near,r.uFar.value=this.camera.far,r.uMaxR.value=this.focus.aperture.value>5e-4?this.maxR:0,r.tDiffuse.value=n.texture,e.setRenderTarget(this.renderToScreen?null:t),this.quad.render(e)}dispose(){this.mat.dispose(),this.quad.dispose()}},E=`
  #include <packing>
  uniform sampler2D tDepth;
  uniform mat4 uProjInv; uniform mat4 uCamWorld; uniform vec3 uCamPos;
  uniform vec3 uBoxMin; uniform vec3 uBoxMax;
  varying vec2 vUv;
  float wh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  // ro・rd：目と向き、tIn：水に入る所、L：水の中の長さ（0 は水を通らない）
  void waterRay(vec2 uv, out vec3 ro, out vec3 rd, out float tIn, out float L) {
    float dz = texture2D(tDepth, uv).x;
    vec4 vp = uProjInv * vec4(uv * 2.0 - 1.0, dz * 2.0 - 1.0, 1.0); vp /= vp.w;
    vec3 wp = (uCamWorld * vp).xyz;
    ro = uCamPos;
    rd = normalize(wp - ro);
    float tScene = dz >= 0.9999 ? 30.0 : length(wp - ro);
    vec3 inv = 1.0 / rd;
    vec3 t0 = (uBoxMin - ro) * inv, t1 = (uBoxMax - ro) * inv;
    vec3 tmin = min(t0, t1), tmax = max(t0, t1);
    tIn = max(max(tmin.x, tmin.y), max(tmin.z, 0.0));
    float tOut = min(min(tmax.x, tmax.y), min(tmax.z, tScene));
    L = max(0.0, tOut - tIn);
  }
`;function D(){let e=new i(new Uint8Array(4),1,1);return e.needsUpdate=!0,e}var O=class extends m{camera;depth;quad;shaftQuad;mat;shaftMat;shaftRT=new a(1,1,{type:o,depthBuffer:!1});constructor(e,t,r,i){super(),this.camera=e,this.depth=t;let{w:a,d:o,water:s}=g,f={tDepth:{value:t.depthRT.depthTexture},uProjInv:{value:new l},uCamWorld:{value:new l},uCamPos:{value:new n},uBoxMin:{value:new n(-a/2,0,-o/2)},uBoxMax:{value:new n(a/2,s,o/2)}},p=`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;this.shaftMat=new u({uniforms:{...f,uLight:{value:r.position},uLightDir:{value:r.target.position.clone().sub(r.position).normalize()},uCone:{value:Math.cos(r.angle)},uTime:i,uShaftK:S.strength,...x},vertexShader:p,fragmentShader:E+b+`
        uniform vec3 uLight; uniform vec3 uLightDir; uniform float uCone; uniform float uTime; uniform float uShaftK;
        void main(){
          vec3 ro; vec3 rd; float tIn; float L;
          waterRay(vUv, ro, rd, tIn, L);
          if (L <= 0.0) { gl_FragColor = vec4(0.0); return; }
          // 水の中を 20 点たどる（ずらして縞を消す。低画質は 8 点。quality.ts）
          const int N = ${v.shaftSteps};
          float dt = L / float(N);
          float jit = wh(vUv * 913.0 + fract(uTime) * 37.0);
          float acc = 0.0;
          for (int i = 0; i < N; i++) {
            vec3 p = ro + rd * (tIn + (float(i) + jit) * dt);
            vec3 ld = normalize(p - uLight);
            // 照明の円すいの中だけ（ふちはやわらかく）
            float cone = shaftCone(dot(ld, uLightDir), uCone);
            // 光が水面を通った所へ戻して、そこの揺らぎを見る（照明から放射状の筋になる）。筋の外にも散った光が残る（shaft.ts）
            float depthW = uBoxMax.y - p.y;
            vec2 q = p.xz - ld.xz * (depthW / max(-ld.y, 0.2));
            float sh = shaftLight(q, depthW, uTime);
            // 水面から深いほど弱く、目に近い（水の中の）ほど届く
            acc += cone * sh * exp(-uShFade * depthW) * exp(-0.6 * (float(i) + jit) * dt);
          }
          gl_FragColor = vec4(acc * dt * uShaftK * 10.0, 0.0, 0.0, 1.0);
        }`}),this.mat=new u({uniforms:{...f,tDiffuse:{value:null},tShaft:{value:v.shafts?this.shaftRT.texture:D()},uShaftTexel:{value:new c(1,1)},uShaftBlur:S.blur,uAbsorb:{value:new n(.6,.26,.1)},uScatter:{value:new d().setRGB(.0015,.003,.014)},uShaft:{value:S.color}},vertexShader:p,fragmentShader:E+`
        uniform sampler2D tDiffuse; uniform sampler2D tShaft; uniform vec2 uShaftTexel; uniform float uShaftBlur;
        uniform vec3 uAbsorb; uniform vec3 uScatter; uniform vec3 uShaft;
        // 壊れた値（NaN）・大きすぎる値を消す（dof.ts の ScenePass の写しと同じ。比べて偽になるのは NaN だけ）。
        // 低画質は ScenePass の写しを飛ばして場面の絵を直接読むので、ここで消す。消さないと、魚の体がまれに出す 1 点の NaN を、
        // あとの段（自分の水槽・寿司屋のイケスのガラスの GlassPass など、まわりの点を集める段）が広げて、黒い塊がちらついた
        float ok(float v){ return (v >= 0.0 && v < 6e4) ? v : (v >= 6e4 ? 6e4 : 0.0); }
        void main(){
          vec3 col = texture2D(tDiffuse, vUv).rgb;
          col = vec3(ok(col.r), ok(col.g), ok(col.b));
          vec3 ro; vec3 rd; float tIn; float L;
          waterRay(vUv, ro, rd, tIn, L);
          if (L <= 0.0) { gl_FragColor = vec4(col, 1.0); return; }
          // かすみ：水の中を通った長さだけ吸われ、散った光が重なる
          vec3 tr = exp(-uAbsorb * L);
          col = col * tr + uScatter * (1.0 - tr.b);
          // 光の筋（半分の解像度）を、まわり 5 点の平均でなめらかに広げて重ねる（ずらしたまだらを消す）
          vec2 o = uShaftTexel * uShaftBlur;
          float s = texture2D(tShaft, vUv).r * 0.4
            + (texture2D(tShaft, vUv + vec2(o.x, o.y)).r + texture2D(tShaft, vUv + vec2(-o.x, o.y)).r
             + texture2D(tShaft, vUv + vec2(o.x, -o.y)).r + texture2D(tShaft, vUv + vec2(-o.x, -o.y)).r) * 0.15;
          col += uShaft * s;
          gl_FragColor = vec4(col, 1.0);
        }`}),this.quad=new h(this.mat),this.shaftQuad=new h(this.shaftMat)}setSize(e,t){let n=Math.max(1,Math.floor(e/v.shaftDiv)),r=Math.max(1,Math.floor(t/v.shaftDiv));this.shaftRT.setSize(n,r),this.mat.uniforms.uShaftTexel.value.set(1/n,1/r)}render(e,t,n){this.depth.ensureDepth(e);let r=this.camera;for(let e of[this.mat.uniforms,this.shaftMat.uniforms])e.uProjInv.value.copy(r.projectionMatrixInverse),e.uCamWorld.value.copy(r.matrixWorld),e.uCamPos.value.setFromMatrixPosition(r.matrixWorld);v.shafts&&(e.setRenderTarget(this.shaftRT),this.shaftQuad.render(e)),this.mat.uniforms.tDiffuse.value=v.leanPost?this.depth.depthRT.texture:n.texture,e.setRenderTarget(this.renderToScreen?null:t),this.quad.render(e)}dispose(){this.mat.dispose(),this.shaftMat.dispose(),this.shaftRT.dispose(),this.quad.dispose(),this.shaftQuad.dispose()}},k=class extends m{camera;depth;quad;mat;prevVP=new l;first=!0;constructor(e,t){super(),this.camera=e,this.depth=t,this.mat=new u({uniforms:{tDiffuse:{value:null},tDepth:{value:t.depthRT.depthTexture},uProjInv:{value:new l},uCamWorld:{value:new l},uPrevVP:{value:new l},uAmount:{value:.5}},vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,fragmentShader:`
        uniform sampler2D tDiffuse; uniform sampler2D tDepth; uniform mat4 uProjInv; uniform mat4 uCamWorld; uniform mat4 uPrevVP; uniform float uAmount;
        varying vec2 vUv;
        void main(){
          float dz = texture2D(tDepth, vUv).x;
          vec4 vp = uProjInv * vec4(vUv * 2.0 - 1.0, min(dz, 0.9999) * 2.0 - 1.0, 1.0); vp /= vp.w;
          vec4 wp = uCamWorld * vp;
          vec4 pc = uPrevVP * wp;
          vec2 prev = pc.xy / pc.w * 0.5 + 0.5;
          vec2 vel = (vUv - prev) * uAmount;
          float len = length(vel);
          if (len > 0.03) vel *= 0.03 / len;
          vec3 acc = vec3(0.0);
          for (int i = 0; i < 8; i++) acc += texture2D(tDiffuse, vUv - vel * (float(i) / 7.0 - 0.5)).rgb;
          gl_FragColor = vec4(acc / 8.0, 1.0);
        }`}),this.quad=new h(this.mat)}render(e,t,n){this.depth.ensureDepth(e);let r=this.camera,i=this.mat.uniforms,a=new l().multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse);this.first&&=(this.prevVP.copy(a),!1),i.tDiffuse.value=n.texture,i.uProjInv.value.copy(r.projectionMatrixInverse),i.uCamWorld.value.copy(r.matrixWorld),i.uPrevVP.value.copy(this.prevVP),e.setRenderTarget(this.renderToScreen?null:t),this.quad.render(e),this.prevVP.copy(a)}reset(){this.first=!0}dispose(){this.mat.dispose(),this.quad.dispose()}},A=`
#loading {
  position: fixed; inset: 0; z-index: 40;
  display: grid; place-items: center;
  background: #01020a;
  letter-spacing: normal;
  transition: opacity 0.6s;
}
#loading.out { opacity: 0; pointer-events: none; }
#loading .ld {
  width: min(420px, calc(100vw - 48px));
  font: 13px/1.6 system-ui, 'Hiragino Sans', 'Yu Gothic UI', sans-serif;
  color: #9fadd8;
}
#loading .ld-name {
  font-size: 15px; letter-spacing: 0.18em; color: #c9d3ff; margin-bottom: 18px; text-align: center;
}
#loading .ld-bar {
  position: relative; height: 4px; border-radius: 2px; overflow: hidden;
  background: rgba(150, 170, 255, 0.14);
}
#loading .ld-fill {
  position: absolute; inset: 0; transform-origin: left center; transform: scaleX(0);
  background: linear-gradient(90deg, #4f6bd8, #9fb4ff);
  transition: transform 0.35s ease-out;
}
#loading .ld-row { display: flex; justify-content: space-between; gap: 12px; margin-top: 10px; }
#loading .ld-what { color: #dfe6ff; }
#loading .ld-pct { font-variant-numeric: tabular-nums; color: #8c9ad0; }
#loading .ld-file {
  margin-top: 2px; font-size: 11px; color: #6d79a8; font-variant-numeric: tabular-nums;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
#loading .ld-note { margin-top: 18px; font-size: 11px; color: #6d79a8; text-align: center; }
#loading .ld-err {
  margin-top: 16px; padding: 10px 12px; border-radius: 10px;
  background: rgba(255, 120, 90, 0.12); border: 1px solid rgba(255, 150, 120, 0.4); color: #ffd9cc;
  font-size: 12px; word-break: break-word;
}
#loading .ld-err button {
  margin-top: 8px; font: inherit; padding: 6px 14px; border-radius: 999px; cursor: pointer;
  border: 1px solid rgba(255, 190, 170, 0.5); background: rgba(255, 140, 110, 0.18); color: #fff;
}
#loading .ld-err[hidden] { display: none; }
`,j=e=>decodeURIComponent(e.split(/[?#]/)[0].split(`/`).pop()||e),M=e=>{try{return new URL(e,location.href).href}catch{return e}};function N(t){let n=document.createElement(`style`);n.textContent=A,document.head.appendChild(n);let r=document.getElementById(`loading`);r||(r=document.createElement(`div`),r.id=`loading`,document.body.appendChild(r)),r.innerHTML=`<div class="ld" role="status" aria-live="polite">
    <div class="ld-name"></div>
    <div class="ld-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><div class="ld-fill"></div></div>
    <div class="ld-row"><span class="ld-what"></span><span class="ld-pct">0%</span></div>
    <div class="ld-file"></div>
    <div class="ld-note"></div>
    <div class="ld-err" hidden><div class="ld-msg"></div><button type="button"></button></div>
  </div>`;let i=e=>r.querySelector(e),a=i(`.ld-name`),o=i(`.ld-bar`),s=i(`.ld-fill`),c=i(`.ld-what`),l=i(`.ld-pct`),u=i(`.ld-file`),d=i(`.ld-note`),p=i(`.ld-err`),m=i(`.ld-msg`),h=p.querySelector(`button`);h.onclick=()=>location.reload();let g=new Set,_=new Set,v=``,b=e=>{let t=M(e);t.startsWith(`data:`)||t.startsWith(`blob:`)||(g.add(t),v=j(t))},x=e=>{let t=M(e);g.has(t)&&_.add(t)},S=f,{itemStart:C,itemEnd:w,itemError:T}=S;S.itemStart=e=>(b(e),C.call(S,e)),S.itemEnd=e=>(x(e),w.call(S,e)),S.itemError=e=>(x(e),T.call(S,e));let E=window.fetch;window.fetch=function(e,t){let n=typeof e==`string`?e:e instanceof URL?e.href:e.url;return b(n),E.call(window,e,t).finally(()=>x(n))};let D=()=>{S.itemStart=C,S.itemEnd=w,S.itemError=T,window.fetch!==E&&(window.fetch=E)},O=`ja`,k=[`準備しています`,`Getting ready`],N=0,P=.05,F=performance.now(),I=0,L=0,R=0,z=!1,B=()=>{if(z)return;let e=g.size-I,t=_.size-L,n=1-Math.exp(-(performance.now()-F)/2500),r=e>0?t/e:n,i=Math.min(.92,.7*r+.3*n);R=Math.max(R,N+(P-N)*i),V()},V=()=>{let e=Math.round(R*100);s.style.transform=`scaleX(${R})`,o.setAttribute(`aria-valuenow`,String(e)),l.textContent=`${e}%`,c.textContent=k[O===`ja`?0:1]+`…`;let t=g.size;u.textContent=t>0?`${O===`ja`?`ファイル`:`Files`} ${_.size} / ${t}${_.size<t&&v?` ・ ${v}`:``}`:``},H=setInterval(B,120);e(e=>{O=e,a.textContent=t[e===`ja`?0:1],d.textContent=y?e===`ja`?`低画質で表示します（下の「低画質」で切り替え）`:`Low quality mode (toggle “Low quality” at the bottom)`:``,h.textContent=e===`ja`?`読み直す`:`Reload`,z||V()});let U=e=>{if(z||!r.isConnected)return;z=!0,clearInterval(H),D();let t=e instanceof Error?e.message:String(e??``);m.textContent=(O===`ja`?`読み込めませんでした（${k[0]}）。`:`Failed to load (${k[1]}). `)+(t?` ${t}`:``),p.hidden=!1,s.style.background=`#c8705a`},W=e=>U(e.error??e.message),G=e=>U(e.reason);addEventListener(`error`,W),addEventListener(`unhandledrejection`,G);async function K(e,t){R=Math.max(R,P),N=R,P=Math.max(N,e),k=t,F=performance.now(),I=g.size,L=_.size,V(),await new Promise(e=>{requestAnimationFrame(()=>setTimeout(e,0)),setTimeout(e,80)})}function q(){if(z)return;clearInterval(H),D(),removeEventListener(`error`,W),removeEventListener(`unhandledrejection`,G),R=1,k=[`始めます`,`Starting`],V();let e=0,t=()=>{if(++e<3)return void requestAnimationFrame(t);r.classList.add(`out`),setTimeout(()=>r.remove(),700)};requestAnimationFrame(t),setTimeout(()=>e<3&&(e=3,r.classList.add(`out`),setTimeout(()=>r.remove(),700)),3e3)}return{stage:K,done:q,fail:U}}function P(e){let t={on:!1};return(async()=>{let i=navigator.xr;if(!i||!isSecureContext||!await i.isSessionSupported(`immersive-vr`).catch(()=>!1))return;let{setupVr:a,VR_STANDALONE:o}=await C(async()=>{let{setupVr:e,VR_STANDALONE:t}=await import(`./vr-DkrVF7YF.js`);return{setupVr:e,VR_STANDALONE:t}},__vite__mapDeps([0,1,2,3,4]),import.meta.url),s=0;a({renderer:e.renderer,scene:e.scene,buttons:e.buttons,absorb:e.water.mat.uniforms.uAbsorb.value,scatter:e.water.mat.uniforms.uScatter.value,center:e.center,hide:e.hide,feed:e.feed,bounds:new p(new n(-g.w/2+.02,.02,-g.d/2+.02),new n(g.w/2-.02,g.water-.02,g.d/2-.02)),onStart(){t.on=!0,s=e.focus.aperture.value,e.focus.aperture.value=0,_(!1),e.onStart?.()},onEnd(){t.on=!1,e.focus.aperture.value=s,_(!0),e.onEnd?.(),dispatchEvent(new Event(`resize`)),e.resume()},update(t,n,i,a){e.update(t,n,i,i*(o?.5:.8),a),e.pxScale.value=Math.tan(r.degToRad(18))*i*n.projectionMatrix.elements[5]}})})().catch(e=>console.warn(`[vr]`,e)),t}export{T as a,O as i,N as n,w as o,k as r,P as t};