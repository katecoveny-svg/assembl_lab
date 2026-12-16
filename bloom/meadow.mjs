// The meadow is repeatable from a seed and a compact list of brush marks.
export const names=['daisy','hebe','poppy','flax','lupin','fern','grass','chatham']
export const tools=['mix',...names.slice(0,7),'pond','erase','bee','fantail','tui','fish','chatham']
export const tau=Math.PI*2
export function rng(seed){let a=seed|0;return ()=>((a=(Math.imul(1664525,a)+1013904223)|0)>>>0)/4294967296}
// Preserve the original erase, pond and plant decisions on a second screen.
// Project anchors to the new viewport without stretching individual flowers.
export function plan({seed,empty,marks,aspect},W,H){
 if(aspect&&Math.round(W/H*1000)!==aspect){
   const scene=plan({seed,empty,marks},aspect,1000)
   const scale=Math.min(H,W*1.38)/Math.min(1000,aspect*1.38)
   for(const f of scene.flora){
     f.x*=W/aspect;f.y=(f.y-.65*f.h)*H/1000+.65*f.h*scale;f.h*=scale
   }
   for(const p of scene.water){p.rx*=W/aspect;p.ry*=H/1000;p.x*=W/aspect;p.y*=H/1000}
   for(const a of scene.fauna){a.x*=W/aspect;a.y*=H/1000}
   return scene
 }
 let r=rng(seed);const ratio=W/H,size=Math.min(H,W*1.38),flora=[],water=[],fauna=[]
 let count=0
 const plant=(kind,x,y,h,birth=-5)=>{
   const id=count++,n=names.indexOf(kind)
   flora.push({x,y,h,id,index:n*4+Math.floor(r()*4),flip:r()<.5?-1:1,phase:r()*tau,birth})
 }
 if(!empty){
   water.push({x:.53*W,y:.588*H,rx:.222*W,ry:.118*H,id:19})
   water.push({x:.62*W,y:.574*H,rx:.166*W,ry:.082*H,id:29})
   const beds=['daisy','hebe','poppy','chatham','lupin','grass','fern','flax']
   const N=Math.round(318*Math.min(1.8,ratio))
   for(let i=0;i<N;i++){
     const x=r(),y=.383+.76*Math.pow(r(),1.46)
     if(((x-.535)/.25)**2+((y-.617)/.173)**2<1||((x-.65)/.15)**2+((y-.607)/.136)**2<1)continue
     const cluster=Math.sin(x*21+y*9)+.8*Math.sin(x*27-y*24)
     let kind=r()<.42?'grass':beds[Math.min(7,Math.floor(3.2+1.36*cluster+2*r()))]
     if(y<.52&&r()<.55)kind=r()<.45?'daisy':'lupin'
     if(y>.86&&r()<.53)kind=r()<.26?'fern':'grass'
     if(kind==='flax'&&r()<.67)kind='hebe'
     const middle=Math.abs(x-.528)<.196
     if(y<.453&&Math.abs(x-.49)<.185)continue
     if(y<.505&&Math.abs(x-.44)<.13&&r()<.74)continue
     const h=Math.min((.064+.36*(y-.38))*(.67+r()*.74)*size,middle&&y>.67?(y-.659)*H:2*H)
     plant(kind,x*W,y*H,h)
   }
   for(let i=0;i<65;i++){
     const x=r(),y=.392+.11*r()
     if(y<.45&&Math.abs(x-.49)<.18)continue
     plant(r()<.5?'daisy':'hebe',x*W,y*H,size*(.049+r()*.065))
   }
   for(let i=0;i<57;i++){
     const a=r()*Math.PI,x=.546+.24*Math.cos(a),y=.591-.116*Math.sin(a)
     plant(i%3===0?'daisy':i%3===1?'grass':'hebe',x*W,y*H,size*(.06+r()*.079))
   }
   for(let side of [0,1]){
     for(let i=0;i<12;i++){
       const x=Math.abs(side-r()*.21),y=.55+r()*.43
       plant(['flax','hebe','poppy','fern','daisy','lupin'][i%6],x*W,y*H,size*(.19+r()*.23))
     }
   }
   for(let i=0;i<16;i++){
     const x=i/15+.042*r()
     plant(['poppy','hebe','daisy','lupin'][i%4],x*W,(.86+.115*r())*H,(.2+.23*r())*size*(Math.abs(x-.56)<.207?.62:1))
   }
   fauna.push({kind:'fantail',x:.318*W,y:.33*H,id:7},{kind:'tui',x:.78*W,y:.378*H,id:8})
   for(let i=0;i<7;i++)fauna.push({kind:'bee',x:(.08+r()*.84)*W,y:(.32+r()*.39)*H,id:i+3})
 }
 const remove=(items,test)=>{for(let i=items.length-1;i>=0;i--)if(test(items[i]))items.splice(i,1)}
 for(let i=0;i<marks.length;i++){
   r=rng((seed+5)*713+i*3159)
   const m=marks[i],x=m.x*W,y=m.y*H,s=m.size*.01*size,id=1000+i
   const kind=tools[m.t],radius=s*.55
   if(kind==='erase'||kind==='pond'||kind==='fish'){
     if(kind!=='fish'||!water.some(p=>Math.hypot((x-p.x)/p.rx,(y-p.y)/p.ry)<.88))remove(flora,f=>Math.hypot(f.x-x,f.y-.48*f.h-y)<radius*1.24||Math.hypot(f.x-x,f.y-y)<radius)
     if(kind==='erase'){
       remove(fauna,f=>Math.hypot(f.x-x,f.y-y)<radius)
       remove(water,f=>Math.hypot(f.x-x,f.y-y)<radius)
     }else if(kind==='pond')water.push({x,y,rx:s*.64,ry:s*.39,id})
   }
   if(m.t===8||m.t===9)continue
   if(m.t>=10&&m.t<14){
     if(kind==='fish'&&!water.some(p=>Math.hypot((x-p.x)/p.rx,(y-p.y)/p.ry)<.88))water.push({x,y,rx:s*.84,ry:s*.52,id})
     if(fauna.filter(f=>f.kind===kind).length>={tui:4,fantail:4,bee:18,fish:12}[kind])continue
     fauna.push({x,y,id,kind,scale:m.size/22})
   }else{
     const multi=kind==='mix'
     for(let j=0;j<(multi?3:1);j++){
       const pick=multi?['daisy','poppy','lupin','hebe','flax','chatham'][Math.floor(r()*6)]:kind
       const h=s*(.92+r()*.38)
       plant(pick,x+(j===0?0:(j===1?-.29:.29)*s),y+h*(.6+r()*.13),h,m.born??-5)
     }
   }
 }
 return {flora:flora.sort((a,b)=>a.y-b.y),water,fauna}
}
export function encode(state){
 let raw=''
 for(const m of state.marks){
   const x=Math.round(m.x*1023),y=Math.round(m.y*1023)
   raw+=String.fromCharCode(m.t+(m.start?16:0),m.size,x>>2,y>>2,((x&3)<<2)+(y&3))
 }
 return ['b1',state.seed.toString(36),+state.empty,state.hour,btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')].join('.')+(state.aspect?'.'+state.aspect:'')
}
export function decode(hash){
 try{
   const [id,key,empty,hour,payload,aspect,extra]=hash.split('.')
   if(aspect!=null&&(!/^[0-9]{1,6}$/.test(aspect)||+aspect<1))return null
   if(id!=='b1'||!(/^[a-z0-9]{1,6}$/).test(key)||!/^[01]$/.test(empty)||!/^[012]$/.test(hour)||extra!=null||payload.length>4000)return null
   const bytes=Uint8Array.from(atob(payload.replaceAll('-','+').replaceAll('_','/')),s=>s.charCodeAt(0))
   if(bytes.length%5||bytes.length>2500)return null
   const marks=[]
   for(let i=0;i<bytes.length;i+=5){
     const [flags,size,a,b,tails]=bytes.subarray(i,i+5)
     if(flags>=32||(flags&15)>=tools.length||size<10||size>40||tails>15)return null
     marks.push({t:flags&15,size,x:(a*4+(tails>>2))/1023,y:(b*4+(tails&3))/1023,start:!!(flags&16)})
   }
   return {...(aspect?{aspect:+aspect}:{}),seed:parseInt(key,36),empty:!!+empty,hour:+hour,marks}
 }catch{return null}
}
