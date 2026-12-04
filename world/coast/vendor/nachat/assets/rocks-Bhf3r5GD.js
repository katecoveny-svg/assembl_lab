import{Cr as e,J as t,Mt as n,Tt as r,c as i,zt as a}from"./three.core-CNMQb0cp.js";import{n as o}from"./BufferGeometryUtils-rHtXEACi.js";import{n as s}from"./quality-CLzVfoMz.js";var c=`a dark grey-brown natural basalt / volcanic rock used in Japanese public aquariums: weathered, slightly rough, with fine pits and tiny holes, subtle variations of charcoal grey and brownish grey and a little lighter dust on the upper surfaces`,l=[{id:`r0`,kind:`crag`,x:-.38,z:-.13,yaw:.35,rx:.48,ry:.32,rz:.256,seed:11,bury:.12,material:`a large dark grey volcanic rock / basalt boulder used as the centrepiece of a Japanese public aquarium: irregular and craggy, with several flat fractured faces, ridges and hollows, rough porous texture with small holes and pits, charcoal grey with brownish grey patches, slightly lighter weathered dust on the upper surfaces and ledges`},{id:`r1`,kind:`slab`,x:.42,z:.06,yaw:.25,rx:.19,ry:.055,rz:.12,seed:1,bury:.35,material:c},{id:`r2`,kind:`boulder`,x:.22,z:-.13,yaw:1.1,rx:.12,ry:.09,rz:.1,seed:2,bury:.3,material:`a rounded but irregular dark grey basalt boulder used in Japanese public aquariums: weathered surface with fine pits and a few fractured faces, subtle grey and brownish tones, a little lighter dust on top`},{id:`r3`,kind:`block`,x:.68,z:-.15,yaw:-.5,rx:.08,ry:.07,rz:.07,seed:3,bury:.25,material:c}],u=(e,t,n)=>{let r=Math.sin(e*127.1+t*311.7+n*74.7)*43758.5453;return r-Math.floor(r)};function d(e,t,n){let r=Math.floor(e),i=Math.floor(t),a=Math.floor(n),o=e-r,s=t-i,c=n-a,l=o*o*(3-2*o),d=s*s*(3-2*s),f=c*c*(3-2*c),p=(e,t,n)=>e+(t-e)*n,m=(e,t,n)=>u(r+e,i+t,a+n);return p(p(p(m(0,0,0),m(1,0,0),l),p(m(0,1,0),m(1,1,0),l),d),p(p(m(0,0,1),m(1,0,1),l),p(m(0,1,1),m(1,1,1),l),d),f)}var f=e=>{let t=e*9301+49297;return()=>(t=t*16807%2147483647,t/2147483647)};function p(e,t,n){let r=e.attributes.position,i=e.index,a=Array.from({length:r.count},()=>new Set);for(let e=0;e<i.count;e+=3){let t=i.getX(e),n=i.getX(e+1),r=i.getX(e+2);a[t].add(n).add(r),a[n].add(t).add(r),a[r].add(t).add(n)}let o=new Float32Array(r.count*3);for(let e=0;e<t;e++){for(let e=0;e<r.count;e++){let t=0,i=0,s=0;for(let n of a[e])t+=r.getX(n),i+=r.getY(n),s+=r.getZ(n);let c=a[e].size||1;o[e*3]=r.getX(e)+(t/c-r.getX(e))*n,o[e*3+1]=r.getY(e)+(i/c-r.getY(e))*n,o[e*3+2]=r.getZ(e)+(s/c-r.getZ(e))*n}for(let e=0;e<r.count;e++)r.setXYZ(e,o[e*3],o[e*3+1],o[e*3+2])}}function m(n){let r=new t(1,Math.max(16,Math.round(200*s.meshRes*Math.max(n.rx,n.ry,n.rz))));r.deleteAttribute(`normal`),r.deleteAttribute(`uv`),r=o(r);let i=r.attributes.position,a=f(n.seed),c={crag:6,block:7,boulder:4,slab:3,pebble:1}[n.kind],l=[];for(let t=0;t<c;t++){let t=new e(a()*2-1,a()*1.4-.35,a()*2-1).normalize();l.push({n:t,d:(n.kind===`block`?.62:n.kind===`crag`?.7:.78)+a()*.2})}let u={crag:[.42,.22,.1],slab:[.5,.12,.08],boulder:[.38,.12,.07],block:[.2,.08,.05],pebble:[.18,0,.04]}[n.kind],m=a()*50,h=new e;for(let e=0;e<i.count;e++){h.fromBufferAttribute(i,e);let t=d(h.x*1.2+m,h.y*1.2,h.z*1.2)-.5,r=d(h.x*2.6-m,h.y*2.6+4,h.z*2.6),a=.5-Math.abs(r-.5)*2,o=d(h.x*5.2+9,h.y*5.2-m,h.z*5.2)-.5;h.multiplyScalar(1+u[0]*t+u[1]*a+u[2]*o);for(let e of l){let t=h.dot(e.n);t>e.d&&h.addScaledVector(e.n,e.d-t)}if(n.kind===`slab`&&h.y>0&&(h.y=h.y**1.3*.95+h.x*.12-h.z*.06),n.kind===`crag`&&h.y>0){let e=1-.25*h.y;h.x*=e,h.z*=e}h.y<-.55&&(h.y=-.55-(h.y+.55)*.4),i.setXYZ(e,h.x*n.rx,h.y*n.ry,h.z*n.rz)}return p(r,1,.35),r.computeVertexNormals(),r.computeBoundingBox(),r}var h=[{name:`top`,dir:new e(0,1,0),up:new e(0,0,-1)},{name:`front`,dir:new e(0,0,1),up:new e(0,1,0)},{name:`back`,dir:new e(0,0,-1),up:new e(0,1,0)},{name:`right`,dir:new e(1,0,0),up:new e(0,1,0)},{name:`left`,dir:new e(-1,0,0),up:new e(0,1,0)}];function g(e){let t=Math.max(e.rx,e.rz)*1.45,n=e.ry*1.45;return Math.max(2*t,2*n*16/9)*1.08}function _(e,t){let n=g(e),r=n*9/16,i=new a(-n/2,n/2,r/2,-r/2,.01,4);return i.position.copy(t.dir),i.up.copy(t.up),i.lookAt(0,0,0),i.updateMatrixWorld(!0),i}function v(t,n,a){let o=t.attributes.position,s=t.attributes.normal,c=new Float32Array(o.array),l=new Float32Array(s.array);t.setAttribute(`aP0`,new i(c,3)),t.setAttribute(`aN0`,new i(l,3));let u=a.map(e=>{if(!e)return null;let t=document.createElement(`canvas`);t.width=e.width,t.height=e.height;let n=t.getContext(`2d`,{willReadFrequently:!0});return n.drawImage(e,0,0),{w:e.width,h:e.height,d:n.getImageData(0,0,e.width,e.height).data}}),d=h.map(e=>{let t=_(n,e);return new r().multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse)}),f=.01*Math.max(n.rx,n.ry,n.rz),p=new e,m=(e,t,n)=>{let r=u[e],i=Math.min(r.w-1.001,Math.max(0,t*r.w-.5)),a=Math.min(r.h-1.001,Math.max(0,(1-n)*r.h-.5)),o=Math.floor(i),s=Math.floor(a),c=i-o,l=a-s,d=0,f=0;for(let[e,t,n]of[[0,0,(1-c)*(1-l)],[1,0,c*(1-l)],[0,1,(1-c)*l],[1,1,c*l]]){let i=((s+t)*r.w+o+e)*4;d+=r.d[i]/255*n,f+=r.d[i+1]/255*n}return[(d-.5)*2*f,f]};for(let e=0;e<o.count;e++){let t=l[e*3],n=l[e*3+1],r=l[e*3+2],i=[Math.max(0,n)**3*1.4,Math.max(0,r)**3+Math.max(0,-n)**3*.3,Math.max(0,-r)**3+Math.max(0,-n)**3*.3,Math.max(0,t)**3,Math.max(0,-t)**3],a=0,s=0;for(let t=0;t<5;t++){if(!u[t]||i[t]<1e-4)continue;p.set(c[e*3],c[e*3+1],c[e*3+2]).applyMatrix4(d[t]);let[n,r]=m(t,p.x*.5+.5,p.y*.5+.5);a+=n*i[t],s+=i[t]*r}let h=s>1e-4?a/Math.max(s,1e-4):0;o.setXYZ(e,c[e*3]+t*h*f,c[e*3+1]+n*h*f,c[e*3+2]+r*h*f)}t.computeVertexNormals(),t.computeBoundingBox(),t.computeBoundingSphere()}function y(t,i,a,o,s,c=!0){let l=h.map(e=>{let n=_(t,e);return new r().multiplyMatrices(n.projectionMatrix,n.matrixWorldInverse)}),u=h.map(t=>new e().crossVectors(t.up,t.dir).normalize()),d=new n({color:16777215,roughness:.92,metalness:0});return d.onBeforeCompile=e=>{[`Top`,`Front`,`Back`,`Right`,`Left`].forEach((t,n)=>{e.uniforms[`tC`+t]={value:i[n]},e.uniforms[`tN`+t]={value:a[n]}}),e.uniforms.uM={value:l},e.uniforms.uR={value:u},e.uniforms.uU={value:h.map(e=>e.up.clone())},e.uniforms.uGain={value:o},e.uniforms.uTime=s,e.uniforms.uCaustic={value:+!!c},e.vertexShader=`attribute vec3 aP0; attribute vec3 aN0;
varying vec3 vWr; varying vec3 vP; varying vec3 vNl; varying vec3 vNd; varying vec3 vMX; varying vec3 vMY; varying vec3 vMZ;
`+e.vertexShader.replace(`#include <beginnormal_vertex>`,`#include <beginnormal_vertex>
vNl = aN0; vNd = objectNormal;
vMX = normalize(normalMatrix * vec3(1.0, 0.0, 0.0)); vMY = normalize(normalMatrix * vec3(0.0, 1.0, 0.0)); vMZ = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
vP = aP0;`).replace(`#include <project_vertex>`,`#include <project_vertex>
vWr = (modelMatrix * vec4(transformed, 1.0)).xyz;`),e.fragmentShader=`
      uniform sampler2D tCTop; uniform sampler2D tCFront; uniform sampler2D tCBack; uniform sampler2D tCRight; uniform sampler2D tCLeft;
      uniform sampler2D tNTop; uniform sampler2D tNFront; uniform sampler2D tNBack; uniform sampler2D tNRight; uniform sampler2D tNLeft;
      uniform mat4 uM[5]; uniform vec3 uR[5]; uniform vec3 uU[5]; uniform float uGain; uniform float uTime; uniform float uCaustic; varying vec3 vWr;
      float aqCaustic(vec2 p, float t) {
        float c = 0.0;
        vec2 q = p;
        for (int i = 0; i < 3; i++) {
          q += vec2(sin(q.y * 1.7 + t * 0.6 + float(i)), cos(q.x * 1.9 - t * 0.5 + float(i) * 1.7)) * 0.45;
          c += abs(sin(q.x * 2.2) * cos(q.y * 2.3));
        }
        c /= 3.0;
        return pow(1.0 - c, 5.0);
      }
      
      varying vec3 vP; varying vec3 vNl; varying vec3 vNd; varying vec3 vMX; varying vec3 vMY; varying vec3 vMZ;
      vec3 rockCol; vec3 rockBump;
      void takeView(sampler2D tc, sampler2D tn, int k, float w, inout vec4 acc, inout vec3 bump) {
        vec4 c = uM[k] * vec4(vP, 1.0);
        vec2 uv = c.xy / c.w * 0.5 + 0.5;
        vec3 col = texture2D(tc, uv).rgb;
        float ok = smoothstep(0.0003, 0.002, dot(col, vec3(0.333)));
        float ww = w * ok;
        acc += vec4(col * ww, ww);
        vec3 nm = texture2D(tn, uv).rgb * 2.0 - 1.0;
        bump += (nm.x * uR[k] + nm.y * uU[k]) * ww;
      }
      `+e.fragmentShader.replace(`#include <map_fragment>`,`
          {
            vec3 n = normalize(vNl);
            vec3 a = pow(max(vec3(0.0), n), vec3(3.0));
            vec3 b = pow(max(vec3(0.0), -n), vec3(3.0));
            vec4 acc = vec4(0.0);
            vec3 bump = vec3(0.0);
            takeView(tCTop, tNTop, 0, a.y * 1.4 + 0.0001, acc, bump);
            takeView(tCFront, tNFront, 1, a.z + b.y * 0.3, acc, bump);
            takeView(tCBack, tNBack, 2, b.z + b.y * 0.3, acc, bump);
            takeView(tCRight, tNRight, 3, a.x, acc, bump);
            takeView(tCLeft, tNLeft, 4, b.x, acc, bump);
            rockCol = acc.a > 0.0005 ? acc.rgb / acc.a : vec3(0.02);
            rockBump = acc.a > 0.0005 ? bump / acc.a : vec3(0.0);
            // 青い光の下で写真の岩の色（茶色み）になるよう、砂と同じく少し温める
            diffuseColor.rgb *= rockCol * uGain * vec3(1.06, 1.0, 0.86);
          }`).replace(`#include <normal_fragment_maps>`,`#include <normal_fragment_maps>
          {
            // 凸凹させた形の面の向きに、画像から作った細かい凹凸を足す（岩の座標で足してから、見る座標へ）
            vec3 nl = normalize(normalize(vNd) + rockBump * 0.55);
            normal = normalize(nl.x * vMX + nl.y * vMY + nl.z * vMZ);
          }`).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
          if (uCaustic > 0.5) {
            // 水面を通った光の網目（上を向いた面ほど。砂と同じ模様が続く）
            float up = max(0.0, dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)));
            float k = aqCaustic(vWr.xz * 7.0 + vec2(0.3, 1.7), uTime * 0.55) * 0.6 + aqCaustic(vWr.xz * 13.0 + 3.0, uTime * 0.9) * 0.4;
            totalEmissiveRadiance += diffuseColor.rgb * k * 0.35 * up * up;
          }`)},d.customProgramCacheKey=()=>`aq-rock-lit2`,d}export{y as a,m as i,h as n,_ as o,v as r,l as t};