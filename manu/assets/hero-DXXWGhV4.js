import{W as se,S as ie,A as re,j as le,a as Y,k as ce,m as n,n as ee,o as q,q as oe,C as c,b as ue,H as me,D as J,l as de,c as pe,h as ve,g as we,i as _,p as he,r as fe,V as y,s as j,t as ge,u as X,G as Se,v as D,w as xe,x as l,y as ye,z as Me,F as K,M as Q}from"./branch-DVtfLUV2.js";import{O as Ce}from"./OrbitControls-C1tEBWm0.js";import{d as $}from"./flora-D2Bqd2Co.js?v=2";const ze=new URLSearchParams(location.search),te=ze.get("embed")==="hero";te&&document.documentElement.classList.add("embed-hero");const O=document.getElementById("hero-canvas"),V=document.getElementById("hero-status"),F=document.getElementById("btn-mode"),Z=document.getElementById("btn-share");function He(){const e=new X({side:oe,depthWrite:!1,uniforms:{uZenith:{value:new c(5408952)},uMid:{value:new c(10404057)},uHorizon:{value:new c(15919327)},uSunDir:{value:new y(-.52,.42,-.74).normalize()},uSunCol:{value:new c(16774628)}},vertexShader:`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunCol;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
        col = mix(col, uZenith, smoothstep(0.20, 0.82, h));
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunCol * pow(sunDot, 14.0) * 0.26;
        col += uSunCol * pow(sunDot, 180.0) * 0.65;
        // Soft coastal horizon veil below eye level
        float below = smoothstep(0.0, -0.18, d.y);
        col = mix(col, uHorizon * 0.92, below);
        gl_FragColor = vec4(col, 1.0);
      }
    `}),i=new n(new ee(140,32,20),e);return i.renderOrder=-10,{mesh:i,mat:e}}function be(e,i){const t=new j(e,i,48,32);t.rotateX(-Math.PI/2);const r=new X({uniforms:{uTime:{value:0},uSunDir:{value:new y(-.52,.42,-.74).normalize()},uSunCol:{value:new c(16774888)},uSkyCol:{value:new c(10142172)},uHorizonCol:{value:new c(15919327)},uPlaster:{value:new c(15855850)}},vertexShader:`
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w = sin(p.x * 1.9 + uTime * 1.45) * 0.012
                + cos(p.z * 2.4 - uTime * 1.15) * 0.010
                + sin((p.x + p.z) * 3.1 + uTime * 1.9) * 0.006;
        p.y += w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,fragmentShader:`
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunCol;
      uniform vec3 uSkyCol;
      uniform vec3 uHorizonCol;
      uniform vec3 uPlaster;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float voronoiCaustic(vec2 p) {
        vec2 n = floor(p);
        vec2 f = fract(p);
        float md = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = vec2(hash21(n + g), hash21(n + g + 17.3));
            o = 0.5 + 0.45 * sin(uTime * 1.1 + 6.2831 * o);
            vec2 r = g + o - f;
            float d = dot(r, r);
            md = min(md, d);
          }
        }
        return pow(clamp(1.0 - sqrt(md), 0.0, 1.0), 3.0);
      }

      void main() {
        vec2 wp = vWorldPos.xz;
        // Analytical ripple normal
        float dx = cos(wp.x * 1.9 + uTime * 1.45) * 0.032 + cos((wp.x + wp.y) * 3.1 + uTime * 1.9) * 0.022;
        float dz = -sin(wp.y * 2.4 - uTime * 1.15) * 0.028 + cos((wp.x + wp.y) * 3.1 + uTime * 1.9) * 0.022;
        vec3 N = normalize(vec3(-dx, 1.0, -dz));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Sloped pool floor depth: 1.15 m shallow steps -> 1.85 m infinity edge
        float waterDepth = mix(1.15, 1.85, smoothstep(0.0, 1.0, vUv.y));
        // Beer-Lambert water absorption coefficients (m^-1): alpha_R = 0.45, alpha_G = 0.06, alpha_B = 0.015
        vec3 transmittance = exp(-waterDepth * 1.55 * vec3(0.45, 0.06, 0.015));

        // Dual-layer Voronoi underwater caustics on white-quartz plaster
        float c1 = voronoiCaustic(wp * 0.85 + vec2(uTime * 0.12, -uTime * 0.09));
        float c2 = voronoiCaustic(wp * 1.35 - vec2(uTime * 0.08, uTime * 0.14));
        float caustics = (c1 + c2) * 0.42;

        // Subtle plaster edge shadow near coping
        float edgeAO = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * smoothstep(0.0, 0.1, vUv.y);
        vec3 floorCol = uPlaster * (0.82 + 0.18 * edgeAO) * (0.94 + caustics * 0.55);
        vec3 refracted = floorCol * transmittance;

        // Schlick Fresnel reflection of sky & sun
        float cosTheta = max(dot(N, V), 0.0);
        float fresnel = 0.02 + 0.98 * pow(1.0 - cosTheta, 5.0);
        vec3 R = reflect(-V, N);
        vec3 skyRefl = mix(uHorizonCol, uSkyCol, smoothstep(0.0, 0.45, max(R.y, 0.0)));
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 220.0) * 1.45;

        vec3 col = mix(refracted, skyRefl, clamp(fresnel * 0.72 + 0.08, 0.0, 0.82)) + uSunCol * spec;
        // Subtle atmospheric distance mist to integrate with coastal backdrop
        float dist = length(cameraPosition - vWorldPos);
        float fog = smoothstep(14.0, 58.0, dist) * 0.24;
        col = mix(col, uHorizonCol, fog);
        gl_FragColor = vec4(col, 1.0);
      }
    `});return{mesh:new n(t,r),mat:r}}function Pe(){const e=new j(240,120,1,1);e.rotateX(-Math.PI/2);const i=new X({uniforms:{uTime:{value:0},uSunDir:{value:new y(-.52,.42,-.74).normalize()},uSunCol:{value:new c(16774368)},uSeaDeep:{value:new c(2644600)},uSeaShallow:{value:new c(4950438)},uHorizonCol:{value:new c(15919327)}},vertexShader:`
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,fragmentShader:`
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunCol;
      uniform vec3 uSeaDeep;
      uniform vec3 uSeaShallow;
      uniform vec3 uHorizonCol;
      varying vec3 vWorldPos;
      void main() {
        vec2 p = vWorldPos.xz;
        float w1 = sin(p.x * 0.28 + p.y * 0.16 + uTime * 0.9);
        float w2 = cos(p.x * 0.52 - p.y * 0.41 + uTime * 1.25);
        vec3 N = normalize(vec3((w1 + w2) * 0.035, 1.0, (w1 - w2) * 0.035));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        vec3 base = mix(uSeaDeep, uSeaShallow, clamp(fresnel * 0.7 + 0.15, 0.0, 1.0));
        vec3 H = normalize(L + V);
        float glitter = pow(max(dot(N, H), 0.0), 90.0) * 0.75;
        vec3 col = base + uSunCol * glitter;
        float dist = length(cameraPosition - vWorldPos);
        float fog = smoothstep(26.0, 115.0, dist);
        col = mix(col, uHorizonCol, clamp(fog * 0.88, 0.0, 0.94));
        gl_FragColor = vec4(col, 1.0);
      }
    `}),t=new n(e,i);return t.position.set(0,-4.8,-68),{mesh:t,mat:i}}function De(){const e=new Se;e.position.set(-7.2,-3.55,-17.5),e.rotation.y=.28;const i=new D({color:15130840,roughness:.78,metalness:.02}),t=new D({color:14537928,roughness:.82,metalness:0}),r=new D({color:3090470,roughness:.76,metalness:.04}),p=new D({color:10252877,roughness:.65,metalness:.02}),g=new D({color:1776156,roughness:.35,metalness:.75}),u=new xe({color:14478322,roughness:.06,metalness:.08,transmission:.55,transparent:!0,opacity:.62,reflectivity:.9}),C=new D({color:16050908,emissive:16766366,emissiveIntensity:.32,roughness:.85}),m=new n(new l(18.5,.9,11.5),t);m.position.set(1.2,-.45,.8),m.receiveShadow=!0,e.add(m);const f=new D({color:6051922,roughness:.94,metalness:0}),d=new n(new l(24,3.6,13.5),f);d.position.set(1.6,-2.7,.2),e.add(d);const z=new n(new l(12.2,.44,6.8),i);z.position.set(-2.2,3.85,-1.6),e.add(z);const R=new n(new l(11.8,.08,6.4),p);R.position.set(-2.2,3.6,-1.6),e.add(R);const w=new n(new l(3.6,3.6,5.2),r);w.position.set(-6,1.8,-1.7),e.add(w);const B=new l(.08,3.58,.14);for(let s=0;s<12;s++){const h=new n(B,r);h.position.set(-7.65+s*.3,1.8,.94),e.add(h)}const a=new n(new l(7.8,3.55,.3),C);a.position.set(-.6,1.78,-4.1),e.add(a);const T=new n(new l(7.8,.06,4.9),p);T.position.set(-.6,.03,-1.7),e.add(T);const A=new n(new l(2.6,.62,.95),i);A.position.set(-1.3,.34,-2.1),e.add(A);const W=new n(new j(7.5,3.5),u);W.position.set(-.6,1.8,.72),e.add(W);for(let s=0;s<=4;s++){const h=new n(new l(.06,3.55,.12),g);h.position.set(-4.35+s*1.875,1.8,.74),e.add(h)}const G=new n(new l(.42,3.8,4.8),i);G.position.set(3.45,1.9,-1.6),e.add(G);const H=be(9.2,4.2);H.mesh.position.set(3.9,.03,3),e.add(H.mesh);const k=new n(new l(9.6,.12,.38),i);k.position.set(3.9,.06,.8);const E=new n(new l(.38,.12,4.5),i);E.position.set(-.78,.06,3);const I=new n(new l(9.2,.08,.14),r);I.position.set(3.9,.01,5.12),e.add(k,E,I);for(let s=0;s<2;s++){const h=new n(new l(.75,.24,1.95),p);h.position.set(-2.6+s*1.15,.14,3.15);const o=new n(new l(.7,.08,1.88),i);o.position.set(-2.6+s*1.15,.29,3.15),e.add(h,o)}const S=new ye;S.moveTo(-26,0),S.quadraticCurveTo(-12,1.2,-3.5,4.2),S.quadraticCurveTo(0,4.8,3.5,4.1),S.quadraticCurveTo(13,1,26,0),S.lineTo(-26,0);const U=new Me(S,24),L=new q({color:9349304,transparent:!0,opacity:.42}),b=new n(U,L);return b.position.set(16,-4.9,-86),b.rotation.y=-.12,e.add(b),{group:e,poolMat:H.mat,warmGlowMat:C,islandMat:L}}async function Te(){const e=matchMedia("(pointer: coarse)").matches,i=matchMedia("(prefers-reduced-motion: reduce)").matches,t=new se({canvas:O,antialias:!0,alpha:!1,powerPreference:"high-performance"});t.setPixelRatio(Math.min(window.devicePixelRatio||1,e?1.25:1.5)),t.outputColorSpace=ie,t.toneMapping=re,t.toneMappingExposure=1.08,t.shadowMap.enabled=!0,t.shadowMap.type=le;const r=new Y,p=new ce(32,1,.05,220);{const o=new Y;o.add(new n(new ee(20,24,14),new q({color:new c(10270924).multiplyScalar(.55),side:oe})));const v=(P,M,ne,ae)=>{const N=new n(new j(P,M),new q({color:ne,side:ge}));N.position.copy(ae),N.lookAt(0,.5,0),o.add(N)};v(10,10,new c(1,.97,.92).multiplyScalar(3.4),new y(-4,9,3));for(let P=0;P<3;P++){const M=.5+P*Math.PI*2/3;v(2.4,10,new c(.96,.97,1).multiplyScalar(2.1),new y(Math.sin(M)*8,1.8,Math.cos(M)*8))}v(16,16,new c(14269131).multiplyScalar(.3),new y(0,-6,0));const x=new ue(t);r.environment=x.fromScene(o,.02).texture,r.environmentIntensity=1.05,x.dispose(),o.traverse(P=>{const M=P;M.isMesh&&(M.geometry.dispose(),M.material.dispose())})}const g=new me(15660799,6443094,.85),u=new J(16774370,2.55);u.position.set(-2.2,4.2,2.4),u.castShadow=!0,u.shadow.mapSize.set(e?1024:2048,e?1024:2048),Object.assign(u.shadow.camera,{left:-1.4,right:1.8,bottom:-1.2,top:1.4,near:.5,far:12}),u.shadow.bias=-.0012,u.shadow.normalBias=.022,u.target.position.set(.2,.45,0);const C=new J(14413567,1.25);C.position.set(2,2,-2.6),C.target.position.set(.2,.45,0),r.add(g,u,u.target,C,C.target);const m=He(),f=Pe(),d=De();r.add(m.mesh,f.mesh,d.group);let z;try{const o=await de("/manu/models/perch.glb");$(o.group,"pohutukawa"),z=o.group}catch{const o=pe();$(o.group,"pohutukawa"),z=o.group}r.add(z);const R={...we.tui,plumage:e?{density:.82,fuzzLayers:2}:{density:.62,fuzzLayers:4}},w=ve({species:R});w.root.position.x=_,w.layer("hop").home=_,w.setPerch(he(z),fe),e&&(w.feathers.contour.castShadow=!1),r.add(w.root);const B=new y(-.22,.42,0),a=new Ce(p,O);a.target.copy(B),a.enableDamping=!0,a.dampingFactor=.06,a.enablePan=!1,a.enableZoom=!te,a.minDistance=2.1,a.maxDistance=4.6,a.minPolarAngle=1.24,a.maxPolarAngle=1.66,a.minAzimuthAngle=-1.18,a.maxAzimuthAngle=-.32,a.rotateSpeed=.42;const T=new K(3.35,1.44,-.74),A=(o=0,v=0)=>{const x=new K(T.radius,Q.clamp(T.phi+v,1.28,1.6),Q.clamp(T.theta+o,-1.08,-.42));p.position.copy(B).add(new y().setFromSpherical(x)),p.lookAt(B)};A(),a.update();let W=0,G=0,H=0,k=0,E=!1;a.addEventListener("start",()=>{E=!0,t.shadowMap.autoUpdate=!1}),a.addEventListener("end",()=>{E=!1,t.shadowMap.autoUpdate=!0,t.shadowMap.needsUpdate=!0}),window.addEventListener("pointermove",o=>{e||i||(W=(o.clientX/Math.max(window.innerWidth,1)-.5)*2,G=(o.clientY/Math.max(window.innerHeight,1)-.5)*2)},{passive:!0});let I="morning";function S(o){I=o,o==="morning"?(m.mat.uniforms.uZenith.value.setHex(5408952),m.mat.uniforms.uMid.value.setHex(10404057),m.mat.uniforms.uHorizon.value.setHex(15919327),m.mat.uniforms.uSunCol.value.setHex(16774628),m.mat.uniforms.uSunDir.value.set(-.52,.42,-.74).normalize(),d.poolMat.uniforms.uSkyCol.value.setHex(10142172),d.poolMat.uniforms.uHorizonCol.value.setHex(15919327),d.poolMat.uniforms.uSunCol.value.setHex(16774888),d.warmGlowMat.emissiveIntensity=.28,d.islandMat.color.setHex(9349304),f.mat.uniforms.uSeaDeep.value.setHex(2644600),f.mat.uniforms.uSeaShallow.value.setHex(4950438),f.mat.uniforms.uHorizonCol.value.setHex(15919327),u.color.setHex(16774370),u.intensity=2.55,g.color.setHex(15660799),g.groundColor.setHex(6443094),g.intensity=.85,t.toneMappingExposure=1.08):(m.mat.uniforms.uZenith.value.setHex(2435656),m.mat.uniforms.uMid.value.setHex(8151160),m.mat.uniforms.uHorizon.value.setHex(15247496),m.mat.uniforms.uSunCol.value.setHex(16760456),m.mat.uniforms.uSunDir.value.set(-.72,.12,-.68).normalize(),d.poolMat.uniforms.uSkyCol.value.setHex(7100792),d.poolMat.uniforms.uHorizonCol.value.setHex(14854282),d.poolMat.uniforms.uSunCol.value.setHex(16763286),d.warmGlowMat.emissiveIntensity=1.45,d.islandMat.color.setHex(5391962),f.mat.uniforms.uSeaDeep.value.setHex(2043206),f.mat.uniforms.uSeaShallow.value.setHex(4805486),f.mat.uniforms.uHorizonCol.value.setHex(14722184),u.color.setHex(16764064),u.intensity=2.15,g.color.setHex(14465220),g.groundColor.setHex(3812408),g.intensity=.68,t.toneMappingExposure=1.02),F&&(F.textContent=o==="morning"?"Morning":"Dusk",F.setAttribute("aria-pressed",String(o==="dusk")))}S("morning"),F?.addEventListener("click",()=>S(I==="morning"?"dusk":"morning")),Z?.addEventListener("click",async()=>{const o=location.href.split("?")[0];try{navigator.share?await navigator.share({title:"assembl. — Aotearoa Coastal Sanctuary",url:o}):navigator.clipboard&&(await navigator.clipboard.writeText(o),Z.textContent="Copied",setTimeout(()=>Z.textContent="Share",1600))}catch{}});function U(){const o=window.innerWidth||1,v=window.innerHeight||1;t.setSize(o,v,!1),p.aspect=o/v,p.fov=o/v<.95?38:32,p.updateProjectionMatrix()}window.addEventListener("resize",U),U();let L=!0;new IntersectionObserver(o=>{L=o.some(v=>v.isIntersecting)}).observe(O),document.addEventListener("visibilitychange",()=>{L=!document.hidden});try{await t.compileAsync(r,p)}catch{}const b=new y(_-1.4,.95,1.8);w.setAttention(b),w.update(0),t.render(r,p),V&&V.remove(),window.parent&&window.parent!==window&&window.parent.postMessage({type:"assembl-hero-ready"},"*");let s=0,h=performance.now();t.setAnimationLoop(o=>{const v=Math.max(0,(o-h)/1e3);if(h=o,!L)return;const x=Math.min(v,1/20);s+=x,d.poolMat.uniforms.uTime.value=s,f.mat.uniforms.uTime.value=s,i||(b.set(_-1.3+Math.sin(s*.45)*.45,.92+Math.cos(s*.32)*.1,1.9),w.setAttention(b),w.update(x),E||(H+=(W*.11-H)*Math.min(1,x*3),k+=(G*.045-k)*Math.min(1,x*3),A(-H,k))),a.update(),t.render(r,p)})}Te().catch(e=>{console.error(e),V&&(V.textContent="WebGL unavailable")});
