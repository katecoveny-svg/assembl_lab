import {coastal,products,lights} from '../shared/coastal.mjs'

const kinds=['finish','light','lamp','rug']
const tokens=['f','s','l','r']
export function choices(state,kind){
  if(kind==='finish')return products[state.selected].options.map(o=>o[0])
  if(kind==='light')return lights
  if(kind==='lamp')return ['Lamp off','Lamp on']
  if(kind==='rug')return ['Bare floor','Rug in room']
  throw Error('Unknown comparison')
}
export function defaultPair(state,kind='finish'){
  const key=kind==='finish'?'f'+state.selected:kind
  const left=state[key],right=(left+1)%choices(state,kind).length
  return {kind,left,right}
}
export function readPair(value){
  if(typeof value!=='string'||!/^p1\.[fslr]\.[0-2]\.[0-2]$/.test(value))return null
  const [,k,a,b]=value.split('.')
  if(a===b||('lr'.includes(k)&&(a==='2'||b==='2')))return null
  return {kind:kinds[tokens.indexOf(k)],left:Number(a),right:Number(b)}
}
export function pairToken({kind,left,right}){
  const token=['p1',tokens[kinds.indexOf(kind)],left,right].join('.')
  const check=readPair(token)
  if(!check||check.left!==left||check.right!==right)throw Error('Invalid comparison')
  return token
}
export function paired(state,pair){
  if(state.mode)throw Error('The delivery plan has no room lighting')
  const {kind,left,right}=pair
  const token=pairToken(pair)
  const options=choices(state,kind)
  const names=[options[left],options[right]]
  const key=kind==='finish'?'f'+state.selected:kind
  const base=coastal.unpack(coastal.pack(state))
  if(key==='f2')base.rug=1
  const states=[left,right].map(x=>({...base,[key]:x}))
  const title=kind==='finish'?products[state.selected].name:kind==='light'?'Room light':kind==='lamp'?'Reed lamp':'Tidal rug'
  const held=kind==='light'?'Fixed exposure':lights[state.light]+' light'
  return {token,title,held,names,states}
}
export function proof({images,state,pair}){
  const {title,names,states,held}=paired(state,pair)
  const result=document.createElement('canvas')
  const w=images[0].width,h=images[0].height
  result.width=2*w+4;result.height=h+230
  const ctx=result.getContext('2d')
  ctx.fillStyle='#fffdfb';ctx.fillRect(0,0,result.width,result.height)
  const line=(value,x,y,size,mono=false,align='left')=>{
    ctx.font='500 '+size+'px '+(mono?'Plex,monospace':'Instrument,sans-serif')
    ctx.fillStyle='#240b21';ctx.textAlign=align
    ctx.fillText(value,x,y)
  }
  line('assembl.',32,63,44)
  line('COASTAL HOUSE    /    '+held.toUpperCase()+'    /    MATCHED VIEW',2*w-28,60,19,true,'right')
  for(let i=0;i<2;i++){
    const origin=i*(w+4),st=states[i]
    ctx.drawImage(images[i],origin,96,w,h)
    line((i?'B':'A')+'   '+title+' · '+names[i],origin+32,h+151,34)
    const product=products[st.selected]
    const code=pair.kind==='finish'?product.id+'-'+(st['f'+st.selected]+1)+'   /   ':''
    line(code+'EXAMPLE   /   CONFIRM WITH A PHYSICAL SAMPLE',origin+34,h+195,17,true)
  }
  return result
}

// Controller lives only for the life of the comparison sheet. The parent
// owns navigation, undo and the selected room. Racing renders are discarded.
export function compareRoom({state,url,initial,signal,room,choose,copy,save,notice}){
  const at=id=>document.getElementById(id)
  const listen=(id,event,fn)=>at(id).addEventListener(event,fn,{signal})
  let cursor=initial??defaultPair(state),revision=0,preview,request
  const page=at('pairStage')
  const slider=at('wipe')
  const left=at('leftChoice'),right=at('rightChoice')
  const fill=(select,labels,n)=>{
    select.replaceChildren(...labels.map((label,i)=>new Option(label,String(i))))
    select.value=String(n)
  }
  function wipe(){
    const n=Number(slider.value)
    page.style.setProperty('--split',n+'%')
    slider.setAttribute('aria-valuetext',n+'% A, '+(100-n)+'% B')
  }
  function lock(busy){
    page.setAttribute('aria-busy',String(busy))
    for(const id of ['takeB','pairFile','pairCopy','wipe'])at(id).disabled=busy
  }
  signal.addEventListener('abort',()=>{
    revision++;request?.abort()
    page.querySelectorAll('canvas').forEach(c=>c.remove())
    at('pairUrl').value='';at('pairUrl').hidden=true
    preview=null
  },{once:true})
  async function show(){
    const version=++revision
    request?.abort()
    const abort=new AbortController()
    request=abort
    const {kind}=cursor
    const fields=choices(state,kind)
    const selection=paired(state,cursor)
    at('pairKind').value=kind
    fill(left,fields,cursor.left);fill(right,fields,cursor.right)
    at('pairUrl').hidden=true
    at('pairLegend').textContent=selection.title+' · '+selection.held+' · same camera'
    at('takeB').textContent='Use B in the room'
    at('leftLabel').textContent='A · '+selection.names[0]
    at('rightLabel').textContent='B · '+selection.names[1]
    lock(true);preview=null
    notice('Preparing both views…')
    try{
      const images=await room.matched(selection.states,abort.signal)
      if(signal.aborted||revision!==version)return
      page.querySelectorAll('canvas').forEach(c=>c.remove())
      for(const i of [1,0]){
        const canvas=images[i]
        canvas.className=i?'pair-b':'pair-a'
        canvas.setAttribute('aria-hidden','true')
        page.insertBefore(canvas,at('pairBar'))
      }
      preview={images,state,pair:cursor,selection}
      lock(false);notice('')
    }catch{
      if(signal.aborted||revision!==version)return
      page.querySelectorAll('canvas').forEach(c=>c.remove())
      notice('Unable to load the two finishes. Try another pair or open the room again.')
    }
  }
  listen('pairKind','change',()=>{
    cursor=defaultPair(state,at('pairKind').value)
    show()
  })
  for(const side of ['left','right'])listen(side+'Choice','change',()=>{
    const other=side==='left'?'right':'left'
    const value=Number(at(side+'Choice').value)
    cursor={...cursor,[side]:value,[other]:value===cursor[other]?cursor[side]:cursor[other]}
    show()
  })
  listen('pairFile','click',()=>{
    if(!preview)return
    save(proof(preview),'coastal-'+products[state.selected].id+'-'+preview.selection.token.replaceAll('.','-'))
  })
  listen('pairCopy','click',async()=>{
    if(!preview)return
    const token=preview.selection.token
    const ok=await copy(url+'&compare='+token,at('pairUrl'))
    if(!signal.aborted&&preview?.selection.token===token)notice(ok?'Comparison link copied.':'Select and copy the link below.')
  })
  listen('takeB','click',()=>{if(preview)choose(preview.selection.states[1])})
  listen('wipe','input',wipe)
  slider.value=50;wipe();show()
}
