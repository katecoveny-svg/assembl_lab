import {coastalLight,contactShade} from '../../../shared/design/coastal-light.mjs?v=sky2'
import {summerSite,sleepSuite} from './summer-site.mjs?v=linen1'
import {waiheke} from './waiheke.mjs'
import {roomLight} from './daylight-depth.mjs'
import {summerView} from './summer-views.mjs?v=linen1'
import {hearth} from './hearth.mjs?v=tailor2'
import {eased} from './tailoring.mjs?v=linen5'
import {showerState} from '../../../shared/garden/wetness.mjs'
import {summerPool} from './pool-walk.mjs?v=foliage7'
import {coastalKitchen} from './coastal-kitchen.mjs?v=slab1'
import {surfaces} from './coastal-surfaces.mjs'
import {terraceLight,weatheredDeck,groundTerrace,drapes} from './summer-light.mjs?v=daylight13'
import {breeze} from './breeze.mjs?v=tentwind1'
import {drawBoards} from './decking.mjs'
import {coastal} from './model.mjs?v=fold2'
import {coastalFront} from './coastal.mjs?v=linen1'
import {summerTerrace,summerFits,louvreAngle,lidAngle} from './summer.mjs?v=terrace12'
import {kawakawa} from '../../../shared/garden/understory.mjs?v=canopy4'
import {treeFerns} from '../../../shared/garden/fern.mjs?v=canopy4'
import {interior} from './interior.mjs?v=forest10'
import {drawTent} from './tent.mjs?v=light13'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {summerWoodland,underTrees} from './summer-wood.mjs?v=plates2'
import {woodland} from '../../../shared/garden/woodland.mjs?v=plates2'
import * as T from 'three'
import {plant} from '../../../shared/garden/plants.mjs'
import {glazing,reflectionProgram} from '../../../shared/garden/surface.mjs'
import {finishes as references,frontPane,coatedRoof} from '../../../shared/design/nz-finishes.mjs'
import {geometry,tent} from './model.mjs?v=fold2'

// The existing grain texture runs along U with two repeats per unit.
// Retain the same UV scale when clients resize their house. Offset each cut
// deterministically to prevent identical timbers side by side.
function layBoard(mesh,material,x,y,z,w,h,d){
  const {position:p,normal:n,uv}=mesh.geometry.attributes
  const along=h>=w&&h>=d?1:w>=d?0:2
  const u=(along+1)%3,v=(along+2)%3
  const seed=x*17.29+y*31.87+z*23.67
  const start=.5*Math.sin(seed),offset=.5*Math.cos(seed*3.71)
  const tone=.975+.052*Math.sin(seed*5.3)+.035*Math.cos(seed*1.39)
  const tint=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
    const j=3*i
    const end=Math.abs(n.array[j+along])>.5
    const across=Math.abs(n.array[j+u])>.5?v:u
    const long=end?p.array[j+v]:p.array[j+along]
    uv.setXY(i,long/(end?.95:4.8)+start,p.array[j+across]/.86+offset)
    const level=tone*(end?.78:1)
    tint[j]=level;tint[j+1]=level;tint[j+2]=level*(1+.025*Math.sin(seed))
  }
  mesh.geometry.setAttribute('color',new T.BufferAttribute(tint,3))
  mesh.material=material
}

// Bake the cuts in each elevation together, after assigning the grain,
// UV offsets and end tint to individual boards. Keep each side separately
// cullable and never combine pieces that can be configured independently.
function elevation(root,start,name,varyVeneer=false){
  const cuts=root.children.slice(start)
  if(cuts.length<2||cuts.some(o=>!o.isMesh||o.material!==cuts[0].material))return
  const parts=cuts.map((o,i)=>{
    o.updateMatrix()
    const g=new T.BufferGeometry().copy(o.geometry).applyMatrix4(o.matrix)
    if(varyVeneer){
      const uv=g.attributes.uv
      // Identical grain coordinates on neighbouring strips produce
      // continuous stripes across the entire pavilion ceiling.
      const u=.7141*i%1,v=.4136*i%1
      for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)+u,uv.getY(j)+v)
    }
    return g
  })
  const sheet=mergeGeometries(parts)
  for(const g of parts)g.dispose()
  if(!sheet)return
  const face=new T.Mesh(sheet,cuts[0].material)
  face.castShadow=cuts[0].castShadow
  face.receiveShadow=cuts[0].receiveShadow
  face.name=name
  for(const o of cuts){root.remove(o);o.geometry.dispose()}
  root.add(face)
}

// A single instance buffer used to submit the whole woodland even from
// inside a room. Reuse the same geometry and material in small stands so
// the eye and shadow cameras can cull their own off-screen plots.
function partitionGrove(root,start){
  const matrix=new T.Matrix4(),tint=new T.Color()
  for(const bed of root.children.slice(start)){
    if(!bed.isInstancedMesh||bed.count<12||bed.morphTexture||bed.material.userData.anchored)continue
    const plots=new Map()
    for(let i=0;i<bed.count;i++){
      bed.getMatrixAt(i,matrix)
      const x=Math.floor(matrix.elements[12]/6),z=Math.floor(matrix.elements[14]/6)
      const key=x+','+z
      if(!plots.has(key))plots.set(key,[])
      plots.get(key).push(i)
    }
    if(plots.size===1)continue
    for(const ids of plots.values()){
      const plot=new T.InstancedMesh(bed.geometry,bed.material,ids.length)
      plot.position.copy(bed.position)
      plot.quaternion.copy(bed.quaternion)
      plot.scale.copy(bed.scale)
      plot.castShadow=bed.castShadow
      plot.receiveShadow=bed.receiveShadow
      plot.renderOrder=bed.renderOrder
      plot.layers.mask=bed.layers.mask
      for(let j=0;j<ids.length;j++){
        bed.getMatrixAt(ids[j],matrix)
        plot.setMatrixAt(j,matrix)
        if(bed.instanceColor){
          bed.getColorAt(ids[j],tint)
          plot.setColorAt(j,tint)
        }
      }
      plot.computeBoundingSphere()
      plot.boundingSphere.radius+=.38 // include the maximum lateral gust
      root.add(plot)
    }
    bed.removeFromParent()
    bed.dispose()
  }
}

// The front glass samples a reflected viewport with the horizontal
// coordinate reversed. Clip only fragments outside that triangle's bounds.
// Keep the native sample density and a margin for the filter footprint.
function paneBounds(pane){
  const p=pane.geometry.attributes.position,v=new T.Vector3()
  const target=pane.getRenderTarget()
  return camera=>{
    const {width:w,height:h}=target
    let left=1,right=0,bottom=1,top=0
    target.scissorTest=false
    if(camera.view?.enabled||!camera.isPerspectiveCamera)return
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(pane.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
      if(v.z>=-camera.near)return
      v.applyMatrix4(camera.projectionMatrix)
      left=Math.min(left,.5-.5*v.x)
      right=Math.max(right,.5-.5*v.x)
      bottom=Math.min(bottom,.5+.5*v.y)
      top=Math.max(top,.5+.5*v.y)
    }
    const x=Math.max(0,Math.floor(left*w)-6),y=Math.max(0,Math.floor(bottom*h)-6)
    const dx=Math.min(w,Math.ceil(right*w)+6)-x,dy=Math.min(h,Math.ceil(top*h)+6)-y
    if(dx<1||dy<1)return
    target.scissor.set(x,y,dx,dy)
    target.scissorTest=true
  }
}

// Only the Tent House opts into idle interior updates. Test the actual
// gable against the viewing frustum in pane-local coordinates. Its three
// corners can all be offscreen even when the window fills the view.
function tentWindow(engine,pane,camera,animate){
  const frustum=new engine.Frustum(),matrix=new engine.Matrix4(),corner=new engine.Vector3()
  let reflected=-Infinity
  function visible(){
    if(!pane)return true // open section
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(pane.matrixWorld)
    frustum.setFromProjectionMatrix(matrix)
    const p=pane.geometry.attributes.position
    for(const plane of frustum.planes){
      let inside=false
      for(let i=0;i<p.count;i++)if(plane.distanceToPoint(corner.fromBufferAttribute(p,i))>=0){
        inside=true
        break
      }
      if(!inside)return false
    }
    return true
  }
  function tick(time,dirty){
    animate(time,dirty)
    // The interior sees real leaves through the pane. From the deck,
    // also freshen their reflection without re-rendering it every frame.
    if(!pane||camera.position.z<=pane.position.z)return
    if(dirty)reflected=time
    else if(time>0&&(time-reflected>=.18||time<reflected)&&visible()){
      pane.userData.refresh=true
      reflected=time
    }
  }
  tick.throughWindow=visible
  return tick
}

export const views=['Exterior','Living','Kitchen','Inside','Outlook','Grove','Profile','Plan']
export function createHouse({previewPlanting}={}){
  const weatherState=showerState()
  const vegetation=new Map()
  // The studio disposes transient objects before every edit. Keep just one
  // placement set across light and material changes and free it on resize.
  let grove,terraceMotion,activeView
  function planting(root,s,build){
    const key=[s.type,s.summer,s.width,s.length,s.deck,s.height].join('/')
    if(grove?.key===key){
      for(const node of grove.nodes)root.add(node)
      return
    }
    if(grove){
      const materials=new Set(),geometries=new Set()
      for(const node of grove.nodes){
        if(node.isInstancedMesh)node.dispose()
        materials.add(node.material)
        geometries.add(node.geometry)
      }
      for(const m of materials)m.dispose()
      for(const g of geometries)g.dispose()
    }
    const start=root.children.length
    const classify=previewPlanting?previewPlanting(s,root):build()
    if(!previewPlanting&&!(coastal(s)&&s.summer))partitionGrove(root,start)
    const nodes=root.children.slice(start)
    // Alpha-tested leaves behind a solid lining or the hillside cannot
    // contribute. Write the building depth before shading their cutouts.
    if(tent(s)&&!previewPlanting)for(const node of nodes){
      if(node.isInstancedMesh&&node.material.alphaTest>0&&node.renderOrder===0)node.renderOrder=2
      // Plots on the far bank cannot shadow the room or the approach.
      if(node.isInstancedMesh&&node.castShadow&&node.boundingSphere){
        const {center:v,radius:r}=node.boundingSphere
        if(v.x-r>7.4||v.z+r < -s.length-2||v.z-r>s.deck+9)node.castShadow=false
      }
    }
    for(const node of nodes)node.userData.retain=true
    grove={key,nodes,classify,sway:breeze(nodes,tent(s))}

  }
  return function draw(s,kit){
    const result=build(s,kit)
    const mirrors=kit.root.children.filter(o=>o.isReflector)
    for(const mirror of mirrors){
      const reflect=mirror.onBeforeRender
      const crop=mirror.userData.tentPane?paneBounds(mirror):null
      mirror.userData.refresh=true
      mirror.onBeforeRender=function(renderer,scene,camera){
        if(camera!==kit.camera||!mirror.userData.refresh)return
        mirror.userData.refresh=false
        crop?.(camera)
        reflect.call(this,renderer,scene,camera)
      }
    }
    grove.sway(0,s.wind)
    if(tent(s)&&!previewPlanting)tentPrograms(kit.root)
    const terrace=result.terrace
    let tilt
    if(terrace){
      let from=terraceMotion?.shown??terrace.targets
      let to=terrace.targets,started=performance.now()/1000
      const state=terraceMotion={shown:from}
      terrace.set(from)
      // A hinge change reuses the installed roof, kitchen and planting.
      // Lighting, fabric, site or dimension changes still rebuild the house.
      result.retarget=(previous,next)=>{
        const keys=Object.keys(next)
        if(keys.length!==Object.keys(previous).length||
           keys.some(k=>k!=='louvres'&&k!=='grillLid'&&(!Object.hasOwn(previous,k)||previous[k]!==next[k])))return false
        from=state.shown
        to=[lidAngle(next.grillLid),louvreAngle(next.louvres)]
        started=performance.now()/1000
        return true
      }
      tilt=time=>{
        const u=time?Math.max(0,Math.min(1,(time-started)/.55)):1
        const eased=1-(1-u)**3
        const next=from.map((v,i)=>v+(to[i]-v)*eased)
        if(next.every((v,i)=>Math.abs(v-state.shown[i])<1e-5))return false
        terrace.set(next)
        state.shown=next
        return true
      }
    }else terraceMotion=null
    if(result.weather||s.wind!=='Still'||tilt||grove.classify||result.fire)result.animate=(time,dirty)=>{
      result.fire?.(time)
      result.weather?.(time)
      if(dirty&&grove.classify){
        grove.classify(kit.camera)
      }
      if(s.wind!=='Still')grove.sway(time,result.weather&&s.weather==='Shower'?'Gusts':s.wind)
      const moved=tilt?.(time)
      if(moved)kit.renderer.shadowMap.needsUpdate=true
      for(const mirror of mirrors)if(dirty||moved)mirror.userData.refresh=true
    }
    else for(const mirror of mirrors){
      const refresh=mirror.onBeforeRender
      mirror.onBeforeRender=function(...args){mirror.userData.refresh=true;refresh.apply(this,args)}
    }
    if(tent(s)&&!previewPlanting&&s.wind!=='Still'&&result.animate){
      result.animate=tentWindow(T,mirrors.find(m=>m.userData.tentPane),kit.camera,result.animate)
    }
    return result
  }
  function build(s,{invalidate,renderer,scene,root,add,finish,box:plainBox,rod,sun,sky,ambient}){
    // Grain coordinates follow the cut length, including upright fins and horizontal
    // soffit strips. Do not alter the scanned veneer UVs or the appliance models.
    const timberCuts=new Map()
    function box(x,y,z,w,h,d,m){
      const board=plainBox(x,y,z,w,h,d,m)
      const finish=timberCuts.get(m)
      if(finish)layBoard(board,finish,x,y,z,w,h,d)
      return board
    }
    const {width:w,height:h,length:d,deck,lights}=s
    const g=geometry(s),a=tent(s),half=w/2
    const summer=coastal(s)&&s.summer
    const day=s.time==='Daylight',evening=s.time==='Golden hour'
    renderer.toneMapping=T.NeutralToneMapping
    scene.fog.density=.012
    sun.intensity=day?3.7:evening?2.4:.08
    sun.position.set(day?-5:7,day?9:3,8)
    sun.color.set(day?0xfff5eb:0xffc188)
    ambient.intensity=day?1.28:evening?.78:.36
    if(summer&&evening){
      sun.position.set(-7.1,5.65,8.6)
      sun.color.set(0xffd4a1)
      sun.intensity=2.84
      ambient.intensity=.91
    }
    scene.fog.color.set(day?0xb8dded:evening?0xf1c4ab:0x394a66)
    const twilight=a&&!day&&!evening
    // Tent House daylight reads as late afternoon on Waiheke: a lower, warmer
    // sun, calmer exposure so whites hold detail, finer and softer shadows.
    const afternoon=a&&day
    renderer.toneMappingExposure=afternoon?.84:1
    scene.environmentIntensity=afternoon?.3:.38
    const shadowSize=afternoon&&(!renderer.capabilities||renderer.capabilities.maxTextureSize>=4096)&&innerWidth>900?4096:2048
    if(sun.shadow.mapSize.x!==shadowSize){
      sun.shadow.mapSize.set(shadowSize,shadowSize)
      sun.shadow.map?.dispose()
      sun.shadow.map=null
    }
    sun.shadow.radius=afternoon?2.4:1.65
    if(a){
      scene.fog.density=twilight?.012:.009
      if(afternoon){
        sun.position.set(-7.1,8.92,5.98)
        sun.color.set(0xffefdb)
        sun.intensity=3.12
        ambient.intensity=1.06
        scene.fog.color.set(0xe8dcc4)
        scene.fog.density=.0043
      }
      if(twilight){
        scene.fog.color.set(0x46566b)
        sun.position.set(-8,6,4)
        sun.color.set(0x9abefc)
        sun.intensity=1.15
        ambient.intensity=.48
      }
    }
    // All sky lobes follow the actual shadow-casting light. Keep the same
    // colour-space hook for the live passing-shower and reflection passes.
    sky.material.uniforms.houseSun={value:sun.position}
    sky.material.onBeforeCompile=shader=>{
      shader.uniforms.houseSun=sky.material.uniforms.houseSun
      const prefix=shader.fragmentShader.split('void main()')[0]
      shader.fragmentShader=prefix+`
      uniform vec3 houseSun;
      void main(){
        vec3 n=normalize(dir);
        vec3 sunAxis=normalize(houseSun);
        float high=smoothstep(-.08,.69,n.y);
        float alignment=clamp(dot(n,sunAxis),0.,1.);
        float rim=exp(-10.*abs(n.y-.022));
        vec3 low=${day?'vec3(.804,.837,.822)':evening?'vec3(.882,.607,.424)':'vec3(.232,.179,.211)'};
        vec3 zenith=${day?(a?'vec3(.46,.6,.71)':'vec3(.088,.283,.51)'):evening?'vec3(.102,.216,.339)':'vec3(.007,.024,.064)'};
        vec3 sunlight=${day?'vec3(1.,.912,.773)':evening?'vec3(1.,.641,.355)':'vec3(.29,.123,.095)'};
        vec3 sky=mix(low,zenith,pow(high,.63));
        vec2 plane=n.xz*1.48/(max(.009,n.y)+.088);
        vec2 p=plane+vec2(.18,-.08)*cloudLayer(plane*2.4);
        float cover=vapour(p);
        float softness=.066+.04*(1.-high);
        float cloud=smoothstep(.502-softness,.575+softness,cover)*smoothstep(.013,.156,n.y);
        float stepsAway=vapour(p+sunAxis.xz*.11);
        float scatter=clamp(.55+3.1*(cover-stepsAway),0.,1.);
        vec3 shadow=mix(low,zenith,.38)*(.88-.34*smoothstep(.57,.84,cover));
        vec3 cloudLight=mix(shadow,sunlight,scatter*(.61+.37*alignment));
        float edge=4.*cloud*(1.-cloud);
        sky=mix(sky,cloudLight,cloud);
        sky+=sunlight*(rim*(.068+.21*alignment)+pow(alignment,8.)*.12);
        sky+=sunlight*pow(alignment,72.)*(.27+.32*edge-.19*cloud);
        ${day||evening?`
        float disc=smoothstep(.99994,.99999,alignment);
        sky+=sunlight*(disc*2.4+pow(alignment,850.)*.74)*(1.-.96*cloud);`:''}
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
    }
    sky.material.customProgramCacheKey=()=>s.time+(summer?':summer':a?':tent':'')
    sky.material.needsUpdate=true
    // A distant ridge and a nearer, broken treeline continue beyond
    // the visible planting when looking back out through the front glass.
    if(summer&&!previewPlanting)summerSite(add)
    // The guest house is enclosed by actual planted canopy on every side.
    if(!a&&(!summer||previewPlanting))for(let j=0;j<2;j++){
      const ridge=new T.PlaneGeometry(109,1,280,1)
      const pos=ridge.attributes.position
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i)
        const y=3.34+j*2+1.37*Math.sin(x*.167+2*j)+.6*Math.sin(x*.42+j)+.14*Math.sin(x*3.7)
        pos.setY(i,pos.getY(i)<0?-2:y)
      }
      ridge.computeVertexNormals()
      add(ridge,finish(j?'#768f94':'#496853'),0,0,31+j*11).rotation.y=Math.PI
    }
    const shell=finish({'Silvered timber':'#b8b7ac','Charred timber':'#30383b','Cedar':'#bd946b'}[s.cladding],true)
    // Coated aluminium and steel have a dielectric finish. Eliminate the old
    // 12 mm generic noise relief which was breaking up narrow window highlights.
    const roof=new T.MeshStandardMaterial({color:s.roof==='FlaxPod'?0x2f3537:0xbfc7c6,roughness:.39,metalness:.08})
    if(s.roof==='FlaxPod')coatedRoof(roof)
    const frame=new T.MeshStandardMaterial({color:s.frame==='Graphite'?0x283135:0xd9d8cf,roughness:.32,metalness:.06})
    const white=finish('#f9f7ef')
    const oak=finish(s.timber==='Oak'?'#d1b48f':'#885d45',true)
    for(const wood of [shell,oak]){
      wood.bumpScale=.00045
      wood.map.repeat.set(2,2)
      wood.map.anisotropy=4
      const cut=wood.clone()
      cut.vertexColors=true
      cut.roughness=wood===shell?.71:.49
      cut.bumpScale=wood===shell?.00038:.00014
      timberCuts.set(wood,cut)
    }
    const room=interior(s,{invalidate,add,box,rod,finish,oak})
    const {fabric,stone}=room
    const charcoal=finish('#22262a'),brass=finish('#c1a370')
    function slab(x,y,z,b,l,m){box(x,y,z,b,.12,l,m)}
    function round(x,y,z,b,t,l,m){
      const geo=new T.BoxGeometry(b,t,l,18,10,16),p=geo.attributes.position
      const r=Math.min(.082,b*.35,t*.35,l*.35)
      const edge=new T.Vector3(b/2-r,t/2-r,l/2-r),low=edge.clone().negate()
      for(let i=0;i<p.count;i++){
        const v=new T.Vector3().fromBufferAttribute(p,i)
        const q=v.clone().clamp(low,edge)
        v.sub(q).setLength(r).add(q)
        p.setXYZ(i,v.x,v.y,v.z)
      }
      geo.computeVertexNormals()
      return add(geo,m,x,y,z)
    }
    scene.environmentIntensity=summer?(day?.72:evening?.57:.24):day?.39:evening?.21:twilight?.155:.06
    terraceLight(s,summer,{renderer,scene,sky,sun,ambient,invalidate})
    coastalLight(sun,ambient,day?'day':evening?'low':'dusk','timber')
    if(!a&&!coastal(s)){
      const lit=!day&&!evening&&s.outdoor!=='Off'
      const bronze=finish('#413831'),brass=finish('#ae8051')
      const lamp=new T.MeshBasicMaterial({color:lit?0xffdfaa:0x918370})
      for(const side of [-1,1]){
        const x=w*.32*side,z=deck+.77
        add(new T.CylinderGeometry(.052,.063,.31,16),bronze,x,.285,z)
        add(new T.CylinderGeometry(.048,.048,.071,16),lamp,x,.475,z)
        add(new T.CylinderGeometry(.074,.074,.022,20),brass,x,.521,z)
        if(lit)root.add(new T.PointLight(0xffae57,1.38,2.94,1.8).translateX(x).translateY(.53).translateZ(z))
      }
      for(let j=0;j<3;j++)box(0,-.105-.105*j,deck+.322+.32*j,w*.56,.018,.014,lamp)
    }
    if(afternoon){
      // Soft maritime daylight. The canopy intercepts direct light, while
      // much of the white interior is lit from the open end of the wedge.
      sun.shadow.radius=4.2
      ambient.groundColor.set(0xc9ba9e)
      scene.environmentIntensity=1.08
    }
    if(a)return drawTent(s,{root,add,rod,box,finish,slab,frame,white,stone,shell,oak,fabric,g,room,planting,previewPlanting,invalidate})
    // The glazing and perimeter are measured on centre lines.
    const coast=coastal(s)
    const pavilion=s.type==='Waiheke Pavilion'&&!previewPlanting
    const finishes=coast||pavilion?surfaces(s,invalidate):null
    const studio=pavilion?waiheke(s,{root,room,add,box,rod,finish,finishes,sun,ambient,scene,invalidate}):null
    // Low raking light reaches the interior through the real front glazing.
    // Restore the normal exterior light on view change; the summer study
    // keeps its own camera and sun calibration.
    function aimSun(label){
      activeView=label
      if(!coast||summer||!day)return
      const inside=label==='Kitchen'||label==='Living'||label==='Inside'
      sun.position.set(inside?label==='Inside'?-2.1:4.3:-5,inside?2.06:9,8)
      sun.intensity=inside?2.24:3.7
      renderer.shadowMap.needsUpdate=true
    }
    aimSun(activeView)
    room.floor(w,d,studio?.floor??finishes)
    const boards=Math.ceil(deck/.135)
    const decking=summer&&s.board==='Concept'?weatheredDeck(s,{add,box,finish}):drawBoards(s,g.deckWidth,{add,box,finish})
    if(!decking)for(let j=0;j<boards;j++)slab(0,-.066,(j+.5)*deck/boards,g.deckWidth,deck/boards-.004,
      finish(['#c1b9a8','#d5cabc','#c9c1b3','#cdc6b9'][j%4],true))
    for(let j=0;j<3;j++)slab(0,-.12-j*.105,deck+.16+.32*j,w*.57,.32,shell)
    const glass=frontPane(glazing,reflectionProgram,summer?w*.39:coast?w*.52:w,h)
    if(coast)glass.position.x=w*(summer?.305:.24)
    glass.position.z=.008

    const plinth=finish('#444745')
    box(0,-.231,(deck-d)/2,w-.16,.224,d+deck-.1,plinth)
    // Long planters at the entrance frame the approach and separate the steps.
    for(const sign of [-1,1]){
      const b=g.deckWidth*.192
      const x=sign*(g.deckWidth*.5-b*.5)
      box(x,-.18,deck+.51,b,.58,1,finish('#adada7'))
      box(x,.121,deck+.51,b-.09,.02,.9,finish('#48473a'))
      for(let k=0;k<6;k++){
        if(coast)continue
        const type=k%2?'Marlborough rock daisy':k===2?'Harakeke':'Carex testacea'
        if(!vegetation.has(type))vegetation.set(type,plant(type,8,7,12))
        const m=vegetation.get(type).clone()
        m.userData.retain=true
        m.rotation.y=k*1.91
        m.scale.multiplyScalar(k===2?.58:.84)
        m.position.set(x+b*(k/6-.41),.122,deck+.53+.21*Math.sin(8*k))
        root.add(m)
      }
    }
    {
      const [face,projection]=references.timber.batten.map(mm=>mm/1000)
      const [depth,thickness]=references.timber.fin.map(mm=>mm/1000)
      const strips=Math.max(1,Math.round(d/.108))
      box(0,h/2,-d,w,h,.12,shell)
      for(const side of [-1,1]){
        box(side*half,h/2,-d/2,.125,h,d,shell)
        // Centre each cut on its bay and keep the full section at both ends.
        const start=root.children.length
        for(let i=0;i<strips;i++)box(side*(half+.0625+projection/2),h/2,-(i+.5)*d/strips,projection,h,face,shell)
        elevation(root,start,'Screening · '+(side>0?'east':'west'))
      }
      if(!s.cut){
        box(0,h+.115,-d/2,g.span,.23,g.run,roof)
        slab(0,h-.06,-d/2,g.span-.05,g.run-.05,studio?.soffit??oak)
        const ribs=root.children.length
        for(let i=0;i<g.span/.38;i++)box(i*.38-g.span/2,h+.238,-d/2,.024,.032,g.run,roof)
        elevation(root,ribs,'Standing seams')
        const ceiling=root.children.length
        if(studio)studio.battens(g)
        else for(let i=0;i<g.span/.16;i++)box(i*.16-g.span/2,h-.13,-d/2,.034,.055,g.run,oak)
        elevation(root,ceiling,'Soffit battens',!!studio)
      }
      const fins=root.children.length
      for(let i=0;i<13;i++)box(half-1.54+i*.125,h/2,.2,thickness,h,depth,shell).rotation.y=.32
      elevation(root,fins,'Entrance fins')
    }
    if(!coast&&deck>=2.35){
      contactShade(T,root,[[0,-.006,deck*.56,.19,.19,.14],...[-1.02,1.02].flatMap(x=>[-1,1].flatMap(a=>[-1,1].map(b=>[x+a*.38,-.006,deck*.56+b*.33,.023,.023,.08])))])
      for(const x of [-1.02,1.02]){
        const z=deck*.56
        for(const side of [-1,1])for(const k of [-1,1]){
          rod([x+side*.38,-.006,z+k*.33],[x+side*.33,.41,z+k*.28],.023,frame)
        }
        round(x,.36,z,.88,.17,.79,white)
        round(x,.61,z-.33,.88,.59,.16,white).rotation.x=-.21
        for(const k of [-1,1])round(x+k*.41,.49,z,.098,.31,.74,white)
        round(x,.638,z-.19,.49,.37,.152,fabric).rotation.x=-.32
      }
      add(new T.CylinderGeometry(.29,.29,.05,48),stone,0,.44,deck*.56)
      add(new T.CylinderGeometry(.095,.19,.421,48),white,0,.2045,deck*.56)
    }
    if(!s.cut)root.add(glass)
    else {glass.geometry.dispose();glass.dispose()}
    const terrace=summer&&summerFits(s)?summerTerrace(s,{root,room,finishes,add,box,rod,finish}):null
    if(terrace)groundTerrace(s,{add})
    if(summer)drapes(s,{add,box})
    if(coast){
      if(!previewPlanting||summer)coastalFront(s,{root,add,box,rod,finish,room,frame,oak,shell,white,vegetation})
    }else for(let i=-4;i<=4;i++){
      const y=h
      box(i*w/10,y/2,0,.044,y,.088,frame)
    }
    for(const y of [.04, h-.04])box(0,y,.01,w,.082,.105,frame)
    // Island, cooking wall and living area share the same four light zones.
    const kitchen=coast?-w*.043:-w*.23,living=w*.19,z=coast?-Math.min(d-2.25,Math.max(5.15,d*.66)):-d*.61
    const len=Math.min(3,w*.36)
    if(studio)studio.kitchen(kitchen,z,len)
    else if(coast&&!(previewPlanting&&summer))coastalKitchen(s,{root,room,add,rod,x:kitchen,z,finishes})
    else{
      box(kitchen,.427,z,len,.854,.87,oak)
      for(let i=0;i<34;i++)box(kitchen+len*(i/34-.49),.44,z+.45,.028,.85,.046,oak)
      room.island(kitchen,.98,z,len+.12,1.03,.28,0,.526,.395)
      for(const sign of [-1,1])box(kitchen+sign*(len/2+.03),.45,z,.06,.9,1.03,stone)
      box(kitchen,.472,-d+.36,len,.944,.64,oak)
      box(kitchen,.98,-d+.36,len,.075,.7,stone)
      for(let i=0;i<6;i++)box(kitchen+len*((i+.5)/6-.5),2,-d+.25,len/6-.012,.76,.45,oak)
      for(const side of [-1,1]){
        const x=kitchen+side*(len/2+.428)
        box(x,1.187,-d+.356,.826,2.374,.666,oak)
        for(let i=-1;i<=1;i+=2){
          box(x+.201*i,1.231,-d+.712,.394,2.29,.049,oak)
          const pull=x+.043*i
          box(pull,1.172,-d+.774,.016,.55,.023,room.metal)
          for(const y of [.947,1.397])rod([pull,y,-d+.73],[pull,y,-d+.774],.0075,room.metal)
        }
      }
      for(let i=-1;i<=1;i++){
        const x=kitchen+i*len*.29
        room.shade(x,0,z+.85,.77,.77)
        room.pad(x,.705,z+.85,.413,.094,.409,room.ink,true)
        add(new T.TorusGeometry(.161,.012,8,48),room.metal,x,.233,z+.85).rotation.x=Math.PI/2
        // Three radial braces seat the foot ring on the centre post.
        add(new T.CylinderGeometry(.043,.043,.028,28),room.metal,x,.233,z+.85)
        for(let j=0;j<3;j++){
          const a=2*Math.PI*j/3
          rod([x,.233,z+.85],[x+.161*Math.sin(a),.233,z+.85+.161*Math.cos(a)],.007,room.metal)
        }
        rod([x,.02,z+.85],[x,.63,z+.85],.035,frame)
        add(new T.CylinderGeometry(.2,.19,.07,48),oak,x,.65,z+.85)
        add(new T.CylinderGeometry(.19,.23,.036,48),frame,x,.018,z+.85)
      }
    }
    const seat=Math.min(w*.32,3.3)
    // Books, turned ceramic and linen bolsters provide scale indoors.
    const clay=finish('#e3d7bf')
    function vase(x,y,z,scale,shelf=false){
      const profile=[[0,0],[.08,0],[.114,.045],[.117,.14],[.08,.195],[.05,.235],[.05,.29],[.041,.29],[.041,.249]]
      const curve=new T.SplineCurve(profile.map(([r,h])=>new T.Vector2(r*scale,h*scale)))
      add(new T.LatheGeometry(curve.getPoints(40),48),clay,x,y,z)
      room.cuttings(x,y+.29*scale,z,shelf?scale*.83:scale,shelf?35:11)
    }
    if(studio)studio.library(living)
    else if(!coast){
      vase(kitchen-len*.32,.99,z,1)
      for(let j=0;j<35;j++)box(living+(j-17)*.107,h*.5,-d+.086,.068,h,.069,oak)
      for(const y of [.43,1.27,2.1])box(living,y,-d+.22,2.95,.06,.35,oak)
      vase(living-.68,1.302,-d+.22,.94,true)
      for(let j=0;j<8;j++)box(living+.18+j*.069,1.47,-d+.22,.062,.29+.037*Math.sin(j),.21,[oak,white,frame][j%3])
    }
    if(!previewPlanting||summer){
    room.planter(half-.76,-d*.695,2.093)
    if(!coast)room.planter(-half+.756,-d+1.48,1.81)
    if(studio)studio.lounge(living,-2.65,seat)
    else room.lounge(living,-2.65,seat,living-.16,-1.37,1.22)
    for(const side of coast?[1]:[-1,1])room.relief(side*(half-.096),-2.57,side)
    }
    if(!coast&&!studio){
      room.bowl(kitchen+len*.31,.98,z)
      for(let i=-2;i<=2;i++){
        const x=kitchen+i*len/5
        box(x,.49,-d+.689,len/5-.011,.856,.038,oak)
        box(x,.825,-d+.716,len*.095,.014,.023,room.metal)
      }
      box(kitchen,1.319,-d+.075,len,.608,.033,stone)
      box(kitchen,1.023,-d+.402,.73,.016,.461,charcoal)
      for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2){
        add(new T.TorusGeometry(.094,.002,6,44),frame,kitchen+.171*i,1.033,-d+.4+.116*j).rotation.x=1.571
      }
    }
    const fx=w*.405,fz=-d+.44
    // A recessed firebox in a slab surround. Match the finish study and
    // room lighting control, including a fully cold hearth at zero.
    const surround=studio?.hearth??finishes?.slab??room.stone
    const width=w*.16,opening=Math.min(width-.195,1.37)
    const liner=finish('#211e1a')
    eased(add,fx,.134,fz+.264,width+.13,.268,1.195,surround,.015)
    eased(add,fx,.287,fz+.264,width,.038,1.15,liner,.006)
    room.shade(fx,0,fz+.67,width*1.62,1.69,.51)
    eased(add,fx,.68,fz-.303,opening,.776,.121,liner)
    for(const side of [-1,1]){
      const cheek=(width-opening)*.5
      eased(add,fx+side*(opening+cheek)/2,.679,fz+.108,cheek,.746,.953,surround,.008)
      eased(add,fx+side*(opening-.016)/2,.679,fz+.11,.019,.746,.945,liner)
    }
    const chimney=Math.max(.65,h-1.24)
    eased(add,fx,1.06+chimney/2,fz+.103,width,chimney,.947,surround,.008)
    eased(add,fx,1.055,fz+.125,width,.011,.946,liner)
    const fire=!previewPlanting&&lights[3]>.001?hearth({root,add},fx,fz+.173,{day,enclosed:true,level:lights[3]}):null
    if(!fire)for(const i of [-1,1]){
      rod([fx-.278,.37,fz+.182+.125*i],[fx+.247,.42,fz+.199-.125*i],.054,liner)
    }
    function zone(i,x,y,z,colour){
      const intensity=lights[i]
      const lamp=new T.PointLight(colour,intensity*(i===1?1.8:4.3),5.5,1.8)
      lamp.position.set(x,y,z)
      root.add(lamp)
      return new T.MeshStandardMaterial({color:0xeae0c5,emissive:colour,emissiveIntensity:intensity*2})
    }
    // Indirect light is approximated with local fills. These aren't photometric files.
    const fill=(x,y,z,intensity,range)=>root.add(new T.PointLight(0xffc185,intensity,range,1.65).translateX(x).translateY(y).translateZ(z))
    if(!studio)for(const sign of [-1,1]){
      fill(kitchen+sign*.87,2.50,-d+.62,s.cove*2.7,3.4)
      fill(living+sign*1.18,.32,-d+.58,s.uplights*3.4,4)
    }
    if(s.pendant==='Nebula brass'){
      // One assembly, eight opal globes. Published envelope 1275 x 645 x 400 mm.
      const y=Math.max(2.08,h-.133-2.05)
      const alloy=new T.MeshStandardMaterial({color:0xc59c5f,roughness:.27,metalness:.8})
      const opal=new T.MeshPhysicalMaterial({color:0xf8f7ef,roughness:.21,clearcoat:.42,emissive:0xffd6a2,emissiveIntensity:lights[0]*2.4})
      if(coast){
        // Edge fall-off through opal glass rather than a uniformly luminous disc.
        opal.emissiveIntensity=lights[0]*1.64
        opal.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\n totalEmissiveRadiance*=.13+.87*pow(max(0.,dot(normal,normalize(vViewPosition))),1.6);')
        }
      }
      const ceiling=h-.12
      add(new T.CylinderGeometry(.1,.1,.04,64),alloy,kitchen,ceiling-.02,z)
      rod([kitchen,ceiling-.04,z],[kitchen,y,z],.009,alloy)
      rod([kitchen-.492,y,z],[kitchen+.492,y,z],.0135,alloy)
      for(const [dx,dy,dz,r] of [[-.5375,.10,.04,.1],[-.43,-.09,-.19,.065],[-.28,-.10,.207,.1],[-.084,.1,-.2225,.1],[.107,.084,.2575,.065],[.242,-.10,-.19,.1],[.413,.10,.094,.065],[.5375,-.09,.03,.1]]){
        const centre=[kitchen+dx,y+dy,z+dz]
        rod([kitchen+dx*.87,y,z],centre,.009,alloy)
        add(new T.SphereGeometry(r,40,28),opal,...centre).castShadow=false
      }
      for(const sign of [-1,1])fill(kitchen+sign*.39,y-.09,z,2.38*lights[0],5.5)
    }else if(!coast&&!studio){
    const pendant=zone(0,kitchen,1.91,z,0xffce8a)
    box(kitchen,2.03,z,len*.78,.065,.075,brass)
    box(kitchen,1.993,z,len*.76,.015,.068,pendant)
    for(const sign of [-1,1]){
      const x=kitchen+sign*len*.33
      rod([x,2.04,z],[x,h,z],.007,charcoal)
    }
    }
    if(!coast&&!studio)box(kitchen,1.59,-d+.43,len,.03,.048,zone(1,kitchen,1.45,-d+.67,0xffcc83))
    if(studio)studio.reading(living-seat*.5-.2)
    else{
    const lx=living-seat*.5+(coast&&w>=12.6&&d>=6.75 ? .24 : -.2)
    rod([lx,0,-2.75],[lx,1.58,-2.75],.019,brass)
    add(new T.SphereGeometry(.066,24,16),zone(2,lx,1.47,-2.55,0xffcf93),lx,1.56,-2.75)
    room.pendant(lx,1.56,-2.75,0,lights[2],.88)
    add(new T.CylinderGeometry(.143,.153,.028,48),brass,lx,.014,-2.75)
    }
    studio?.complete()
    if(summer&&!previewPlanting)sleepSuite(s,{box,add,room,oak})
    if(coast)roomLight(root,s)
    // The fixed Lab cameras never turn away from the building. Avoid
    // constructing the entire off-camera orbit and high-detail tree bank.
    if(previewPlanting){
      if(summer)box(0,-.44,0,94,.12,94,finish('#53543c'))
      planting(root,s)
    }else{
    const ground=box(0,-.44,0,94,.12,94,finish(summer?'#53543c':'#697044'))
    for(let i=0;i<34;i++){
      const type=i<6?'Tī kōuka':i%4===0?'Harakeke':i%3?'Carex testacea':'Marlborough rock daisy'
      const key=type+i%3
      if(!vegetation.has(key))vegetation.set(key,plant(type,9+i%3,7,12))
      const m=vegetation.get(key).clone()
      m.userData.retain=true
      m.rotation.y=i*1.81
      m.position.set((i%2?1:-1)*(g.deckWidth/2+1.04+.42*Math.sin(i)), -.375,i<6?-.16-i*1.4:deck+.37-(i%13)*.37)
      if(i<6){m.position.x+=Math.sign(m.position.x)*2.38;m.scale.multiplyScalar(1.48)}
      root.add(m)
    }
    const border=[]
    for(const side of [-1,1])for(let i=0;i<4;i++){
      border.push([side*(half+1.14),-.379,deck-.84-i*1.72,1.15,1.3+.55*Math.cos(i*2.47)])
    }
    for(const sign of [-1,1]){
      if(coast)continue
      for(let j=0;j<5;j++){
        const x=sign*(w*.31+j*.53),z=deck+1.47+.27*Math.sin(j*5)
        border.push([x,-.38,z,.72,.54+.24*Math.cos(j*1.95)])
        const flowers=vegetation.get('Marlborough rock daisy').clone()
        flowers.userData.retain=true
        flowers.position.set(x+.19*sign,-.38,z+.38)
        flowers.rotation.y=j*1.61
        flowers.scale.multiplyScalar(.88+.22*Math.sin(j))
        root.add(flowers)
      }
    }
    const wood=Array.from({length:28},(_,i)=>[(i%2?1:-1)*(half+4.9),-.38,4-i*.74,2.6,1.7+Math.sin(i)])
    for(let i=-6;i<=6;i++){
      wood.push([i*2.8,-.38,19+Math.cos(i*2),2.69,1.54+Math.cos(2.3*i)])
      if(Math.abs(i)>1)wood.push([i*3,-.38,23.2,2.47,3.12+Math.cos(i*1.72)])
      if(Math.abs(i)>2)wood.push([i*2.66,-.38,8,2,1.4+.71*Math.sin(i)])
    }
    if(summer){
      for(let i=0;i<18;i++){
        const side=i%2?1:-1
        wood.push([side*(half+2.41+1.13*Math.sin(4.15*i)),-.38,deck+2.72+i*.54,
          1.8+.81*Math.cos(i*2.7),2.3+.72*Math.cos(2.65*i)])
      }
    }
    if(!summer){
      // Open the centre of the approach and stagger the visible treeline.
      // The same planted positions drive soft ground contact and shadows.
      for(const [i,tree] of wood.entries()){
        const side=Math.sign(tree[0])
        tree[0]+=side*(.67+.65*Math.sin(3.91*i+.6))
        tree[2]+=.49*Math.cos(2.49*i)
        tree[3]*=.94+.11*Math.sin(i*1.59)
      }
    }
    ground.material=underTrees(ground.material,summer?wood:wood.concat(border),94)
    planting(root,s,()=>{
      kawakawa(add,border)
      treeFerns(add,[-1,1].map(side=>[side*(half+2.11),-.38,deck-1.06,3.44+.52*side,2.1]))
      if(summer)return summerWoodland(add,wood)
      woodland(add,wood)
    })
    }
    // Irregular gullies and a lighter windward crest on the existing
    // ridge mesh. The silhouette and shadows stay in world coordinates.
    if(!summer||previewPlanting)for(let j=0;j<3;j++){
      const land=new T.PlaneGeometry(140,12,240,6)
      const p=land.attributes.position,tones=[]
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),v=(p.getY(i)+6)/12
        const gap=Math.sin(.68*x+1.7*j+v)+.47*Math.cos(1.79*x-.8*v-j)
        const crest=.15*Math.sin(5.19*x+j*47)+.11*Math.sin(7.14*x-j*16)
        const wash=.72+.31*v+.12*gap+crest*.38
        tones.push(wash*(.92+.09*v),wash,wash*(1.08-.12*v))
        p.setY(i,-1+v*(4+j*1.2+1.63*Math.sin(x*.18+j)+.62*Math.sin(x*.47)+.32*Math.sin(x*1.61)+crest))
        p.setZ(i,-v*(4+.89*gap))
      }
      land.setAttribute('color',new T.Float32BufferAttribute(tones,3))
      land.computeVertexNormals()
      const ridge=new T.MeshLambertMaterial({vertexColors:true,color:[0x4b6348,0x48635a,0x526f72][j]})
      const bank=add(land,ridge,0,0,-17-j*6)
      bank.castShadow=bank.receiveShadow=false
    }
    if(s.summer){
      const painted=new Set()
      for(const mesh of root.children){
        if(!mesh.userData.retain)continue
        if(summer&&!mesh.isInstancedMesh&&mesh.position.x<-.205*w&&mesh.position.z>deck&&mesh.position.x>-.49*w){
          mesh.scale.y*=.56;mesh.scale.x*=.92
        }
        if(!mesh.material?.color||painted.has(mesh.material))continue
        painted.add(mesh.material)
        mesh.material.color.set(summer?0xa89b84:0xffffff)
      }
    }
    if(summer&&decking?.isInstancedMesh)decking.material=decking.material.clone()
    const weather=summer?summerPool(s,weatherState,{root,box,finish,sun,sky,scene,ambient},decking):null
    return {terrace,weather,fire,positions(label,aspect){
      aimSun(label)
      if(summer){
        const pose=summerView(s,label,aspect)
        if(pose)return pose
      }
      if(coast&&label==='Inside')return [[-w*.199,1.28,-.49],[-w*.354,.905,-2.86],aspect<1?77:52]
      if(label==='Inside')return [[-w*.36,1.44,-2.1],[w*.2,1.39,-2.5],64]
      const narrow=aspect<1
      if(label==='Outlook')return [[living+.78,1.44,-4.21],[-.37,1.12,0],narrow?76:62]
      if(coast&&label==='Living')return [[w*.062,1.215,-.23],[living-.145,.755,-2.46],narrow?78:57]
      if(coast&&label==='Kitchen')return [[kitchen-(narrow?.39:.59),1.484,z+(narrow?3.04:3.13)],[kitchen-.019,1.189,z-.525],narrow?66:43]
      if(label==='Living')return [[-.49,1.36,-.21],[living-.18,.835,-2.56],narrow?82:54]
      if(label==='Kitchen')return [[kitchen+1.61,1.49,Math.min(-.16,z+3.85)],[kitchen,1.114,z-.35],narrow?78:52]
      if(label==='Grove')return [[-w*.46,2.43,deck+(narrow?9:5)],[0,1.64,-.32],narrow?72:58]
      if(label==='Profile')return [[-Math.max(w,d/aspect)*1.52,4,5],[0,h/2,-d*.29],54]
      if(label==='Plan')return [[0,Math.max(w,d)*1.45,-d*.37+.01],[0,0,-d*.37],narrow?72:51]
      if(coast)return [[narrow?1.37:w*.117,narrow?1.44:1.77,Math.max(deck+3,narrow?11.38:w*.775)],[narrow?.42:0,1.35,0],narrow?61:42]
      return [[w*.32,1.86,Math.max(deck+2.7,narrow?w*1.18:w*.82)],[0,1.43,-.89],narrow?59:42]
    }}
  }
}

// Keep the full physical response, shadow kernel and HDR environment.
// r187 expands one copy of the BRDF per lamp into every fragment program.
// The Tent House has several finite, non-shadow-casting lamps. Walk that
// list once and reject out-of-range sources before evaluating the BRDF.
const lights=T.ShaderChunk.lights_fragment_begin
const start=lights.indexOf('#pragma unroll_loop_start',lights.indexOf('PointLight pointLight;'))
const end=lights.indexOf('#pragma unroll_loop_end',start)
const endAt=end+'#pragma unroll_loop_end'.length
const localLights=start<0||end<0?lights:lights.slice(0,start)+`
  #if NUM_POINT_LIGHT_SHADOWS == 0
    for(int lamp=0;lamp<NUM_POINT_LIGHTS;lamp++){
      pointLight=pointLights[lamp];
      vec3 span=pointLight.position-geometryPosition;
      float radius=pointLight.distance;
      if(radius>0.&&dot(span,span)>=radius*radius)continue;
      getPointLightInfo(pointLight,geometryPosition,directLight);
      RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
    }
  #else
    ${lights.slice(start,endAt)}
  #endif
`+lights.slice(endAt)
const prepared=new WeakSet()
let neutral
function tentPrograms(root){
  const replacements=new Map()
  root.traverse(mesh=>{
    if(!mesh.isMesh)return
    let m=mesh.material
    if(!m.isMeshStandardMaterial&&!m.isMeshLambertMaterial)return
    // The plain house finishes can share a program despite different
    // combinations of map, relief, roughness and per-vertex tint. Keep
    // authored attributes, varying effects and foliage on their own paths.
    if(!mesh.userData.retain&&!mesh.isInstancedMesh&&m.isMeshStandardMaterial&&
       !m.isMeshPhysicalMaterial&&!m.transparent&&!m.alphaTest&&m.side===T.FrontSide&&
       m.onBeforeCompile===T.Material.prototype.onBeforeCompile&&
       (m.vertexColors||!mesh.geometry.attributes.color)){
      if(!replacements.has(m)){
        if(!neutral){
          neutral=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)
          neutral.needsUpdate=true
        }
        const shared=m.clone()
        shared.vertexColors=true
        shared.defaultAttributeValues={color:[1,1,1],uv:[0,0]}
        shared.map??=neutral
        shared.roughnessMap??=neutral
        if(!shared.bumpMap){
          shared.bumpMap=neutral
          shared.bumpScale=0
        }
        replacements.set(m,shared)
      }
      mesh.material=m=replacements.get(m)
    }
    if(prepared.has(m))return
    prepared.add(m)
    const key=m.customProgramCacheKey(),prior=m.onBeforeCompile
    m.customProgramCacheKey=()=>'tent-lamps|'+key
    m.onBeforeCompile=function(shader,renderer){
      prior.call(this,shader,renderer)
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',localLights)
      if(m.bumpMap&&!m.normalMap){
        shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',
          'if(bumpScale!=0.){\n#include <normal_fragment_maps>\n}')
      }
    }
  })
}
