// Four independent headlands. The survey here is invented for the room.
// Bearings, shore distances and heights are authored in degrees and metres.
// Broad ridges fold around two channels. The steep sides end in small stacks
// and a tilted wave-cut shelf. No part of the terrain faces the camera.
import * as T from 'three'
import {level,tau,seeded,mix,smooth,clamp,pixels,surface,Surface} from './inlet-surface.mjs'
import {Stand} from './inlet-bush.mjs?v=grove3'

const profiles=[
 [[-180,365,40],[-130,330,24],[-71,351,41],[-41,362,19],[-13,377,47],[-7,368,53],[2,371,32],[9,382,55],[13,378,64],[19,365,38],[27,391,18],[36,375,41],[52,344,54],[70,353,35],[110,347,47],[180,365,40]],
 [[-180,203,28],[-102,198,19],[-52,201,26],[-28,189,23],[-6,207,7],[6,212,11],[13,222,0],[19,220,-3],[24,214,4],[30,204,21],[37,196,26],[45,199,17],[59,185,4],[78,185,30],[118,217,44],[180,203,28]],
 [[-180,106,16],[-83,91,12],[-52,138,15],[-29,119,-2],[-19,114,2],[-11,103,9],[1,117,12],[5,118,8],[9,126,5],[12,133,0],[20,154,-4],[30,130,-1],[34,119,3],[42,109,11],[51,107,13],[66,98,5],[88,101,19],[180,106,16]],
 [[-180,39,7],[-122,41,13],[-82,57,16],[-68,63,14],[-60,72,9],[-53,80,11],[-44,79,5],[-38,83,-1],[-33,85,-3],[-27,74,1],[-21,85,2.2],[-17,79,3.7],[-12,74,4.8],[-8,68,7.1],[-5,67,6.5],[-1,69,9.7],[1.3,67,8.8],[2.8,64,4.2],[4.2,68,2.7],[7,73,-1.6],[19,85,-4],[35,93,-1],[42,81,3],[47,77,8],[52,68,9],[61,63,6],[74,54,11],[91,48,13],[133,42,11],[180,39,7]]
]
const width=2048
function ridges(a,s){
  return .48*Math.sin(a*5+s)+.31*Math.cos(a*15+s)+.19*Math.cos(a*31-s)
        +.135*Math.sin(a*71+s)+.073*Math.cos(a*119)+.035*Math.sin(a*233)
}
function shore(profile,t,row){
  const a=t*tau-Math.PI
  const heading=t*360-180
  // The short point on the near island narrows into a shelf beneath
  // the water. Keep the far shoulders and open channel in place.
  const point=row===3?1-smooth(15,30,Math.abs(heading+11)):0
  const bearing=heading+point*(heading+11)*.216
  let i=1
  while(i<profile.length-1&&profile[i][0]<bearing)i++
  const p=profile[i-1],q=profile[i],f=smooth(p[0],q[0],bearing)
  const h=mix(p[2],q[2],f)
  const fold=a+.014*Math.sin(a*23+row)+.004*Math.sin(a*49-row)
  const detail=ridges(fold*2,3.8+row)+.23*ridges(a*7,2+row)+.055*Math.sin(233*a+row)
  // Weathered spurs descend into saddles at a different frequency on each ridge.
  const gully=Math.abs(Math.sin(11*a+row+.72*Math.sin(27*a+row)))
  const height=h+(.31+Math.max(0,h)*(row===0?.068:.139))*detail
    +Math.max(h,0)*(.13*(gully-.58)+.054*Math.cos(19*a+row))
  const r=mix(p[1],q[1],f)+3.2*ridges(a*2,1.3+row)+1.2*ridges(5*a,row)
  return {a,h:height*(1-.14*point),r:r+3*point}
}
// South-facing scarps, sheltered saddles and occasional bare spurs.
// Use the same field for the actual rock relief and the planting boundary.
function exposure(a,h,row){
  const ledge=.46+.36*Math.cos(9*a+.86*row)+.22*Math.cos(23*a-.59)
    +.12*Math.sin(a*51)+.067*Math.cos(149*a)
  const spur=row===3?.79*smooth(-.27,-.13,a)*(1-smooth(-.07,.006,a)):0
  return smooth(.1,1.,h)*clamp(ledge+spur)
}
function slope(a,r,h,t,cut){
  const d=r+.53*ridged(a,t)+1.06*t+Math.max(0,h)*(.12*t+.96*t*t)
    +cut*(.13*Math.cos(151*a+t)+.25*Math.sin(64*a+.32*t))
  const y=t<0?-.74:t*h+(1-t)*t*h*(ridged(a,t)*.25+cut*.78)
  return [Math.sin(a)*d,level+y,Math.cos(a)*d]
}
function ridged(a,t){return .58*Math.sin(a*59+.91*t)+.41*Math.cos(a*94-4*t)}
// A sloping chip of sedimentary rock with staggered edges. Extends below
// the support point even under the lowest corner of a tilted top face.
export function stone(g,rng,x,y,z,w,h,d,angle,n=6){
  const begin=g.points.length/3
  const ax=Math.cos(angle),az=-Math.sin(angle)
  const shear=(rng()-.5)*.48,offset=(rng()-.5)*.5
  const shade=.66+.68*rng(),warm=rng()*.38
  for(let j=0;j<n;j++){
    const a=tau*(j+.45+(.5-rng())*.34)/n
    const wide=(.76+.38*rng())*Math.cos(a),deep=(.79+.38*rng())*Math.sin(a)
    const cap=.68+.26*rng(),s=wide*shear+offset*deep
    for(let k=0;k<3;k++){
      const r=k===0?1.04:k===1?1:cap
      const u=w*(r*wide+.09*k),v=d*(r*deep+.093*k)
      const rise=k===0?-.61:k===1?.48+.26*rng():.91+.17*rng()
      const bright=shade*(k===0?.26:k===1?.79:1.12)
      g.vertex(x+u*ax-v*az,y+h*(rise+s),z+u*az+v*ax,
        bright*(.24+.12*warm),bright*(.223+.041*warm),bright*(.221-.037*warm))
    }
    const p=begin+3*j,q=begin+3*((j+1)%n)
    g.panel(p,q,q+1,p+1);g.panel(p+1,q+1,q+2,p+2)
    if(j>0&&j<n-1)g.indices.push(begin+2,p+2,q+2)
  }
}
export function greywacke(u){
  return surface(u,/* glsl */`
    void main(){
      vec3 n=normalize(N);
      if(dot(n,cameraPosition-w)<0.)n=-n;
      float exposure=clamp((w.y-level)*3.65-.13,0.,1.);
      vec2 q=vec2(w.x+w.z*.79,w.y*.86+w.z*.28-w.x*.093);
      float band=mottled(q*vec2(1.4,7.5));
      float pit=noiseAt(q*29.).r;
      float lichen=smoothstep(.53,.89,mottled(q*6.))*smoothstep(.1,.86,n.y);
      float vein=smoothstep(.59,.87,band);
      vec3 rock=tint*(.112+.73*band+.19*pit+.21*vein);
      rock+=lichen*vec3(.085,.081,.051);
      rock*=mix(vec3(.19,.22,.25),vec3(1.),exposure);
      float light=max(0.,dot(n,sun));
      float crack=smoothstep(.28,.62,mottled(q*vec2(3.,14.)+band*.69));
      vec2 grit=noiseAt(q*vec2(58.,112.)+band*.53);
      float quartz=smoothstep(.42,.829,grit.r*.46+grit.g*.54);
      float mica=smoothstep(.66,.87,grit.r)*smoothstep(.42,.64,band);
      rock=rock*(.68+.61*quartz)+vec3(.084,.073,.064)*mica;
      rock*=vec3(.71,.67,.58)*(.43+.77*crack);
      vec3 c=air(rock*(ambient*(.56+.26*n.y)+day*light*.83));
    `)
}
const terrain=/* glsl */`
  void main(){
    vec3 n=normalize(N);
    if(dot(n,cameraPosition-w)<0.)n=-n;
    vec2 p=w.xz*.83+w.y*vec2(.48,1.07);
    float mass=mottled(p*.115);
    float brake=mottled(p*.79+mass);
    float detail=mottled(p*3.8);
    float cap=smoothstep(.67,.99,st.x);
    float coast=w.y-level;
    float wet=smoothstep(.08,.65,coast+.25*detail);
    vec3 tree=tint*(.16+.84*mass*mass+.81*brake*brake+.53*detail*detail);
    vec3 scrub=vec3(.227,.183,.068)*(.55+.82*brake+.44*detail);
    float shoulder=sin(.201*w.x+.072*w.z)+.39*cos(.45*w.z);
    float clearing=smoothstep(.49,.73,mass+.094*brake+.115*shoulder)*smoothstep(.31,.69,st.x);
    float treeline=1.-smoothstep(132.,328.,length(w.xz));
    float salt=1.-smoothstep(79.,103.,length(w.xz));
    float straw=smoothstep(.37,.64,brake+.11*detail+.06*mass)*salt;
    vec3 woodland=mix(tree,scrub,clearing*(.065+.31*treeline)+.19*straw);
    vec2 grass=noiseAt(p*vec2(17.4,9.5)+.37*detail);
    woodland*=1.+treeline*.88*(grass.y-.5);
    woodland+=vec3(.021,.027,.012)*smoothstep(.36,.7,grass.x)*treeline;
    // Thin beds of fractured greywacke. The alternating dip and lateral
    // erosion follow world metres so ribs meet their neighbours at seams.
    vec2 face=vec2(w.x*.85+w.z*.42,w.y+w.x*.26-w.z*.11);
    face+=vec2(.41,.17)*(brake-.5)+vec2(.13,.04)*sin(face.yx*1.38);
    float fracture=mottled(face*vec2(9.4,2.85)+vec2(2.1,4.7));
    float fault=mottled(face*vec2(1.45,7.9)+.47*fracture);
    float ribs=mottled(face*vec2(3.75,.64)+fault*.73);
    float splinter=smoothstep(.43,.67,fault+.16*ribs);
    vec3 stone=mix(vec3(.061,.056,.052),vec3(.216,.169,.121),smoothstep(.19,.83,ribs));
    stone*=.34+.41*splinter+.39*detail;
    stone*=.43+.76*smoothstep(.23,.62,fracture);
    stone+=vec3(.072,.061,.039)*smoothstep(.58,.81,detail+.12*fracture);
    stone*=.51+.49*smoothstep(.09,.71,coast+.27*detail);
    stone*=mix(vec3(.26,.32,.36),vec3(1.),wet);
    float breakLine=.41+st.y*(1.34+1.65*mass)+1.21*(brake-.5)+.58*(detail-.5);
    vec3 base=mix(stone,woodland,smoothstep(breakLine-.14,breakLine+.27,coast));
    float faceLight=max(0.,dot(n,sun));
    // Distance and the waterline soften the far shore. Hold contrast on
    // steep nearby bluffs, including the bases of the wave-cut strata.
    float farShore=smoothstep(134.,321.,length(w.xz));
    base*=1.-.54*farShore*(1.-smoothstep(.51,3.1,coast));
    float skyline=.5+.5*sin(w.x*.18+w.z*.07+2.*mass);
    // Grassy shoulders and folded, cooler gullies on the far hills.
    float fold=sin(.091*w.x+.054*w.z+.018*coast+1.45*mass);
    float spur=smoothstep(-.65,.83,fold+.62*(brake-.5));
    base*=mix(1.,.63+.65*spur,farShore);
    base=mix(base,vec3(.176,.163,.073)*(.61+.55*brake),
      farShore*smoothstep(.56,.87,mass)*smoothstep(.18,.8,st.x)*.54);
    float skylight=.65+.42*max(n.y,0.)+.17*cap;
    base*=.73+.43*skyline+.31*detail;
    float lee=1.-smoothstep(40.,250.,length(w.xz));
    vec3 c=air(base*(ambient*skylight+day*(.17+.81*faceLight)));
    c*=1.+(1.-lee)*.063*(skyline-.5)*smoothstep(.1,.7,st.x);
    c=mix(c,shade,.065*farShore*(1.-smoothstep(.24,9.,coast)));
  `
export function headlands(root,u,grove,rock){
  const rand=seeded(812943),ground=surface(u,terrain)
  const salt=seeded(32417)
  const bytes=new Uint8Array(width*4*profiles.length)
  for(const [row,profile] of profiles.entries()){
    const g=new Surface(),trees=new Stand(),shelf=new Surface()
    const count=[1456,720,832,1112][row]
    const layers=row<2?[-.13,.21,.69,1]:[-.13,.035,.135,.28,.49,.76,1]
    let prev
    for(let i=0;i<=count;i++){
      const t=i/count,angle=t+.33*Math.sin(t*tau)/tau
      const {a,r,h}=shore(profile,angle,row)
      const cut=exposure(a,h,row)
      const edgeHeight=level+.41+cut*(1.61+1.24*rand())
      const clearing=smooth(.38,.93,Math.sin(14*a-.06)+.45*Math.cos(25*a+1.3))
      const near=row===3&&Math.abs(a+.18)<.5
      const drift=smooth(-.39,.93,Math.cos(32*a+1.73)+.42*Math.cos(69*a)+.24*Math.cos(99*a-.5))
      const points=layers.map(t=>slope(a,r,h,t,cut))
      for(let j=0;j<layers.length;j++){
        const f=.57+.21*rand()+.22*j/layers.length
        const p=g.vertex(...points[j],.039*f,.065*f,.037*f,layers[j],cut)
        if(i&&j){const q=p-layers.length;g.panel(q-1,p-1,p,q)}
      }
      if(prev&&row>=2&&h>.71){
        const edge=points[0]
        if(rand()<(row===3?.68:.53)){
          const size=(.24+rand()**2.24*.98)*(row===2?1.26:1)
          const step=(rand()**2*1.34+.18)*size
          stone(shelf,rand,edge[0]-Math.sin(a)*step,level-.09,edge[2]-Math.cos(a)*step,
            size,size*(.22+.69*rand()),size*(.29+rand()*.52),a+rand()*.56-.28)
          if(cut>.54&&rand()<.67){
            const slab=Math.min(h*.59,.27+1.58*rand()**2.3)
            stone(shelf,rand,edge[0],level+.09,edge[2],.24+size*.46,slab,.34+size*.31,a-.42+rand()*.54,7)
          }
        }
      }
      if(prev&&h>1.54&&row>0){
        const n=[0,1.04,1.07,1.18][row]*(.82+.31*Math.sin(19*a-1.2))
        // A trunk starts between two sampled vertices of the actual slope.
        // Crown heights taper on exposed points and above the rocky shelf.
        for(let j=rand();j<n;j++){
          const q=rand()
          const layer=q<.35?points.length-1:1+Math.floor(rand()*(points.length-1))
          const p=points[layer],b=prev[layer],t=rand()
          const x=mix(b[0],p[0],t),z=mix(b[2],p[2],t),y=mix(b[1],p[1],t)
          if(y<edgeHeight||(layer>2&&clearing>.63&&q<.65))continue
          const f=layer===1?.74:1
          const h0=Math.min(.8+.64*h,.81+3.28*rand()**1.54)*(row===1?1.35:1)*f*(1-.23*cut)
          if(layer===points.length-1&&rand()<.5*cut)continue
          const k=rand()>.69?6+Math.floor(rand()*2):Math.floor(6*rand())
          const lit=(.63+.87*rand())*(layer===1?.73:1)*(.81+.35*Math.cos(9*a))
          const exposed=layer===points.length-1
          const height=h0*(exposed?.72:1)
          const vigour=near?.28+.54*drift:row===2?.84:1
          const crown=height*vigour
          const variety=near&&drift>.52&&salt()>.26?4:k===4?1:k
          trees.add(rand,x,y-.17*crown,z,h0*vigour*(.9+1.1*rand()),crown,a+rand()*.78-.39,lit,variety)
        }
      }
      if(prev&&h>.58&&row){
        // Sample inside the triangles, rather than just on the ridgelines,
        // so the lower growth also follows the benches between the trees.
        const count=row===1?3:row===2?5:8
        for(let q=0;q<count;q++){
          const l=q%(layers.length-1)
          const a0=prev[l],b=points[l],c=points[l+1],d=prev[l+1]
          const f=rand(),r=rand()
          const loc=i=>f>r?(1-f)*a0[i]+(f-r)*b[i]+r*c[i]:(1-r)*a0[i]+f*c[i]+(r-f)*d[i]
          if(loc(1)<edgeHeight||(l>1&&clearing>.65&&r<.72))continue
          const size=(.58+1.43*rand()**1.62)*(row===1?2.13:row===2?1.38:1)
          const brightness=(.74+.42*rand())*(.79+.21*Math.cos(a*42-.4))*(l>0?1:.67)
          const shrub=size*(near?.37+.46*drift:row===2?.9:1)
          trees.thicket(rand,loc(0),loc(1),loc(2),shrub*(1.17+rand()*1.05),shrub,a+.69*(rand()-.5),brightness)
        }
      }
      // Scree piles up in the lee of rocks. Salt-pruned sprays follow
      // creases in the cliff, leaving open runs of grass and bare stone.
      if(near&&h>.14&&prev){
        for(let j=0;j<11;j++){
          const l=j%6
          const lo=prev[l],hi=points[l],tip=points[l+1]
          const t=salt(),f=salt()*t
          const [x,y,z]=lo.map((v,k)=>v*(1-t)+hi[k]*(t-f)+tip[k]*f)
          const altitude=y-level
          if(altitude<.06)continue
          if(altitude<1.14&&salt()>.18){
            const scale=.046+.22*salt()**2
            stone(shelf,salt,x,y-.16*scale,z,scale,scale*.77,scale*.65,a+salt(),4)
          }
          if(altitude<.52)continue
          const pocket=drift+.17*Math.sin(4.1*x+6.17*y+z)-.26*cut
          if(pocket+salt()*.47<.35)continue
          const height=(.29+salt()*.67)*(.55+.71*drift)
          const kind=salt()<.37&&pocket>.54?4:salt()<.42?6:2
          trees.add(salt,x,y-.086*height,z,height*(.91+.84*salt()),height,
            a+.95*(salt()-.5),.94+.51*salt(),kind)
        }
      }
      prev=points
    }
    g.build(root,'Headlands',ground,'arc')
    if(trees.indices.length)trees.build(root,'Bush',grove,'arc')
    if(shelf.indices.length)shelf.build(root,'Rock',rock,'arc')
    for(let i=0;i<width;i++){
      const {a,r,h}=shore(profile,(i+.5)/width,row)
      const p=(row*width+i)*4
      bytes[p]=Math.round(clamp((h+(row&&h>2?(row===3?.86:1.37)-.54*exposure(a,h,row):0))/80)*255)
      // The close shore needs sub-metre precision for wet rock contact.
      bytes[p+1]=Math.round(clamp(row===3?(r-28)/80:r/460)*255)
      bytes[p+2]=Math.round(clamp(.48+.34*ridges(a*3,1.1))*255)
      bytes[p+3]=Math.round(255*smooth(-.5,.7,h))
    }
  }
  const ranges=pixels(bytes,width,profiles.length)
  ranges.wrapT=T.ClampToEdgeWrapping
  ranges.generateMipmaps=false;ranges.minFilter=T.LinearFilter
  return ranges
}
// Angular textures contain height *and* shoreline radius. Correct for the
// visitor's offset from the house before intersecting the reflected ray.
// The geometry, shoal colour and broken reflections use one shoreline.
export const reflection=/* glsl */`
  uniform sampler2D ranges;
  const float turns=.15915494309;
  void promontory(inout vec3 sky, inout float gap, vec2 az, float bearing,
                  float slope, float row, float radius, vec3 colour){
    float offset=dot(cameraPosition.xz,vec2(az.y,-az.x))/max(8.,radius);
    vec4 band=texture2D(ranges,vec2(bearing+turns*offset,row));
    float d=row>.75?28.+80.*band.g:460.*band.g;
    float shore=d-dot(w.xz,az);
    float rise=max(0.,shore+d*0.012)*slope;
    float span=.59+min(3.8,fwidth(rise)*.72);
    float mask=smoothstep(-span,span,band.r*80.-rise);
    mask*=smoothstep(-2.,.03,shore)*band.a;
    gap*=1.-mask;
    sky=mix(sky,colour*(.66+.71*band.b),mask);
  }
  vec3 coastEcho(vec3 sky,vec3 dir,out float gap){
    vec2 az=normalize(dir.xz);
    float bearing=atan(az.x,az.y)*turns+.5;
    float slope=max(.006,dir.y)/max(.1,length(dir.xz));
    vec3 crown=vec3(.035,.064,.051)*(ambient+.29*day);
    gap=1.;
    promontory(sky,gap,az,bearing,slope,.125,365.,mix(crown,shade,.57));
    promontory(sky,gap,az,bearing,slope,.375,205.,mix(crown,shade,.29));
    promontory(sky,gap,az,bearing,slope,.625,115.,mix(crown,shade,.102));
    promontory(sky,gap,az,bearing,slope,.875,67.,mix(crown,shade,.034));
    return sky;
  }
`
