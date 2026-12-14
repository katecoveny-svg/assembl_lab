// Decision URLs contain only allow-listed integer ticks. They cannot carry
// personal details, private drawings, arbitrary URLs, quotes or addresses.
export const VERSION=1
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const ease=x=>x*x*(3-2*x)
export const phase=(p,a,b)=>ease(clamp((p-a)/(b-a)))
export function schema(name,spec){
  const keys=Object.keys(spec)
  const make=()=>Object.fromEntries(keys.map(k=>[k,spec[k][2]]))
  function checked(key,v){
    const [lo,hi]=spec[key]
    return Number.isSafeInteger(v)&&v>=lo&&v<=hi
  }
  function pack(s){
    if(!keys.every(k=>checked(k,s[k])))throw RangeError('Invalid scene state')
    return ['v'+VERSION,name,...keys.map(k=>s[k].toString(36))].join('.')
  }
  function unpack(token){
    if(typeof token!=='string'||token.length>360||!/^[a-z0-9.-]+$/.test(token))return null
    const [version,scene,...values]=token.split('.')
    if(version!=='v'+VERSION||scene!==name||values.length!==keys.length)return null
    const obj=make()
    for(const [i,v] of values.entries()){
      const key=keys[i],num=parseInt(v,36)
      if(!checked(key,num)||num.toString(36)!==v)return null
      obj[key]=num
    }
    return obj
  }
  pack(make())
  return {name,make,pack,unpack,spec}
}

export function sceneStore(codec,loc=window.location){
  const key='assembl:decision:'+codec.name+':v'+VERSION
  const params=new URLSearchParams(loc.hash.slice(1))
  const shared=codec.unpack(params.get('decision'))
  const read=()=>{try{return codec.unpack(localStorage.getItem(key))}catch{return null}}
  const saved=read()
  let state=(params.has('decision')?shared:saved)??codec.make()
  return {
    get value(){return state},get token(){return codec.pack(state)},
    source:shared?'shared':params.has('decision')?'invalid':saved?'saved':'new',read,
    patch(change){
      const next={...state,...change}
      codec.pack(next)
      state=next
      // Loading someone else's link never silently overwrites a local save.
      if(loc.hash.startsWith('#decision=')){
        try{history.replaceState(history.state,'',loc.pathname+loc.search)}catch{}
      }
      return state
    },
    save(){
      try{localStorage.setItem(key,codec.pack(state));return true}catch{return false}
    },
    url(base=loc.origin+loc.pathname){
      const u=new URL(base,loc.origin);u.hash='decision='+codec.pack(state);return u.href
    }
  }
}

// Only explicit play advances a study. Pause on tab change. The end position
// and intermediate frames are functions of time, independent of draw rate.
export function playhead({get,set,done=()=>{},duration=7000,step=1}){
  let id=0,elapsed=0,then=null,start=0
  function pause(){
    if(id)cancelAnimationFrame(id)
    id=0;then=null
    document.removeEventListener('visibilitychange',visibility)
  }
  function visibility(){if(document.hidden){pause();done()}}
  function frame(now){
    if(then!=null)elapsed+=Math.min(now-then,180)
    then=now
    const value=Math.min(100,Math.round((start+elapsed*100/duration)/step)*step)
    if(value!==get())set(value)
    if(value>=100){pause();done()}else id=requestAnimationFrame(frame)
  }
  return {pause,get playing(){return !!id},play(){
    pause();elapsed=0
    start=get()>=100?0:get()
    set(start)
    document.addEventListener('visibilitychange',visibility)
    id=requestAnimationFrame(frame)
  }}
}

export function download(blob,filename){
  if(!blob)throw Error('This browser did not create a file.')
  const a=document.createElement('a'),url=URL.createObjectURL(blob)
  a.download=filename;a.href=url;document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
export async function copyLink(url,field){
  try{await navigator.clipboard.writeText(url);return true}
  catch{field.value=url;field.hidden=false;field.focus();field.select();return false}
}
export const csv=rows=>rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n'
