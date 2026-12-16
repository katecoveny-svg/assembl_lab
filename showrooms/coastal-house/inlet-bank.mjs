// The undercroft is on land. The bank below the deck falls away in two
// shoulders to a broken rock platform. Wharariki, sedges and wind-sheared
// trees share the same metre-scale surface, including their root positions.
import * as T from 'three'
import {level,seeded,clamp,smooth,mix,tau,pixels,surface,Surface} from './inlet-surface.mjs'
import {Stand} from './inlet-bush.mjs'
import {Sprays,sprays} from './inlet-sprays.mjs'
import {stone} from './headlands.mjs'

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
    float margin=smoothstep(.89,.999,edge+.054*(fleck.g-.5));
    float papery=smoothstep(.83,1.08,st.y+.16*(fleck.y-.5));
    vec3 leaf=tint*(.90+visible*(.23*(fleck.r-.5)+.18*rib));
    leaf*=mix(vec3(1.),vec3(1.28,.71,.53),.48*margin*visible+.72*papery);
    float gloss=pow(max(0.,dot(reflect(-v,n),sun)),33.);
    vec3 light=ambient*(.48+.24*n.y)+day*(.84*max(0.,facing)+vec3(.94,1.,.55)*through);
    vec3 c=air(leaf*light+glint*gloss*.026*st.y);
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
  for(let i=0;i<13;i++){
    const side=i%2?-1:1,t=(i+.33)/13
    const a=bearing+(rng()-.5)*(.27+.22*t)
    const dx=Math.sin(a)*side,dz=Math.cos(a)*side
    const h=scale*(.89+.34*rng()-.16*t)
    const spread=.041+.36*t+.12*rng()
    const width=scale*(.019+.016*rng())
    const twist=(rng()-.5)*1.63
    const bend=.14+(.23*rng())+2.16*t**1.83
    const rust=t>.82&&rng()<.59
    const f=.73+.48*rng(),scorch=.70+.28*detail()
    // Cool glaucous inner leaves and warmer, wind-dried older margins.
    const r=.062+.034*hue+.031*t,green=.107+.045*hue+.013*t,b=.046+.025*hue
    let cx=x+.061*t*scale*dx,cz=z+.061*t*scale*dz,cy=y
    for(let j=0;j<=8;j++){
      const v=j/8,theta=spread+bend*v**1.48
      if(j){
        const pitch=spread+bend*((j-.5)/8)**1.48
        cx+=dx*h/8*Math.sin(pitch)
        cz+=dz*h/8*Math.sin(pitch)
        cy+=h/8*Math.cos(pitch)
      }
      const sz=width*(.62+.44*Math.sin(v*Math.PI))*(1-.994*v**4)
      const c=Math.cos(v*twist),s=Math.sin(v*twist),C=Math.cos(theta),S=Math.sin(theta)
      const dry=clamp((rust?.6:.1)*t+smooth(scorch,1.11,v)*(.26+.48*t))
      for(let u=-1;u<=1;u++){
        const crease=u===0?.52-.24*v:0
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
  const tone=rng(),lean=.093*Math.sin(x*2.19+z)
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
    for(let j=0;j<=4;j++){
      const v=j/4,theta=reach+bend*v**1.3
      if(j){
        const t=(j-.5)/4,phi=reach+bend*t**1.3
        px+=s*.25*(dx*Math.sin(phi)+lean*t)
        pz+=s*.25*dz*Math.sin(phi)
        py+=s*.25*Math.cos(phi)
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
const bark=/* glsl */`
  void main(){
    vec3 n=normalize(N);
    float grain=mottled(st*vec2(26.,2.2));
    float fissure=mottled(st*vec2(86.,5.)+grain);
    vec3 c=air(tint*(ambient*.36+day*.56*max(0.,dot(n,sun)))*(.21+.77*grain+.496*fissure));
  `
function branch(g,rng,a,b,r,s){
  const dir=b.clone().sub(a).normalize()
  const U=new T.Vector3(0,0,1).cross(dir).normalize()
  const V=dir.clone().cross(U)
  const first=g.points.length/3,sections=r>.081?4:1
  const length=a.distanceTo(b)
  for(let i=0;i<8;i++){
    const angle=tau*i/8
    const v=U.clone().multiplyScalar(Math.cos(angle)).addScaledVector(V,Math.sin(angle))
    const f=.52+.69*rng()
    for(let j=0;j<=sections;j++){
      const t=j/sections
      const radius=mix(r,s,t)*(.88+.15*f+.19*Math.sin(6.44*t))
      const u=a.clone().lerp(b,t)
      u.addScaledVector(U,Math.sin(Math.PI*t)*length*.09)
      u.addScaledVector(V,-Math.sin(t*Math.PI)*length*.071)
      u.addScaledVector(dir,(t-.5)*r).addScaledVector(v,radius)
      g.vertex(u.x,u.y,u.z,.185*f,.142*f,.116*f,i/8,t)
    }
    const p=first+(sections+1)*i,q=first+(sections+1)*((i+1)%8)
    for(let j=0;j<sections;j++)g.panel(p+j,p+j+1,q+j+1,q+j)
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
    branch(wood,rng,fork,knee,.16*size,.103*size)
    branch(wood,rng,knee,elbow,.119*size,.061*size)
    sprouts.fan(seeded(i*915+273),elbow,size*.68,.76)
    for(let j=0;j<5;j++){
      const tip=elbow.clone().addScaledVector(direction,size*rng())
      tip.y+=size*(.42+.83*rng());tip.x+=size*(rng()-.5);tip.z+=size*(rng()-.5)
      branch(wood,rng,elbow,tip,.069*size,.019*size)
      sprouts.fan(rng,tip,size*(.64+.42*rng()),.71+.53*rng())
    }
  }
}

export function bank(root,u,grove,rock){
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
  wood.build(root,'Branches',surface(u,bark),'bank')
  canopy.build(root,'Bush',grove,'bank')
  blades.build(root,'Flax',blade,'bank')
}
