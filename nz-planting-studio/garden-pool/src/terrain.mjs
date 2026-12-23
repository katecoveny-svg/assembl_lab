import {timber} from './strokes.mjs'
import {plank} from './craft.mjs?v=atelier4'
import {tuftedEdges} from './grounds.mjs'
import {boardPitch,endDeck,courses} from './model.mjs'
import * as T from 'three'
export function terrain(s,{box,add,finish}){
  const paver=finish('#d8cebc','limestone')
  const half=s.length/2,depth=s.width/2
  const paverCount=Math.ceil(s.length/.92)
  for(let i=0;i<paverCount;i++){
    const w=s.length/paverCount,gap=5-s.deck+s.z-depth-.18
    if(gap>.04)box(s.x-half+(i+.5)*w,.023,-5+s.deck+gap/2,w-.007,.056,gap,paver)
  }
  for(const side of [-1,1]){
    const {count:boards,step,gap,thick}=courses(s,true),{offset,run}=endDeck(s)
    if(boards)box(s.x+side*(offset+boards*step/2),.007,s.z,boards*step-.01,.031,run-.011,finish('#3b3a32'))
    for(let i=0;i<boards;i++){
      const face=finish(timber(s,i,true),true,'boards.'+i%4+'.end')
      face.userData.brush='boards'
      face.vertexColors=true
      const g=plank(run,step-gap,thick,x=>.96-.11*Math.cos(x*2.6+i*.8),i+side*.47,.226)
      add(g,face,s.x+side*(offset+step*(i+.5)),.080-thick/2,s.z).rotation.y=Math.PI/2
    }
  }
  const bare=s.items.filter(p=>['Pond','Gravel','Paving','Moss'].includes(p.type))
  tuftedEdges(add,[[-7.8,5.4,1.94,4.7],[-7.8,-4.41,-4.15,1.94]],.003,(x,z)=>
    (Math.abs(x-s.x)<half+.26+s.endBoards*boardPitch&&Math.abs(z-s.z)<depth+.26)||
    (Math.abs(x)<s.house/2+.1&&z< -5+s.deck+.05)||
    bare.some(p=>Math.abs(x-p.x)<.28&&Math.abs(z-p.z)<.28))
}
export function surrounds({box,add,finish,light,onReady}){
  const lime=finish('#f4eedf','plaster')
  box(-6.55,1.02,-1.66,.2,2.04,7.42,lime)
  box(-6.55,2.06,-1.66,.25,.07,7.48,lime)
  box(-5.54,.85,-4.99,2,1.7,.12,lime)
  // Illustrative bush beyond the garden boundary, outside the costed garden. Scanned trees, path traced once from the
  // middle of the garden (see tools/hedge.py) and wrapped round it well outside the editable site.
  add(ring(),bushland(light,onReady),0,0,0).castShadow=false
}

const RADIUS=17,EYE=1.5,LOW=-4,HIGH=26 // metres, metres, degrees
function ring(){
  const across=96,up=6,pos=[],uv=[],index=[]
  for(let j=0;j<=up;j++)for(let i=0;i<=across;i++){
    const a=(i/across*2-1)*Math.PI,lat=(LOW+(HIGH-LOW)*j/up)*Math.PI/180
    pos.push(RADIUS*Math.sin(a),j?EYE+RADIUS*Math.tan(lat):-.05,-RADIUS*Math.cos(a))
    uv.push(i/across,j/up)
    if(i&&j){
      const k=j*(across+1)+i,b=k-across-1
      index.push(b-1,b,k,b-1,k,k-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  return g
}
function bushland(light,onReady){
  const small=matchMedia('(pointer: coarse)').matches||innerWidth<760
  const m=new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false,opacity:0})
  new T.TextureLoader().load(new URL('../views/bush'+(small?'-m':'')+'.webp',import.meta.url).href,map=>{
    map.colorSpace=T.SRGBColorSpace
    map.wrapS=T.RepeatWrapping
    map.anisotropy=4
    m.map=map;m.opacity=1;m.needsUpdate=true
    onReady?.()
  })
  m.onBeforeCompile=shader=>{
    shader.uniforms.lightStudy=light
    shader.vertexShader='varying vec3 bearing;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbearing=normalize(vec3(position.x,0.,position.z));')
    shader.fragmentShader='uniform float lightStudy;varying vec3 bearing;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      // From straight above, the plan shows the lawn and nothing else.
      if(cameraPosition.y>10.)discard;
      // One picture, relit: clear midday, warm raking light from the west, then the last of the glow behind the trees.
      float west=.5-.5*bearing.x;
      vec3 late=mix(vec3(.80,.78,.80),vec3(1.32,1.04,.74),1.-west);
      vec3 dusk=mix(vec3(.17,.23,.33),vec3(.24,.27,.33),west);
      vec3 tone=mix(vec3(1.22,1.24,1.16),late,min(lightStudy,1.));
      tone=mix(tone,dusk,clamp(lightStudy-1.,0.,1.));
      // The foot of the bush stays in its own shade.
      diffuseColor.rgb*=tone*mix(mix(.30,.62,clamp(lightStudy-1.,0.,1.)),1.,smoothstep(.10,.46,vMapUv.y));
    `)
  }
  return m
}
