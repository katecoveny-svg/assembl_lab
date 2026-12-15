import * as T from 'three'

// All dimensions in metres. Cushions are sewn along the shared boundary of
// two inflated panels. UVs stay in woven fabric space as the panels bulge.
function panel(cols,rows,sample){
  const p=[],uv=[],idx=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows,k=i+(cols+1)*j
    p.push(...sample(u,v));uv.push(u,v)
    if(i*j)idx.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx);geo.computeVertexNormals()
  return geo
}
function cloth(colour,stripe){
  const w=256,texels=new Uint8Array(w*w*4)
  const base=new T.Color(colour),linen=new T.Color(0xeee2cd),thread=new T.Color(0xb67943)
  for(let y=0;y<w;y++)for(let x=0;x<w;x++){
    const u=x%64,i=(y*w+x)*4
    const dye=stripe?(u<16?base:u>23&&u<27?thread:linen):base
    const warp=.88+.084*Math.cos(1.57*x)+.045*Math.sin(3.14*y+.41*x)+.036*Math.sin(y*18+x*39)
    for(let c=0;c<3;c++)texels[i+c]=Math.min(255,dye["rgb"[c]]*255*warp)
    texels[i+3]=255
  }
  const map=new T.DataTexture(texels,w,w)
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.anisotropy=4;map.needsUpdate=true
  const m=new T.MeshStandardMaterial({map,roughness:.9,bumpMap:map,bumpScale:.00032,side:T.DoubleSide})
  m.userData.ownsMap=true
  return m
}
export function furnish(s,{root,add,line,soft,trim,ring,post,bright}){
  const dark=s.light==='Blue hour',on=s.mood!=='Off'&&(s.light!=='Afternoon'||['Lantern','Reading'].includes(s.mood))
  const accent={Marine:0xbc6740,Oyster:0x184959,Saddle:0x345e57,Sage:0x7e4131}[s.fabric]??0x194657
  const solid=cloth(accent,false),stripe=cloth(accent,true)
  const make=(color,roughness=.5,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
  const piping=make(0xdfccb1,.9),brass=make(0xd3a361,.23,.66)
  const occlusion=new T.MeshBasicMaterial({color:0x21150e,transparent:true,vertexColors:true,depthWrite:false})
  function contact(x,y,z,w,h){
    const g=new T.RingGeometry(0,1,32,5),rgba=[]
    const points=g.attributes.position
    for(let i=0;i<points.count;i++)rgba.push(1,1,1,.56*(1-Math.hypot(points.getX(i),points.getY(i)))**2)
    g.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
    const mesh=add(g,occlusion,x,y,z)
    mesh.rotation.x=-Math.PI/2;mesh.scale.set(w,h,1)
  }
  function pillow(x,side,w,h,lean,yaw,material,depth){
    const centre=new T.Vector3(x,4.216+h*.5,side*depth),rot=new T.Euler(.27*side,yaw*side,lean)
    function sample(u,v,face){
      const a=2*u-1,b=2*v-1,t=(1-a*a)*(1-b*b)
      const pinch=.014*Math.sin(19*a+b*5)*Math.exp(-t*8)*Math.sin(a*6)
      const crease=.009*Math.sin(23*b+4*a)*Math.exp(-t*6)+pinch
      return [w*.5*a*(.94+.06*b*b),h*.5*b*(.95+.05*a*a)-.013*(1-a*a)*v*v,
        face*(.116+crease)*Math.pow(t,.46)+.012*a*b+.008*Math.cos(a*8)*b]
    }
    for(const f of [1,-1]){
      const mesh=add(panel(38,32,(u,v)=>sample(u,v,f)),material,...centre.toArray())
      mesh.rotation.copy(rot)
    }
    const path=[]
    for(let i=0;i<=80;i++){
      const a=i/20,t=a%1
      const [u,v]=a<1?[t,0]:a<2?[1,t]:a<3?[1-t,1]:a<4?[0,1-t]:[0,0]
      path.push(new T.Vector3(...sample(u,v,1)).applyEuler(rot).add(centre).toArray())
    }
    line(path,.0034,piping)
    contact(x,4.2395,side*depth,w*.77,.205)
  }
  for(const side of [-1,1]){
    pillow(-4.303,side,.534,.498,.14,.31,solid,1.014)
    pillow(-3.958,side,.428,.352,-.112,.19,stripe,.943)
    pillow(-2.312,side,.585,.389,-.09,-.079,stripe,1.065)
    for(const x of [-4.52,-3.41,-2.28,-1.21,-.12]){
      post(x,side*1.466,4.298,.019,.04,bright)
      ring(x,4.321,side*1.466,.023,.004,brass)
    }
  }
  // A folded beach throw follows the seat radius before dropping into the aisle.
  function drape(u,v){
    const t=v*.76,a=T.MathUtils.clamp((t-.313)/.108,0,Math.PI/2)
    const folds=.011*Math.sin(u*28+v*3)+.005*Math.cos(55*u-4*v)
    const drop=Math.max(0,t-.313-.108*Math.PI/2)
    return [-3.644+.554*u+.026*v,4.166+(.109+folds)*Math.cos(a)-drop+.012*v*Math.cos(9*u),
      1.1-Math.min(t,.313)-(.109+folds)*Math.sin(a)-.035*drop]
  }
  add(panel(62,36,drape),stripe)
  for(let i=0;i<=24;i++){
    const [x,y,z]=drape(i/24,1)
    line([[x,y,z],[x+.004,y-.025,z-.006],[x+.006*Math.sin(i),y-.059+.006*Math.sin(3*i),z-.012]],.0036,piping)
  }
  const glass=new T.MeshStandardMaterial({color:0xb4d3ce,roughness:.065,transparent:true,opacity:.21,depthWrite:false})
  glass.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
    float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
    vec3 R=reflect(-normalize(vViewPosition),normal);
    float streak=pow(abs(R.x),18.)+pow(abs(R.z),32.);
    outgoingLight+=vec3(.66,.85,.92)*(edge*.82+.29*streak);
    diffuseColor.a=min(1.,diffuseColor.a+edge*.54+streak*.26);
    #include <opaque_fragment>`)}
  const water=make(0x488883,.13,.17);water.transparent=true;water.opacity=.36;water.depthWrite=false
  const china=make(0xf3ead8,.3),lemon=make(0xe9ad27,.65),lime=make(0x8f9d32,.67)
  const lathe=(x,y,z,profile,m,ribs=0)=>{
    const geom=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),ribs?96:48)
    if(ribs){
      const p=geom.attributes.position
      for(let i=0;i<p.count;i++){
        const k=1+.022*Math.cos(2*Math.PI*ribs*Math.floor(i/profile.length)/96)
        p.setXYZ(i,k*p.getX(i),p.getY(i),k*p.getZ(i))
      }
      geom.computeVertexNormals()
    }
    return add(geom,m,x,y,z)
  }
  for(const x of [-3.807,-2.893]){
    lathe(x,4.387,-.402,[[0,0],[.037,0],[.041,.008],[.043,.104],[.04,.105],[.036,.013],[0,.013]],glass,24)
    lathe(x,4.397,-.402,[[.035,0],[.038,.059],[0,.059]],water)
    ring(x,4.491,-.402,.0415,.0012,bright)
    const wedge=add(new T.CylinderGeometry(.024,.024,.005,30),lime,x+.009,4.459,-.423)
    wedge.rotation.x=1.06
  }
  const y=4.383
  soft(-3.39,y+.009,-.406,.547,.018,.298,trim,.009)
  contact(-3.39,y+.0002,-.406,.415,.241)
  for(const z of [-.548,-.264])soft(-3.39,y+.024,z,.547,.014,.011,brass,.005)
  const x=-3.533,z=-.425
  contact(x,y+.019,z,.107,.123)
  lathe(x,y+.019,z,[[0,0],[.06,0],[.065,.015],[.061,.179],[.055,.196],[.029,.234],[.028,.294],[.024,.296],[.023,.234],[.055,.18],[.058,.013],[0,.013]],glass,24)
  lathe(x,y+.032,z,[[.056,0],[.054,.137],[0,.137]],water)
  ring(x,y+.294,z,.029,.0027,brass)
  post(x,z,y+.313,.021,.03,trim)
  const dish=-3.278
  lathe(dish,y+.019,-.399,[[0,0],[.058,0],[.107,.036],[.114,.049],[.11,.05],[.09,.036],[.046,.011],[0,.011]],china)
  ring(dish,y+.068,-.399,.112,.002,brass)
  for(const [i,[dx,dz]] of [[-.041,-.019],[.03,-.044],[.024,.033],[-.012,.002]].entries()){
    const fruit=add(new T.SphereGeometry(.032,28,18),i===1||i===3?lemon:lime,dish+dx,y+(i===3?.119:.068),-.399+dz)
    fruit.scale.x=1.24;fruit.rotation.set(.32,i*1.8,.25)
  }
  const lx=-3.037,lz=-.54
  contact(lx,y+.0002,lz,.112,.105)
  lathe(lx,y,lz,[[0,0],[.072,0],[.071,.01],[.04,.017],[.011,.027],[.008,.22]],brass)
  const lamp=make(0xffedcf,.34)
  if(on)lamp.emissive.set(0xffb773).multiplyScalar(2.4)
  lathe(lx,y,lz,[[0,.19],[.083,.19],[.086,.201],[.064,.275],[0,.276]],lamp,24)
  for(const [h,r] of [[.192,.084],[.275,.064]])ring(lx,y+h,lz,r,.003,brass)
  post(lx,lz,y+.276,.005,.064,brass)
  if(on){
    const glow=new T.PointLight(0xffbd79,dark?.53:.29,1.39,2)
    glow.position.set(lx,y+.16,lz);root.add(glow)
  }
}
