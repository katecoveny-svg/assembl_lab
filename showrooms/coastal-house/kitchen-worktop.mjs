// Island section, in metres. The waterfall, sink rebate and cabinet opening
// are made to the same section. World axes are +Y up and +Z to the lounge.
import * as T from 'three'
const {cos,sin,PI}=Math
const steps=8,run=4,size=4*(steps+run)

// A complete rounded rectangle, with stations on the straight portions as
// well as the corners. Positive angles travel from the east to the south.
function outline(width,depth,r){
  const w=width/2-r,d=depth/2-r,points=[]
  for(let i=0;i<4;i++){
    const a=i===0||i===3?1:-1,b=i<2?1:-1
    for(let j=0;j<=steps;j++){
      const q=(i+j/steps)*PI/2
      points.push([w*a+r*cos(q),d*b+r*sin(q),cos(q),sin(q)])
    }
    for(let j=1;j<run;j++){
      if(i%2===0)points.push([w*a*(1-2*j/run),b*depth/2,0,b])
      else points.push([a*width/2,b*d*(1-2*j/run),a,0])
    }
  }
  return points
}

function section(pitch,colour=false){
  const pos=[],uv=[],indices=[],tone=[]
  function loop(points,y,drop,offsetX=0,offsetZ=0,gain=1){
    const start=pos.length/3
    for(const [x,z,nx,nz] of points){
      pos.push(x+offsetX,y,z+offsetZ)
      uv.push((x+offsetX+nx*drop)/pitch,(z+offsetZ+nz*drop)/pitch)
      if(colour)tone.push(gain,gain,gain)
    }
    if(start)for(let i=0;i<size;i++){
      const a=start+i,b=start+(i+1)%size
      indices.push(a-size,a,b-size,b-size,a,b)
    }
  }
  function geometry(){
    const g=new T.BufferGeometry()
    g.setIndex(indices)
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    if(colour)g.setAttribute('color',new T.Float32BufferAttribute(tone,3))
    g.computeVertexNormals()
    return g
  }
  return {loop,geometry}
}

// Lambertian fill from the continuous LED under the wall units. Evaluate
// the strip on stone only, so a point source cannot burn out the splashback.
export function taskWash(stone,cx){
  const previous=stone.onBeforeCompile,key=stone.customProgramCacheKey()
  const wash={value:new T.Vector2(cx,1)}
  stone.customProgramCacheKey=()=>key+'-stone-strip'
  stone.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer)
    shader.uniforms.kitchenWash=wash
    const target='#include <aomap_fragment>'
    shader.fragmentShader='uniform vec2 kitchenWash;\n'+shader.fragmentShader.replace(target,target+`
    {
      vec3 surface=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      vec3 wallNormal=normalize((vec4(normal,0.)*viewMatrix).xyz);
      float dx=surface.x-kitchenWash.x;
      vec3 toLamp=vec3(clamp(dx,-1.47,1.47)-dx,1.604-surface.y,-7.532-surface.z);
      float q=1.-smoothstep(1.275,1.751,abs(dx));
      q*=1.-smoothstep(-7.43,-7.21,surface.z);
      q*=smoothstep(.89,.96,surface.y)*(1.-smoothstep(1.61,1.63,surface.y));
      float d=max(.065,length(toLamp));
      float glow=max(.0,dot(wallNormal,toLamp/d))*.51/(.15+d);
      reflectedLight.directDiffuse+=material.diffuseColor*vec3(1.,.69,.405)*glow*q*kitchenWash.y;
    }`)
  }
  return i=>{wash.value.y=[1.36,2.04,0][i]}
}

export function islandTop({add,panel,stone,pitch,lining},x,z,w){
  const top=.935,d=1.067,bx=-.242,bz=-.089
  const slab=section(pitch)
  // Eased stone front and a fine chamfer at the cut, with the vein
  // following the exposed thickness instead of stretching down the wall.
  function outside(shrink,y){
    slab.loop(outline(w-shrink*2,d-shrink*2,.008-shrink),y,-y)
  }
  outside(.004,-.042);outside(.0015,-.0415);outside(0,-.04)
  outside(0,-.004);outside(.0006,-.0018);outside(.002,-.0005)
  outside(.004,0);outside(.006,0)
  for(const [q,y] of [[.006,0],[.003,0],[.0011,-.0004],[0,-.002],[0,-.04],[.001,-.0415],[.003,-.042]]){
    slab.loop(outline(.484+2*q,.353+2*q,.035+q),y,y,bx,bz)
  }
  outside(.004,-.042)
  add(slab.geometry(),stone,x,top,z)
  // Fold the same veins down the end panels. Cut faces turn along Z.
  for(const sign of [-1,1]){
    const panelMesh=panel(x+sign*(w/2-.026),.447,z,.052,.894,1.064,stone,.003)
    const {position:p,uv,normal:n}=panelMesh.geometry.attributes
    for(let i=0;i<uv.count;i++){
      const sx=Math.abs(n.getZ(i))>.72
      uv.setXY(i,sign*(w/2+top-.447-p.getY(i))/pitch,
        (p.getZ(i)+(sx?Math.sign(p.getZ(i))*(.026-sign*p.getX(i)):0))/pitch)
    }
  }

  const sink=section(1,true)
  // Under-mounted pressed steel. A narrow lip sits against the underside
  // of the slab. Sloping walls roll into the bowl floor and drain.
  for(const [q,y,gain] of [
    [.016,-.041,.33],[.004,-.042,.50],[0,-.043,.68],[-.002,-.046,.93],
    [-.0026,-.051,1],[-.008,-.18,.76],[-.0088,-.187,.72],[-.012,-.194,.63],
    [-.018,-.199,.58],[-.026,-.202,.57],[-.043,-.203,.61]
  ]){
    sink.loop(outline(.484+2*q,.353+2*q,Math.max(.019,.035+q*.47)),y,0,0,0,gain)
  }
  const drain=Array.from({length:size},(_,i)=>{
    const a=(i+2)/size*PI*2
    return [.042*cos(a),.042*sin(a),0,0]
  })
  sink.loop(drain,-.213,0,0,0,.71)
  const steel=new T.MeshStandardMaterial({color:0xc9cacc,metalness:.78,roughness:.29,vertexColors:true})
  add(sink.geometry(),steel,x+bx,top,z+bz)
  const strainer=new T.MeshStandardMaterial({color:0xd8d9d7,metalness:.84,roughness:.21})
  const fitting=(g,m,y)=>add(g,m,x+bx,top+y,z+bz)
  const turn=points=>new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),44)
  fitting(turn([[.046,-.214],[.046,-.212],[.045,-.211],[.038,-.211],
    [.035,-.212],[.032,-.218],[.032,-.222]]),strainer,0)
  fitting(new T.CylinderGeometry(.034,.034,.004,40),lining,-.222)
  fitting(turn([[.014,-.221],[.014,-.218],[.011,-.217],[.005,-.217],
    [.004,-.212],[.003,-.211],[0,-.211]]),strainer,0)
  // Radial apertures in the removable basket. Keep the dark slots open.
  for(let i=0;i<16;i++){
    const part=fitting(new T.RingGeometry(.013,.033,3,1,i*PI/8,.208),strainer,-.2188)
    part.rotation.x=-PI/2
  }
}
