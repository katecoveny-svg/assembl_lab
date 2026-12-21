// The meadow is repeatable from a seed and a compact list of brush marks.
export const names=['daisy','hebe','poppy','flax','lupin','fern','grass','chatham']
export const tools=['mix',...names.slice(0,7),'pond','erase','bee','fantail','tui','fish','chatham']
export const tau=Math.PI*2
export function rng(seed){let a=seed|0;return ()=>((a=(Math.imul(1664525,a)+1013904223)|0)>>>0)/4294967296}
export function encode(state){
 let raw=''
 for(const m of state.marks){
   const x=Math.round(m.x*1023),y=Math.round(m.y*1023)
   raw+=String.fromCharCode(m.t+(m.start?16:0),m.size,x>>2,y>>2,((x&3)<<2)+(y&3))
 }
 return [state.bed?'b2':'b1',state.seed.toString(36),+state.empty,state.hour,btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')].join('.')+(state.aspect?'.'+state.aspect:'')
}
export function decode(hash){
 try{
   const [id,key,empty,hour,payload,aspect,extra]=hash.split('.')
   if(aspect!=null&&(!/^[0-9]{1,6}$/.test(aspect)||+aspect<1))return null
   if(!['b1','b2'].includes(id)||!(/^[a-z0-9]{1,6}$/).test(key)||!/^[01]$/.test(empty)||!/^[012]$/.test(hour)||extra!=null||payload.length>4000)return null
   const bytes=Uint8Array.from(atob(payload.replaceAll('-','+').replaceAll('_','/')),s=>s.charCodeAt(0))
   if(bytes.length%5||bytes.length>2500)return null
   const marks=[]
   for(let i=0;i<bytes.length;i+=5){
     const [flags,size,a,b,tails]=bytes.subarray(i,i+5)
     if(flags>=32||(flags&15)>=tools.length||size<10||size>40||tails>15)return null
     marks.push({t:flags&15,size,x:(a*4+(tails>>2))/1023,y:(b*4+(tails&3))/1023,start:!!(flags&16)})
   }
   return {...(id==='b2'?{bed:true}:{}),...(aspect?{aspect:+aspect}:{}),seed:parseInt(key,36),empty:!!+empty,hour:+hour,marks}
 }catch{return null}
}
