// World units in metres. Curves are an authored camera study, not tracking data.
export const duration=52
export const chapters=[
  ['Breach',3.3,'A humpback in the swell'],
  ['Dive',13.8,'Below the white water'],
  ['Kelp forest',26,'A school threads the canopy'],
  ['Mother & calf',37.5,'Two silhouettes in the light'],
  ['Last light',48.8,'The return to the surface']
]
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const {sin,cos,hypot}=Math
const unit=v=>v.map(x=>x/hypot(...v))
const curve=(a,b,t)=>{let x=clamp((t-a)/(b-a),0,1);return x*x*(3-2*x)}
// Each component has wave number, direction, amplitude. JS and both
// graphics backends use the same dispersion, including at the waterline.
export const waves=[[.56,.84,.235],[.91,-.09,.141],[1.62,.53,.096],[2.54,1.46,.049],[4.31,2.37,.035],[6.1,-.16,.023],[9.7,1.06,.015],[13.6,2.02,.009]].map(([k,a,h])=>[k*cos(a),k*sin(a),Math.sqrt(9.81*k),h])
export function water(x,z,t,swell){
  return waves.reduce((y,[a,b,w,h])=>y+h*sin(x*a+z*b-w*t),0)*swell
}
// seconds, eye xyz, focus xyz, vertical field of view
const keys=[
 [0,4,1.1,20,-2.4,1,0,35],
 [3.45,3,1.39,19,-1.3,2.11,0,38],
 [6,1,1.23,16,-.25,.68,0,40],
 [8,.6,.54,14,1,-1,0,43],
 [10,1,-2.6,11,1,-4,0,46],
 [14,4,-6.7,15,1,-5.19,0,40],
 [19,-2.6,-6.55,14,1,-5.39,0,42],
 [22,-3.1,-8.6,11.7,1,-7.1,0,47],
 [26,-1.2,-10.73,6.25,5.3,-9.38,-4,52],
 [29,1,-10.39,5.55,5,-8.87,-5,50],
 [33,5,-8,12,1,-5,0,49],
 [37.5,3,-6.9,16,.85,-3.93,0,40],
 [42,-3,-6,13,.3,-4.1,0,42],
 [46,-5,-1.45,15,-4,-.3,-2,43],
 [48,-2,1.12,18,-7,1,-6,40],
 [50,1,1.35,19,-5,1,-2,36],
 [52,4,1.1,20,-2.4,1,0,35]
]
function track(t){
  const k=Math.max(1,keys.findIndex(row=>t<=row[0]))
  const a=keys[k-1],b=keys[k],p=keys[k-2]||a,q=keys[k+1]||b
  const d=b[0]-a[0],u=(t-a[0])/d
  return a.map((x,i)=>x+(b[i]-x)*u*u*(3-2*u)+d*u*(1-u)*((1-u)*(b[i]-p[i])/(b[0]-p[0])-u*(q[i]-x)/(q[0]-a[0])))
}
export function frame(t,aspect,{swell=1,light=.25,shoal=1,yaw=0,pitch=0,zoom=1,tide=0,night=0,altitude,solar}={}){
  t=clamp(t,0,duration)
  let [,x,y,z,tx,ty,tz,fov]=track(t)
  y-=tide*curve(-7,-10,y)
  ty-=tide*curve(-7,-10,ty)
  const surface=water(x,z,t,swell)
  y+=surface*curve(-1,.4,y)*.68
  tx+=clamp((1.13-aspect)*1.6,0,1.22)*(1-curve(5,8,t))
  const az=Math.atan2(tx-x,z-tz)+yaw,el=clamp(Math.atan2(ty-y,hypot(tx-x,tz-z))+pitch,-1.42,1.42)
  const forward=[sin(az)*cos(el),sin(el),-cos(az)*cos(el)]
  const right=[cos(az),0,sin(az)],up=[-sin(az)*sin(el),cos(el),cos(az)*sin(el)]
  const lens=Math.tan(fov*Math.PI/360)*Math.min(2.68,Math.max(1,1.51/aspect)**.88)/zoom
  const depth=surface-y
  const leap=clamp((t-3.38)/1.98,-1,1)
  const air=1-leap*leap
  const lift=curve(0,1.53,t)-curve(5.31,8,t)
  const adultY=-5.65+1.79*curve(26,38,t)+.5*sin(t*.86)+lift*2.25+air*6.34
  const tail=Math.sin(t*2.28)*(.8-.46*lift)
  const boatX=-16.4+sin(.2*t)*1.6,boatZ=-18
  const boatH=water(boatX,boatZ,t,swell)
  const boatRoll=(water(boatX,boatZ+1,t,swell)-water(boatX,boatZ-1,t,swell))*.33
  const sun=solar===undefined?unit([-.31,.064+light*light*.71,-1]):[sin(solar)*cos(altitude),sin(altitude),-cos(solar)*cos(altitude)]
  return new Float32Array([
    x,y,z,t,...forward,lens,...right,aspect,...up,swell,...sun,light,
    depth,shoal,tail,curve(1.5,4.8,t),
    clamp((t-3.38)*1.82,-5,1.75),adultY,0,.064*cos(t*.9)+lift*(.47-.43*leap),
    -1.8+1.11*sin(t*.55),Math.min(-1.63,adultY-lift*8+1.99+sin(t*1.25)*.35),3.2+sin(t*.54),.14*cos(t*1.25),
    boatX,boatH,boatZ,boatRoll,
    tide,night,0,0
  ])
}
