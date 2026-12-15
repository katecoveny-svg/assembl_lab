// Keep low orbits clear of stems and flowers. Extend the clearance into
// the viewing direction so changing azimuth cannot clip the nearest bed.
const bounds={
  Mamaku:[.69,3.69],'Carex comans bronze':[.68,.56],'Harakeke purpureum':[.94,1.58],
  'Marlborough rock daisy':[.52,.72],Hebe:[.64,.98],'Carex testacea':[.73,.59],
  Harakeke:[.94,1.58],'Tī kōuka':[.72,2.77],'Kōhūhū':[.42,2.08],
  'Pōhutukawa':[.55,2.35],Bougainvillea:[.79,1.47],'Italian cypress':[.42,3.8]
}
export function floorHeight(s,eye,target){
  let minimum=.39
  const growth=.38+.62*Math.sqrt(s.age/7)
  for(const item of s.items){
    const size=bounds[item.type]
    if(!size)continue
    const radius=size[0]*growth,top=size[1]*growth
    const dx=target.x-eye.x,dz=target.z-eye.z
    const t=Math.max(0,Math.min(.45,1.33/Math.max(.01,Math.hypot(dx,dz)),
      ((item.x-eye.x)*dx+(item.z-eye.z)*dz)/(dx*dx+dz*dz+.0001)))
    const distance=Math.hypot(eye.x+t*dx-item.x,eye.z+t*dz-item.z)
    const u=Math.max(0,Math.min(1,(radius+.65-distance)/.65))
    minimum=Math.max(minimum,(top+.25-t*target.y)*u*u*(3-2*u)/(1-t))
  }
  return minimum
}

// Clip a segment, never the whole orbit. Test the centre and nearby points
// on the water so a soffit cannot cover most of the frame while the ray
// down the centre still just grazes the edge. Heights are in garden metres.
function crosses(eye,aim,lo,hi) {
  let a=0,b=.995
  for(const k of ['x','y','z']){
    const d=aim[k]-eye[k]
    if(Math.abs(d)<1e-6){
      if(eye[k]<lo[k]||eye[k]>hi[k])return false
      continue
    }
    const u=(lo[k]-eye[k])/d,v=(hi[k]-eye[k])/d
    a=Math.max(a,Math.min(u,v))
    b=Math.min(b,Math.max(u,v))
    if(a>b)return false
  }
  return true
}
export function cutaway(s,eye,aim){
  if(aim.z<=-4.83||eye.z>=aim.z)return {house:false,shades:false}
  const targets=[aim]
  if(Math.abs(aim.x-s.x)<=s.length*.59&&Math.abs(aim.z-s.z)<=s.width*.68){
    for(const dx of [-.27,.27])for(const dz of [-.34,.14])
      targets.push({x:s.x+dx*s.length,y:0,z:s.z+dz*s.width})
  }
  const intersects=(x,y,z,X,Y,Z)=>targets.some(to=>crosses(eye,to,{x,y,z},{x:X,y:Y,z:Z}))
  const w=s.house*.5,h=s.height,d=s.span
  const house=intersects(-w-.17,0,-5-d-.18,w+.17,h+.25,-4.74)
    ||intersects(-w-.98,h-.25,-6.3-d,w+.98,h+.45,-3.47)
  const width=s.house>=7?3.46:1.72,z=-5+s.deck-.66
  const shades=s.deck>=2.5&&eye.z<z+1.48&&
    intersects(-width,2.04,z-1.64,width,2.96,z+1.64)
  return {house,shades}
}
