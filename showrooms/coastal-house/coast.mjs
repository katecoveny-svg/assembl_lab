// An invented New Zealand inlet. The land, sea and atmospheric perspective
// are geometry and shaders, shared by all the room views. No map or forecast.
import * as T from 'three'
import {headlands,reflection} from './headlands.mjs'
const noise=/* glsl */`
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1137,.1379));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float n(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
float fbm(vec2 p){return .55*n(p)+.29*n(p*2.3+5.)+.16*n(p*4.6-10.);}
uniform vec3 zenith,haze,sun,glint,sea;
uniform float moment;
varying vec3 w;
`
function material(uniforms,body){
  return new T.ShaderMaterial({
    side:T.DoubleSide,uniforms,
    vertexShader:`
      varying vec3 w;
      void main(){
        w=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }
    `,fragmentShader:noise+body+`
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
}
export function coast(root){
  const u={sun:{value:new T.Vector3()},leaf:{value:new T.Color()},moment:{value:0}}
  const ridgeMap={value:headlands(root,u,material)}
  for(const k of ['zenith','haze','glint','sea'])u[k]={value:new T.Color()}
  const sky=new T.Mesh(new T.SphereGeometry(510,36,22),material(u,`
    void main(){
      vec3 d=normalize(w-cameraPosition);
      float dz=length(d-sun);
      vec3 c=mix(haze,zenith,smoothstep(-.04,.32,d.y));
      vec2 coords=d.xz/max(.045,d.y+.08);
      float cloud=smoothstep(.44,.74,fbm(coords*vec2(1.6,3.2)+3.*fbm(coords*2.)));
      c=mix(c,haze,cloud*smoothstep(.02,.22,d.y)*.42);
      c+=glint*(.025*exp(-dz*3.)+pow(max(0.,1.-dz*2.32),4.)*.35+(1.-smoothstep(.006,.009,dz))*7.);
  `))
  const ocean=new T.Mesh(new T.PlaneGeometry(740,450),material({...u,ridgeMap},`
    ${reflection}
    void main(){
      vec3 v=normalize(cameraPosition-w);
      vec2 p=w.xz;
      float macro=fbm(p*vec2(.055,.117));
      float fold=fbm(p*vec2(1.4,4.9)+2.*macro+.31*sin(p.x*.96+moment*.72)+moment*vec2(.28,-.63));
      float tip=n(p*vec2(2.9,17.)+fold+moment*vec2(-.32,1.1));
      float t=smoothstep(.013,.2,v.y);
      float rip=(fold-.51)*.181+(tip-.45)*.091*t;
      vec3 normal=normalize(vec3((macro-.5)*.082+(tip-.5)*.054,1.,rip));
      vec3 refl=reflect(-v,normal);
      float flare=pow(max(0.,dot(sun,refl)),1740.)*(.25+tip);
      float fade=smoothstep(.036,.48,refl.y);
      float Fr=.027+.72*pow(clamp(1.-dot(v,normal),0.,1.),4.);
      float shore=shelter(w,refl);
      vec3 sky=mix(haze,zenith,fade)*vec3(.57,.79,.98);
      vec3 echo=mix(sky,leaf*(.72+.64*tip)+haze*.042,shore);
      vec3 c=mix(sea*(.58+macro*.83+.15*tip),echo,Fr);
      c+=glint*flare*4.15*(1.-shore)+t*.036*tip;
      float shade=exp(-abs(w.x-22.-.38*(w.z-61.))*.77-abs(w.z-61.)*.76);
      c*=1.-.54*shade;
      float mast=abs(w.x-22.-.32*(w.z-61.)+.47*rip);
      c+=vec3(.12,.14,.14)*(1.-smoothstep(.01,.24,mast))*smoothstep(53.,61.,w.z)*step(w.z,61.)*tip;
      c=mix(c,haze,.095*exp(-v.y*15.));
  `))
  ocean.position.set(0,-4.9,204);ocean.rotation.x=-Math.PI/2
  root.add(sky,ocean)
  // A moored cutter for scale. The hull, mast and rig are individual
  // silhouettes, set in the opening between the foreground headlands.
  const enamel=new T.MeshLambertMaterial({color:0xebe6da,side:T.DoubleSide})
  const sheer=new T.MeshBasicMaterial({color:0x213b42,side:T.DoubleSide})
  const boat=new T.Group()
  const verts=[],indices=[]
  for(let j=0;j<=22;j++){
    const a=j/22,x=(a-.5)*6.26,r=(1-Math.pow(a,4))*(.8+.34*Math.sin(a*Math.PI))
    for(const [y,b] of [[.42,-1],[.19,-1],[-.12,-.84],[-.12,.84],[.19,1],[.42,1]]){
      verts.push(x,y+.19*Math.pow(a,5),b*r*.63)
      const i=verts.length/3-1
      if(j&&i%6)indices.push(i-7,i-1,i,i-7,i,i-6)
    }
  }
  const hull=new T.BufferGeometry()
  hull.setAttribute('position',new T.Float32BufferAttribute(verts,3));hull.setIndex(indices)
  hull.computeVertexNormals()
  boat.add(new T.Mesh(hull,enamel))
  for(const [x,y,w,h,d,m] of [[-.54,.54,2.41,.31,1,enamel],[-.44,.61,1.73,.12,1.1,sheer],[.29,3.8,.043,7.1,.05,enamel],[-1,1.43,2.68,.094,.08,enamel]]){
    const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,0);boat.add(o)
  }
  boat.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(-3,.41,0),new T.Vector3(.29,7.34,0),new T.Vector3(3,.6,0)]),new T.LineBasicMaterial({color:0xfffcf2,transparent:true,opacity:.55})))
  boat.position.set(22,-4.86,61)
  boat.rotation.y=-.39
  boat.scale.setScalar(.63)
  root.add(boat)
  const canvas=new T.Mesh(new T.CylinderGeometry(.101,.09,2.34,9),sheer)
  canvas.position.set(-1,1.41,.01);canvas.rotation.z=-Math.PI/2
  boat.add(canvas)
  // A second, near shoreline. Reeds stand in the soil below deck level.
  const blades=[],tones=[]
  for(let i=0;i<1360;i++){
    const x=Math.sin(i*.173)*9+3,z=4.5+Math.cos(i*5)*.55
    const t=.5+.5*Math.sin(i*127.15)
    const y=-1.5+(Math.cos(x*1.8)+Math.sin(x*1.3))*.18
    const h=.77+.9*t,d=Math.sin(i*2.59)
    for(let j=0;j<5;j++){
      const a=j/5,b=(j+1)/5
      const e=(u,w)=>[x+.86*d*u*u+.04*w*(1-u),y+h*u*(1.53-.54*u),z+Math.cos(i)*u*u]
      blades.push(...e(a,-1),...e(a,1),...e(b,1),...e(a,-1),...e(b,1),...e(b,-1))
      const f=(.1+.6*t)*(.35+.72*a)
      for(let k=0;k<6;k++)tones.push(.24*f,.33*f,.09*f)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(blades,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tones,3));g.computeVertexNormals()
  root.add(new T.Mesh(g,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})))
  function tide(seconds){
    u.moment.value=seconds
    boat.position.y=-4.86+.043*Math.sin(1.49*seconds)
    boat.rotation.x=.023*Math.sin(1.35*seconds)
    boat.rotation.z=.018*Math.sin(1.67*seconds)
  }
  function setSky(light){
    const [zenith,haze,glint,sea,dir]=[
      [0x468fcf,0xc4d9e4,0xffdf9f,0x11555d,[.19,.465,1]],
      [0x303766,0xec885f,0xffb45c,0x062d45,[.435,.093,1]],
      [0xafc8d2,0xe2edea,0x9cadba,0x548b8a,[.54,.86,1]]
    ][light]
    u.sun.value.fromArray(dir).normalize()
    for(const [k,v] of Object.entries({zenith,haze,glint,sea}))u[k].value.setHex(v)
    u.haze.value.multiplyScalar([.92,.81,.98][light])
    u.leaf.value.setHex([0x304a34,0x18182c,0x38554a][light])
  }
  return {setSky,tide}
}
