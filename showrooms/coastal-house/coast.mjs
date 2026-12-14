// An invented New Zealand inlet. The land, sea and atmospheric perspective
// are geometry and shaders, shared by all the room views. No map or forecast.
import * as T from 'three'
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
  const u={sun:{value:new T.Vector3()}}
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
  const ocean=new T.Mesh(new T.PlaneGeometry(740,450),material(u,`
    void main(){
      vec3 v=normalize(cameraPosition-w);
      vec2 p=w.xz;
      float macro=fbm(p*.18);
      float b=fbm(p*vec2(.9,4.)+macro);
      float sharp=n(p*vec2(2.7,12.)+macro);
      float t=smoothstep(.015,.2,v.y);
      vec3 normal=normalize(vec3((macro-.5)*.16,1.,(b-.48)*.29+(sharp-.5)*.075*t));
      vec3 refl=reflect(-v,normal);
      float flare=pow(max(0.,dot(sun,refl)),1380.)*(sharp+.29);
      float fade=smoothstep(.04,.9,refl.y);
      float Fresnel=.024+.51*pow(clamp(1.-dot(v,normal),0.,1.),4.);
      vec3 c=mix(sea*(.48+macro*.8+.27*sharp),mix(haze,zenith,fade)*vec3(.51,.76,.94),Fresnel);
      c+=glint*flare*5.+t*.07*sharp;
      c=mix(c,haze,.24*exp(-v.y*15.));
  `))
  ocean.position.set(0,-4.9,204);ocean.rotation.x=-Math.PI/2
  root.add(sky,ocean)
  // A moored cutter for scale. The hull, mast and rig are individual
  // silhouettes, set in the opening between the foreground headlands.
  const enamel=new T.MeshBasicMaterial({color:0xeee9da,side:T.DoubleSide})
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
  boat.add(new T.Mesh(hull,enamel))
  for(const [x,y,w,h,d,m] of [[-.54,.54,2.41,.31,1,enamel],[-.44,.61,1.73,.12,1.1,sheer],[.29,3.8,.043,7.1,.05,enamel],[-1,1.43,2.68,.094,.08,enamel]]){
    const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,0);boat.add(o)
  }
  boat.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(-3,.41,0),new T.Vector3(.29,7.34,0),new T.Vector3(3,.6,0)]),new T.LineBasicMaterial({color:0xfffcf2,transparent:true,opacity:.55})))
  boat.position.set(22,-4.86,61)
  boat.rotation.y=-.39
  boat.scale.setScalar(.63)
  root.add(boat)
  const hills=[]
  const wave=(x,k)=>.5*Math.sin(x*k)+.24*Math.cos(2.8*k*x+4)+.126*Math.cos(8.1*k*x-1)+.049*Math.sin(24.2*k*x+3)+.026*Math.cos(49*x*k)
  for(const [z,x0,b,h,k] of [[241,94,325,12,3],[185,123,72,18,7],[130,6,36,10,2],[112,113,48,16,8],[78,-4,23,9,5]]){
    const verts=[],indices=[]
    for(let i=0;i<=300;i++){
      const a=i/150-1,x=x0+b*a
      const edge=Math.max(0,1-a*a)**.7
      const peak=h*edge*(.86+.14*Math.cos(7*a+k)+.098*wave(a,14)+.023*wave(a,166))
      for(let j=0;j<=9;j++){
        const r=j/9
        const y=-5.5+r*peak+.16*r*wave(x,1.8)
        const v=z+b*(.026*wave(a,14)-.19*(1-r))
        verts.push(x,y,v)
        // Fine canopy shading is evaluated in world space below.
        if(i&&j){const v=i*10+j;indices.push(v-11,v-10,v,v-11,v,v-1)}
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.setIndex(indices)
    const m=material({...u,leaf:{value:new T.Color()}},`
      uniform vec3 leaf;
      void main(){
        vec2 p=w.xy*vec2(.29,.43)+w.z*.048;
        float slope=fbm(p*.17+fbm(p*.42));
        float crowns=fbm(p*2.7+fbm(p*1.16));
        float dapple=fbm(p*6.8);
        float edge=smoothstep(-4.92,-4.01,w.y);
        vec3 c=leaf*(.17+.61*slope+.62*crowns+.37*dapple);
        c*=mix(vec3(.48,.57,.5),vec3(1.04,1.,.91),edge);
        c+=vec3(.13,.12,.067)*smoothstep(.51,.92,crowns)*dapple;
        c=mix(c,haze,.018+.23*smoothstep(70.,285.,w.z));
    `)

    const hill=new T.Mesh(g,m)
    root.add(hill);hills.push({m,z})
  }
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
  return function setSky(light){
    const [zenith,haze,glint,sea,dir]=[
      [0x4b98d0,0xc2d5d9,0xffdf9f,0x0a595e,[.46,.37,1]],
      [0x303766,0xec885f,0xffb45c,0x062d45,[.47,.052,1]],
      [0xafc8d2,0xe2edea,0x9cadba,0x548b8a,[.54,.86,1]]
    ][light]
    u.sun.value.fromArray(dir).normalize()
    for(const [k,v] of Object.entries({zenith,haze,glint,sea}))u[k].value.setHex(v)
    u.haze.value.multiplyScalar([.92,.81,.98][light])
    for(const {m} of hills)m.uniforms.leaf.value.setHex([0x314733,0x18172d,0x435f53][light])
  }
}
