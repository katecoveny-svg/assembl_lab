// Local coordinates in metres. Keep the requested orbit separate from the
// visible eye so that crossing the treeline doesn't ratchet up the orbit
// radius, or leave the user looking down after they drag back to the pool.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
function ease(a,b,x){
  const t=clamp((x-a)/(b-a),0,1)
  return t*t*(3-2*t)
}

export function summerOrbit(s,view,eye,aim){
  const {width:w,height:h,deck:d}=s
  const detail=view==='Terrace'||view==='Joinery'
  // Pan within the study, translating both ends of the sight line together.
  // Never let the target drift into the surrounding tree plots.
  const x=clamp(aim.x,-w*.47,w*.47),y=clamp(aim.y,0,h+.6)
  const z=clamp(aim.z,detail?1.34:-s.length,d+5.2)
  eye.x+=x-aim.x;eye.y+=y-aim.y;eye.z+=z-aim.z
  aim.set(x,y,z)

  const right=Math.abs(eye.x),forward=eye.z-d
  const low=detail?1.22:1.53
  // A broad transition up over the two side belts and back row. Distant
  // viewpoints need extra height for the trees *between* eye and terrace.
  const edge=Math.min(w*.4,5.2)
  const flank=detail?edge+(w*.46-edge)*ease(4.2,1.8,forward):edge
  const side=ease(flank,Math.min(8.15,flank+2.8),right)
  const rear=ease(8.1,12.5,forward)
  const floor=Math.max(low,
    low+side*(5.42+Math.max(0,right-8)*.56),
    low+rear*(5.62+Math.max(0,forward-12.5)*.45))
  eye.y=Math.max(eye.y,floor)

  const kitchen=-.435*w,canopy=-.235*w,span=Math.min(2.55,.188*w)
  if(detail){
    // The close-up stays on the terrace side of the glazing. Leave enough
    // room for a low view of the counter and the underside of the louvres.
    eye.z=Math.max(1.09,eye.z)
  }else{
    // Follow the roof overhang through a full exterior orbit. The chimney
    // is offset left of the centre and extends above the parapet.
    const roof=h+.72
    eye.y=Math.max(eye.y,low+(roof-low)*ease(3.2,1.16,eye.z))
    const stack=Math.hypot(eye.x+.092*w,eye.z-.18)
    eye.y=Math.max(eye.y,low+(h+2.12-low)*ease(2.85,1.44,stack))
  }
  if(d>=2.7){
    const k=Math.hypot(eye.x-kitchen,eye.z-d*.49)
    eye.y=Math.max(eye.y,low+((s.grillLid==='Open'?1.93:1.56)-low)*ease(1.13,.76,k))
    // The freestanding splashback reaches 1.96 m and extends past the
    // grill on both sides. Clear its shelf and vessels during a reverse orbit.
    const bay=Math.abs(eye.x-kitchen-.486)
    const shelf=ease(1.76,1.23,bay)*ease(.52,.04,eye.z-d*.49)
    eye.y=Math.max(eye.y,low+(2.29-low)*shelf)
    const dx=Math.abs(eye.x-canopy)-span/2
    const dz=Math.max(.76-eye.z,eye.z-(d-.32))
    if(detail){
      // Glide around the front of a post or the opening blades. An
      // inspectable counter remains reachable under the roof at eye level.
      const front=d-.32
      const post=ease(.59,.26,Math.abs(dx))*ease(.72,.27,Math.abs(eye.z-front))*ease(3.1,2.8,eye.y)
      const blades=ease(.78,.28,dx)*ease(1.62,2.22,eye.y)*ease(3.54,2.88,eye.y)
      eye.z+=Math.max(0,front+.35-eye.z)*Math.max(post,blades)
    }else{
      eye.y=Math.max(eye.y,low+(2.93-low)*ease(1.44,.29,Math.max(dx,dz)))
    }
  }
}
