import {habitat,markAt,foot,bedUV} from './habitat.mjs?v=brook3'
import {tools,encode} from './meadow.mjs?v=bed1'

const palette=[
 ['mix','Wild mix','#bda1b0'],['pond','Pond','#4f9494'],['daisy','Daisy','#fffdf2'],
 ['chatham','Chatham','#759ad3'],['hebe','Hebe','#9681b4'],['flax','Harakeke','#c05437'],
 ['grass','Grasses','#bd9c62'],['fern','Fern','#427551'],['poppy','Poppy','#df734b'],
 ['lupin','Lupin','#c1849e'],['fish','Fish','#e5aa52'],['erase','Erase','#dad5c7']
]
const $=id=>document.getElementById(id)
const tints=Object.fromEntries(palette.map(([k,,t])=>[k,t]))
export function makePlan(project){
 const canvas=$('drawing'),c=canvas.getContext('2d')
 let choice='mix',scale,cx,cy,pointer,prev,key,model,counts,water,bank,queued=false
 const cursor={x:0,z:0}
 const hint=text=>$('planHint').textContent=text
 const toolName=()=>palette.find(p=>p[0]===choice)[1]
 const buttons=palette.map(([kind,name,tint])=>{
   const b=document.createElement('button')
   b.style.setProperty('--tint',tint)
   b.innerHTML='<i></i>'+name+'<small></small>'
   b.setAttribute('aria-pressed',String(kind===choice))
   b.onclick=()=>{
     choice=kind
     for(const btn of buttons)btn.setAttribute('aria-pressed',String(btn===b))
     hint(name+' selected · tap or drag on the plan')
   }
   $('palette').append(b)
   return b
 })
 // Sample the same signed shoreline as the renderer only when a water stroke changes.
 function pool(){
   const signature=JSON.stringify(model.pools)
   if(signature===bank)return
   bank=signature
   water=document.createElement('canvas')
   const w=water.width=352,h=water.height=144
   const ctx=water.getContext('2d'),im=ctx.createImageData(w,h)
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
     const y=model.height((i+.5)/22-8,(j+.5)/22-3.7)
     if(y>.025)continue
     const depth=Math.min(1,Math.max(0,-y*3))
     im.data.set(y>0?[194,174,139,178]:[143-81*depth,191-58*depth,180-47*depth,247],4*(j*w+i))
   }
   ctx.putImageData(im,0,0)
 }
 function draw(){
   queued=false
   if($('plan').hidden)return
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h)return
   const d=Math.min(devicePixelRatio||1,2)
   canvas.width=w*d;canvas.height=h*d;c.setTransform(d,0,0,d,0,0)
   // Paint can undo back to the same garden but leave a new redo history.
   $('planUndo').disabled=!project.canUndo;$('planRedo').disabled=!project.canRedo
   const signature=encode(project.state)
   if(key!==signature){
     key=signature
     model=habitat(project.state)
     counts={}
     for(const p of [...model.planted,...model.fauna])counts[p.kind]=(counts[p.kind]||0)+1
     buttons.forEach((b,i)=>b.lastChild.textContent=counts[palette[i][0]]||'')
     $('plan').querySelector('.totals').textContent=model.planted.length+' plants  ·  '+(counts.fish||0)+' fish  ·  '+((counts.fantail||0)+(counts.tui||0))+' birds  ·  '+(counts.bee||0)+' bees'
     pool()
   }
   const spread=Math.max(3.53,...model.planted.map(p=>Math.abs(p.x)+.34),...model.pools.map(p=>Math.abs(p.x)+p.rx))
   scale=Math.min(w/(2*spread),h/7.3);cx=w/2;cy=h/2+.44*scale
   c.translate(cx,cy);c.scale(scale,scale)
   c.lineWidth=.75/scale;c.strokeStyle='#414e391c';c.beginPath()
   for(let i=-14;i<=14;i++){
     c.moveTo(i,-15);c.lineTo(i,15);c.moveTo(-15,i);c.lineTo(15,i)
   }
   c.stroke()
   c.drawImage(water,-8,-3.7,16,144/22)
   // Hand-drawn planting symbols, with canopy widths proportional to each model.
   for(const p of model.planted){
     const r=Math.max(.08,p.h*.36)
     c.save();c.translate(p.x,p.z);c.rotate(p.seed)
     // Loose rosettes in the common plan scale. Grasses have fine
     // radial strokes, helix leaves mark ferns, dots indicate flowers.
     const rush=p.kind==='grass'||p.kind==='flax', fern=p.kind==='fern'
     const count=rush?15:fern?9:7
     c.fillStyle=rush?'#89733c85':fern?'#305e49a0':'#6e825ca6'
     c.strokeStyle=rush?'#634f2378':'#29443373'
     c.lineWidth=.56/scale
     for(let j=0;j<count;j++){
       c.rotate(2.4)
       const w=r*(rush?.075:fern?.153:.28),l=r*(.8+.24*Math.sin(j*1.61+p.seed))
       c.beginPath()
       c.moveTo(0,0)
       c.bezierCurveTo(.19*l,-w,.94*l,-w*1.4,l,0)
       c.bezierCurveTo(.64*l,w*1.33,.4*l,w,0,0)
       c.fill();c.stroke()
     }
     if(!fern){
       c.fillStyle=tints[p.kind]
       for(let i=0;i<(rush?2:4);i++){
         c.rotate(2.4);c.beginPath()
         c.arc((.12+i*.12)*r,.09*r,r*(rush?.105:.16),0,Math.PI*2);c.fill()
       }
     }
     c.restore()
   }
   for(const f of model.fauna.filter(p=>p.kind==='fish')){
     c.save();c.translate(f.x,f.z);c.rotate(f.seed)
     c.beginPath();c.ellipse(0,0,.107,.04,0,0,Math.PI*2);c.fillStyle='#f8d69c';c.fill();c.restore()
   }
   if(document.activeElement===canvas){
     c.beginPath();c.arc(cursor.x,cursor.z,.24,0,Math.PI*2)
     c.strokeStyle='#162f22';c.lineWidth=1.5/scale;c.stroke()
   }
 }
 const request=()=>{if(!queued){queued=true;requestAnimationFrame(draw)}}
 function place(first){
   const aspect=project.state.aspect||1778
   const size=choice==='pond'?17:choice==='erase'?16:20
   const here=project.state.bed?bedUV(cursor.x,cursor.z):markAt(cursor.x,cursor.z,Math.min(4,Math.max(.25,aspect/1000)),choice,size)
   // Keep legacy brush placement intact. Its back row has a shorter reach.
   const target=project.state.bed?cursor:foot(here.x,here.y,Math.min(4,Math.max(.25,aspect/1000)),['pond','erase','fish'].includes(choice)?.025:.13+.27*size/22,project.state.seed!==742)
   if(Math.abs(target.z-cursor.z)>.06||Math.abs(cursor.x)>7.74||cursor.z< -3.62||cursor.z>2.74||Math.min(here.x,here.y)<0||Math.max(here.x,here.y)>1){
     hint('Outside the paint view · move closer to the centre');return
   }
   if(choice==='fish'&&counts.fish>=12){hint('Pond full · remove a fish first');return}
   const snap=x=>Math.round(1023*x)/1023
   const ok=project.put({t:tools.indexOf(choice),x:snap(here.x),y:snap(here.y),size,start:first},aspect,first)
   if(!ok){hint('Garden full · undo a stroke to make room');return}
   // Plan shows the entire bed. Paint may crop it on a narrower screen.
   // Keep the saved aspect intact so the edit stays in the right place.
   const page=$('plan')
   const frame=markAt(cursor.x,cursor.z,page.clientWidth/Math.max(1,page.clientHeight),choice,size)
   const inFrame=project.state.bed||frame.x>=0&&frame.x<=1&&frame.y>=0&&frame.y<=1
   hint(inFrame?toolName()+' · open Paint to view':'Updated outside the current Paint frame')
   prev={...cursor};request()
 }
 function point(e){
   const box=canvas.getBoundingClientRect()
   cursor.x=(e.clientX-box.left-cx)/scale;cursor.z=(e.clientY-box.top-cy)/scale
   if(!prev)place(true)
   else if(choice!=='fish'&&Math.hypot(cursor.x-prev.x,cursor.z-prev.z)>(choice==='mix'?.37:.23))place(false)
 }
 canvas.onpointerdown=e=>{
   if(pointer!=null||e.button!==0)return
   pointer=e.pointerId;canvas.setPointerCapture(pointer);prev=null;point(e)
 }
 canvas.onpointermove=e=>{if(pointer===e.pointerId)point(e)}
 canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=e=>{if(e.pointerId===pointer)pointer=null}
 canvas.onfocus=canvas.onblur=request
 canvas.onkeydown=e=>{
   if(e.key===' '||e.key==='Enter'){e.preventDefault();place(true);return}
   const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
   if(!delta)return
   e.preventDefault()
   cursor.x=Math.min(3,Math.max(-3,cursor.x+.15*delta[0]))
   cursor.z=Math.min(2.7,Math.max(-3.6,cursor.z+.15*delta[1]));request()
 }
 for(const forward of [false,true])$(forward?'planRedo':'planUndo').onclick=()=>{
   project.step(forward);draw();hint(forward?'Change restored':'Change undone')
 }
 $('plantList').onclick=()=>{
   draw()
   const rows=['Plant,Count',...palette.filter(([k])=>!['pond','mix','fish','erase'].includes(k)).map(([k,name])=>(k==='chatham'?'Chatham Island forget-me-not':name)+','+(counts[k]||0))]
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.join('\r\n')],{type:'text/csv;charset=utf-8'}))
   a.download='Garden-Bloom-plant-list.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 hint('Tap or drag to plant a wild mix')
 new ResizeObserver(request).observe(canvas)
 return {draw}
}
