import{Cr as e,Dr as t,Dt as n,Et as r,G as i,Ht as a,K as o,Kn as s,Mt as c,Nt as l,Sr as u,Tt as d,Vt as f,X as p,Yn as ee,_ as m,c as te,h,jt as g,l as _,pr as ne,s as v,sr as y,wr as b,z as x,zn as S}from"./three.core-CNMQb0cp.js";import{a as C,i as w,n as T,r as E,t as D}from"./rocks-Bhf3r5GD.js";import{n as O}from"./quality-CLzVfoMz.js";var re=class n extends r{constructor(r,i={}){super(r),this.isReflector=!0,this.type=`Reflector`,this.forceUpdate=!1,this._reflectionCameras=new WeakMap;let a=this,s=i.color===void 0?new m(8355711):new m(i.color),c=i.textureWidth||512,l=i.textureHeight||512,u=i.clipBias||0,p=i.shader||n.ReflectorShader,te=i.multisample===void 0?4:i.multisample,h=new f,g=new e,_=new e,v=new e,y=new d,x=new e(0,0,-1),S=new b,C=new e,w=new e,T=new b,E=new d,D=new t(c,l,{samples:te,type:o}),O=new ee({name:p.name===void 0?`unspecified`:p.name,uniforms:ne.clone(p.uniforms),fragmentShader:p.fragmentShader,vertexShader:p.vertexShader});O.uniforms.tDiffuse.value=D.texture,O.uniforms.color.value=s,O.uniforms.textureMatrix.value=E,this.material=O,this.onBeforeRender=function(e,t,n){let r=this.getReflectionCamera(n);if(_.setFromMatrixPosition(a.matrixWorld),v.setFromMatrixPosition(n.matrixWorld),y.extractRotation(a.matrixWorld),g.set(0,0,1),g.applyMatrix4(y),C.subVectors(_,v),C.dot(g)>0&&this.forceUpdate===!1)return;C.reflect(g).negate(),C.add(_),y.extractRotation(n.matrixWorld),x.set(0,0,-1),x.applyMatrix4(y),x.add(v),w.subVectors(_,x),w.reflect(g).negate(),w.add(_),r.position.copy(C),r.up.set(0,1,0),r.up.applyMatrix4(y),r.up.reflect(g),r.lookAt(w),r.far=n.far,r.updateMatrixWorld(),r.projectionMatrix.copy(n.projectionMatrix),r.projectionMatrix.elements[8]*=-1,r.projectionMatrix.elements[12]*=-1,E.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),E.multiply(r.projectionMatrix),E.multiply(r.matrixWorldInverse),E.multiply(a.matrixWorld),h.setFromNormalAndCoplanarPoint(g,_),h.applyMatrix4(r.matrixWorldInverse),S.set(h.normal.x,h.normal.y,h.normal.z,h.constant);let i=r.projectionMatrix;r.isOrthographicCamera?(T.x=(Math.sign(S.x)+i.elements[8])/i.elements[0],T.y=(Math.sign(S.y)+i.elements[9])/i.elements[5],T.z=-n.far,T.w=1):(T.x=(Math.sign(S.x)+i.elements[8])/i.elements[0],T.y=(Math.sign(S.y)+i.elements[9])/i.elements[5],T.z=-1,T.w=(1+i.elements[10])/i.elements[14]),S.multiplyScalar(2/S.dot(T)),i.elements[2]=S.x,i.elements[6]=S.y,r.isOrthographicCamera?(i.elements[10]=S.z-u,i.elements[14]=S.w-1):(i.elements[10]=S.z+1-u,i.elements[14]=S.w),a.visible=!1;let o=e.getRenderTarget(),s=e.xr.enabled,c=e.shadowMap.autoUpdate;e.xr.enabled=!1,e.shadowMap.autoUpdate=!1,e.setRenderTarget(D),e.state.buffers.depth.setMask(!0),e.autoClear===!1&&e.clear(),e.render(t,r),e.xr.enabled=s,e.shadowMap.autoUpdate=c,e.setRenderTarget(o);let l=n.viewport;l!==void 0&&e.state.viewport(l),a.visible=!0,this.forceUpdate=!1},this.getRenderTarget=function(){return D},this.dispose=function(){D.dispose(),a.material.dispose()},this.getReflectionCamera=function(e){let t=this._reflectionCameras.get(e);return t===void 0&&(t=e.clone(),this._reflectionCameras.set(e,t)),t}}};re.ReflectorShader={name:`ReflectorShader`,uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null}},vertexShader:`
		uniform mat4 textureMatrix;
		varying vec4 vUv;

		#include <common>
		#include <logdepthbuf_pars_vertex>

		void main() {

			vUv = textureMatrix * vec4( position, 1.0 );

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

			#include <logdepthbuf_vertex>

		}`,fragmentShader:`
		uniform vec3 color;
		uniform sampler2D tDiffuse;
		varying vec4 vUv;

		#include <logdepthbuf_pars_fragment>

		float blendOverlay( float base, float blend ) {

			return( base < 0.5 ? ( 2.0 * base * blend ) : ( 1.0 - 2.0 * ( 1.0 - base ) * ( 1.0 - blend ) ) );

		}

		vec3 blendOverlay( vec3 base, vec3 blend ) {

			return vec3( blendOverlay( base.r, blend.r ), blendOverlay( base.g, blend.g ), blendOverlay( base.b, blend.b ) );

		}

		void main() {

			#include <logdepthbuf_fragment>

			vec4 base = texture2DProj( tDiffuse, vUv );
			gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>

		}`};var ie=new Set,k={w:1.8,d:.62,h:.8,water:.74},A={pos:new e(0,.44,1.72),look:new e(0,.315,0),fov:30},j=[{id:`180`,ja:`180cm（180×62×80）`,en:`180 cm (180×62×80)`,w:1.8,d:.62,h:.8,water:.74},{id:`120`,ja:`120cm（120×45×45）`,en:`120 cm (120×45×45)`,w:1.2,d:.45,h:.45,water:.41},{id:`90`,ja:`90cm（90×45×45）`,en:`90 cm (90×45×45)`,w:.9,d:.45,h:.45,water:.41},{id:`60`,ja:`60cm（60×30×36）`,en:`60 cm (60×30×36)`,w:.6,d:.3,h:.36,water:.33},{id:`40`,ja:`40cm（40×25×30）`,en:`40 cm (40×25×30)`,w:.4,d:.25,h:.3,water:.27}],M={id:`180`,k:1,hs:1};function N(e){let t=j.find(t=>t.id===e)??j[0];k.w=t.w,k.d=t.d,k.h=t.h,k.water=t.water;let n=t.h/.8,r=Math.max(t.w/1.8,n);M.id=t.id,M.k=r,M.hs=n,A.pos.set(0,.44*n,1.72*r),A.look.set(0,.315*n,0),z=null}var P=(e,t)=>{let n=Math.sin(e*127.1+t*311.7)*43758.5453;return n-Math.floor(n)},F=(e,t)=>{let n=Math.floor(e),r=Math.floor(t),i=e-n,a=t-r,o=i*i*(3-2*i),s=a*a*(3-2*a),c=P(n,r),l=P(n+1,r),u=P(n,r+1),d=P(n+1,r+1);return c+(l-c)*o+(u-c)*s+(c-l-u+d)*o*s},ae=(e,t)=>{let n=0,r=.5,i=1;for(let a=0;a<4;a++)n+=r*F(e*i+a*17.3,t*i-a*9.1),i*=2.07,r*=.5;return n/.9375},oe=[[-.55,.12,.07,.012],[-.18,-.05,.05,.009],[.05,.17,.08,.011],[-.78,-.12,.06,.009],[.72,.16,.055,.01],[.15,-.16,.065,.008],[-.38,-.2,.045,.007],[.62,-.1,.05,.008],[-.05,.05,.04,.006]],I=D,L=null;function se(e){L=e,z=null}function ce(e){I=e,z=null}var R=.01,z=null;function B(e,t){if(!z){let e=Math.ceil(k.w/R)+1,t=Math.ceil(k.d/R)+1,n=new Float32Array(e*t);for(let r=0;r<t;r++)for(let t=0;t<e;t++)n[r*e+t]=V(-k.w/2+t*R,-k.d/2+r*R);z={g:n,nx:e,nz:t}}let{g:n,nx:r,nz:i}=z,a=Math.min(r-1.001,Math.max(0,(e+k.w/2)/R)),o=Math.min(i-1.001,Math.max(0,(t+k.d/2)/R)),s=Math.floor(a),c=Math.floor(o),l=a-s,u=o-c,d=c*r+s;return(n[d]*(1-l)+n[d+1]*l)*(1-u)+(n[d+r]*(1-l)+n[d+r+1]*l)*u}function V(e,t){let{d:n}=k,r=Math.min(1,Math.max(0,.5-t/n)),i=M.hs,a=L?L(e,t):(.055+.13*r**1.35)*i,o=e+.06*(F(t*4+11,e*4)-.5),s=t+.06*(F(e*4-7,t*4+3)-.5);a+=.06*i*(ae(o*3.2+2,s*3.2)-.5),a+=.02*i*(ae(o*11+5,s*11-4)-.5),a+=.005*(ae(e*42,t*42+9)-.5);for(let[n,r,i,o]of oe){let s=((e-n)**2+(t-r)**2)/(i*i);a+=-o*Math.exp(-s*1.6)+o*.35*Math.exp(-((Math.sqrt(s)-1.15)**2)*6)}for(let n of I){let r=(e-n.x)/(n.rx*1.35),i=(t-n.z)/(n.rz*1.35);a+=n.ry*.2*Math.exp(-(r*r+i*i)*1.5)}return a}var le=`
float aqH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float aqN(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(aqH(i), aqH(i + vec2(1, 0)), u.x), mix(aqH(i + vec2(0, 1)), aqH(i + vec2(1, 1)), u.x), u.y); }
float caustic(vec2 p, float t) {
  float c = 0.0;
  vec2 q = p;
  for (int i = 0; i < 3; i++) {
    q += vec2(sin(q.y * 1.7 + t * 0.6 + float(i)), cos(q.x * 1.9 - t * 0.5 + float(i) * 1.7)) * 0.45;
    c += abs(sin(q.x * 2.2) * cos(q.y * 2.3));
  }
  c /= 3.0;
  return pow(1.0 - c, 5.0);
}
`;function ue(e,t,n){let r=new c({map:e,normalMap:t,normalScale:new u(.8,.8),color:new m().setRGB(.92,.92,.82),roughness:.95,metalness:0,vertexColors:!0});return r.onBeforeCompile=e=>{e.uniforms.uTime=n;let t=I.length?I:[{x:99,z:99,yaw:0,rx:.01,ry:.01,rz:.01}];e.uniforms.uRocks={value:t.map(e=>new b(e.x,e.z,e.rx*.9,e.rz*.9))},e.uniforms.uRockYaw={value:t.map(e=>e.yaw)},e.vertexShader=`varying vec3 vWp;
`+e.vertexShader.replace(`#include <worldpos_vertex>`,`#include <worldpos_vertex>
vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;`),e.fragmentShader=`uniform float uTime; uniform vec4 uRocks[${Math.max(1,I.length)}]; uniform float uRockYaw[${Math.max(1,I.length)}]; varying vec3 vWp;\n`+le+e.fragmentShader.replace(`#include <map_fragment>`,`#include <map_fragment>
          // ゆるい明るさと色のむら（0.6m ほど ±5%、15cm ほど ±3%。少し黄みの所・灰色がかった所）
          diffuseColor.rgb *= 0.95 + 0.1 * aqN(vWp.xz * 1.7 + 3.0) + 0.06 * (aqN(vWp.xz * 6.5 - 2.0) - 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.04, 1.0, 0.9), aqN(vWp.xz * 2.6 + 9.0) * 0.6);`).replace(`#include <aomap_fragment>`,`#include <aomap_fragment>
          {
            // 岩のまわりの暗がり（光が回り込みにくい）。岩の楕円の外へ、岩の大きさに合わせて消える
            float occ = 1.0;
            for (int i = 0; i < ${Math.max(1,I.length)}; i++) {
              vec4 R = uRocks[i];
              vec2 dq = vWp.xz - R.xy;
              float cy = cos(uRockYaw[i]), sy = sin(uRockYaw[i]);
              dq = vec2(cy * dq.x - sy * dq.y, sy * dq.x + cy * dq.y);
              float e = length(dq / R.zw);
              float sz = min(R.z, R.w);
              float gap = (e - 1.0) * sz;
              occ *= 1.0 - 0.55 * exp(-max(gap, 0.0) / (0.12 * sz + 0.004)) * smoothstep(-0.5 * sz, 0.0, gap);
            }
            reflectedLight.indirectDiffuse *= occ;
            reflectedLight.directDiffuse *= mix(1.0, occ, 0.75);
          }`).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
          {
            float k = caustic(vWp.xz * 7.0 + vec2(0.3, 1.7), uTime * 0.55) * 0.6 + caustic(vWp.xz * 13.0 + 3.0, uTime * 0.9) * 0.4;
            float lit = smoothstep(0.5, 0.0, abs(vWp.z + 0.02)) * smoothstep(1.0, 0.3, abs(vWp.x));
            totalEmissiveRadiance += diffuseColor.rgb * k * 0.3 * lit;
          }`)},r.customProgramCacheKey=()=>`aq-sand-top2-`+I.length,r}function de(e){let t=new c({color:16777215,roughness:.95,map:e});return t.onBeforeCompile=e=>{e.vertexShader=`varying float vHy;
`+e.vertexShader.replace(`#include <worldpos_vertex>`,`#include <worldpos_vertex>
vHy = (modelMatrix * vec4(transformed, 1.0)).y;`),e.fragmentShader=`varying float vHy;
`+e.fragmentShader.replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
        // 砂の中へしみ込んだ光：上の縁ほど明るい
        totalEmissiveRadiance += diffuseColor.rgb * (0.08 + 0.35 * smoothstep(0.0, 0.14, vHy));`)},t.customProgramCacheKey=()=>`aq-sand-side`,t}async function H(e,t={}){let o=t.rocks===!1?[]:D,{w:u,d,h:f,water:ne}=k,A=M.k,j=new i,N={value:0},P=new y,F=async n=>{if(t.photos===!1)return null;try{let t=await P.loadAsync(e+`aquarium/`+n);return t.colorSpace=s,t.wrapS=t.wrapT=S,t.anisotropy=16,t}catch{return null}},[ae,oe,I,...L]=await Promise.all([F(`${t.sand??``}sand_top.webp`),F(`${t.sand??``}sand_top_nrm.avif`),F(`${t.sand??``}sand_side.webp`),...o.flatMap(e=>T.map(t=>F(`rock_${e.id}_${t.name}.webp`))),...o.flatMap(e=>T.map(t=>F(`rock_${e.id}_${t.name}_n.webp`)))]);oe&&(oe.colorSpace=``),I&&(I.wrapT=l);let se=o.length*T.length,ce=new p,R=await Promise.all(o.flatMap(t=>T.map(n=>ce.loadAsync(e+`aquarium/rock_${t.id}_${n.name}_h.webp`).catch(()=>null)))),z=L.splice(se);for(let e of L)e&&(e.wrapS=e.wrapT=h);for(let e of z)e&&(e.wrapS=e.wrapT=h,e.colorSpace=``);let B=Math.round(480*O.meshRes),le=Math.round(170*O.meshRes),H=new a(u,d,B,le);H.rotateX(-Math.PI/2);let U=H.attributes.position,W=new Float32Array(U.count*3);H.setAttribute(`color`,new te(W,3));let G=()=>{for(let e=0;e<U.count;e++)U.setY(e,V(U.getX(e),U.getZ(e)));U.needsUpdate=!0,H.computeVertexNormals(),H.computeBoundingSphere(),H.computeBoundingBox();{let e=new Float32Array(U.count);for(let t=0;t<U.count;t++)e[t]=U.getY(t);let t=((e,t,n)=>{let r=B+1,i=le+1,a=new Float32Array(e.length),o=new Float32Array(e.length);for(let n=0;n<i;n++)for(let i=0;i<r;i++){let o=0,s=0;for(let a=-t;a<=t;a++){let t=Math.min(r-1,Math.max(0,i+a));o+=e[n*r+t],s++}a[n*r+i]=o/s}for(let e=0;e<i;e++)for(let t=0;t<r;t++){let s=0,c=0;for(let o=-n;o<=n;o++){let n=Math.min(i-1,Math.max(0,e+o));s+=a[n*r+t],c++}o[e*r+t]=s/c}return o})(e,Math.round(.03/(u/B)),Math.round(.03/(d/le))),n=W;for(let r=0;r<U.count;r++){let i=Math.min(1.08,Math.max(.7,1+(e[r]-t[r])*30));n[r*3]=n[r*3+1]=n[r*3+2]=i}H.attributes.color.needsUpdate=!0}};G();let K=H.attributes.uv;for(let e=0;e<U.count;e++)K.setXY(e,U.getX(e)/.1,-U.getZ(e)/.1);let fe=new r(H,ue(ae,oe,N));fe.receiveShadow=!0,j.add(fe);let q=[],pe=de(I),J=.08,me=[],Y=(e,t,n)=>{let i=new _,a=[],o=[],s=[];for(let r=0;r<=e;r++){let i=r/e,[c,l]=t(i),u=V(c,l);if(a.push(c,0,l,c,u,l),o.push(i*n/J,0,i*n/J,u/J),r<e){let e=r*2;s.push(e,e+2,e+1,e+1,e+2,e+3)}}i.setAttribute(`position`,new x(a,3)),i.setAttribute(`uv`,new x(o,2)),i.setIndex(s),i.computeVertexNormals();let c=new r(i,pe);return j.add(c),q.push(c),me.push(()=>{let n=i.attributes.position,r=i.attributes.uv;for(let i=0;i<=e;i++){let[a,o]=t(i/e),s=V(a,o);n.setY(i*2+1,s),r.setY(i*2+1,s/J)}n.needsUpdate=!0,r.needsUpdate=!0,i.computeVertexNormals(),i.computeBoundingSphere()}),c},X=8e-4;Y(360,e=>[-u/2+e*u,d/2-X],u),Y(120,e=>[-u/2+X,-d/2+e*d],d),Y(120,e=>[u/2-X,d/2-e*d],d);let he=o.map((e,n)=>{let i=L.slice(n*T.length,(n+1)*T.length),a=z.slice(n*T.length,(n+1)*T.length),o=w(e);E(o,e,R.slice(n*T.length,(n+1)*T.length));let s=new r(o,C(e,i,a,1.5,N));s.castShadow=!0,s.receiveShadow=!0;let c=1/0,l=e.yaw+(t.turn?.[e.id]??0),u=Math.cos(l),d=Math.sin(l);for(let t=0;t<32;t++){let n=t/32*Math.PI*2,r=Math.cos(n)*e.rx*.85,i=Math.sin(n)*e.rz*.85;c=Math.min(c,V(e.x+u*r+d*i,e.z-d*r+u*i))}let f=s.geometry.boundingBox.min.y;if(s.position.set(e.x,c-f-e.ry*2*e.bury,e.z),s.rotation.y=l,l!==e.yaw){let t=o.attributes.position,n=e=>{let n=Math.cos(e),r=Math.sin(e),i=1/0,a=-1/0,o=-1/0;for(let e=0;e<t.count;e++){let s=t.getX(e),c=t.getZ(e),l=n*s+r*c;i=Math.min(i,l),a=Math.max(a,l),o=Math.max(o,-r*s+n*c)}return{cx:(i+a)/2,front:o}},r=n(e.yaw),i=n(l);s.position.x+=r.cx-i.cx,s.position.z+=r.front-i.front}s.name=e.id;let p=t.rockPlace?.[e.id];return p&&ge(s,p),j.add(s),s});function ge(e,t){let n=D.find(t=>t.id===e.name);e.scale.setScalar(t.s),e.rotation.set(0,t.yaw,0);let r=1/0,i=Math.cos(t.yaw),a=Math.sin(t.yaw);for(let e=0;e<32;e++){let o=e/32*Math.PI*2,s=Math.cos(o)*n.rx*t.s*.85,c=Math.sin(o)*n.rz*t.s*.85;r=Math.min(r,V(t.x+i*s+a*c,t.z-a*s+i*c))}let o=e.geometry.boundingBox.min.y*t.s;e.position.set(t.x,r-o-n.ry*2*n.bury*t.s,t.z),e.updateMatrixWorld(!0)}let _e=new ee({vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:`varying vec2 vUv; void main(){
      float g = smoothstep(0.25, 1.0, vUv.y) * (1.0 - 0.6 * abs(vUv.x - 0.5) * 2.0);
      vec3 c = vec3(0.001, 0.0015, 0.006) + vec3(0.003, 0.0045, 0.02) * g;
      // 砂に当たった光が水に散って、砂のすぐ上がうっすら青く光る（真ん中ほど強い）
      float s = exp(-max(vUv.y - 0.2, 0.0) / 0.09) * (1.0 - smoothstep(0.15, 0.55, abs(vUv.x - 0.5)));
      c += vec3(0.006, 0.012, 0.05) * s;
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`}),ve=new r(new a(u,f+.1),t.back??_e);ve.position.set(0,(f+.1)/2,-d/2),j.add(ve);let ye=new g({color:new m().setRGB(.6,.75,.8),transparent:!0,opacity:.06,roughness:.05,metalness:0,side:2,depthWrite:!1}),be=new n({color:new m().setRGB(.02,.06,.05)});for(let e of[-1,1]){let t=new r(new a(d,f),ye);t.rotation.y=-e*Math.PI/2,t.position.set(e*u/2,f/2,0),t.userData.noDepth=!0,j.add(t);for(let t of[-1,1]){let n=new r(new v(.01*A,f,.01*A),be);n.position.set(e*(u+.01*A)/2,f/2,t*(d+.01*A)/2),j.add(n)}}let xe=new c({color:328966,roughness:.6}),Z=.024*A,Se=(e,t)=>{let n=[];for(let[i,a,o,s]of[[0,d/2+Z/2,u+.05*A,Z],[0,-d/2-Z/2,u+.05*A,Z],[u/2+Z/2,0,Z,d+.05*A],[-u/2-Z/2,0,Z,d+.05*A]]){let c=new r(new v(o,t,s),xe);c.position.set(i,e,a),j.add(c),n.push(c)}return n};Se(f+.02*A,.04*A),q.push(...Se(-.012*A,.024*A));let Q=new r(new v(u+.1*A,.7,d+.1*A),xe);Q.position.set(0,-.374,0),j.add(Q),q.push(Q);let $=new re(new a(u,d),{textureWidth:512,textureHeight:256,clipBias:.002,shader:{name:`TankSurface`,uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},uTime:N,uBoil:{value:new b(0,0,1,0)}},vertexShader:`
        uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWp;
        void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,fragmentShader:`
        uniform sampler2D tDiffuse; uniform float uTime; uniform vec4 uBoil; varying vec4 vUv; varying vec3 vWp;
        void main(){
          vec3 v = normalize(cameraPosition - vWp);
          float graze = 1.0 - abs(v.y);
          vec2 q = vWp.xz;
          vec2 rip = vec2(sin(q.x * 37.0 + uTime * 1.4) + sin(q.y * 29.0 - uTime * 1.1), cos(q.y * 41.0 + uTime * 1.2) + sin((q.x - q.y) * 23.0 + uTime * 0.9)) * 0.0035;
          float bk = 0.0;
          if (uBoil.w > 0.0) {
            // 泡が上がってくる所：水面が細かく速く波立つ（まわりへ広がるほど弱く）
            vec2 bq = q - uBoil.xy;
            bk = uBoil.w * exp(-dot(bq, bq) / (uBoil.z * uBoil.z));
            rip += vec2(sin(q.x * 71.0 + uTime * 7.1) + sin(q.y * 53.0 - uTime * 5.3 + q.x * 19.0), cos(q.y * 67.0 + uTime * 6.2) + sin((q.x + q.y) * 43.0 + uTime * 4.6)) * 0.004 * bk;
          }
          vec4 uv = vUv; uv.xy += rip * uv.w;
          vec3 refl = texture2DProj(tDiffuse, uv).rgb;
          float mirror = smoothstep(0.2, 0.32, graze);
          vec3 c = refl * vec3(0.6, 0.66, 0.8) * mirror;
          c += vec3(0.004, 0.006, 0.025) * (1.0 - mirror);
          float edge = smoothstep(0.006, 0.0, abs(vWp.z - ${(d/2-.002).toFixed(4)}));
          c += vec3(0.55, 0.6, 0.85) * edge * 0.3;
          c += vec3(0.003, 0.006, 0.03) * mirror;
          // 泡立つ所は、鏡ではなく白くけぶる（泡の集まり）
          c = mix(c, vec3(0.3, 0.34, 0.4), 0.6 * clamp(bk, 0.0, 1.0));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}});$.rotation.x=Math.PI/2,$.position.y=ne;{let e=$.onBeforeRender,t=O.mirrorEvery,n=0,r=[];$.onBeforeRender=function(...i){if(t>0&&n++%t===0){r.length=0;for(let e of ie)r.push(e.visible),e.visible=!1;e.apply(this,i);let t=0;for(let e of ie)e.visible=r[t++]}}}return $.material.depthWrite=!1,$.userData.noDepth=!0,j.add($),{group:j,surface:$,rocks:he,placeRock:ge,reshapeSand(){G();for(let e of me)e()},sand:fe,outside:q,update(e,t){N.value=t}}}var U=32,W={lightRadius:{value:.061},strength:{value:.8},halfHeight:.105,halfWidth:.062},G={net:{value:.5},wave:{value:.12},living:{value:1},body:{value:.6},size:{value:1},width:{value:1},blur:{value:.3},speed:{value:1},wobble:{value:.012}},K={uFshA:{value:Array.from({length:U},()=>new b)},uFshB:{value:Array.from({length:U},()=>new b)},uFshL:{value:new e(0,2,0)},uFshCount:{value:0},uFshR:W.lightRadius,uFshK:W.strength,uWsNet:G.net,uWsWave:G.wave,uWsWater:{value:.74},uWsLive:G.living,uWsSize:G.size,uWsWidth:G.width,uWsBlur:G.blur,uWsSpeed:G.speed,uWsWobble:G.wobble,uWsOn:{value:1}};function fe(e){K.uWsOn.value=+!!e,e||(K.uFshCount.value=0)}var q=`
uniform vec4 uFshA[${U}]; uniform vec4 uFshB[${U}]; uniform int uFshCount; uniform float uFshR; uniform float uFshK;
varying vec3 vFshW;
// 点 P に届く上からの光のうち、魚にさえぎられずに残る割合
float fishShade(vec3 P) {
  vec3 toL = uFshL - P;
  float dl = length(toL);
  vec3 rd = toL / dl;
  float lit = 1.0;
  for (int i = 0; i < ${U}; i++) {
    if (i >= uFshCount) break;
    vec3 A = uFshA[i].xyz;
    vec3 ba = uFshB[i].xyz - A;
    vec3 oa = P - A;
    // 光の線（P + t rd）と、頭から尾の線分（A + s ba）の、いちばん近い所
    float a = dot(ba, ba), b = dot(ba, rd), c = dot(ba, oa), d = dot(rd, oa);
    float s = clamp((c - d * b) / max(a - b * b, 1e-7), 0.0, 1.0);
    float t = s * b - d;
    if (t < 0.003 || t > dl) continue;
    vec3 dv = oa + t * rd - s * ba;
    // 光に幅があるので、魚から離れた所ほど影の縁がぼけ、細い体より広くぼけると真ん中も薄くなる
    float pen = uFshR * t / max(dl - t, 0.05) + 0.0015;
    // ほとんどの点は、どの魚の影からも遠い：いちばん太い所とぼけの幅より遠ければ、ここでやめる（下の計算は重い）
    // 幅が負なら棒（どこも同じ太さ。チンアナゴの砂から出ている体：addRodShadow）
    float wB = abs(uFshB[i].w);
    float far = max(uFshA[i].w, wB) + pen;
    if (dot(dv, dv) > far * far) continue;
    float dist = length(dv);
    // 体の太さ：頭から 3 割ほどがいちばん太く、尾の付け根へ細くなる。尾びれは上から見ると線なので、影にならない
    float sb = clamp(s / 0.86, 0.0, 1.0);
    float prof = uFshB[i].w < 0.0 ? 1.0 : pow(4.0 * pow(sb, 0.7) * (1.0 - pow(sb, 0.7)), 0.65);
    // 体は縦に平たい：光から見て縦（背から腹）の向きにずれているほど、太く見える
    vec3 ax = ba / sqrt(a);
    vec3 up = normalize(vec3(0.0, 1.0, 0.0) - ax * ax.y);
    float ny = dot(dv / max(dist, 1e-6), up);
    float r = prof * sqrt(uFshA[i].w * uFshA[i].w * ny * ny + wB * wB * (1.0 - ny * ny));
    float occ = (1.0 - smoothstep(r - pen, r + pen, dist)) * min(1.0, 1.27 * r / pen);
    lit *= 1.0 - uFshK * occ;
  }
  return lit;
}
`,pe=`
uniform vec3 uFshL; uniform float uWsT; uniform float uWsNet; uniform float uWsWave; uniform float uWsWater; uniform float uWsLive; uniform float uWsOn;
uniform float uWsSize; uniform float uWsWidth; uniform float uWsBlur; uniform float uWsSpeed; uniform float uWsWobble;
float wsH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wsN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wsH(i), wsH(i + vec2(1,0)), f.x), mix(wsH(i + vec2(0,1)), wsH(i + vec2(1,1)), f.x), f.y); }
vec2 wsH2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
// 動く点のまわりの区画の、境目までの近さ（境目で 0。区画の真ん中ほど大きい）
float wsCell(vec2 p, float t) {
  vec2 i = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 o = wsH2(i + g);
    // 点はそれぞれの升の中をゆっくり回る（網の目がうごめく）
    o = 0.5 + 0.4 * vec2(sin(t + 6.2831 * o.x), sin(t * 0.9 + 6.2831 * o.y));
    vec2 r = g + o - f;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return sqrt(d2) - sqrt(d1);
}
// 水面の影：点 P に届く上からの光の割合（平均はおよそ 1）
float surfaceShade(vec3 P) {
  // 照明の向きに水面まで戻った所で見る
  vec3 ld = normalize(P - uFshL);
  float dw = max(uWsWater - P.y, 0.0);
  vec2 q = P.xz - ld.xz * (dw / max(-ld.y, 0.2));
  float t = uWsT * uWsSpeed;
  // 線をゆらゆら曲げる（水面のうねり）
  vec2 qw = q + uWsWobble * vec2(sin(q.y * 23.0 + t * 1.3), sin(q.x * 19.0 - t * 1.1));
  // 2 枚の網（目の大きさ 7cm・11cm。違う速さで動く）。近いほうの線
  vec2 qs = qw / max(uWsSize, 0.05);
  float e = min(wsCell(qs * 14.0, t * 0.9), wsCell(qs * 9.0 + vec2(5.2, 1.3), t * 0.7 + 2.0) * 1.3);
  // 線の太さ：水面から深いほど太くぼやける
  float wd = max((0.07 + uWsBlur * clamp(dw / 0.6, 0.0, 1.0)) * uWsWidth, 0.005);
  float line = exp(-e / wd);
  // 網の目の中は (1 - net)、線の上は明るく。線の平均（太さで変わる。太さ 0.06〜0.13 で合わせた式）で割って、全体の平均を 1 に
  float net = (1.0 - uWsNet) + uWsNet * line / (0.075 + 2.44 * wd);
  // 大きな波の影：ゆっくり流れるうねり
  float w = wsN(q * 3.0 + vec2(t * 0.07, -t * 0.05)) * 0.6 + wsN(q * 5.5 - vec2(t * 0.1, t * 0.06) + 7.0) * 0.4;
  float wave = 1.0 + uWsWave * (2.0 * smoothstep(0.3, 0.7, w) - 1.0);
  return net * wave;
}
`;function J(e,t){if(e.userData.fishShadow)return;e.userData.fishShadow=!0,K.uWsWater.value=k.water;let n=e.onBeforeCompile;e.onBeforeCompile=(r,i)=>{n.call(e,r,i),Object.assign(r.uniforms,K),r.uniforms.uWsT=t,r.vertexShader=`varying vec3 vFshW;
`+r.vertexShader.replace(`#include <project_vertex>`,`#include <project_vertex>
vFshW = (modelMatrix * vec4(transformed, 1.0)).xyz;`),r.fragmentShader=pe+q+r.fragmentShader.replace(`#include <lights_fragment_end>`,`#include <lights_fragment_end>
        {
          // 上からの光（と、水面を通った光の網目）だけを暗くする。まわりの光は残る（VR では描かない：uWsOn）
          float fshLit = 1.0;
          float wsLit = 1.0;
          if (uWsOn > 0.5) {
            fshLit = fishShade(vFshW);
            // 水面の影（光の網目）は上からの光だけに
            wsLit = surfaceShade(vFshW);
          }
          reflectedLight.directDiffuse *= fshLit * wsLit;
          reflectedLight.directSpecular *= fshLit * wsLit;
          // 砂・岩・石の光る色は、もとからあった薄い光の網目だけ。網目が二重にならないよう消す
          totalEmissiveRadiance *= 0.0;
        }`)};let r=e.customProgramCacheKey.bind(e);e.customProgramCacheKey=()=>r()+`-fishshadow`,e.needsUpdate=!0}function me(e,t,n=!1){if(!O.liveShade||e.userData.surfaceShade)return;let r=e;if(!r.isMeshStandardMaterial&&!r.isMeshLambertMaterial)return;e.userData.surfaceShade=!0,K.uWsWater.value=k.water;let i=e.onBeforeCompile;e.onBeforeCompile=(r,a)=>{i.call(e,r,a),r.vertexShader.includes(`vWsW`)||(Object.assign(r.uniforms,K),r.uniforms.uWsT=t,r.uniforms.uWsBody=G.body,r.vertexShader=`varying vec3 vWsW;
`+r.vertexShader.replace(`#include <project_vertex>`,`#include <project_vertex>
vWsW = transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz);`),r.fragmentShader=`varying vec3 vWsW; uniform float uWsBody;
`+pe+r.fragmentShader.replace(`#include <lights_fragment_end>`,`#include <lights_fragment_end>
        if (uWsLive > 0.5 && uWsOn > 0.5) {
          float wsLit = surfaceShade(vWsW);
          reflectedLight.directDiffuse *= wsLit;
          reflectedLight.directSpecular *= wsLit;
          ${n?`{
            // 網目の明るい線（平均より明るい所）を光として足す。上を向いた所ほど強く、横腹にも回り込む
            float wsUp = dot(normalize(normal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
            reflectedLight.directDiffuse += diffuseColor.rgb * uWsBody * smoothstep(-0.5, 0.8, wsUp) * max(wsLit - 1.0, 0.0);
          }`:``}
        }`))};let a=e.customProgramCacheKey.bind(e);e.customProgramCacheKey=()=>a()+(n?`-surfshade-body`:`-surfshade`),e.needsUpdate=!0}function Y(e){K.uFshCount.value=0,K.uFshL.value.copy(e),be++}function X(e,t,n,r,i,a){let o=K.uFshCount.value;return o>=Math.min(U,O.shadowCasters)||K.uWsOn.value<.5?!1:(K.uFshA.value[o].set(e.x+t.x*n,e.y+t.y*n,e.z+t.z*n,i),K.uFshB.value[o].set(e.x-t.x*r,e.y-t.y*r,e.z-t.z*r,a),K.uFshCount.value=o+1,!0)}function he(e,t,n){let r=K.uFshCount.value;return r>=Math.min(U,O.shadowCasters)||K.uWsOn.value<.5?!1:(K.uFshA.value[r].set(e.x,e.y,e.z,n),K.uFshB.value[r].set(t.x,t.y,t.z,-n),K.uFshCount.value=r+1,!0)}function ge(e,t,n){return X(e,t,.5*n,.5*n,W.halfHeight*n,W.halfWidth*n)}function _e(e,t,n){if(O.shadowCasters<U)return Se(e,t);let r=ve;r.length=0;for(let t of e)r.push({a:t,h:n(t)});r.sort((e,t)=>e.h-t.h);let i=ye;i.length=0;for(let e=0;e<Math.min(t,r.length);e++)i.push(r[e].a);return i}var ve=[],ye=[],be=0,xe=new WeakMap,Z=[];function Se(e,t){let n=Z;n.length=0;for(let t of e){let e=xe.get(t);e&&e.frame>=be-1&&n.push({a:t,rank:e.rank})}n.sort((e,t)=>e.rank-t.rank);let r=ye;r.length=0;for(let e=0;e<Math.min(t,n.length);e++)r.push(n[e].a);for(let n of e){if(r.length>=t)break;r.includes(n)||r.push(n)}return r.forEach((e,t)=>xe.set(e,{frame:be,rank:t})),r}var Q=new e;function $(e,t,n=0){Y(t);let r=Math.max(0,Math.min(U,O.shadowCasters)-n);for(let t of e.length>r?_e(e,r,e=>e.pos.y):e)if(Q.set(Math.sin(t.yaw)*Math.cos(t.pitch),Math.sin(t.pitch),Math.cos(t.yaw)*Math.cos(t.pitch)),!ge(t.pos,Q,t.len))break}export{N as S,H as _,X as a,se as b,J as c,$ as d,ie as f,A as g,j as h,he as i,me as l,M as m,G as n,Y as o,k as p,ge as r,_e as s,W as t,fe as u,B as v,ce as x,V as y};