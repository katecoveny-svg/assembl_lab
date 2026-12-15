// Four independent headlands. The survey here is invented for the room.
// Bearings, shore distances and heights are authored in degrees and metres.
// Broad ridges fold around two channels. The steep sides end in small stacks
// and a tilted wave-cut shelf. No part of the terrain faces the camera.
import * as T from 'three'
import {level,tau,seeded,mix,smooth,clamp,pixels,surface,Surface} from './inlet-surface.mjs'
import {Stand} from './inlet-bush.mjs'

const profiles=[
 [[-180,365,40],[-130,330,24],[-71,351,41],[-41,362,19],[-13,377,40],[2,371,49],[9,382,46],[13,378,52],[19,365,36],[27,391,27],[36,375,41],[52,344,54],[70,353,35],[110,347,47],[180,365,40]],
 [[-180,203,28],[-102,198,19],[-52,201,26],[-28,189,23],[-6,207,7],[6,212,11],[13,222,0],[19,220,-3],[24,214,4],[30,204,21],[37,196,26],[45,199,17],[59,185,4],[78,185,30],[118,217,44],[180,203,28]],
 [[-180,106,16],[-83,91,12],[-52,138,15],[-29,119,-2],[-19,114,2],[-11,103,9],[1,117,12],[5,118,8],[9,126,5],[12,133,0],[20,154,-4],[30,130,-1],[34,119,3],[42,109,11],[51,107,13],[66,98,5],[88,101,19],[180,106,16]],
 [[-180,39,7],[-122,41,13],[-82,57,16],[-68,63,14],[-60,72,9],[-53,80,11],[-44,79,5],[-38,83,-1],[-33,85,-3],[-27,74,1],[-21,72,5],[-13,69,8],[-3,63,8],[3,65,3],[7,70,-1],[19,85,-4],[35,93,-1],[42,81,3],[47,77,8],[52,68,9],[61,63,6],[74,54,11],[91,48,13],[133,42,11],[180,39,7]]
]
const width=1024
function ridges(a,s){
  return .48*Math.sin(a*5+s)+.31*Math.cos(a*15+s)+.19*Math.cos(a*31-s)
        +.135*Math.sin(a*71+s)+.073*Math.cos(a*119)+.035*Math.sin(a*233)
}
function shore(profile,t,row){
  const a=t*tau-Math.PI
  const bearing=t*360-180
  let i=1
  while(i<profile.length-1&&profile[i][0]<bearing)i++
  const p=profile[i-1],q=profile[i],f=smooth(p[0],q[0],bearing)
  const h=mix(p[2],q[2],f)
  const height=h+(.56+Math.max(0,h)*.189)*(ridges(a*2,3.8+row)+.26*ridges(a*8,2.+row)+.051*Math.sin(233*a+row))
  const r=mix(p[1],q[1],f)+3.2*ridges(a*2,1.3+row)+1.2*ridges(5*a,row)
  return {a,h:height,r}
}
function slope(a,r,h,t){
  const d=r+(.5*ridged(a,t)+1.35*t)+Math.max(0,h)*(.14*t+.88*t*t)
  const y=t<0?-.74:t*h+(1-t)*t*(ridged(a,t)*h*.26)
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
      rock*=vec3(.54,.49,.41)*(.49+.59*crack);
      vec3 c=air(rock*(ambient*(.46+.33*n.y)+day*light*.83));
    `)
}
const terrain=/* glsl */`
  void main(){
    vec2 p=w.xz*.83+w.y*vec2(.48,1.07);
    float mass=mottled(p*.135);
    float brake=mottled(p*.92+mass);
    float detail=mottled(p*4.);
    float cap=smoothstep(.79,1.,st.x);
    float variation=.052+1.02*mass*mass+.83*brake*brake+.55*detail*detail;
    float coast=w.y-level+.51*(detail-.5);
    vec3 woodland=tint*variation*(.78+.37*cap);
    vec3 rock=vec3(.13,.103,.08)*(.32+.75*brake+.58*detail);
    float edge=1.-smoothstep(.23,1.02,coast+.65*mass-.4);
    vec3 base=mix(woodland,rock,edge);
    vec3 c=air(base*(ambient+.34*day)*(.48+.52*smoothstep(.01,1.04,coast)));
  `
export function headlands(root,u,grove,rock){
  const rand=seeded(812943),ground=surface(u,terrain)
  const bytes=new Uint8Array(width*4*profiles.length)
  for(const [row,profile] of profiles.entries()){
    const g=new Surface(),trees=new Stand(),shelf=new Surface()
    const count=[1940,680,768,1024][row]
    const layers=row<2?[-.13,.21,.69,1]:[-.13,.05,.18,.44,.74,1]
    let prev
    for(let i=0;i<=count;i++){
      const t=i/count,angle=t+.33*Math.sin(t*tau)/tau
      const {a,r,h}=shore(profile,angle,row)
      const points=layers.map(t=>slope(a,r,h,t))
      for(let j=0;j<layers.length;j++){
        const f=.57+.21*rand()+.22*j/layers.length
        const p=g.vertex(...points[j],.042*f,.066*f,.029*f,layers[j],row)
        if(i&&j){const q=p-layers.length;g.panel(q-1,p-1,p,q)}
      }
      if(prev&&row>=2&&h>.71){
        const edge=points[0]
        if(rand()<(row===3?.68:.53)){
          const size=(.35+rand()**2.24*1.16)*(row===2?1.26:1)
          const step=(rand()**2*1.34+.18)*size
          stone(shelf,rand,edge[0]-Math.sin(a)*step,level-.09,edge[2]-Math.cos(a)*step,
            size,size*(.24+.41*rand()),size*(.29+rand()*.52),a+rand()*.56-.28)
        }
      }
      if(prev&&h>1.54&&row>0){
        const n=[0,1.5,1.53,1.79][row]
        // A trunk starts between two sampled vertices of the actual slope.
        // Crown heights taper on exposed points and above the rocky shelf.
        for(let j=rand();j<n;j++){
          const q=rand()
          const layer=q<.35?points.length-1:1+Math.floor(rand()*(points.length-1))
          const p=points[layer],b=prev[layer],t=rand()
          const x=mix(b[0],p[0],t),z=mix(b[2],p[2],t),y=mix(b[1],p[1],t)
          if(y<level+.31)continue
          const f=layer===1?.74:1
          const h0=Math.min(1+.69*h,1.15+2.94*rand()**1.25)*(row===1?1.39:1)*f
          const k=rand()>.69?6+Math.floor(rand()*2):Math.floor(6*rand())
          const lit=(.63+.87*rand())*(layer===1?.73:1)*(.81+.35*Math.cos(9*a))
          trees.add(rand,x,y-.24*h0,z,h0*(1.16+.98*rand()),h0,a+rand()*.78-.39,lit,k)
        }
      }
      if(prev&&h>.58&&row){
        // Sample inside the triangles, rather than just on the ridgelines,
        // so the lower growth also follows the benches between the trees.
        const count=row===1?4:row===2?6:9
        for(let q=0;q<count;q++){
          const l=q%(layers.length-1)
          const a0=prev[l],b=points[l],c=points[l+1],d=prev[l+1]
          const f=rand(),r=rand()
          const loc=i=>f>r?(1-f)*a0[i]+(f-r)*b[i]+r*c[i]:(1-r)*a0[i]+f*c[i]+(r-f)*d[i]
          if(loc(1)<level+.43)continue
          const size=(.73+1.45*rand()**1.3)*(row===1?2.13:row===2?1.38:1)
          const brightness=(.65+.69*rand())*(.79+.21*Math.cos(a*42-.4))*(l>0?1:.67)
          trees.thicket(rand,loc(0),loc(1),loc(2),size*(1.28+rand()*1.18),size,a+.69*(rand()-.5),brightness)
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
      bytes[p]=Math.round(clamp((h+(row&&h>2?2.13:0))/80)*255)
      bytes[p+1]=Math.round(clamp(r/460)*255)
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
    float d=460.*band.g;
    float shore=d-dot(w.xz,az);
    float rise=max(0.,shore+d*0.012)*slope;
    float span=.59+min(3.8,fwidth(rise)*.72);
    float mask=smoothstep(-span,span,band.r*80.-rise);
    mask*=smoothstep(-1.65,1.,shore)*band.a;
    gap*=1.-mask;
    sky=mix(sky,colour*(.66+.71*band.b),mask);
  }
  vec3 coastEcho(vec3 sky,vec3 dir,out float gap){
    vec2 az=normalize(dir.xz);
    float bearing=atan(az.x,az.y)*turns+.5;
    float slope=max(.006,dir.y)/max(.1,length(dir.xz));
    vec3 crown=vec3(.047,.079,.056)*(ambient+.32*day);
    gap=1.;
    promontory(sky,gap,az,bearing,slope,.125,365.,mix(crown,shade,.57));
    promontory(sky,gap,az,bearing,slope,.375,205.,mix(crown,shade,.29));
    promontory(sky,gap,az,bearing,slope,.625,115.,mix(crown,shade,.102));
    promontory(sky,gap,az,bearing,slope,.875,67.,mix(crown,shade,.034));
    return sky;
  }
`
