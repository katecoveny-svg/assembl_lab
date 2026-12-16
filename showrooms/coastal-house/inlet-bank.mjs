// The undercroft is on land. The bank below the deck falls away in two
// shoulders to a broken rock platform. Wharariki, sedges and wind-sheared
// trees share the same metre-scale surface, including their root positions.
import * as T from 'three'
import {level,seeded,clamp,smooth,mix,tau,pixels,surface,Surface} from './inlet-surface.mjs'
import {Stand} from './inlet-bush.mjs?v=grove3'
import {Sprays,sprays} from './inlet-sprays.mjs?v=grove3'
import {stone} from './headlands.mjs?v=grove3'

function rim(x){
  return 10.36+.61*Math.cos(x*.71)+.53*Math.sin(x*.43)+.17*Math.sin(x*1.51)
    +smooth(7,32,Math.abs(x))*(11.2+6.6*Math.sin(.29*x))
}
function grade(x,z){
  const sides=smooth(7,24,Math.abs(x))
  const u=clamp((z-3.39)/(rim(x)-3.39),0,1.25)
  const crag=.34*Math.sin(x*1.36+z*.72)+.26*Math.cos(1.7*z+x*.48)+.07*Math.sin(x*4.92-z*.3)
  return -.395+sides*(1.63+Math.cos(x*.6)+.65*Math.sin(z*.64))*(1-u)
    -.46*u-4.14*u**1.63+crag*4*u*(1-u)
}
// Read the same two triangles that carry each patch of earth. On the rougher
// shoulders a direct sample of the continuous grade can miss the real surface.
function sampleBank(points,x,z){
  let first=0,last=148
  while(last-first>1){
    const middle=(first+last)>>1
    if(x>=points[middle*75])first=middle
    else last=middle
  }
  const a=first*75,b=a+75,f=clamp((x-points[a])/(points[b]-points[a]))
  let j=0
  while(j<23&&mix(points[a+3*j+5],points[b+3*j+5],f)<z)j++
  const p=a+3*j,q=b+3*j
  const diagonal=mix(points[p+2],points[q+5],f)
  let y=mix(points[p+1],points[q+4],f)
  if(z>diagonal)y+=(z-diagonal)*(points[p+4]-points[p+1])/(points[p+5]-points[p+2])
  else y+=(z-diagonal)*(points[q+4]-points[q+1])/(points[q+5]-points[q+2])
  return y
}
// Project short, diffuse shadows onto a small dirt map. The sun comes from
// the water in every room preset. No large shadow map includes this bank.
function contacts(){
  const width=512,height=192
  const bytes=new Uint8Array(width*height*4).fill(255)
  function plant(x,z,rx,rz,darkness){
    const cx=(x+16)*16,cy=(z-1)*16
    const sx=rx*16,sz=rz*16
    const l=Math.max(0,Math.floor(cx-sx)),b=Math.max(0,Math.floor(cy-sz))
    for(let j=b;j<=Math.min(height-1,cy+sz);j++)for(let i=l;i<=Math.min(width-1,cx+sx);i++){
      const f=1-((i-cx)/sx)**2-((j-cy)/sz)**2
      if(f>0)bytes[4*(j*width+i)]*=1-f*darkness
    }
  }
  return {plant,map:pixels(bytes,width,height,false)}
}
const earth=/* glsl */`
  uniform sampler2D soil;
  void main(){
    float contact=texture2D(soil,(w.xz+vec2(16.,-1.))/vec2(32.,12.)).r;
    float shadow=smoothstep(3.07,3.87,w.z)+smoothstep(6.74,7.42,abs(w.x));
    vec3 n=normalize(N);
    if(n.y<0.)n=-n;
    vec2 p=w.xz*vec2(1.71,3.16)+w.y*.55;
    float chalk=mottled(p);
    float grit=mottled(p*6.9+chalk);
    float sand=noiseAt(p*64.).y;
    float litter=smoothstep(.56,.85,mottled(p.yx*vec2(15.,52.)+chalk*3.));
    float wet=smoothstep(.12,1.49,w.y-level);
    vec3 clay=tint*(.082+chalk*.27+grit*.39+sand*.62+litter*.92);
    clay=mix(clay,vec3(.027,.037,.013),.42*smoothstep(.27,.59,chalk));
    clay=mix(vec3(.042,.033,.017),clay,wet);
    vec3 c=air(clay*(ambient*(.34+.37*n.y)+day*.73*max(dot(n,sun),0.))
      *(.34+.66*min(1.,shadow))*(.26+.74*contact));
  `
const leaves=/* glsl */`
  void main(){
    vec3 v=normalize(cameraPosition-w);
    vec3 n=normalize(N);
    if(dot(n,v)<0.)n=-n;
    float facing=dot(n,sun);
    float edge=abs(st.x);
    float visible=1.-smoothstep(.09,.72,fwidth(st.x));
    float through=max(0.,-facing)*(.34+.59*pow(max(0.,dot(-v,sun)),3.));
    vec2 fleck=noiseAt(vec2(st.x*18.+w.x*.21,st.y*2.+w.z*.35));
    float rib=1.-smoothstep(.012,.115,edge);
    // Fine longitudinal fibres only resolve on the broad, close blades.
    float fibre=visible*(fleck.r-.5);
    float fold=1.-smoothstep(.06,.39,edge);
    float margin=smoothstep(.854,.99,edge+.067*(fleck.g-.5));
    float papery=smoothstep(.83,1.08,st.y+.16*(fleck.y-.5));
    vec3 leaf=tint*(.99+.41*fibre+visible*(.29*rib-.12*fold));
    leaf*=mix(vec3(1.),vec3(1.58,.73,.47),min(1.,.86*margin*visible+.88*papery));
    float gloss=pow(max(0.,dot(reflect(-v,n),sun)),33.);
    vec3 light=ambient*(.58+.19*n.y)+day*(.84*max(0.,facing)+vec3(.94,1.,.55)*through);
    vec3 c=air(leaf*light+glint*gloss*.036*st.y);
  `
const breeze=/* glsl */`
  float mass=st.y*st.y;
  float wave=1.16*w.x+.61*w.z+moment*1.41;
  float gust=.69+.31*sin(wave*.57+moment*.22);
  float swing=gust*(.031*sin(wave)+.012*sin(wave*2.4+w.y*2.67));
  w.x+=swing*mass;
  w.z+=.38*swing*mass;
`

// Paired blades rise from a flattened fan. Integrating the blade's tangent
// keeps each arch continuous as an outer, older leaf folds back downhill.
function fan(g,rng,x,y,z,scale,bearing){
  const hue=rng(),detail=seeded(Math.round(x*3919-z*271))
  // Older tips are more likely to buckle. Each fan shares an exposure,
  // but neighbouring blades roll independently as they unfold.
  const exposure=detail(),gust=.12*(detail()-.5)
  for(let i=0;i<13;i++){
    const side=i%2?-1:1,t=(i+.33)/13
    const a=bearing+(rng()-.5)*(.34+.49*t)
    const dx=Math.sin(a)*side,dz=Math.cos(a)*side
    const h=scale*(.77+.43*rng()-.12*t)
    const spread=.041+.36*t+.13*rng()
    const width=scale*(.019+.016*rng())
    const twist=(rng()-.5)*2.11
    const bend=.11+.31*rng()+(1.34+.81*detail())*t**1.54
    const hinge=.46+.29*detail()
    const fold=t>.35&&detail()<.46?.34+.55*detail():0
    const pitchAt=v=>spread+bend*v**1.39+fold*smooth(hinge-.13,hinge+.15,v)
    const roll=(detail()-.5)*1.37,veer=gust+.19*(detail()-.5)
    const rust=t>.82&&rng()<.59
    const f=.76+.56*rng(),scorch=.57+.38*detail()
    // Cool glaucous inner leaves and warmer, wind-dried older margins.
    const r=.063+.031*hue+.037*t,green=.116+.043*hue+.025*t,b=.061+.019*hue-.018*t
    let cx=x+.061*t*scale*dx,cz=z+.061*t*scale*dz,cy=y
    for(let j=0;j<=8;j++){
      const v=j/8,theta=pitchAt(v)
      if(j){
        const pitch=pitchAt((j-.5)/8)
        cx+=h/8*(dx*Math.sin(pitch)+dz*v*veer)
        cz+=h/8*(dz*Math.sin(pitch)-dx*v*veer)
        cy+=h/8*Math.cos(pitch)
      }
      const sz=width*(.62+.44*Math.sin(v*Math.PI))*(1-.994*v**4)
      const curl=v*twist+roll*v*(1-v)*2.4
      const c=Math.cos(curl),s=Math.sin(curl),C=Math.cos(theta),S=Math.sin(theta)
      const dry=clamp((rust?.64:.07)*t+smooth(scorch,1.04,v)*(.27+.31*exposure+.36*t))
      for(let u=-1;u<=1;u++){
        const crease=u===0?.64-.42*v:0
        const cross=c*u-s*crease,along=(s*u+c*crease)
        const lift=(.10+.91*smooth(.01,.71,v))*f*(u===-1?.77:u===1?.96:1.08)
        const p=g.vertex(cx+sz*(dz*cross+dx*C*along),cy-sz*S*along,cz+sz*(-dx*cross+dz*C*along),
          mix(r,.247,dry)*lift,mix(green,.132,dry)*lift,mix(b,.049,dry)*lift,u,v)
        if(j&&u>-1)g.panel(p-4,p-1,p,p-3)
      }
    }
  }
}
function sedge(g,rng,x,y,z,scale,bronze,nBlades=38){
  const tone=rng(),lean=.141*Math.sin(x*2.19+z)
  // Spend segments on long foreground strands. Keep rooted tips buried
  // with the common bank clearance pass regardless of the tessellation.
  const steps=scale<.49?3:scale>.81?5:4
  for(let n=0;n<nBlades;n++){
    // Alternating short inner blades and bent outer strands. Each section
    // twists away from its original plane, rather than tapering a flat card.
    const a=n*2.39996+.48*rng(),dx=Math.cos(a),dz=Math.sin(a)
    const age=Math.sqrt((n+.5)/nBlades)
    const s=scale*(.78+.42*rng()),reach=.034+.53*age+.18*rng()
    const width=(.0044+.0042*rng())*(.81+.24*scale)
    const bend=.37+1.77*age**1.58+.34*rng(),f=.74+.62*rng()
    const angle=.95*Math.sin(n*1.27+a),curl=.66*Math.cos(n*.82+a)
    let px=x+.112*age*scale*dx,pz=z+.112*age*scale*dz,py=y
    for(let j=0;j<=steps;j++){
      const v=j/steps,theta=reach+bend*v**1.3
      if(j){
        const t=(j-.5)/steps,phi=reach+bend*t**1.3
        px+=s/steps*(dx*Math.sin(phi)+lean*t)
        pz+=s/steps*dz*Math.sin(phi)
        py+=s/steps*Math.cos(phi)
      }
      const roll=angle+curl*v,w=width*(1-.94*v**2.1)
      const cross=w*Math.cos(roll),along=w*Math.sin(roll)
      const dry=clamp((bronze?.37:.09)*age+.59*v**1.32*age+.17*(tone-.5))
      const r=mix(.058,.303,dry),green=mix(.097+.036*tone,.176+.044*tone,dry),b=mix(.036,.071,dry)
      for(const side of [-1,1]){
        const lift=(.13+.93*Math.sqrt(v))*f*(1+.13*side)
        const p=g.vertex(px+side*(dz*cross+dx*along*Math.cos(theta)),py-side*along*Math.sin(theta),
          pz+side*(-dx*cross+dz*along*Math.cos(theta)),r*lift,green*lift,b*lift,side,v)
        if(j&&side>0)g.panel(p-3,p-1,p,p-2)
      }
    }
  }
}

// Keep the existing chip topology and shared rock material. Adjacent chips
// share a bedding direction, with torn caps, dark joints, pale seams and
// a green-black intertidal band. No extra draw calls or surface layers.
function platform(g,rng,x,y,z,w,h,d,angle,n=6){
  const start=g.points.length
  const grain=seeded(Math.round(x*12083+z*391))
  const strike=.28+.16*Math.sin(x*.47+z*.21)+.29*angle
  const width=w*(.94+.25*grain()),height=h*(.69+.32*grain())
  stone(g,rng,x,y,z,width,height,d*(.74+.31*grain()),strike,n)
  const cool=grain(),tone=.86+.23*grain()
  for(let i=start;i<g.points.length;i+=9){
    const joint=grain()<.19
    const ridge=joint?-.19:grain()*.096
    const fracture=joint?.57:.91+.14*grain()
    for(let layer=0;layer<3;layer++){
      const j=i+3*layer
      const px=g.points[j],pz=g.points[j+2]
      const seam=px*.21+pz*.33
      g.points[j+1]+=height*(layer===0?-.22:ridge+.04*Math.sin(seam*13.1))
      const intertidal=1-smooth(.03,.68,g.points[j+1]-level)
      const oxide=.5+.5*Math.sin(seam*4.3+g.points[j+1]*2.3)
      const wear=layer===2&&!joint?1+.09*oxide:1
      const gain=fracture*tone*wear
      g.rgb[j]*=gain*(.84+.11*oxide-.10*cool-.16*intertidal)
      g.rgb[j+1]*=gain*(.93+.06*cool-.035*intertidal)
      g.rgb[j+2]*=gain*(.96+.14*cool-.07*oxide-.09*intertidal)
    }
  }
}
// ambientCG Bark001 CC0, as on the inlet trees. Fall back independently
// while a scan decodes or if a visitor loses their connection.
function barkMaterial(u,invalidate){
  const color={value:null},normal={value:null}
  const loaded={value:new T.Vector2()}
  const mat=surface({...u,barkMap:color,barkNormal:normal,loaded},bark)
  const loader=new T.TextureLoader()
  let closed=false
  function scan(name,slot,key){
    loader.load('/shared/garden/bark-'+name+'.webp',map=>{
      if(closed){map.dispose();return}
      if(name==='col')map.colorSpace=T.SRGBColorSpace
      map.wrapS=map.wrapT=T.RepeatWrapping
      map.anisotropy=4
      slot.value=map
      loaded.value[key]=1
      // The first still frame may have used the fallback. Wake a paused
      // room when each scan decodes, even if wind and tides are disabled.
      invalidate?.()
    })
  }
  scan('col',color,'x')
  scan('nrm',normal,'y')
  mat.addEventListener('dispose',()=>{
    closed=true
    color.value?.dispose()
    normal.value?.dispose()
  })
  return mat
}
const bark=/* glsl */`
  uniform sampler2D barkMap,barkNormal;
  uniform vec2 loaded;
  void main(){
    vec3 n=normalize(N);
    vec3 a=cross(dFdy(w),n),b=cross(n,dFdx(w));
    vec2 dx=dFdx(st),dy=dFdy(st);
    vec3 t=a*dx.x+b*dy.x,bit=a*dx.y+b*dy.y;
    t*=inversesqrt(max(1.e-18,dot(t,t)));
    bit*=inversesqrt(max(1.e-18,dot(bit,bit)));
    vec3 relief=texture2D(barkNormal,st).xyz*2.-1.;
    vec3 grain=texture2D(barkMap,st).rgb;
    if(loaded.x<.5){
      float crack=mottled(st*vec2(76.,11.));
      grain=vec3(.13,.108,.086)*(.38+1.28*crack);
    }
    vec3 m=normalize(n+loaded.y*(t*relief.x+bit*relief.y)*1.38);
    float fissure=smoothstep(.017,.24,grain.g);
    float wrap=max(0.,dot(m,sun)+.055);
    float sky=clamp(.61+.25*n.y+.22*m.y,.18,1.1);
    vec3 light=ambient*(.28+.29*fissure)*sky+day*wrap*(.32+.52*fissure);
    float damp=mottled(vec2(w.x+w.z*.62,w.y)*2.4);
    float moss=smoothstep(.5,.76,damp)*smoothstep(-.5,.72,n.y);
    vec3 warm=mix(vec3(.73,.78,.73),vec3(1.11,1.04,.95),damp);
    vec3 c=air(grain*tint*light*mix(warm,vec3(.52,.81,.32),moss));
  `

// Sweep an uneven cross-section along each bough, including its elbow.
// Project the last ring's frame onto the next tangent to avoid UV spins
// at bends. The paired edge vertices share normals but sit one or more
// whole repeats apart, so a UV seam never stretches across the cylinder.
function branch(g,rng,a,b,r,s,knee=null){
  const trunk=r>.3,small=r<.075&&a.distanceToSquared(b)<.41
  const sides=trunk?22:knee?14:small?5:7
  const steps=knee?14:trunk?10:small?2:4
  // Preserve random draws for every subsequent branch and leaf spray.
  const seed=Array.from({length:knee?16:8},()=>rng())
  // Stagger the seven leaders down the upper trunk, keeping their
  // attachment points inside its wood and the original leaf tips fixed.
  if(knee){
    a=a.clone()
    a.y-=r*(.37+1.24*seed[9])
    a.x+=r*(seed[11]-.5)*.43
  }
  const axis=b.clone().sub(a).normalize()
  const U=new T.Vector3(0,Math.abs(axis.z)>.93?1:0,1).cross(axis).normalize()
  const V=axis.clone().cross(U)
  const span=a.distanceTo(b),phase=tau*seed[0]
  const path=[]
  for(let j=0;j<=steps;j++){
    const f=j/steps
    const p=knee?(f<.5?a.clone().lerp(knee,f*2):knee.clone().lerp(b,f*2-1)):a.clone().lerp(b,f)
    if(knee&&f<.5){
      const q=f*2,h=q*q*(1.91-.91*q)
      p.x=mix(a.x,knee.x,h);p.z=mix(a.z,knee.z,h)
    }
    const sway=span*Math.sin(f*Math.PI)*(trunk?.046:.085)
    p.addScaledVector(U,sway*(seed[1]*1.5-.46+.36*Math.sin(7*f+phase)))
    p.addScaledVector(V,sway*(seed[2]*1.4-.92+.28*Math.cos(9*f+phase)))
    path.push(p)
  }
  if(knee)path[steps/2].lerp(path[steps/2-1].clone().lerp(path[steps/2+1],.5),.61)
  let length=0
  const repeats=Math.max(1,Math.round(tau*(.63*r+.37*s)/.41))
  const scale=clamp(.41,.27,tau*r*1.1)
  const start=g.points.length/3
  const seams=g.seams??=[]
  for(let j=0;j<=steps;j++){
    const f=j/steps,p=path[j]
    if(j)length+=p.distanceTo(path[j-1])
    const tangent=path[Math.min(j+1,steps)].clone().sub(path[Math.max(0,j-1)]).normalize()
    U.addScaledVector(tangent,-tangent.dot(U)).normalize()
    V.crossVectors(tangent,U)
    const collar=trunk?.42*(1-f)**6+.29*f**5:.31*Math.exp(-((length/r-1.1)**2)*1.25)
    const bulge=1+collar+.051*Math.sin(13*f+phase)+.064*Math.sin(7*f)
    const factor=mix(r,s,f)*bulge
    const occlusion=trunk?.75+.19*Math.sin(Math.PI*f)-.33*f**3:.40+.60*smooth(0,2.6*r,length)
    for(let i=0;i<=sides;i++){
      const ang=tau*i/sides
      const alpha=ang+.15*Math.sin(3.7*f+phase)
      const lobe=.11*Math.sin(ang*3+phase+1.2*f)+.049*Math.sin(ang*5+phase-2*f)
      const rad=factor*(1+lobe+.037*Math.cos(7*ang+7*f))
      const offset=p.clone().addScaledVector(U,rad*Math.cos(alpha)).addScaledVector(V,rad*Math.sin(alpha))
      const tone=occlusion*(.86+.18*seed[4]+lobe*.6)
      const k=g.vertex(offset.x,offset.y,offset.z,tone*.91,tone*.79,tone*.69,
        seed[5]+i*repeats/sides,seed[6]+length/scale)
      if(i&&j)g.panel(k-sides-2,k-sides-1,k,k-1)
    }
    const first=start+(sides+1)*j
    seams.push(first,first+sides)
  }
  // Keep all rings contiguous. Inserting the first cap between rings
  // shifts every seam by a vertex and stitches the first strip to its tip.
  for(const j of [0,steps]){
    const first=start+(sides+1)*j
    const cap=path[j].clone().sub(path[j?j-1:1]).setLength((j?s:r)*.42).add(path[j])
    const v=seed[6]+((j?length+s:-r)/scale)
    const k=g.vertex(cap.x,cap.y,cap.z,.54,.41,.36,seed[5]+.5,v)
    for(let i=0;i<sides;i++)g.indices.push(k,first+i+(j?0:1),first+i+(j?1:0))
  }
}
function finishWood(wood,root,u,invalidate){
  const mesh=wood.build(root,'Branches',barkMaterial(u,invalidate),'bank')
  const n=mesh.geometry.getAttribute('normal'),v=new T.Vector3(),other=new T.Vector3()
  for(let i=0;i<wood.seams.length;i+=2){
    const a=wood.seams[i],b=wood.seams[i+1]
    v.fromBufferAttribute(n,a).add(other.fromBufferAttribute(n,b)).normalize()
    n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z)
  }
}
// Pōhutukawa extend laterally above the bank, framing the view from the end
// of the deck. The lower boughs fork toward the light before turning up.
function tree(wood,sprouts,rng,x,z,size,sign,ground){
  const base=new T.Vector3(x,ground(x,z)-.12,z)
  const fork=base.clone().add(new T.Vector3(sign*.33,.82,.1).multiplyScalar(size))
  branch(wood,rng,base,fork,.286*size,.21*size)
  for(let i=0;i<7;i++){
    const a=(i+.43*rng())*2.4
    const direction=new T.Vector3(Math.cos(a),0,Math.sin(a))
    const h=size*(.53+1.05*rng())
    const knee=fork.clone().addScaledVector(direction,size*(.32+.53*rng()))
    knee.y+=h*.47
    const elbow=knee.clone().addScaledVector(direction,size*(.6+.56*rng()))
    elbow.y+=h*.56
    branch(wood,rng,fork,elbow,.16*size,.061*size,knee)
    sprouts.fan(seeded(i*915+273),elbow,size*.68,.76)
    for(let j=0;j<5;j++){
      const tip=elbow.clone().addScaledVector(direction,size*rng())
      tip.y+=size*(.42+.83*rng());tip.x+=size*(rng()-.5);tip.z+=size*(rng()-.5)
      branch(wood,rng,elbow,tip,.069*size,.019*size)
      sprouts.fan(rng,tip,size*(.64+.42*rng()),.71+.53*rng())
    }
  }
}

export function bank(root,u,grove,rock,invalidate){
  const rand=seeded(217051),g=new Surface(),stacks=new Surface(),blades=new Surface()
  const sprouts=new Sprays(),wood=new Surface(),canopy=new Stand(),{plant,map}=contacts()
  for(let i=0;i<=148;i++){
    const t=i/74-1,x=16*t+24*t**5
    for(let j=0;j<=24;j++){
      const z=j===0?-42:j===1?-8:2.88+(rim(x)-2.88)*(j-2)/20
      const y=grade(x,z)
      const tint=.66+.49*rand()
      const p=g.vertex(x,y,z,.148*tint,.093*tint,.054*tint)
      if(i&&j)g.panel(p-26,p-25,p,p-1)
    }
  }
  const ground=(x,z)=>sampleBank(g.points,x,z)
  const blade=surface(u,leaves,breeze)
  for(let i=0;i<310;i++){
    const x=(rand()-.5)*50,z=rim(x)+rand()*2.54-1.04
    const size=.142+rand()**2*.97
    platform(stacks,rand,x,Math.min(ground(x,z),level+.57)-.071,z,
      size,.12+size*.57,size*(.49+rand()*.51),rand()*.89)
  }
  for(let i=0;i<142;i++){
    const x=(rand()-.5)*32,z=4.47+rand()*4.81
    const y=ground(x,z),r=.077+rand()**2*.54
    platform(stacks,rand,x,y-.056,z,r,.13+.46*r,.83*r,rand()*.41-.2,8)
    plant(x-.14*r,z-.21*r,r*1.55,r*1.37,.91)
  }
  for(const s of [-1,1]){
    tree(wood,sprouts,rand,s*12.8,2.45,1.18,s,ground)
    tree(wood,sprouts,rand,s*15.21,5.12,1.43,s,ground)
    for(let i=0;i<288;i++){
      const x=s*(15.34+rand()**1.8*21),z=-6+rand()*(rim(x)+2.7)
      const y=ground(x,z)
      const h=.94+rand()*1.36+smooth(13,23,Math.abs(x))*1.74
      canopy.add(rand,x,y-.25*h,z,h*(.99+rand()),h,s*(1.04+.74*rand()),.76+.73*rand(),Math.floor(rand()*8))
    }
  }
  const outcrop=seeded(52941)
  for(let k=0;k<192;k++){
    const s=k%2?1:-1,x=s*(9.61+outcrop()*14.4)
    const z=rim(x)-outcrop()*2.28,y=ground(x,z)
    const r=.21+.97*outcrop()
    platform(stacks,outcrop,x,y-.139,z,r,.32+r*.52,r*.82,.52*outcrop(),7)
  }
  const shrub=seeded(912)
  for(const side of [-1,1])for(let i=0;i<52;i++){
    const x=side*(8.71+shrub()*7.91),z=-3.71+shrub()*11.47
    const y=ground(x,z)
    const h=.61+shrub()*.81+.31*smooth(9,15,Math.abs(x))
    const base=new T.Vector3(x,y-.053,z)
    for(let j=0;j<2;j++){
      const tip=base.clone()
      tip.x+=h*(shrub()-.5)*.52
      tip.z+=h*(shrub()-.5)*.63
      tip.y+=h*(.17+.37*shrub())
      branch(wood,shrub,base,tip,.062,.027)
      sprouts.fan(shrub,tip,h*(.48+.27*shrub()),.77+.48*shrub())
    }
    plant(x,z,h,h,.92)
  }
  // Leave the view from the lounge open directly in front of the doorway.
  // Use small drifts on each side rather than a continuous hedge.
  for(const [x,z,s] of [[-8.1,4,1.66],[-6.08,4.1,1.29],[-4.36,5.3,1.71],[-2.5,4.32,1.18],[-1.71,5.1,1.43],
    [.13,4.81,1.16],[1.64,5.3,1.27],[3.84,4.6,.76],[4.96,5.4,1.27],[6.41,4.3,1.11],[7.76,4.43,1.67],[9.38,4.9,1.68]]){
    const a=rand()*tau
    for(let i=0;i<2;i++){
      const dx=x+.205*i,dz=z+.17*i,y=ground(dx,dz)
      fan(blades,rand,dx,y-.108,dz,s*(1-.1*i),a+1.16*i)
      plant(dx-s*.1,dz-s*.165,s*.48,s*.53,.82)
    }
  }
  for(let i=0;i<86;i++){
    const x=(rand()-.5)*18,z=i<47?3.77+rand()*.54:4.79+rand()*2.65
    const y=ground(x,z),s=(.43+.38*rand())*(1+.48*smooth(4,8,Math.abs(x)))
    sedge(blades,rand,x,y-.063,z,s,rand()>.31)
    plant(x-.076,z-.1,.32*s,.57*s,.86)
  }
  for(let i=0;i<262;i++){
    const x=(rand()-.5)*21.5,z=3.58+rand()**1.27*3.93,y=ground(x,z)
    const patch=.5+.28*Math.sin(2.29*x+z)+.24*Math.sin(4.69*z-x*3.2)
    const h=.19+.309*rand()+.22*patch
    sedge(blades,rand,x,y-.069,z,h,patch>.65,17)
    plant(x-.064,z-.119,h*.58,h*.72,.72)
  }
  // Low, interlocking ground cover climbs the flanks. The view through
  // the centre stays unobstructed and the root bases stay in soil.
  for(let i=0;i<603;i++){
    const side=rand()<.5?-1:1,x=side*(7.51+rand()*10.32)
    const z=-1.32+rand()*(rim(x)+1.74),y=ground(x,z)
    if(y<level+.14)continue
    const h=.15+.63*rand()
    sprouts.tuft(rand,x,y-.079,z,h,.54+.33*rand(),rand()>.78)
    plant(x,z,h*.73,h*.74,.76)
  }
  for(let i=0;i<83;i++){
    const x=(rand()-.5)*19,z=3.79+rand()*3.83,y=ground(x,z)
    const radius=.11+.26*rand()
    sprouts.fan(rand,new T.Vector3(x,y-.041,z),radius,.57+.46*rand())
    plant(x,z,radius,radius,.72)
  }
  // Anchor each edge, not only the fan centre. A 60 mm displacement
  // across a steep face is enough to expose a root or bury a curled tip.
  // Follow the actual triangulated bank and leave clearance for the wind.
  const positions=blades.points,uv=blades.uv
  for(let i=0,j=1;i<positions.length;i+=3,j+=2){
    const t=uv[j],y=positions[i+1],floor=ground(positions[i],positions[i+2])
    if(t===0)positions[i+1]=Math.min(y,floor-.014)
    else{
      const clearance=.009+.063*t*t
      const lift=floor+clearance-y
      if(lift>-.045)positions[i+1]+=lift>=.045?lift:(lift+.045)**2/.18
    }
  }
  sprouts.build(root,'Bush',sprays(u),'bank')
  g.build(root,'Foreshore',surface({...u,soil:{value:map}},earth),'arc')
  stacks.build(root,'Rock',rock,'bank')
  finishWood(wood,root,u,invalidate)
  canopy.build(root,'Bush',grove,'bank')
  blades.build(root,'Flax',blade,'bank')
}
