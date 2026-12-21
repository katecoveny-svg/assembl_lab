// Fit the ridge tip, both eaves and the triangular deck in the opening
// composition. Allow for the studio's initial 0.24 radian camera glide.
export function exterior(s,aspect){
  const {width:w,height:h,projection:p,deck}=s
  const portrait=aspect<1,angle=portrait?-.454:-.465
  const target=[0,h*.456,.32]
  const corners=[[0,h,p],[0,0,p],[-.2*(w+.48),0,deck],[-w/2-.24,0,0],[w/2+.24,0,0]]
  let fov=portrait?52:43
  const pitch=portrait?.033:.012,up=Math.cos(pitch),drop=Math.sin(pitch)
  // Keep the phone camera in the clearing rather than in the distant
  // tree belt. Use the exact projected angle at this maximum distance.
  const limit=portrait?Math.max(14.45,p+5):41
  let radius=0
  for(let i=0;i<=8;i++){
    const a=angle+i*.03
    for(const [x,y,z] of corners){
      const normal=x*Math.sin(a)+(z-target[2])*Math.cos(a)
      const depth=normal*up-(y-target[1])*drop
      const right=x*Math.cos(a)-(z-target[2])*Math.sin(a)
      const vertical=(y-target[1])*up+normal*drop
      const half=Math.max(Math.abs(right)/aspect,Math.abs(vertical))/.81
      radius=Math.max(radius,depth+half/Math.tan(fov*Math.PI/360))
      fov=Math.max(fov,Math.atan2(half,limit-depth)*360/Math.PI)
    }
  }
  radius=Math.min(radius,limit)
  return [[radius*up*Math.sin(angle),target[1]-radius*drop,target[2]+radius*up*Math.cos(angle)],target,fov]
}
