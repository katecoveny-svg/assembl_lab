// Bent-ash counter stool. The back, mortise and leg are laid out from
// one radial section so that the rear uprights meet both the rim and rail.
import * as T from 'three'
const {sin,cos,abs,sign,PI}=Math
const R=.233,rise=.858,drop=.031,lean=.095,post=.854
const height=a=>rise-drop*a*a
const radius=(a,y)=>R+(y-height(a))*lean

// A rounded box with real stations through the centre of the bend. Bending
// just the corners of a stock filleted box leaves a chord between the ends.
// Transform analytic normals by the inverse transpose of the bend Jacobian.
function rail(pitch,grain){
  const g=new T.BoxGeometry(2,2,2,46,8,6)
  const {position:p,normal:n,uv}=g.attributes
  const fillet=.0068,halfLength=1.237*R,halfHeight=.058,halfWidth=.015
  function axis(t,size,split){
    const q=abs(t)
    return sign(t)*(q<split?q*(size-fillet)/split:size-(1-q)*fillet/(1-split))
  }
  const xyz=new T.Vector3(),core=new T.Vector3(),normal=new T.Vector3()
  const limit=new T.Vector3(halfLength-fillet,halfHeight-fillet,halfWidth-fillet)
  const low=limit.clone().negate()
  for(let i=0;i<p.count;i++){
    xyz.set(axis(p.getX(i),halfLength,21/23),axis(p.getY(i),halfHeight,.5),axis(p.getZ(i),halfWidth,1/3))
    core.copy(xyz).clamp(low,limit)
    normal.copy(xyz).sub(core).normalize()
    const {x,y,z}=xyz.copy(core).addScaledVector(normal,fillet)
    const a=x/R,h=height(a)+y,r=radius(a,h)+z
    p.setXYZ(i,r*sin(a),h,r*cos(a))
    const ny=normal.y-lean*normal.z,nx=(R*normal.x+2*drop*a*ny)/r
    n.setXYZ(i,nx*cos(a)+normal.z*sin(a),ny,normal.z*cos(a)-nx*sin(a))
    // The veneer runs along the bend. Fold it over the eased top and bottom.
    uv.setXY(i,grain+(y-sign(y)*Math.max(0,abs(y)-halfHeight+fillet)*z/fillet)/pitch,.45+x/pitch)
  }
  g.normalizeNormals()
  return g
}

function cushion(){
  // Map the seat from the top, following the return at the edge. A single
  // centre texel avoids the radial pinwheel of a polar fabric projection.
  const rings=[[.174,.616],[.194,.62],[.2,.625],[.203,.631],[.204,.64],
    [.204,.646],[.202,.651],[.203,.653],[.202,.658],[.197,.666],[.187,.672],
    [.164,.678],[.124,.682],[.079,.683],[.032,.682],[0,.682]]
  const g=new T.LatheGeometry(rings.map(p=>new T.Vector2(...p)),64)
  const {position:p,uv}=g.attributes
  let radial=0
  for(let j=rings.length-1;j>=0;j--){
    const [r,y]=rings[j]
    if(j+1<rings.length)radial+=Math.hypot(r-rings[j+1][0],y-rings[j+1][1])
    for(let i=j;i<p.count;i+=rings.length){
      const a=2*PI*Math.floor(i/rings.length)/64
      const pull=(.00063*sin(17*a)+.00092*sin(31*a+1.4))*(r/.204)**8
      p.setY(i,y+pull)
      uv.setXY(i,radial*sin(a)*2.78,radial*cos(a)*2.78)
    }
  }
  return g
}

const sides=[-1,1]
export function counterStool({root,room,add,rod,frame,bronze,veneer,pitch,seatFabric},X,Z,angle,grain){
  const start=root.children.length,up=new T.Vector3(0,1,0)
  const foot=(side,end)=>new T.Vector3(side*.19,.009,end*.185)
  const shoulder=(side,end)=>new T.Vector3(side*sin(post)*.19,.596,end*cos(post)*.19)
  const along=(side,end,y)=>foot(side,end).lerp(shoulder(side,end),(y-.009)/.587)
  const turn=(points,m,n=48)=>add(new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),n),m)
  function remap(g,circumference,length){
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,grain+uv.getX(i)*circumference/pitch,.24+uv.getY(i)*length/pitch)
    return g
  }
  room.shade(0,0,0,1.23,1.09,.57)
  for(const side of sides)for(const end of sides){
    const base=foot(side,end),top=shoulder(side,end)
    const span=top.clone().sub(base)
    const leg=add(remap(new T.CylinderGeometry(.021,.013,span.length(),14),.105,span.length()),frame)
    leg.position.lerpVectors(base,top,.5)
    leg.quaternion.setFromUnitVectors(up,span.normalize())
    const ferrule=turn([[.013,0],[.015,.001],[.015,.014],[.014,.015],[.011,.015]],bronze,16)
    ferrule.position.set(base.x,0,base.z)
    room.shade(base.x,0,base.z,.115,.104,.61)
  }
  for(const side of sides){
    // Each stretcher ends on the actual splayed leg axis at its height.
    // Stagger the mortises so that they do not cross at the corners.
    rod(along(-1,side,.218).toArray(),along(1,side,.218).toArray(),.009,bronze)
    const stringer=rod(along(side,-1,.25).toArray(),along(side,1,.25).toArray(),.01,frame)
    remap(stringer.geometry,.064,.331)
    // Housed joint starts in the rear leg head, curves around the cushion
    // and enters the underside of the rail. A recessed pin crosses the tenon.
    const a=side*post
    const path=new T.CatmullRomCurve3([[.19,.584],[.21,.606],[.225,.628],
      [.233,.669],[.233,.718],[radius(a,.777),.777],[radius(a,.812),.812]]
      .map(([r,y])=>new T.Vector3(sin(a)*r,y,cos(a)*r)))
    const arm=new T.TubeGeometry(path,18,.012,14)
    const uv=arm.attributes.uv
    const length=path.getLength()
    for(let i=0;i<uv.count;i++)uv.setXY(i,grain+uv.getY(i)*.076/pitch,.51+uv.getX(i)*length/pitch)
    add(arm,frame)
    const y=.8,r=radius(a,y)
    const pin=turn([[.005,-.006],[.005,.015],[.0045,.01565],[0,.01565]],bronze,16)
    pin.position.set(r*sin(a),y,r*cos(a))
    pin.quaternion.setFromUnitVectors(up,new T.Vector3(sin(a),-lean,cos(a)).normalize())
  }
  const seat=turn([[0,.575],[.146,.575],[.187,.58],[.2,.585],[.208,.591],
    [.213,.601],[.214,.615],[.212,.62],[.208,.623],[.187,.623],[0,.623]],frame,64)
  // Turn the grain across the seat pan.
  const {position,uv}=seat.geometry.attributes
  for(let i=0;i<uv.count;i++)uv.setXY(i,grain+position.getX(i)/pitch,(position.getZ(i)+position.getY(i))/pitch)
  add(cushion(),seatFabric)
  const welt=add(new T.TorusGeometry(.203,.0024,6,64),seatFabric,0,.651)
  welt.rotation.x=PI/2
  add(rail(pitch,grain),veneer)
  // Include the foot contact patches in the same rigid transform.
  for(const obj of root.children.slice(start)){
    obj.position.applyAxisAngle(up,angle).add(new T.Vector3(X,0,Z))
    obj.rotateOnWorldAxis(up,angle)
  }
}

// Preserve House Studio's public builder and its material ownership.
// The showroom can supply its own frame and use the same counter section.
export function bentwoodStool(kit,x,z,turn){
  const frame=kit.veneer.clone()
  frame.color.setHex(0x8b7565)
  frame.roughness=.74
  counterStool({...kit,frame},x,z,turn,.57+.23*Math.sign(turn-.073))
}
