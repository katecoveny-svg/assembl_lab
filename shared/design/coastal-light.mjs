// Mid-month study at *solar* time. +Y up, +Z north at zero bearing.
// The last angle turns north towards +X to align a model with the sun.
// NOAA fractional year and declination, representative non-leap year.
// https://gml.noaa.gov/grad/solcalc/solareqns.PDF
const rad=Math.PI/180
const midMonth=[15,46,74,105,135,166,196,227,258,288,319,349]
export function solarStudy(month,hour,latitude=-36.85,bearing=0){
  const f=2*Math.PI*((midMonth[month-1]??midMonth[2])-1+(hour-12)/24)/365
  const {cos,sin}=Math
  const dec=.006918-.399912*cos(f)+.070257*sin(f)-.006758*cos(2*f)
    +.000907*sin(2*f)-.002697*cos(3*f)+.00148*sin(3*f)
  const lat=latitude*rad,ha=(hour-12)*15*rad,a=bearing*rad
  const east=-cos(dec)*sin(ha)
  const north=sin(dec)*cos(lat)-cos(dec)*sin(lat)*cos(ha)
  const up=sin(lat)*sin(dec)+cos(lat)*cos(dec)*cos(ha)
  return [east*cos(a)+north*sin(a),up,north*cos(a)-east*sin(a)]
}

// CIE 015:2018 table 9.1, 2° chromaticities transformed to linear sRGB,
// normalised to preserve highlight headroom. https://doi.org/10.25039/TR.015.2018
// These are colour references. Relative levels and the low sun mix are
// art directed. Neither sky exposure nor reflectance is a lux measurement.
const A=[1,.44763,.12637],D50=[1,.82954,.61366],D55=[1,.89379,.74549]
const D65=[.99988,1,.99972],D75=[.81152,.87912,1]
const bounce={sea:[.34,.69,.72],garden:[.54,.63,.39],timber:[.77,.51,.32]}
const unit=x=>Math.max(0,Math.min(1,x))
const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*unit(t))

// Called on a light or design change, never in the animation loop.
// Tilt the existing sky hemisphere away from the key to fill the shadow
// side, then colour the lower lobe with light reflected by water or ground.
export function coastalLight(sun,ambient,phase,surface){
  const dusk=phase==='dusk',low=phase==='low'
  const p=sun.position,elevation=Math.asin(unit(p.y/p.length()))/rad
  const day=blend(D55,D65,(elevation-28)/43)
  const warm=blend(A,D50,.24+.46*unit(elevation/30))
  const key=dusk?blend(D75,[.25,.47,1],.42):low?warm:day
  sun.color.setRGB(...key)
  const sky=dusk?[.34,.52,.98]:low?[.57,.73,1]:D75
  const ground=bounce[surface]
  const fill=dusk?[.48,.43,.48]:low?D50:D65
  const returnLight=ground.map((g,i)=>g*(.64*key[i]+.36*fill[i]))
  ambient.color.lerp(ambient.color.clone().setRGB(...sky),.49)
  ambient.groundColor.lerp(ambient.groundColor.clone().setRGB(...returnLight),surface==='sea'?.54:.38)
  const lean=(dusk?.08:low?.26:.17)/Math.max(.01,p.length())
  ambient.position.set(-p.x*lean,1,-p.z*lean).normalize()
  // Scale normal offset to a fraction of a shadow texel, especially when
  // switching between mobile and desktop shadow maps.
  const {camera,mapSize}=sun.shadow
  const texel=(camera.right-camera.left)/mapSize.x
  sun.shadow.normalBias=Math.max(.0015,Math.min(.008,texel*(low?.48:.36)))
}

// Footprint [x, floorY, z, halfWidth, halfDepth, penumbra] in metres.
// A single indexed batch per furniture group, with no additional lights,
// textures or per-frame work. The owning group's normal disposal handles it.
export function contactShade(T,parent,footprints){
  if(!footprints.length)return
  const positions=[],rgba=[],indices=[]
  function point(x,y,z,alpha){
    positions.push(x,y,z)
    rgba.push(1,1,1,alpha)
  }
  for(const [cx,y,cz,w,d,soft] of footprints){
    const centre=positions.length/3
    const corner=Math.min(w,d)*.94
    point(cx,y,cz,.45)
    // Each contour follows the rounded footprint then falls off over the
    // receiving surface. The dark core meets the actual support.
    for(const [ring,alpha] of [[0,.38],[.28,.18],[.62,.045],[1,0]]){
      const first=positions.length/3,r=corner+ring*soft
      for(let i=0;i<16;i++){
        const q=i>>2,angle=(q+(i%4)/3)*Math.PI*.5
        const x=cx+(q===0||q===3?1:-1)*(w-corner)
        const z=cz+(q<2?1:-1)*(d-corner)
        point(x+r*Math.cos(angle),y,z+r*Math.sin(angle),alpha)
        const a=first+i,b=first+(i+1)%16
        if(!ring)indices.push(centre,b,a)
        else indices.push(a-16,b,a,b-16,b,a-16)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  g.setIndex(indices)
  const m=new T.MeshBasicMaterial({
    color:0x100e10,transparent:true,vertexColors:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  })
  const mesh=new T.Mesh(g,m)
  mesh.name='Furniture contact shade'
  mesh.raycast=()=>{}
  parent.add(mesh)
  return mesh
}
