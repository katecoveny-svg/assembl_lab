// Titiwai gallery preview. Same channel, cross-section, noise and lighting
// equations as waitomo-glow-src/main.js, cropped to the occupied grotto.
// One rock mesh and one luminous point cloud, mirrored into an LDR target.
import * as THREE from 'three';

function h3(x, y, z) { let n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let xf = x - xi, yf = y - yi, zf = z - zi;
  xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf); zf = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(xi, yi, zi), h3(xi + 1, yi, zi), xf), l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), xf), yf),
           l(l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), xf), l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), xf), yf), zf) * 2 - 1;
}
function fbm(x, y, z, o = 4) { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return s; }

// ---------- the cave path ----------
const path = new THREE.CatmullRomCurve3([
  [0, 0, 8], [0, 0, 0], [1.8, 0, -14], [-1.6, 0, -30], [1.2, 0, -46], [3.5, 0, -62], [0.5, 0, -80], [-2.5, 0, -96], [0, 0, -112], [2, 0, -128],
].map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.5);
const grotto = s => smooth(0.2, 0.36, s) * (1 - smooth(0.95, 1.0, s));
function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
const UP = new THREE.Vector3(0, 1, 0);
function frame(s) {
  const c = path.getPointAt(s), t = path.getTangentAt(s);
  const r = new THREE.Vector3().crossVectors(t, UP).normalize();
  return { c, t, r };
}
// surface point of the cave at path s and angle th (0 = right waterline, PI/2 = roof, PI = left waterline)
function surface(s, th, F) {
  F = F || frame(s);
  const g = grotto(s);
  const W = 3.2 + 8.5 * g + 1.2 * fbm(s * 9, 1.3, 0.2, 2);
  // a lower stretch of roof where the ride begins in the lab tool: the colonies hang within a couple of metres of the boat
  const low = smooth(0.40, 0.46, s) * (1 - smooth(0.58, 0.67, s));
  const H = (3.0 + 2.6 * g) * (1 - 0.3 * low) + 1.0 * fbm(s * 7, 4.1, 2.2, 2);
  const cs = Math.cos(th), sn = Math.sin(th);
  const x = W * Math.sign(cs) * Math.pow(Math.abs(cs), 0.55);
  const y = sn > 0 ? H * Math.pow(sn, 0.7) : 1.8 * sn;
  const p = F.c.clone().addScaledVector(F.r, x).addScaledVector(UP, y);
  const out = new THREE.Vector3().addScaledVector(F.r, x / W).addScaledVector(UP, Math.max(y, -1) / H).normalize();
  let d = 1.25 * fbm(p.x * 0.22, p.y * 0.3, p.z * 0.22, 4) + 1.4 * fbm(p.x * 0.07 + th * 0.8, p.y * 0.1, p.z * 0.07, 3) + 0.35 * fbm(p.x * 1.1, p.y * 1.3, p.z * 1.1, 3);
  const wall = Math.abs(cs);
  d += wall * 0.10 * Math.sin(p.x * 3.1 + p.z * 1.7 + 4 * fbm(p.x * 0.5, p.y * 0.15, p.z * 0.5, 2)); // flowstone flutes
  d += Math.max(0, sn) * 0.4 * Math.abs(fbm(p.x * 0.6, 0, p.z * 0.6, 3));                          // scalloped roof pockets
  return p.addScaledVector(out, d);
}
const NOISE_GLSL = /* glsl */`
float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p*=2.07; a*=.5;} return s; }
`;

const lo=.415, hi=.803, rows=92, sides=72;

// Deposit the colonies on the actual triangles, interpolating their light
// back into the limestone. No per-frame deformation or scene rebuilding.
async function buildChannel() {
  // Yield during the first CPU bake. Do this before acquiring a WebGL
  // context so a visitor moving straight to the next card pays no GPU cost.
  const yieldToPage=()=>globalThis.scheduler?.yield?.() ?? new Promise(resolve=>setTimeout(resolve,0));
  let seed=0x9e3779b9;
  function rnd() {
    let x=seed=(seed+0x6D2B79F5)|0;
    x=Math.imul(x^(x>>>15),1|x);
    x^=x+Math.imul(x^(x>>>7),61|x);
    return ((x^(x>>>14))>>>0)/4294967296;
  }
  const points=[], glow=[], vertices=[], intensity=[], indices=[];
  const step=sides+1;
  for(let i=0;i<=rows;i++) {
    if(i && i%24===0)await yieldToPage();
    const s=lo+(hi-lo)*i/rows, F=frame(s);
    for(let j=0;j<=sides;j++) {
      const a=2*j/sides-1;
      const th=Math.PI/2+1.92*Math.sign(a)*Math.pow(Math.abs(a),1/.55);
      const p=surface(s,th,F);
      vertices.push(p.x,p.y,p.z);
      intensity.push(0);
      if(i && j) {
        const a=(i-1)*step+j-1,b=a+step;
        indices.push(a,a+1,b,b,a+1,b+1);
      }
    }
  }
  // Close the far end inside the blue haze so the moving camera never
  // reveals a sharp, rectangular hole through the truncated mesh.
  for(let j=1;j<sides;j++) {
    const a=rows*step;
    indices.push(a,a+j,a+j+1);
  }
  function sample(x,y,energy=0) {
    const i=Math.floor(x), j=Math.floor(y), a=i*step+j;
    const u=x-i,v=y-j, flip=u+v>1;
    const one=flip?a+step+1:a, two=a+step, three=a+1;
    const p=flip?u+v-1:1-u-v, q=flip?1-v:u, r=flip?1-u:v;
    intensity[one]+=energy*p; intensity[two]+=energy*q; intensity[three]+=energy*r;
    const at=k=>vertices[3*one+k]*p+vertices[3*two+k]*q+vertices[3*three+k]*r;
    return new THREE.Vector3(at(0),at(1),at(2));
  }
  await yieldToPage();
  // Broad clusters and isolated lights. Constrain points to the ceiling
  // and inset them a few centimetres so they remain attached during parallax.
  for(let i=0;i<2000;i++) {
    const x=4+rnd()*(i<175?50:rows-8), y=7+rnd()*(sides-14);
    const count=i<175?16+Math.floor(rnd()*62):1;
    const yaw=rnd()*Math.PI;
    for(let n=0;n<count;n++) {
      const a=rnd()*6.283, b=Math.sqrt(rnd());
      const j=x+b*Math.cos(a)*1.75, k=y+b*(Math.sin(a)*.95+Math.cos(a)*Math.sin(yaw));
      const br=(.17+.83*rnd()**2)*(count>1?1:.68);
      const v=sample(j,k,br);
      if(v.y<1.32)continue;
      points.push(v.x,v.y-.055,v.z);
      glow.push(br,rnd(),rnd());
      // A few short bead chains under the brightest lights.
      if(br>.55 && j<40 && rnd()<.37) {
        const l=.06+rnd()*.26;
        for(let bead=1;bead<=4;bead++) {
          points.push(v.x,v.y-.055-l*bead/4,v.z);
          glow.push(br*(.025+.068*rnd()),rnd(),rnd());
        }
      }
    }
  }
  await yieldToPage();
  // Merge the hanging, fluted deposits with the shell for both passes.
  for(let n=0;n<195;n++) {
    const group=n<39;
    const i=group?(n<16?23.8:30.5)+rnd()*2.7:4+rnd()*(rows-8);
    const j=group?(n<16?25:57)+rnd()*6:5+rnd()*(sides-10);
    const top=sample(i,j);
    const len=group ? .43+2.08*rnd()**2 : .17+1.96*rnd()**3;
    const rad=.035+len*(.09+.12*rnd());
    const base=vertices.length/3;
    for(let k=0;k<=6;k++) {
      const h=k/6;
      for(let e=0;e<9;e++) {
        const a=e*Math.PI*2/9;
        const w=rad*(.016+1-h)*(.71+.72*Math.exp(-6*h)+.12*Math.cos(5*a+n+.56*h)+.06*Math.sin(3*a+n));
        vertices.push(top.x+w*Math.cos(a)+h*.13*rad, top.y+len*(.09-h),top.z+w*Math.sin(a));
        intensity.push(0);
        if(k) {
          const p=base+9*k+e, q=base+9*k+(e+1)%9;
          indices.push(p-9,p,q-9,q-9,p,q);
        }
      }
    }
  }
  await yieldToPage();
  const rock=new THREE.BufferGeometry(), lights=new THREE.BufferGeometry();
  rock.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  rock.setAttribute('spill',new THREE.Float32BufferAttribute(intensity.map(v=>v/(v+3)),1));
  rock.setIndex(indices);
  rock.computeVertexNormals();
  lights.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  lights.setAttribute('pulse',new THREE.Float32BufferAttribute(glow,3));
  return {rock,lights};
}

// Retain just the static CPU buffers between hovers. Clone the attributes
// for each owner so disposing one draw loop cannot affect the next.
let prepared;
function grottoMeshes(scene, uniforms, channel) {
  const rock=channel.rock.clone(), lights=channel.lights.clone();
  scene.add(new THREE.Mesh(rock,new THREE.ShaderMaterial({uniforms,side:THREE.DoubleSide,
    vertexShader:`
      attribute float spill;
      varying vec3 P,N;
      varying float S;
      void main(){
        P=position; N=normal; S=spill;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec3 lamp, centre;
      varying vec3 P,N;
      varying float S;
      ${NOISE_GLSL}
      void main() {
        if(P.y<0.)discard;
        vec3 V=normalize(cameraPosition-P);
        vec3 n=normalize(N); if(dot(n,V)<0.)n=-n;
        float strata=.5+.5*sin(P.y*5.+fbm(P*.45)*11.);
        float streak=fbm(P*vec3(4.,.35,4.));
        float grain=noise(P*18.);
        // Screen derivatives of the flowstone combine fine grain with the
        // long vertical runnels that catch the passing light.
        vec3 X=dFdx(P), Y=dFdy(P);
        vec3 A1=cross(Y,n), A2=cross(n,X);
        float determinant=dot(X,A1);
        float h=.056*streak+.016*grain+.012*strata;
        vec3 grad=(A1*dFdx(h)+A2*dFdy(h))*sign(determinant);
        n=normalize(n-grad/max(abs(determinant),.00001));
        float wet=smoothstep(.41,.72,streak);
        vec3 lime=mix(vec3(.36,.35,.31),vec3(.72,.68,.60),.4*strata+.6*wet);
        lime*=.6+grain*.71;
        lime*=.21+.79*smoothstep(.02,.8,P.y+.23*streak);
        vec3 L=normalize(centre-P);
        vec3 water=vec3(.19,.73,1.);
        float diff=max(dot(n,L),0.)*.75+.25*max(-n.y,0.);
        vec3 col=lime*water*(.035*diff+.055*S);
        vec3 H=normalize(L+V);
        col+=water*pow(max(dot(n,H),0.),mix(15.,110.,wet))*.12*wet;
        float rim=pow(1.-clamp(dot(n,V),0.,1.),4.)*smoothstep(-.2,.6,dot(n,L));
        col+=water*rim*(.28+wet)*.034;
        vec3 D=lamp-P;
        float la=.62/(1.+dot(D,D)*1.35);
        vec3 A=normalize(D);
        col+=vec3(.96,.67,.39)*la*(lime*(.10+max(dot(n,A),0.))+
             pow(max(dot(n,normalize(A+V)),0.),mix(21.,158.,wet))*wet);
        // Chroma falls off into the deep channel, well before the crop.
        float d=length(cameraPosition-P);
        col=mix(vec3(.00063,.0021,.0048),col,exp(-d*.071)*(1.-smoothstep(16.,33.,d)));
        col*=2.25;
        col=clamp(col*(2.51*col+.03)/(col*(2.43*col+.59)+.14),0.,1.);
        gl_FragColor=vec4(pow(col,vec3(.455)),1.);
      }`
  })));
  scene.add(new THREE.Points(lights,new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float time, pixel;
      attribute vec3 pulse;
      varying float brightness;
      void main(){
        vec4 p=viewMatrix*vec4(position,1.);
        float d=max(-p.z,.05);
        float wave=1.+.16*sin(time*.9-position.z*.16+position.x*.21);
        float b=.8+.2*sin(time*(.18+.1*pulse.y)+pulse.y*40.+pulse.z*1.5);
        float size=26.*pixel/d;
        gl_PointSize=clamp(size,2.35,10.*pixel);
        brightness=wave*b*pulse.x*min(1.,size*size/5.5)*exp(-d*.027)*smoothstep(.2,.8,d);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float brightness;
      void main(){
        vec2 c=gl_PointCoord*2.-1.;
        float r=dot(c,c); if(r>1.)discard;
        float core=exp(-r*7.), hot=exp(-r*26.), halo=exp(-r*2.6)*.159;
        vec3 col=vec3(.29,.79,1.)*(core+halo)+vec3(.75,1.,1.)*hot;
        gl_FragColor=vec4(col*brightness*3.45,1.);
      }`
  })));
}

function stillWater(uniforms, reflection) {
  const geometry = new THREE.PlaneGeometry(64,88);
  geometry.rotateX(-Math.PI/2);
  geometry.translate(0,0,-78);
  return new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms:{...uniforms, reflection:{value:reflection.texture}},
    vertexShader:`
      varying vec3 P;
      void main(){P=position;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader:`
      uniform sampler2D reflection;
      uniform vec2 resolution;
      uniform float time;
      varying vec3 P;
      ${NOISE_GLSL}
      void main(){
        vec2 flow=vec2(noise(vec3(P.xz*1.3,time*.14)),noise(vec3(P.xz*1.3+9.,time*.12)))-.5;
        vec2 slope=flow*.25;
        float crest=0.;
        // The same expanding trains of three drip rings as the ride.
        for(int i=0;i<5;i++){
          float f=float(i);
          vec2 centre=vec2(8.4+sin(f*7.)*2.6,-55.-f*1.9);
          vec2 delta=P.xz-centre;
          float r=length(delta)+.0001;
          float age=mod(time+f*1.7,6.);
          for(int k=0;k<3;k++){
            float radius=age*.42-float(k)*.11;
            if(radius<0.)continue;
            float edge=(r-radius)/.063;
            float w=cos(edge*2.75)*exp(-edge*edge-age*.55)/(1.+radius*2.);
            slope+=delta/r*w;
            crest+=max(0.,w);
          }
        }
        vec2 uv=gl_FragCoord.xy/resolution;
        uv.y=1.-uv.y;
        vec2 spread=vec2(.0004,.0022)+slope*.006;
        uv=clamp(uv+slope*.037,.001,.999);
        vec3 c=texture2D(reflection,uv).rgb*.64+
          .18*(texture2D(reflection,uv+spread).rgb+texture2D(reflection,uv-spread).rgb);
        vec3 n=normalize(vec3(-slope.x*.6,1.,-slope.y*.6));
        vec3 V=normalize(cameraPosition-P);
        float fres=.75+.25*pow(1.-clamp(dot(n,V),0.,1.),5.);
        gl_FragColor=vec4(c*fres+vec3(.012,.067,.079)*crest,1.);
      }`
  }));
}

// The gallery owns time and visibility. In particular, no animation frame,
// document listeners, shared WebGL state or external requests survive a card.
export async function start(kind, canvas, signal) {
  if(kind!=='waitomo' || signal.aborted) return ()=>{};
  prepared ??= buildChannel().catch(error=>{ prepared=null; throw error; });
  const channel=await prepared;
  if(signal.aborted) return ()=>{};
  const renderer=new THREE.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'low-power'});
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(70,1,.04,58);
  const mirror=new THREE.PerspectiveCamera();
  const target=new THREE.Vector3();
  const reflection=new THREE.WebGLRenderTarget(1,1);
  const uniforms={
    lamp:{value:new THREE.Vector3()}, centre:{value:new THREE.Vector3()},
    time:{value:0}, pixel:{value:1}, resolution:{value:new THREE.Vector2()}
  };
  const stop=()=>{
    signal.removeEventListener('abort',stop);
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
    scene.clear();
    reflection.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
  signal.addEventListener('abort',stop,{once:true});
  try {
    renderer.setClearColor(0x000000);
    grottoMeshes(scene,uniforms,channel);
    const lake=stillWater(uniforms,reflection);
    scene.add(lake);
    return function draw(t) {
      if(signal.aborted)return;
      const w=canvas.width,h=canvas.height;
      if(!w||!h)return;
      const size=uniforms.resolution.value;
      if(size.x!==w||size.y!==h){
        size.set(w,h);
        camera.aspect=w/h;
        camera.updateProjectionMatrix();
        renderer.setSize(w,h,false);
        reflection.setSize(Math.ceil(w*.75),Math.ceil(h*.75));
      }
      const s=.477+.026*Math.sin(.22*t);
      const {c,t:axis,r}=frame(s);
      camera.position.copy(c).addScaledVector(r,6.55+.66*Math.sin(t*.28));
      camera.position.y=.97+.044*Math.sin(t*.66);
      target.copy(c).addScaledVector(axis,8.7).addScaledVector(r,6.65+.97*Math.sin(.15*t+.42));
      target.y=1.36+.26*Math.sin(t*.18+.1);
      camera.lookAt(target);
      uniforms.centre.value.copy(c).addScaledVector(axis,7.);
      uniforms.centre.value.y=2.8;
      uniforms.lamp.value.copy(camera.position).addScaledVector(axis,3.65).addScaledVector(r,2.10);
      uniforms.lamp.value.y=1.22;
      uniforms.time.value=t;
      // Mirror across y=0 and invert the readout in the water shader. The
      // rock shader clips submerged faces so they cannot obscure the roof.
      mirror.copy(camera);
      mirror.position.y*=-1;
      target.y*=-1;
      mirror.lookAt(target);
      lake.visible=false;
      uniforms.pixel.value=reflection.height/310;
      renderer.setRenderTarget(reflection);
      renderer.render(scene,mirror);
      lake.visible=true;
      uniforms.pixel.value=h/310;
      renderer.setRenderTarget(null);
      renderer.render(scene,camera);
    };
  } catch(error) {
    stop();
    throw error;
  }
}

