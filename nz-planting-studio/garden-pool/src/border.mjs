// Courtyard nursery. Keep detailed specimens out of the shared plant library
// until they have been reviewed in the other landscapes.
import * as T from 'three'
import {random} from '../../../shared/garden/random.mjs'
import {treeFerns} from '../../../shared/garden/fern.mjs'
import {plant} from '../../../shared/garden/plants.mjs'

// Unpack the woodland generator once per seed. Store each surface with its
// local transform, so the nursery can instance it across an editable bed.
function mamaku(seed){
  const staging=new T.Group()
  const add=(geometry,material,x=0,y=0,z=0)=>{
    const part=new T.Mesh(geometry,material)
    part.position.set(x,y,z)
    staging.add(part)
    return part
  }
  treeFerns(add,[[0,0,0,seed%2?2.37:3.21,seed%2?1.74:2.08]],seed*53)
  return staging.children.map(part=>{
    const {geometry,material}=part
    part.updateMatrix()
    const local=part.matrix.clone()
    if(part.isInstancedMesh){
      part.getMatrixAt(0,local)
      part.dispose()
    }
    return {geometry,material,local}
  })
}

// Fine arching Carex testacea. Integrate the tangent so each blade keeps
// its length as the tip bends down. Crowded inner blades stay olive green;
// the outer skirt bleaches to bronze and curls back onto the soil.
function sedge(seed,wind){
  const rand=random(seed*19171),xyz=[],colors=[],indices=[],motion=[]
  const {sin,cos,PI}=Math
  for(let i=0;i<440;i++){
    const maturity=Math.sqrt(rand()),a=i*2.39996+.46*rand()
    const reach=.54+.26*rand()+.09*maturity
    const lean=.025+.53*maturity+.14*rand()
    const bend=.26+1.95*maturity+.45*rand()
    const twist=rand()-.5,roll=rand()*PI
    const width=.0021+.002*rand()
    const root=.126*maturity
    let x=root*cos(a),y=-.008,z=root*sin(a)
    const olive=new T.Color(0x65712e).lerp(new T.Color(0x433214),maturity*.76)
    const bronze=new T.Color([0xbb6630,0xd69647,0xe2b572,0xa77132,0xb7883c][i%5])
    const fade=.5+.68*rand()
    for(let j=0;j<=12;j++){
      const t=j/12,theta=lean+bend*t**1.28,az=a+t*twist
      if(j){
        x+=cos(az)*sin(theta)*reach/12
        z+=sin(az)*sin(theta)*reach/12
        y=Math.max(.006,y+cos(theta)*reach/12)
      }
      const hue=olive.clone().lerp(bronze,Math.min(1,(maturity*.8+t*.53)**2*t))
      const half=width*(1-.98*t**3),r=roll*sin(t*3.4+2*a)
      const u=half*cos(r),v=half*sin(r)
      const n=xyz.length/3
      for(const side of [-1,1]){
        xyz.push(x+side*(u*sin(az)+v*cos(az)*cos(theta)),
          y-side*v*sin(theta),z+side*(-u*cos(az)+v*sin(az)*cos(theta)))
        const light=(.16+.88*Math.sqrt(t))*fade*(1+side*.09)
        colors.push(hue.r*light,hue.g*light,hue.b*light)
        motion.push(t*t,cos(a)*2.4)
      }
      if(j)indices.push(n-2,n-1,n,n,n-1,n+1)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setAttribute('flex',new T.Float32BufferAttribute(motion,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.78,vertexColors:true})
  material.onBeforeCompile=shader=>{
    shader.uniforms.windTime=wind
    shader.vertexShader='uniform float windTime; attribute vec2 flex;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        float phase=windTime*1.55+p.x*1.7+p.z*.91;
        float offset=flex.x*(.019*sin(phase)+.006*sin(2.9*phase+flex.y));
        transformed+=transpose(mat3(instanceMatrix))*vec3(offset,0.,offset*.38);
      `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        float through=clamp(dot(-normal,directionalLights[0].direction),0.,1.);
        reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.33,.27,.13)*through;
      #endif
    `)
  }
  return [{geometry,material,local:new T.Matrix4()}]
}

export function borderStock(type,seed,month,wind){
  if(type==='Mamaku')return mamaku(seed)
  if(type==='Carex testacea')return sedge(seed,wind)
  const m=plant(type,seed,7,month)
  if(type==='Bougainvillea'){
    // Retain the bracts but lower the electric magenta in the backlight.
    const c=m.geometry.attributes.color
    for(let i=0;i<c.count;i++)if(c.getX(i)>2*c.getY(i)){
      c.setXYZ(i,c.getX(i)*.7,c.getY(i)+.018,c.getZ(i)*.47)
    }
  }
  m.updateMatrix()
  return [{geometry:m.geometry,material:m.material,local:m.matrix}]
}
