import {station,locations} from './model.mjs?v=gulf1'

// Fit the visible envelope throughout the initial camera glide. The bow
// projects closer than the transom, especially on the broadest hulls.
export function exterior(s,aspect,preview=false){
  const tall=aspect<1, fly=s.style==='Flybridge'&&!s.cut
  const centre=[.054*s.length,fly?2.35:1.83,0]
  const points=[]
  for(const sign of [-1,1]){
    for(let i=0;i<=20;i++){
      const {x,y,z}=station(s,i/20)
      points.push([x,y+.89,z*sign],[x,0,z*sign])
    }
    points.push([.5*s.length+.58,2.36,0],
      [-.5*s.length-1.65-(s.extension||0),.41,.38*s.width*sign],
      [-5.54,fly?6.04:3.78,1.58*sign],[.68,fly?6.04:3.78,1.58*sign],
      [-2.38,fly?6.7:4.6,0])
  }
  // In the gulf the evening is as much to look at as she is, so the eye is lower, near that of someone in another boat.
  const low=s.location===locations[0]
  const pitch=low?(tall?.105:.078):tall?.217:.147,azimuth=tall?.86:.685
  const up=Math.cos(pitch),rise=Math.sin(pitch)
  let radius=tall?Math.min(38,1.43*s.length):s.length*1.055
  let slope=.2
  const extent=[]
  for(let j=0;j<=8;j++){
    const a=azimuth+(preview?-.36+1.18*j/8:.24*j/8)
    for(const [px,py,z] of points){
      const x=px-centre[0],y=py-centre[1]
      const forward=x*Math.sin(a)+z*Math.cos(a)
      const depth=forward*up+y*rise
      const across=Math.abs(x*Math.cos(a)-z*Math.sin(a))
      const vertical=Math.abs(y*up-forward*rise)
      const half=Math.max(across/Math.max(.23,aspect),vertical)/.914
      extent.push([depth,half])
      radius=Math.min(41.8,Math.max(radius,depth+half/Math.tan(.68)))
    }
  }
  for(const [depth,half] of extent)slope=Math.max(slope,half/(radius-depth))
  return [[centre[0]+radius*up*Math.sin(azimuth),centre[1]+radius*rise,radius*up*Math.cos(azimuth)],centre,360/Math.PI*Math.atan(slope)]
}
