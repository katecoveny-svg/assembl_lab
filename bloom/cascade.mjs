import * as T from '../lab/v3/r187/three.mjs'

// A short spring at the upper bank. Two disposable meshes, both driven by
// the garden lights. No particles to tick or offscreen textures to maintain.
export function cascade(group,wind){
  let state=8491
  const r=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const {sin,cos,PI,pow}=Math
  function batch(name,points,tri,material){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setIndex(tri)
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,material)
    mesh.name=name
    group.add(mesh)
    return mesh
  }

  // Broken, offset bevels on schist slabs. Heights are relative to water.
  const stone=[],faces=[],tint=[]
  function block(x,y,z,rx,h,rz,heading,tilt,lip=false){
    const n=12,start=stone.length/3
    const shape=Array.from({length:n},(_,i)=>{
      const a=(i+r()*.45)*PI*2/n
      const edge=v=>Math.sign(v)*pow(Math.abs(v),.63)*(.86+.18*r())
      return [rx*edge(cos(a)),rz*edge(sin(a))]
    })
    const c=new T.Color(0x4e5550).lerp(new T.Color(0x796f60),r())
    const bands=[[0,.79],[.23,.99],[.79,1],[.95,.88],[1,.61]]
    bands.forEach(([e,k],j)=>{
      for(let i=0;i<n;i++){
        const [u,v]=shape[i], q=k*(.96+.08*r())
        const dx=q*(u*cos(heading)-v*sin(heading))+h*(e-.5)*.23
        const dz=q*(u*sin(heading)+v*cos(heading))
        const dy=tilt*dx-.049*dz
        stone.push(x+dx,y+h*(e-1)+(lip?.18:1)*(dy+h*(r()-.5)*.086),z+dz)
        const shade=(.46+.6*e)*(.9+.21*r())
        tint.push(c.r*shade,c.g*shade,c.b*shade)
        if(j){
          const a=start+n*(j-1)+i,b=start+n*(j-1)+(i+1)%n
          faces.push(a,a+n,b,b,a+n,b+n)
        }
      }
    })
    const cap=start+4*n
    for(let i=1;i<n-1;i++)faces.push(cap,cap+i+1,cap+i,start,start+i,start+i+1)
  }
  block(-1.28,.291,-1.15,.55,.51,.38,-.14,.08)
  block(-1.23,.386,-1.12,.42,.16,.281,-.08,0,true)
  block(-1.29,.447,-1.49,.36,.37,.235,.15,-.19)
  block(-1.68,.43,-1.21,.262,.49,.342,.13,.27)
  block(-1.66,.35,-.906,.341,.38,.217,-.22,.23)
  block(-1.84,.244,-.706,.31,.255,.22,.38,-.19)
  block(-1.59,.139,-.639,.25,.344,.185,-.3,-.14)
  block(-1.78,.104,-.31,.22,.23,.15,-.9,-.08)
  block(-.83,.327,-1.26,.261,.54,.226,.9,.21)
  block(-.88,.446,-1.122,.16,.284,.243,.48,-.19)
  block(-.721,.185,-1.218,.3,.374,.236,-.39,-.19)
  block(-.774,.122,-.89,.185,.32,.113,-.13,.21)
  block(-1.443,.105,-.747,.112,.28,.14,.16,-.12)
  block(-1.281,.422,-1.014,.063,.08,.096,.2,-.26)
  const rock=new T.MeshStandardMaterial({vertexColors:true,roughness:.66,flatShading:true})
  rock.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 springPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nspringPos=position;')
    s.fragmentShader=`
      varying vec3 springPos;
      float flake(vec3 p){
        p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float vein(vec3 p){
        vec3 f=fract(p),a=floor(p);
        f=f*f*(3.-2.*f);
        vec2 d=vec2(0.,1.);
        return mix(mix(mix(flake(a),flake(a+d.yxx),f.x),mix(flake(a+d.xyx),flake(a+d.yyx),f.x),f.y),
                   mix(mix(flake(a+d.xxy),flake(a+d.yxy),f.x),mix(flake(a+d.xyy),flake(a+1.),f.x),f.y),f.z);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=springPos;
      float grain=.68*vein(p*61.)+.32*vein(p*287.);
      float band=vein(vec3(p.x*.7,p.y+.13*p.x-.096*p.z+.016*grain,p.z*.46)*vec3(7.,106.,8.));
      float damp=1.-smoothstep(.027,.134,p.y+.027*grain);
      float moss=smoothstep(.57,.79,vein(p*7.)+.38*grain-.25*band-.32*damp);
      diffuseColor.rgb*=.35+.65*band+.67*grain;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.084,.13,.026)*(.14+1.46*grain),moss)*(1.-.47*damp);
    `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor+=.27*moss-.34*damp;')
  }
  const bank=batch('Spring · wet schist',stone,faces,rock)
  bank.geometry.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  bank.receiveShadow=bank.castShadow=true

  const water=[],index=[],flow=[]
  function patch(w,h,add){
    const start=water.length/3
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      add(i/w,j/h)
      if(i&&j){
        const b=start+j*(w+1)+i,a=b-w-2
        index.push(a,a+1,b,a,b,b-1)
      }
    }
  }
  // Each ribbon has a short run over the shelf, then a ballistic profile.
  function run(x,z,w,reach,drift,seed){
    patch(7,14,(u,v)=>{
      const s=(u-.5)*w,t=(v-.57)*2.4,fall=Math.max(0,t)
      const twist=.9+.1*cos(7*u+1.2*seed)+.14*cos(5*v)
      water.push(x+s*twist+drift*t, .406-.418*fall*fall+.004*cos(u*6+v*5),
        z+reach*t+.016*sin(8*u+seed)+.36*s)
      flow.push(u,t,0,seed)
    })
  }
  run(-1.158,-.864,.173,.248,.076,1)
  run(-1.355,-.842,.067,.152,.046,4)
  run(-1.033,-.887,.033,.135,.026,6)
  // An impact patch and little jets above the surface, all one draw.
  patch(1,1,(u,v)=>{
    water.push(-1.151+(u-.5)*1.23,.005,-.638+(v-.5)*1.012)
    flow.push(u,v,1,0)
  })
  for(let i=0;i<65;i++){
    const x=(i%4===0?-1.31:-1.086)+(r()-.5)*.14
    const z=(x<-1.2?-.72:-.62)+.069*(r()-.5)
    const seed=i+.03,radius=.0019+.0045*r()
    patch(1,1,(u,v)=>{
      water.push(x+(u-.5)*radius,.007+v*radius*1.52,z)
      flow.push(u,v,2,seed)
    })
  }
  const stream=new T.MeshLambertMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true
  })
  stream.onBeforeCompile=s=>{
    s.uniforms.springTime=wind
    const header='uniform float springTime; varying vec4 jet;\n'
    s.vertexShader=header+'attribute vec4 motion;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      jet=motion;
      float seed=motion.w;
      if(jet.z<.5){
        float t=max(0.,jet.y);
        transformed.z+=(.002+.009*t)*sin(15.*t-19.*springTime+seed+4.*jet.x);
        transformed.x+=.005*t*cos(11.*t-23.*springTime+seed);
      }else if(jet.z>1.5){
        float age=fract(springTime*(3.27+sin(seed))+.618*seed);
        transformed.xz+=age*vec2(.111*sin(seed*2.59),.08+.127*cos(seed*2.59));
        transformed.y+=age*(1.-age)*(.187+.108*sin(seed));
      }
    `)
    s.fragmentShader=header+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float foam=1.;
      if(jet.z<.5){
        float t=jet.y, u=jet.x;
        float spray=.5+.5*sin(79.*u+7.*t-4.*springTime+2.4*sin(38.*t-39.*springTime+sin(28.*u)))*sin(13.*t-15.*springTime+9.*u);
        float edge=smoothstep(.0,.12,min(u,1.-u)-.06*spray);
        float ph=18.*t-springTime*21.+jet.w;
        float filament=.5+.5*sin(27.*u+.74*sin(ph+3.*u)+jet.w);
        float wisp=.5+.5*cos(19.*u-.62*sin(ph*1.5+u*8.)+.47*t);
        foam=.13+.53*filament*wisp+.25*smoothstep(.05,.96,t)+.11*(1.-edge)+.18*(spray-.5);
        diffuseColor.a=edge*(.1+.86*foam+.18*spray)*(1.-smoothstep(.951,1.,t));
      }else if(jet.z<1.5){
        vec2 d=(jet.xy-.5)*vec2(1.23,1.012);
        float wave=sin(92.*d.x+sin(d.y*63.)+springTime*6.)*cos(68.*d.y-11.*springTime);
        float core=min(length((d-vec2(.063,.018))*vec2(.57,1.)),length(d+vec2(.16,.075))*.99);
        float mist=1.-smoothstep(.027,.127,core+.03*wave);
        float range=length(d*vec2(.86,1.))+.006*wave;
        float ring=pow(max(0.,cos(48.*range-springTime*6.7)),6.);
        foam=.65+.3*wave;
        diffuseColor.a=mist*foam+.29*ring*(1.-smoothstep(.09,.47,range));
      }else{
        diffuseColor.a=.82*(1.-smoothstep(.15,.49,length(jet.xy-.5)));
      }
      diffuseColor.rgb=mix(vec3(.05,.167,.135),vec3(1.,1.12,1.16),foam);
    `)
  }
  const falls=batch('Spring · spill and spray',water,index,stream)
  falls.geometry.setAttribute('motion',new T.Float32BufferAttribute(flow,4))
  falls.renderOrder=3
}
