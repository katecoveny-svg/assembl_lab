// Approximate ratios from the published lower-level drawing, facing the gable.
// The approach is a separate provisional side spur. All dimensions in metres.
export const pathLength=1.68
export const pathWidth=depth=>Math.min(1.2,.55*depth)
export const tip=width=>-.2*width
export const spanAt=(width,depth,z)=>width*Math.max(0,1-z/depth)
export const centreAt=(width,depth,z)=>tip(width)*z/depth
export const leftAt=(w,d,z)=>centreAt(w,d,z)-spanAt(w,d,z)/2
export function platform(w,d){
  const z=pathWidth(d),x=leftAt(w,d,z)
  return [[-w/2-pathLength,0],[w/2,0],[tip(w),d],[x,z],[x-pathLength,z]]
}
export const platformArea=(w,d)=>w*d/2+pathLength*pathWidth(d)
export const taper=(z,d)=>1+.80*z/d
