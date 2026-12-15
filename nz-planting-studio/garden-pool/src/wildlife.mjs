import * as T from 'three'
import {sprigs,hebeSpire} from './sprigs.mjs'
import {circuit,duration,plumage} from './circuit.mjs'
const V=(...p)=>new T.Vector3(...p)
const disposeTree=root=>root.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})

// Split on shared edges before forming a cambered membrane. Each vertex
// stays on the millimetre plan of its own wing so markings track the veins.
function membrane(outline,fore){
  const original=new T.ShapeGeometry(outline,17)
  const attr=original.getAttribute('position')
  const points=Array.from({length:attr.count},(_,i)=>new T.Vector3().fromBufferAttribute(attr,i))
  const shared=new Map(),triangles=[]
  function middle(a,b){
    const key=Math.min(a,b)*65536+Math.max(a,b)
    if(!shared.has(key)){
      const m=points[a].clone().lerp(points[b],.5)
      shared.set(key,points.length)
      points.push(m)
    }
    return shared.get(key)
  }
  function divide(a,b,c){
    const ab=points[a].distanceToSquared(points[b])
    const bc=points[b].distanceToSquared(points[c])
    const ca=points[c].distanceToSquared(points[a])
    const longest=Math.max(ab,bc,ca)
    if(longest<=1.96){triangles.push(a,b,c);return}
    if(longest===bc)[a,b,c]=[b,c,a]
    else if(longest===ca)[a,b,c]=[c,a,b]
    const k=middle(a,b)
    divide(a,k,c);divide(k,b,c)
  }
  const ix=original.index.array
  for(let i=0;i<ix.length;i+=3)divide(ix[i],ix[i+1],ix[i+2])
  original.dispose()
  const coord=[]
  for(const v of points){
    const a=Math.atan2(v.y,v.x),r=v.length(),t=Math.min(1,r/(fore?30:23))
    const fold=Math.sin(a*17+.25*Math.sin(.58*r))
    const bow=1.44*Math.sin(t*Math.PI)-.94*t*t+.15*fold*fold*t
    const scallop=(fore?.23:.43)*Math.sin(a*28+.7)*t**4
    coord.push(v.x+scallop*Math.cos(a),v.y+scallop*Math.sin(a),-bow)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(coord,3))
  g.setIndex(triangles);g.computeVertexNormals()
  return g
}

// Kahukura. Two separately articulated pairs of wings, red bars,
// cream spots and eyespots following the wing's own surface.
function admiral(){
  const group=new T.Group(),root=new T.Group(),wings=[],point=V()
  group.add(root,hebeSpire())
  const body=new T.MeshStandardMaterial({color:0x302124,roughness:.75})
  const torso=new T.Mesh(new T.SphereGeometry(1,16,12),body)
  torso.scale.set(.0017,.0019,.010)
  root.add(torso)
  for(const side of [-1,1]){
    const feeler=new T.CatmullRomCurve3([V(0,.001,.008),V(side*.003,.003,.013),V(side*.006,.004,.016)])
    root.add(new T.Mesh(new T.TubeGeometry(feeler,9,.00019,4),body))
    const club=new T.Mesh(new T.SphereGeometry(.00042,7,5),body)
    club.position.copy(feeler.getPoint(1));root.add(club)
    const eye=new T.Mesh(new T.SphereGeometry(.00091,9,7),body)
    eye.position.set(side*.0011,.0001,.0089);root.add(eye)
    for(let k=-1;k<=1;k++){
      const z=.002+.003*k
      const leg=new T.CatmullRomCurve3([V(0,0,z),V(side*.0024,.0009,z),V(side*.0036,-.001,z+.001*k),V(side*.0042,-.0041,z+.0017*k)])
      root.add(new T.Mesh(new T.TubeGeometry(leg,8,.000155,4),body))
    }
    for(const fore of [true,false]){
      const outline=new T.Shape()
      outline.moveTo(0,0)
      if(fore){
        outline.bezierCurveTo(6,9,20,20,28,16)
        outline.bezierCurveTo(26,10,29,8,24,2)
        outline.bezierCurveTo(18,0,11,-3,0,0)
      }else{
        outline.bezierCurveTo(10,6,22,4,22,-4)
        outline.bezierCurveTo(20,-15,10,-16,5,-13)
        outline.quadraticCurveTo(-1,-12,0,0)
      }
      const g=membrane(outline,fore)
      const film=new T.MeshStandardMaterial({roughness:.59,color:0x343036,side:T.DoubleSide})
      film.customProgramCacheKey=()=>fore?'kahukura-f':'kahukura-h'
      film.onBeforeCompile=sh=>{
        sh.vertexShader='varying vec2 wing;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wing=position.xy;')
        sh.fragmentShader='varying vec2 wing;\n'+sh.fragmentShader.replace('#include <color_fragment>',[
          '#include <color_fragment>',
          'float a=atan(wing.y,wing.x);vec2 p=wing; vec3 shade=vec3(.026,.015,.013); float r=length(wing);',
          fore?'float t=p.x-.72*p.y;float band=1.-smoothstep(3.2,3.5,abs(t-11.-1.1*cos(.5*p.y)));':
            'float band=smoothstep(8.,10.,r)*(1.-smoothstep(16.,18.,r));',
          'shade=mix(shade,vec3(.69,.052,.012),band);',
          fore?'float dots=min(length(p-vec2(22.,13.))-2.,min(length(p-vec2(25.,10.))-.91,length(p-vec2(24.,7.))-.75));shade=mix(shade,vec3(1.,.89,.74),1.-smoothstep(0.,.4,dots));':
            'float dotA=abs(fract(a*2.53)-.5); float dots=length(vec2((r-13.)*.82,dotA*9.)); shade=mix(shade,mix(vec3(.11,.23,.27),vec3(.016,.012,.013),smoothstep(.41,.7,dots)),1.-smoothstep(1.22,1.53,dots));',
          'float fold=abs(sin(17.*a+.25*sin(.58*r)));',
          'float grains=fract(sin(dot(floor(p*14.),vec2(91.2,12.)))*385.);',
          'float edge=smoothstep(2.1,4.,r);',
          'float ink=1.-smoothstep(.026,.132,fold);',
          'float traces=1.-smoothstep(.011,.064,abs(sin(42.*a+sin(r*.5))));',
          'shade=mix(shade,vec3(.015,.009,.007),edge*(.76*ink+.24*traces));',
          'shade*=mix(.39,1.,smoothstep(.4,11.,r));',
          'shade+=vec3(.031,.021,.014)*pow(max(0.,1.-fold),5.);',
          'diffuseColor.rgb=shade*(.76+.42*grains+.056*cos(78.*r+sin(a*6.)));'
        ].join('\n'))
      }
      const wing=new T.Mesh(g,film),pivot=new T.Group()
      wing.position.set(0,fore?.0004:0,fore?.003:-.001)
      wing.scale.set(side*.001,.001,.001)
      wing.rotation.x=Math.PI/2
      pivot.add(wing);root.add(pivot);wings.push({pivot,fore,side})
    }
  }
  function update(t,dt,still){
    if(still)return
    // The first few seconds are spent feeding. Then leave and land on
    // the same hebe, keeping the lens trained on the moving body.
    const leg=Math.max(0,Math.min(1,((t-begin)%11.8-3.7)/6.9))
    const phi=Math.PI*2*leg
    const lift=Math.sin(Math.PI*leg)**1.6
    root.position.set(.184*lift*Math.sin(phi),.003+lift*(.149+.013*Math.sin(phi*6)),.092*lift*Math.sin(phi*2))
    root.rotation.set(.17*lift*Math.cos(phi*2),.35+lift*Math.sin(phi*2)*1.2,.42*lift*Math.sin(phi))
    const pulse=lift>.025?.63+.69*Math.sin(41*t):.48-.22*Math.cos(2.9*(t-begin))
    for(const {pivot,fore,side} of wings)pivot.rotation.z=side*(pulse+(!fore?.092:0))
    root.getWorldPosition(point)
  }
  let begin=0,first=true
  function place(p){
    group.position.set(p.x,1.06,p.z)
    if(first){update(0,0,false);first=false}
    root.getWorldPosition(point)
  }
  return {root:group,update:(t,dt,still)=>{
    if(begin===0&&t>0)begin=t
    update(t,dt,still)
  },place,point,dispose:()=>disposeTree(group)}
}

const native={Tūī:['TUI',.30,1.79],Pīwakawaka:['PIWAKAWAKA',.16,1.26],Kererū:['KERERU',.50,2.1]}
function perch(h,r,type){
  // One tapered fork, sprigs and curled leaves in a single draw. The
  // underside of the bird's toes is at h. Keep the last fork tangent there.
  const vertices=[],colors=[],faces=[]
  const vertex=(p,c,k)=>{vertices.push(p.x,p.y,p.z);colors.push(c.r*k,c.g*k,c.b*k)}
  function strip(rows,cols){
    const offset=vertices.length/3-(rows+1)*(cols+1)
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const k=offset+i*(cols+1)+j
      faces.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1)
    }
  }
  function twig(points,steps,width=11){
    const path=new T.CatmullRomCurve3(points.map(row=>V(...row)),false,'catmullrom',.33)
    let normal=V(.044,.019,1)
    const bark=new T.Color(0x654936),lichen=new T.Color(0x99855f)
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=path.getPoint(t),d=path.getTangent(t),u=t*(points.length-1)
      const idx=Math.min(Math.floor(u),points.length-2)
      const rad=T.MathUtils.lerp(points[idx][3],points[idx+1][3],u-idx)
      const bin=V().crossVectors(d,normal).normalize()
      normal=V().crossVectors(bin,d)
      for(let j=0;j<=width;j++){
        const a=j*Math.PI*2/width
        const bump=Math.sin(a*4+t*15)*.031+.028*Math.sin(a*6+t*3)+Math.sin(a*3-t*61)*.026
        const dir=normal.clone().multiplyScalar(Math.cos(a)).addScaledVector(bin,Math.sin(a))
        vertex(p.clone().addScaledVector(dir,rad*(1+bump)),Math.sin(24*t+Math.cos(5*a)*2)>.86?lichen:bark,.86+bump*4+.14*Math.cos(a*5-t*6))
      }
    }
    strip(steps,width)
  }
  function leaves(p,rotation,s=1){
    for(let j=0;j<9;j++){
      const a=j*2.39996+rotation,L=(.046+.016*Math.sin(a*11))*s
      const d=V(Math.cos(a),.27+.51*Math.cos(a*4),Math.sin(a)).normalize()
      const tangent=V(-Math.sin(a),.24*Math.cos(9*a),Math.cos(a))
      const pigment=new T.Color(j%3===0?0x5c7539:j%3===1?0x304d38:0x87914a)
      for(let i=0;i<=6;i++){
        const t=i/6,r=L*(.005+.21*Math.sin(Math.PI*(t*.88+t*t*.12)))
        const q=p.clone().addScaledVector(d,t*L)
        q.y+=.24*L*(Math.sin(t*2)-1.3*t)-.002*j
        for(const side of [-1,0,1]){
          const pt=q.clone().addScaledVector(tangent,side*r)
          pt.y+=Math.abs(side)*r*.27
          vertex(pt,pigment,(.59+t*.46)*(side===0?1.25:side<0?.93:.79))
        }
      }
      strip(6,2)
    }
  }
  twig([[-.19,-.03,0,.034],[-.25,.36*h,.04,.03],[-.14,h*.70,-.024,.023],
    [-.20,h-.14,.01,.017],[-.149,h-.048,.002,.014],[-.112,h-r,0,r*1.11],
    [-.056,h-r,0,r],[.049,h-r,0,r],[.116,h-r-.002,0,r],[.17,h+.008,-.008,.004],
    [.216,h+.038,-.019,.0015]],96,19)
  leaves(V(.212,h+.034,-.019),.54,.92)
  for(const dir of [-1,1]){
    const end=V(-.16+dir*.31,h*.89,-.12)
    const tip=end.clone().add(V(dir*.04,.086,.03))
    twig([[-.14,h*.7,-.024,.016],[-.14+dir*.19,h*.77,-.106,.012],[...end,.007],[...tip,.002]],22)
    leaves(tip,dir)
    const sprig=end.clone().add(V(dir*.075,.024,.11))
    twig([[...end,.006],[end.x+dir*.031,end.y+.006,end.z+.073,.004],[...sprig,.0015]],11)
    leaves(sprig,dir*1.6)
  }
  sprigs(type,h,{twig,vertex,strip})
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(faces);geo.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:T.DoubleSide})
  return new T.Mesh(geo,mat)
}
function manu(type,module){
  const data=native[type],def=module[data[0]]
  const scale=data[1]/1.75
  const bird=module.createBird({species:{...def,plumage:{density:.56,fuzzLayers:1}}})
  const root=new T.Group(),cradle=new T.Group()
  let height=data[2],branch
  root.add(cradle)
  cradle.scale.setScalar(scale)
  cradle.position.y=height
  cradle.add(bird.root)
  bird.root.traverse(o=>o.castShadow=false)
  bird.update(0)
  const point=V()
  function place(v){
    const top=Math.max(data[2],v.minimum||0)
    if(!branch||Math.abs(top-height)>.02){
      height=top
      if(branch){root.remove(branch);disposeTree(branch)}
      branch=perch(height,def.legs.perchRadius*scale,type)
      branch.castShadow=branch.receiveShadow=true
      root.add(branch)
      cradle.position.y=height
    }
    root.position.set(v.x,0,v.z)
    root.rotation.y=v.x>0?-2.34:2.32
    point.set(v.x,height+data[1]*.201,v.z)
  }
  // Keep the existing feather, eye, toe, breath and perch rig. This garden
  // has a bounded flight route so a bird never vanishes into an "away" pose.
  const hop=bird.layer('hop')
  bird.layer('flee').nextAt=Infinity
  let beat=0,clock=null,path=null,side=1
  bird.onPose=(pose,mind)=>{
    if(type==='Pīwakawaka'&&!path)pose.tailFan=Math.max(pose.tailFan,.57+.26*Math.sin(mind.t*3.87))
    plumage(pose,path)
  }
  bird.update(0)
  function depart(){
    if(clock!==null||hop.busy)return false
    side=root.position.x>0?-1:1
    clock=0
    hop.hold=true
    return true
  }
  return {root,point,place,bird,depart,
    get motion(){return path},
    update(t,dt,still){
      if(still)return
      if(clock!==null){
        clock=Math.min(duration(type),clock+dt)
        path=circuit(type,side,clock)
        cradle.position.set(path.x,height+path.y,path.z)
        cradle.rotation.y=path.yaw
        point.copy(cradle.position)
        point.y+=data[1]*.201
        root.localToWorld(point)
        if(clock===duration(type)){
          cradle.position.set(0,height,0)
          cradle.rotation.y=0
          clock=null
          hop.hold=false
        }
      }else path=null
      for(let remaining=dt;remaining>0;remaining-=.045)bird.update(Math.min(.045,remaining))
      if(!path&&t>beat){bird.sing(1.25);beat=t+12.4}
    },
    dispose(){bird.dispose();disposeTree(branch)}
  }
}
export function wildlife(scene,notify){
  const residents=new Map()
  let current=[],pending
  async function add(type){
    try{
      const module=type==='Kahukura'?null:await (pending??=import('./manu.mjs'))
      const p=current.find(v=>v.type===type)
      if(!p||residents.has(type))return
      const b=module?manu(type,module):admiral()
      b.place(p);scene.add(b.root);residents.set(type,b)
      notify()
    }catch(error){
      pending=null
      console.warn('Visitor unavailable',error)
      notify(type+' model unavailable. Planting and finishes still work.')
    }
  }
  function sync(list=[]){
    current=list
    for(const [type,b] of residents)if(!list.some(p=>p.type===type)){
      scene.remove(b.root);b.dispose();residents.delete(type)
    }
    for(const p of list){
      const b=residents.get(p.type)
      if(!b)add(p.type)
      else b.place(p)
    }
  }
  function focus(type){
    const b=residents.get(type)
    if(!b)return null
    const p=b.point.clone(),len=native[type]?.[1]||.076
    const turn=b.root.rotation.y
    const eye=type==='Kahukura'?V(.039,.107,-.058):V(Math.sin(turn-1.08)*1.77,.33,Math.cos(turn-1.08)*1.77).multiplyScalar(len)
    const zoom=b.motion?.zoom||0
    eye.multiplyScalar(1+zoom*.57)
    eye.y+=len*zoom*.26
    return {point:p,eye:eye.add(p),distance:len,phase:b.motion?.phase||'perched',follow:!!b.motion}
  }
  return {sync,focus,
    fly:type=>residents.get(type)?.depart?.()||false,
    update(t,dt,still){for(const b of residents.values())b.update(t,dt,still)}}
}
