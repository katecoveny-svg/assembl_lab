import {species,brushes,conflict,endDeck,outline} from './model.mjs'
export const flyers=['Tūī','Pīwakawaka','Kererū','Kahukura']
export const grass='Carex comans bronze'
export const flax='Harakeke purpureum'
export const trails={
  'Coastal drift':[grass,'Marlborough rock daisy',grass,'Hebe',grass,flax],
  'Native edge':['Hebe',grass,flax,grass,'Marlborough rock daisy',grass],
  'Canopy':[ 'Kōhūhū','Mamaku','Hebe','Tī kōuka' ],
  'Flowers':['Hebe','Marlborough rock daisy','Hebe','Bougainvillea'],
  Mix:['Harakeke','Hebe','Carex testacea']
}
const minimum={'Tī kōuka':1.12,'Harakeke':.83,[flax]:.86,Mamaku:1.38,'Italian cypress':.79,
  'Kōhūhū':.96,'Pōhutukawa':1.78,Hebe:.54,'Marlborough rock daisy':.38,Bougainvillea:.78}
const tidy=n=>Math.round(n*100)/100
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const site=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=8&&p.z>=-5&&p.z<=6
const same=(a,b)=>a.length===b.length&&a.every((p,i)=>p===b[i])
// Every footprint is in garden metres. Sampling is by distance, so a fast
// touch, pen and a mouse at 120 Hz leave the same bed. Commit once on lift.
export function stroke(s,brush,spread=1){
  const clear=brush==='Erase',fauna=flyers.includes(brush)
  const types=trails[brush]||[brush]
  let previous,last,count=0,added=[],items=s.items,wild=s.wild||[],changed=false,skipped=0
  const step=clear?.20:types.length>1?.42:minimum[brush]||.38
  const spacing=step*(spread===2?.85:spread===0?1.36:1)
  function put(p){
    if(!site(p))return
    if(clear){
      const r=spread===2?1.09:spread===0?.35:.66
      const rest=items.filter(v=>dist(p,v)>r)
      const remain=wild.filter(v=>dist(p,v)>r)
      count+=items.length-rest.length+wild.length-remain.length
      items=rest;wild=remain;last=p
      return
    }
    if(fauna){
      if(p.z< -5+s.deck||conflict(s,p)){skipped++;return}
      const v={type:brush,x:tidy(p.x),z:tidy(p.z)}
      if(conflict(s,v)||wild.some(q=>q.type!==brush&&dist(v,q)<([brush,q.type].includes('Kahukura')?.1:.38))){skipped++;return}
      wild=[...(s.wild||[]).filter(q=>q.type!==brush),v]
      last=v;count=1
      return
    }
    if(items.length>=320||added.length>=44)return
    const type=types[count%types.length]
    if(!brushes.includes(type))return
    const tile=!species.includes(type)
    const v={type,x:tile?Math.round(p.x*2)/2:tidy(p.x),z:tile?Math.round(p.z*2)/2:tidy(p.z)}
    if(!site(v)||v.z< -5+s.deck||conflict(s,v)){skipped++;return}
    if(tile){
      if(items.some(q=>q.type===type&&dist(q,v)<.01))return
      // Do not tile over the coping, walls, or end deck with a free corner.
      for(const dx of [-.245,0,.245])for(const dz of [-.245,0,.245]){
        const corner={type,x:v.x+dx,z:v.z+dz}
        if(!site(corner)||conflict(s,corner)){skipped++;return}
      }
      items=items.filter(q=>species.includes(q.type)||dist(q,v)>.01)
    }else{
      const space=minimum[type]||.39
      if(items.some(q=>species.includes(q.type)&&dist(q,v)<.41*(space+(minimum[q.type]||.39)))){skipped++;return}
    }
    items=items.concat(v);added.push(v);last=v;count++
  }
  function mark(p){
    put(p)
    if(spread===2&&!clear&&!fauna&&species.includes(types[0])){
      const phi=count*2.39996
      put({x:p.x+.47*Math.sin(phi),z:p.z+.47*Math.cos(phi)})
    }
  }
  function sample(point){
    const before=count,old=last
    if(!site(point)){previous=null;skipped++;return false}
    if(!previous||fauna){
      mark(point);previous={x:point.x,z:point.z}
    }else{
      const d=dist(point,previous)
      if(!Number.isFinite(d)||d<spacing)return false
      const dx=(point.x-previous.x)/d,dz=(point.z-previous.z)/d
      for(let i=0;i<Math.floor(d/spacing);i++){
        previous={x:previous.x+dx*spacing,z:previous.z+dz*spacing}
        mark(previous)
      }
    }
    changed=changed||count>0
    return before!==count||old!==last
  }
  function result(){
    if(!changed||(same(items,s.items)&&same(wild,s.wild||[])))return s
    const next={...s,items,wild}
    // The visitor belongs to the brush stroke, never to a price line.
    // Keep a manually positioned butterfly and favour the first open hebe.
    if(brush==='Native edge'&&!wild.some(w=>w.type==='Kahukura')){
      const open=p=>!wild.some(w=>dist(p,w)<.38)
      const stem=added.find(p=>p.type==='Hebe'&&open(p))||added.find(open)
      if(stem){
        const v={type:'Kahukura',x:stem.x,z:stem.z}
        if(!conflict(next,v))next.wild=[...wild,v]
      }
    }
    return next
  }
  return {sample,get count(){return count},get last(){return last},get skipped(){return skipped},
    get added(){return added},get result(){return result()}}
}
export function areaUnder(s,p){
  if(!p)return null
  const {x,z}=p
  if(Math.abs(x)<=s.house/2&&z>=-5-s.span&&z<=-5+s.deck)return z< -5?'finish':'boards'
  const u=x-s.x,v=z-s.z,ends=endDeck(s)
  if(Math.abs(u)>=ends.offset&&Math.abs(u)<=ends.offset+ends.width&&Math.abs(v)<=ends.run/2)return 'boards'
  let inside=false,edge=Infinity
  const ring=outline(s)
  for(let i=0;i<ring.length;i++){
    const [a,b]=ring[i],[c,d]=ring.at(i-1)
    if((b>v)!==(d>v)&&u<(c-a)*(v-b)/(d-b)+a)inside=!inside
    const t=Math.max(0,Math.min(1,((u-a)*(c-a)+(v-b)*(d-b))/((c-a)**2+(d-b)**2)))
    edge=Math.min(edge,Math.hypot(u-a-t*(c-a),v-b-t*(d-b)))
  }
  return edge<=.21?'stone':inside?'lining':'soil'
}
export const timberTrim=(s,trim=false)=>trim
  ?({Charred:'#49433e',Cedar:'#b7835d','Silvered timber':'#e4ded1',Rustic:'#e7dfc8'})[s.finish]
  :({'Silvered timber':'#beb3a1',Rustic:'#d9d4bd',Cedar:'#a66e47',Charred:'#565452'})[s.finish]
export function timber(s,i,end=false){
  const palettes={
    'Smooth 140':['#d2b68b','#cbb699','#d0ad7b','#cfa773'],
    'Kwila 140':['#794330','#8e4b2e','#894934','#6e3d29'],
    Flax:['#9d8a6a','#a49071','#a9987b','#a59479'],
    Umber:['#865130','#824f36','#815638','#885b3d'],
    Ash:['#898b88','#9d9d96','#9a9994','#a4a297'],
    Coal:['#413e3c','#3f3b35','#494540','#44403a']
  }
  const colours=palettes[s.boards]||(end?['#c1ae96','#a99984','#bca992','#c9b9a4']:['#bba88a','#beae96','#bdac94','#b6a58f','#b29d84'])
  return colours[i%colours.length]
}
