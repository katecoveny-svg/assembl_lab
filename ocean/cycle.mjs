// A magnified illustration on a rock within this reef, using the same
// renderer, light, currents, water, camera controls and month progression.
// Sequence follows Te Ara. Timing, colour and magnification are illustrative.
const phases=[
  ['December','Moon jelly','An adult medusa swims by squeezing its bell. Four horseshoe shapes show through the crown.'],
  ['January','Planulae','After fertilisation the larvae drift among plankton. Their tiny cilia help them swim.'],
  ['February','Settlement','A larva settles on a firm surface and attaches at one end.'],
  ['March','First polyp','The attached base holds fast as a feeding cup opens at the other end.'],
  ['April','Tentacles','A ring of tentacles gathers tiny animals passing in the water.'],
  ['May','Budding','A polyp can make another polyp without releasing a swimming jelly.'],
  ['June','Colony','The young polyps grow beside the original one. Each feeds on drifting plankton.'],
  ['July','Winter polyps','These fixed polyps and the free-swimming bell are stages in the same life cycle.'],
  ['August','First divisions','Rings begin to form below the feeding end of a polyp.'],
  ['September','Strobila','Each disc in this stack can become a tiny free-swimming jelly.'],
  ['October','Ephyrae','The discs separate. Eight forked arms beat together and lift a young jelly clear of the reef.'],
  ['November','Young medusae','The gaps between the arms begin to fill out into a continuous swimming bell.']
]
export const phase=i=>phases[i]
export const cycleSource='https://teara.govt.nz/en/diagram/5355/jellyfish-life-cycle'

const vertex=`
  attribute vec3 form;
  uniform float elapsed;
  varying vec3 pos,detail;
  varying vec2 tex;
  void main(){
    vec3 p=position;
    float t=elapsed;
    float group=form.x;
    if(group<.5){
      float delay=.82*uv.y+form.z;
      p.x+=.11*uv.y*uv.y*sin(t*1.88-delay);
      p.z+=.075*uv.y*sin(1.7*t-delay);
    }else if(group<1.5){
      float power=smoothstep(.23,.96,uv.y);
      p.x+=power*(.16+.119*sin(t*1.7+form.z-power*1.4));
      p.z+=power*.11*cos(1.86*t+form.z+uv.y);
      if(form.y>.7){
        p.x+=.16+.119*sin(t*1.7+.41-1.4);
        p.z+=.11*cos(1.86*t+.41+1.);
      }
    }else if(group>2.5){
      float v=uv.y;
      float squeeze=.5+.5*sin(4.*t-v*1.47+form.z);
      p.xy*=1.-.24*v*v*squeeze;
      p.z+=v*v*(.068-.33*squeeze);
    }
    tex=uv;
    pos=(modelMatrix*vec4(p,1.)).xyz;
    detail=form;
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
  }
`
const fragment=`
  varying vec3 pos,detail;
  varying vec2 tex;
  uniform vec3 sun;
  uniform float elapsed,daylight;
  float sat(float t){return clamp(t,0.,1.);}
  float hash(vec2 q){
    vec3 x=fract(q.xyx*vec3(.119,.117,.121));
    x+=dot(x,x.yzx+42.1);
    return fract(x.x*(x.y+x.z));
  }
  void main(){
    vec3 N=normalize(cross(dFdx(pos),dFdy(pos))+1.e-19);
    vec3 V=normalize(cameraPosition-pos);
    float rim=pow(1.-abs(dot(N,V)),2.1);
    float glint=pow(sat(dot(N,normalize(sun+V))),39.);
    float v=tex.y,angle=tex.x*6.283185,q=detail.y;
    float grain=hash(floor(tex*vec2(212.,263.)));
    float glow=.62+.22*abs(dot(N,sun))+.33*rim+.11*grain;
    vec3 c=mix(vec3(1.,.679,.415),vec3(.97,.903,.79),q);
    float opacity=.53+.36*rim;
    if(detail.x<.5){
      float core=pow(sin(v*3.14159),4.);
      c=mix(vec3(.941,.697,.36),vec3(.996,.936,.805),.7*rim+.36*core);
      c+=.188*core+.12*pow(sin(v*37.+angle*2.),4.);
      opacity=.69+.27*rim;
    }else if(detail.x<1.5){
      float line=pow(.5+.5*cos(angle*8.+v*1.8),5.);
      c=mix(vec3(.503,.326,.19),vec3(1.,.811,.515),sat(q+.4*line));
      c+=vec3(.17,.206,.23)*(rim+.54*line);
      opacity=.4+.27*q+.31*rim;
    }else if(detail.x<2.5){
      float canal=pow(.5+.5*cos(angle*8.),8.);
      c=mix(vec3(.536,.147,.124),vec3(1.,.7,.384),sat(.29+v*.47+.41*canal));
      c+=vec3(.99,.895,.871)*(.31*rim+.21*canal);
      opacity=.68+.19*rim;
    }else{
      float vein=pow(.5+.5*cos(angle*8.),14.);
      float branches=pow(.5+.5*cos(angle*16.+cos(v*12.)),9.);
      float belt=1.-smoothstep(.013,.023,abs(v-.87));
      float colour=sin(v*4.1+q);
      c=mix(vec3(1.,.555,.389),vec3(.537,.838,.933),sat(.06+q+.35*v));
      c+=vec3(.943,.873,.67)*(.16*colour+.21*branches+.29*vein+.14*belt+.25*rim);
      opacity=.35+.34*rim+.16*vein+.18*branches+.15*belt+.21*(1.-v);
    }
    gl_FragColor=vec4((c*glow+vec3(.95,.878,.731)*glint)*(.49+.58*daylight),sat(opacity));
  }
`
export function colony(T,scene,shared,floor){
  const root=new T.Group(),TAU=Math.PI*2
  const {cos,sin,pow,max}=Math
  const mat=new T.ShaderMaterial({uniforms:shared,vertexShader:vertex,fragmentShader:fragment,transparent:true,
    side:T.DoubleSide,depthWrite:true,forceSinglePass:true})
  root.name='Moon jelly nursery'
  const X=-.186,Z=-.96
  const Y=floor(X,Z)
  root.visible=false;scene.add(root)
  const objects=[]
  function mesh(builder){
    const faces=[],uv=[],p=[],form=[]
    function sheet(n,m,kind,dye,ph,f){
      for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
        const k=p.length/3,u=i/n,v=j/m
        p.push(...f(u,v));uv.push(u,v);form.push(kind,dye,ph)
        if(i*j)faces.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
      }
    }
    builder(sheet)
    const g=new T.BufferGeometry()
    for(const [name,arr,size] of [['position',p,3],['uv',uv,2],['form',form,3]])g.setAttribute(name,new T.Float32BufferAttribute(arr,size))
    g.setIndex(faces);g.computeBoundingSphere()
    return g
  }
  function piece(geo){
    const m=new T.Mesh(geo,mat)
    root.add(m);objects.push(m);return m
  }
  const larva=mesh(sheet=>sheet(22,18,0,.72,0,(u,v)=>{
    const a=u*TAU,r=.236*pow(max(0,sin(v*Math.PI)),.59)*(.73+.67*v)
    return [r*cos(a),v,r*sin(a)]
  }))
  const stalk=mesh(sheet=>{
    sheet(32,19,1,.31,.41,(u,v)=>{
      const a=u*TAU,r=.062+.097*pow(v,5)+.079*pow(1.-v,14)
      return [r*cos(a),v,r*sin(a)]
    })
  })
  const arms=mesh(sheet=>{
    for(let i=0;i<17;i++){
      const a=TAU*i/17,L=.61+.13*cos(i*6.86)
      sheet(6,14,1,.81,a*.18,(u,v)=>{
        const b=u*TAU,r=.016*(1.-.84*v)+.009*pow(v,12)
        const reach=.134+(.22+.24*sin(i*1.94))*v+.149*sin(v*2.6)
        return [cos(a)*reach+r*cos(b),v*L*(.91+.33*cos(i*4.1)-.32*v)+.01*cos(6*v+a),sin(a)*reach+r*sin(b)]
      })
    }
  })
  const disc=mesh(sheet=>sheet(57,7,2,.35,0,(u,v)=>{
    const a=u*TAU,r=v*(.93+.11*cos(a*8.))
    return [r*cos(a),.26*v*v+.095*sin(8*a)*v,r*sin(a)]
  }))
  function ephyra(fill,n){
    return mesh(sheet=>sheet(160,14,3,fill,n,(u,v)=>{
      const a=u*TAU,c=.5+.5*cos(a*8.)
      const length=.42+.67*pow(c,1.71)-.31*pow(c,19)
      const r=v*(fill*.94+(1.-fill)*length)
      return [r*cos(a),r*sin(a),.18-.23*v*v+.07*cos(8*a)*v]
    }))
  }
  const larvae=Array.from({length:8},()=>piece(larva))
  const polyps=Array.from({length:6},()=>({base:piece(stalk),arms:piece(arms)}))
  const discs=Array.from({length:10},()=>piece(disc))
  const buds=[0,1].map(k=>Array.from({length:5},(_,i)=>piece(ephyra(k?.68:.07,i*.77))))
  const centre=new T.Vector3()
  let index=null
  function pose(t){
    root.visible=index!=null&&index!==0
    if(!root.visible)return
    root.position.set(X,Y-shared.depthShift.value,Z)
    for(const m of objects)m.visible=false
    const swim=index>=10,early=index<=2
    if(early){
      for(const [i,m] of larvae.entries()){
        const phase=t*.81+i*1.55
        m.visible=true
        m.scale.setScalar(i===0?.031:.011+.006*sin(6.87*i))
        m.position.set(i?sin(i*4.1)*.051+.013*cos(phase*.9):.008*sin(t*.69),
          index===1?.046+.014*sin(phase):i?.026+.013*cos(phase):-.003,
          i?-.032+.029*cos(i*7.):0)
        m.rotation.set(.31*cos(phase),t*.5,index===2&&!i?.09:.88*sin(phase))
      }
    }
    if(!early){
      const count=index<5?1:index===5?2:6
      for(let i=0;i<count;i++){
        const {base,arms}=polyps[i],a=2.39996*i
        const l=i===0?0:.031+.019*sin(3.69*i)**2
        const x=l*cos(a),z=l*sin(a)
        const h=!i?(index===3?.019:.038):index===5?.01:.017+.012*cos(21.*i)**2
        base.visible=true
        base.position.set(x,floor(X+x,Z+z)-Y-.003,z)
        base.scale.setScalar(h)
        arms.visible=i>0||index<8||index>=10
        arms.position.set(x,base.position.y+h,z)
        arms.scale.setScalar(h*(index===3?.44:1.))
      }
      if(index===8||index===9){
        for(const [i,m] of discs.entries()){
          m.visible=index===9||i<4
          m.scale.setScalar(.009+.00081*i)
          m.position.set(.0053+.004*sin(t*1.7-.99+i*.03),.031+i*.0037,.004*cos(t*1.86+1.41))
          m.rotation.z=.119*sin(t*1.4+1.3*i)
        }
      }
    }
    if(swim){
      for(const [i,m] of buds[index===11?1:0].entries()){
        m.visible=true
        m.scale.setScalar((index===11?.034:.023)*(i?.41+.183*cos(i):1.))
        const a=i*2.4
        m.position.set(i?sin(a)*.046:.006*sin(t*.87),.085+.019*i+.009*sin(1.7*t+a),i?-.036+.027*cos(a):0)
        m.rotation.set(.33*cos(a+t),.5*sin(t*.84+a),t*.3+a)
      }
    }
    centre.set(X,root.position.y+(swim?.091:early?index===1?.058:.013:index===3?.011:index===9?.039:.031),Z)
  }
  return {centre,pose,get active(){return root.visible},select(month){index=month}}
}
