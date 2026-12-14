import {route} from './modes.mjs?v=4'
const el=id=>document.getElementById(id)
const params=new URLSearchParams(location.search)
const shore=route(params)==='shore'
const jump=el('switch')
const load=el('launch')
if(shore){
  jump.href='?mode=reef'
  jump.textContent='Explore fish ↗'
  el('tides').hidden=true
  load.querySelector('span').textContent='Reading Auckland tides…'
}else{
  el('scene').classList.add('reef')
  el('c').setAttribute('aria-label','Hauraki Gulf reef. Select a fish to follow it. Drag or use arrows to turn. Use pinch, plus or minus to zoom.')
}
try{
  if(shore){
    const {openShore}=await import('./shore.mjs?v=1')
    await openShore(params)
  }else{
    const [{explore},T]=await Promise.all([import('./explore.mjs?v=4'),
      params.get('still')==='1'?null:Promise.race([import('three').catch(()=>null),new Promise(resolve=>setTimeout(resolve,10000,null))])])
    await explore(T,params)
  }
}catch(error){
  console.warn('Ocean Studio could not start',error)
  el('display').hidden=false
  el('dive').hidden=el('tides').hidden=el('edit').hidden=true
  el('engine').textContent=shore?'Auckland predictions unavailable':'The reef could not load'
  el('fallback').hidden=false
  el('fallback').innerHTML='<a href="">Try again</a> · <a href="../waitemata-tides/tables/">Read the Auckland tide tables</a> · <a href="?mode=reef&still=1">Fish guide</a>'
}finally{load.hidden=true}
