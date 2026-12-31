// Plain-text state only. Never concatenate a dedication into markup.
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null
const glyphs=s=>segmenter?Array.from(segmenter.segment(s),g=>g.segment):Array.from(s)
export const count=s=>glyphs(s).length
export const limits={to:40,say:240,by:40}
export const cameras=['cinema','tower','crown','water','viaduct','east','bridge','above']
export function clean(s,field){
 const input=String(s??'').slice(0,4096).replace(/\r\n?/g,'\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g,' ').trim()
 return glyphs(field==='say'?input:input.replace(/\s+/gu,' ')).slice(0,limits[field]).join('')
}
export function restore(url,seed=''){
 const u=new URL(url), hash=new URLSearchParams(u.hash.slice(1))
 const data=hash.has('ny')||hash.has('say')?hash:seed?new URLSearchParams(seed):u.searchParams
 const from=data.get('from')??hash.get('from')??u.searchParams.get('from')
 const sky=data.get("sky")
 return {sky:['aurora','ember'].includes(sky)?'aurora':"auckland",to:clean(data.get('to'),'to'),say:clean(data.get('say'),'say'),by:clean(data.get('by'),'by'),
  from:cameras.includes(from)?from:'cinema', music:data.get('music')!=='0'}
}
export function encode(state){
 const p=new URLSearchParams({ny:'2027',from:cameras.includes(state.from)?state.from:'cinema',music:state.music?'1':'0'})
 if(state.sky==='aurora'||state.sky==='ember')p.set("sky","aurora")
 for(const key of Object.keys(limits))if(clean(state[key],key))p.set(key,clean(state[key],key))
 return p.toString()
}
export function link(url,state){
 const u=new URL(url)
 u.search='';u.hash=encode(state)
 return u.href
}
// Balance reading time, favouring a pause at punctuation or a word boundary.
// grapheme segmentation keeps joined emoji and macrons together.
export function pages(text){
 const chars=glyphs(text.replace(/\s+/gu,' ').trim()),parts=[]
 for(let left=Math.ceil(chars.length/88);left>1;left--){
  const target=Math.round(chars.length/left)
  let at=target,best=Infinity
  for(let i=target-11;i<=target+11;i++){
   const cost=Math.abs(i-target)+(/\s/u.test(chars[i])?(/[.!?…。]/u.test(chars[i-1])?-6:0):14)
   if(cost<best){best=cost;at=i}
  }
  parts.push(chars.splice(0,at).join('').trim())
 }
 if(chars.length)parts.push(chars.join('').trim())
 return parts.filter(Boolean)
}
export function angle(mode,t,reduced=false){
 if(mode!=='cinema')return mode
 if(reduced)return 'tower'
 return t<9.9?'tower':t<16.5?'water':t<20.5?'crown':t<28.5?'bridge':t<31.5?'viaduct':t<34.45?'above':'tower'
}
export function plan({to,say,by}){
 const cards=pages(say||'I hope we get more of those long evenings when nobody wants to go home.')
 const sparks=/^[\p{Script=Latin}0-9 .&’'!-]+$/u.test(to)&&Array.from(to).length<=16?to:'Happy New Year'
 const first=[0,20.65,15.95,10.35][cards.length]
 const letters=cards.length===3?'':sparks
 const frames=cards.map((text,i)=>({
  start:first+i*(28.48-first)/cards.length,end:first+(i+1)*(28.48-first)/cards.length,
  text,tag:i===0?(to?'For '+to:'My wish for 2027'):'',sign:i===cards.length-1?by:''
 }))
 return {letters,frames}
}
