// Keep low orbits clear of stems and flowers. Extend the clearance into
// the viewing direction so changing azimuth cannot clip the nearest bed.
const bounds={
  Mamaku:[.69,3.69],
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
