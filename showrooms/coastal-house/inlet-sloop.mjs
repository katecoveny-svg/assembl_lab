// An original 10.4 m moored sloop. Sections run stern to stem (+X). The
// centre of flotation is at the local origin. Keep the hull below the water
// plane, even on the highest crest in this sheltered bay.
import * as T from 'three'
import {level,tau,mix,clamp,surface,Surface,pixels} from './inlet-surface.mjs'
const V=(...v)=>new T.Vector3(...v)
const centre=[22,61],yaw=-.21
const mast=.72
const ivory=[.862,.837,.759,.26],topsides=[.828,.807,.757,.61]
const teak=[.36,.205,.114,.23],chrome=[.47,.55,.57,.85]
const nav=[.013,.032,.047,.58],glass=[.018,.046,.063,.9],cover=[.016,.034,.058,.1]
const riser=[.081,.096,.112,.39],satin=[.43,.42,.387,.38]
const plank=[.53,.383,.221,.16],spar=[.256,.286,.298,.71]
const x=t=>t*10.4-5.2
const beam=t=>(1-t**3.2)*(1.17+.555*Math.sin(Math.PI*t)+.069*Math.sin(tau*t))
const sheer=t=>.796+.255*t**4+.096*(1-t)**2-.028*Math.sin(Math.PI*t)
function section(t,h,s){
  const a=1-h
  const flare=1-a*(.048+.085*a+.195*(1-t)**6)
  return [x(t)+a*(.34*(1-t)**8-.43*t**4),h*sheer(t),s*flare*beam(t)]
}
const yacht=/* glsl */`
  void main(){
    vec3 v=normalize(cameraPosition-w);
    vec3 n=normalize(N);
    if(dot(n,v)<0.)n=-n;
    vec3 ray=reflect(-v,n);
    float b=clamp(dot(n,sun),0.,1.);
    float f=.035+.57*pow(1.-max(0.,dot(n,v)),4.);
    vec3 light=ambient*(.79+.29*n.y)+day*b*1.38;
    vec3 deck=mix(sea*.69,haze*.74,smoothstep(-.66,.64,ray.y));
    float sheen=pow(max(.0,dot(ray,sun)),181.);
    float chine=.49+.51*smoothstep(-.04,.52,w.y-level);
    float water=.67+.33*smoothstep(-.14,.72,w.y-level);
    float bounce=.79+.21*smoothstep(-.22,.13,n.y);
    vec3 c=air((light*tint*bounce+(f*deck+glint*sheen)*st.x)*chine*water);
  `

// Rasterise the actual near side of the rig once, seen from the reflection
// plane. Submerge vertices below the load line and project the rake of the
// transom and spreaders too. Mipmaps let the water integrate unresolved wire
// reflections. This avoids a second scene render on each interactive frame.
function reflected(geo){
  const cols=192,rows=256,data=new Uint8Array(cols*rows*4)
  const count=geo.points.length/3,xy=new Float32Array(count*3)
  const zbuf=new Float32Array(cols*rows).fill(100)
  const distance=Math.hypot(...centre),angle=Math.atan2(...centre)-yaw
  const ca=Math.cos(angle),sa=Math.sin(angle)
  for(let i=0;i<xy.length;i+=3){
    const dx=geo.points[i],dz=geo.points[i+2]
    const depth=dx*sa+dz*ca,f=distance/(distance+depth)
    xy[i]=((ca*dx-sa*dz)*f+6)*16
    xy[i+1]=((geo.points[i+1]+6.35)*f-5.35)*16
    xy[i+2]=depth
  }
  for(let j=0;j<geo.indices.length;j+=3){
    const p=geo.indices[j]*3,q=geo.indices[j+1]*3,r=geo.indices[j+2]*3
    if(geo.points[p+1]<-.085&&geo.points[q+1]<-.085&&geo.points[r+1]<-.085)continue
    const x=xy[p],y=xy[p+1],ax=xy[q]-x,ay=xy[q+1]-y,bx=xy[r]-x,by=xy[r+1]-y
    const det=ax*by-bx*ay
    if(Math.abs(det)<.001)continue
    const firstX=clamp(Math.floor(Math.min(x,xy[q],xy[r])),0,cols-1)
    const lastX=clamp(Math.ceil(Math.max(x,xy[q],xy[r])),0,cols-1)
    const firstY=clamp(Math.floor(Math.min(y,xy[q+1],xy[r+1])),0,rows-1)
    const lastY=clamp(Math.ceil(Math.max(y,xy[q+1],xy[r+1])),0,rows-1)
    for(let v=firstY;v<=lastY;v++)for(let u=firstX;u<=lastX;u++){
      const a=((u-x)*by-(v-y)*bx)/det,b=((v-y)*ax-(u-x)*ay)/det
      if(Math.min(a,b,1-a-b)<0)continue
      const c=1-a-b,i=v*cols+u
      if(c*geo.points[p+1]+a*geo.points[q+1]+b*geo.points[r+1]<-.012)continue
      const z=c*xy[p+2]+a*xy[q+2]+b*xy[r+2]
      if(z>=zbuf[i])continue
      zbuf[i]=z
      for(let k=0;k<3;k++)data[i*4+k]=255*geo.rgb[p+k]
      data[i*4+3]=255
    }
  }
  return pixels(data,cols,rows,false)
}

export function sloop(root,u){
  const g=new Surface()
  function patch(count,steps,paint,point){
    for(let j=0;j<=count;j++)for(let i=0;i<=steps;i++){
      const p=g.vertex(...point(j/count,i/steps),...paint)
      if(i&&j){const q=p-steps-1;g.panel(q-1,q,p,p-1)}
    }
  }
  function strut(a,b,r,colour=chrome,end=r,n=5){
    const A=V(...a),B=V(...b),D=B.clone().sub(A).normalize()
    const U=D.clone().cross(Math.abs(D.y)>.94?V(1,0,0):V(0,1,0)).normalize()
    const W=D.clone().cross(U)
    const side=V(),origin=V()
    patch(1,n,colour,(t,s)=>{
      side.copy(U).multiplyScalar(Math.sin(s*tau)).addScaledVector(W,Math.cos(s*tau))
      return origin.copy(A).lerp(B,t).addScaledVector(side,mix(r,end,t)).toArray()
    })
  }
  function cable(points,r,paint=chrome,n=4){
    for(let i=1;i<points.length;i++)strut(points[i-1],points[i],r,paint,r,n)
  }
  function rail(t,s,h){return [x(t),sheer(t)+h,s*(beam(t)-.045)]}
  // Fine ivory sheer, navy cove and boot stripe. Separate panels keep a
  // crisp edge where the hull rolls inboard to the deck.
  const bands=[[-.59,.016,nav],[.016,.096,nav],[.096,.814,topsides],[.814,.86,nav],
    [.86,.968,topsides],[.968,1,teak]]
  for(const s of [-1,1]){
    for(const [a,b,colour] of bands){
      patch(32,2,colour,(t,v)=>section(t,mix(a,b,v),s))
    }
    const posts=[0,.12,.26,.4,.54,.685,.83,.929,.994]
    for(const t of posts)strut(rail(t,s,0),rail(t,s,.593),.014,chrome)
    for(const h of [.314,.584])cable(posts.map(t=>rail(t,s,h)),.0075,chrome)
    cable(posts.slice(-3).map(t=>rail(t,s,.592)),.016)
    cable(posts.slice(0,3).map(t=>rail(t,s,.592)),.016)
    // Coaming and cockpit side decks meet either side of the helm.
    patch(32,1,ivory,(t,v)=>[x(t),sheer(t)+.012,beam(t)*s*(1-.39*v)])
    patch(9,1,teak,(t,v)=>[x(.029+t*.281),sheer(.029+t*.281)-v*.35,beam(.029+t*.281)*s*.61])
    patch(8,1,plank,(t,v)=>[x(.02+t*.255),.881,s*beam(.02+t*.255)*(.61-.19*v)])
    // Cabin curves down toward the foredeck, with a slim coach-roof lip.
    const cabin=(t,v,push=0)=>[-2.12+5.14*t,.795+v*(.553-.395*t**3),
      s*((1.094-.426*t**3)-v*.17+push)]
    patch(18,3,ivory,(t,v)=>cabin(t,v))
    patch(18,4,ivory,(t,v)=>{
      const [a,b,d]=cabin(t,1)
      return [a,b+.076*(1-v*v),d*v]
    })
    for(const [a,b] of [[.055,.31],[.332,.544],[.565,.766],[.789,.895]]){
      patch(5,1,glass,(t,v)=>cabin(mix(a,b,t),.26+.46*v,.011))
    }
    strut([-.85,1.394,s*.74],[2.09,1.241,s*.57],.019,teak)
    // Spreader tips, lower diagonals, shrouds and twin backstays.
    const heel=[mast-.35,.794,1.48*s],low=[mast-.188,5.63,1.246*s]
    const high=[mast-.16,9.64,.855*s],head=[mast-.18,14.16,0]
    strut([mast-.058,5.63,0],low,.041,spar,.024)
    strut([mast-.12,9.64,0],high,.031,spar,.022)
    cable([heel,low,high,head],.014,satin)
    strut(heel,[mast-.05,5.63,0],.009,chrome)
    strut(low,[mast-.12,9.64,0],.009,chrome)
    strut([-5,.85,s*.88],[-3.89,3.735,0],.014,spar)
    strut([-4.94,.85,s*.975],[-4.94,1.48,s*.975],.015,chrome)
    // Binnacle, winch, grab rail and a turned dorade.
    for(const [a,b,d,r] of [[-3.17,.89,1.13,.114],[-2.09,.89,1.12,.095],[-.66,1.417,.51,.083]]){
      strut([a,b,s*d],[a,b+.14,s*d],r,chrome,r*.74,9)
      strut([a,b+.14,s*d],[a,b+.18,s*d],r*.89,nav,r*.89,9)
    }
    // A pair of dark inset hull lights and a nearly flush toe rail.
    for(const a of [.29,.467,.647]){
      patch(4,1,glass,(t,v)=>{
        const [x,y,z]=section(a+t*.065,.492+v*.164,s)
        return [x,y,z+s*.009]
      })
    }
  }
  for(const [a,b,colour] of bands)
    patch(2,2,colour,(t,v)=>section(0,mix(a,b,v),2*t-1))
  patch(25,1,ivory,(t,v)=>{
    t=.31+.69*t
    return [x(t),sheer(t)+.012,(2*v-1)*.611*beam(t)]
  })
  patch(5,1,plank,(t,v)=>[x(.03+.28*t),.564,(2*v-1)*beam(.03+.28*t)*.61])
  patch(2,1,plank,(t,v)=>[-5.35+.44*t,.34,.92*(2*v-1)])
  patch(1,1,teak,(t,v)=>[-5.35,.34-.057*t,.92*(2*v-1)])
  for(const a of [-2.12,3.02])
    patch(4,1,a<0?riser:ivory,(t,v)=>[a,.792+v*(a<0?.626:.234),(2*t-1)*(a<0?1.09-v*.179:.641-v*.171)])
  // The sprayhood and curved smoked windscreen wrap over the companionway.
  const hood=(t,v)=>[-2.641+.915*v-.223*Math.sin(Math.PI*t),
    1.104+(.77-.225*v**3)*Math.sin(Math.PI*t),1.003*Math.cos(Math.PI*t)]
  patch(16,3,cover,(t,v)=>hood(t,.41*v))
  patch(16,4,glass,(t,v)=>hood(t,.41+.59*v))
  cable(Array.from({length:17},(_,i)=>hood(i/16,0)),.021,nav)
  strut([-4.02,.56,0],[-4.02,1.19,0],.094,ivory,.066)
  const wheel=Array.from({length:25},(_,i)=>[-4.06,1.19+.51*Math.sin(tau*i/24),.51*Math.cos(tau*i/24)])
  cable(wheel,.019,chrome)
  for(let i=0;i<24;i+=4)strut([-4.06,1.19,0],wheel[i],.009)
  strut([mast,1.296,0],[mast-.18,14.18,0],.102,spar,.059,11)
  strut([mast-.18,14.12,0],[mast-.18,14.66,0],.011,chrome)
  strut([mast-.18,14.081,0],[-3.89,3.735,0],.011,chrome)
  strut([mast,2.327,0],[-3.81,2.421,0],.087,satin,.065)
  // The mainsail is flaked into a navy stack pack. Slight compression at
  // the ties and a tapered foot break the outline of the cover.
  patch(48,9,cover,(t,v)=>{
    const r=(.194-.092*t)*(.936+.078*Math.cos(t*tau*6))
    return [mast-.09-4.34*t,2.486+.065*t+r*Math.cos(tau*v),r*Math.sin(tau*v)]
  })
  for(let i=0;i<6;i++){
    const t=(.49+i)/6
    const r=(.194-.092*t)*.861
    strut([mast-.115-4.34*t,2.486+.065*t,0],[mast-.067-4.34*t,2.486+.065*t,0],r,riser,r,9)
  }
  strut([-2.91,2.417,0],[-3.01,.722,0],.019,chrome)
  strut([mast-.12,8.43,0],[-2.03,4.68,0],.007)
  for(const j of [-3.62,-2.06,-.56])strut([-2.03,4.68,0],[j,2.54,0],.007)
  // Furled headsail and short foil, with the mooring led out forward.
  strut([5.123,1.073,0],[mast-.15,13.36,0],.071,ivory,.037,8)
  strut([5.123,1.073,0],[4.986,1.441,0],.089,nav,.087,8)
  strut([5.039,1.028,0],[5.43,1.023,0],.045)
  cable([[5.342,1.02,0],[6.06,.454,-.03],[6.98,.121,-.08],[7.566,.046,-.127]],.021,satin)
  patch(8,10,[.813,.256,.057,.32],(t,v)=>[7.61+.208*Math.sin(t*Math.PI)*Math.cos(tau*v),
    .036+.207*Math.cos(t*Math.PI),-.13+.208*Math.sin(t*Math.PI)*Math.sin(tau*v)])
  const boat=g.build(root,'Sloop',surface(u,yacht))
  u.silhouette={value:reflected(g)}
  u.yachtPose={value:new T.Vector4()}
  return function move(heave,pitch,roll){
    boat.position.set(centre[0],level+heave,centre[1])
    boat.rotation.set(roll,yaw,pitch,'YXZ')
    u.yachtPose.value.set(centre[0],centre[1],heave,pitch-.49*roll)
  }
}
export const hullEcho=/* glsl */`
  uniform sampler2D silhouette;
  uniform vec4 yachtPose;
  float boatDist(vec2 p){
    vec2 trim=mat2(.978,-.208,.208,.978)*p;
    return length(trim*vec2(.282,1.))-.974;
  }
  vec3 mirrorHull(vec3 c,vec3 dir,vec2 p,float dist){
    vec2 bow=normalize(yachtPose.xy);
    float d=-dot(p,bow)/max(.01,dot(dir.xz,bow));
    vec2 q=p+d*dir.xz;
    float x=dot(q,vec2(bow.y,-bow.x));
    float y=d*dir.y-yachtPose.z-x*yachtPose.w;
    vec2 uv=(vec2(x,y)+vec2(6.,1.))/vec2(12.,16.);
    vec4 echo=texture2D(silhouette,uv);
    vec3 hull=echo.rgb*(ambient*.71+day*.08);
    float face=smoothstep(-3.33,-1.6,d);
    vec3 reflected=c*(1.-echo.a)+hull;
    return mix(c,reflected,face*(.93-.21*smoothstep(0.,1.,dist)));
  }
`
