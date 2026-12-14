import {route} from './modes.mjs?v=1'
const el=id=>document.getElementById(id)
const params=new URLSearchParams(location.search)
const film=route(params)==='film'
const jump=el('switch')
if(film){
  el('still').src='breach.svg';el('still').alt='A 3D study of a breaching humpback near a sailing yacht'
  jump.href='?mode=reef';jump.textContent='Explore fish ↗'
  await import('./studio.mjs?v=fish1')
}else{
  el('scene').classList.add('reef')
  el('sound').hidden=el('display').hidden=true
  el('edit').textContent='Options'
  el('edit').disabled=el('tides').disabled=true
  el('c').setAttribute('aria-label','Hauraki Gulf reef. Select a fish to follow it. Drag or use arrows to turn. Use pinch, plus or minus to zoom.')
  el('still').src='snapper.svg?v=3'
  el('still').alt='A simulated tāmure above the Hauraki Gulf reef'
  try{
    const {explore}=await import('./explore.mjs?v=3')
    const T=params.get('still')==='1'?null:await import('three').catch(()=>null)
    await explore(T,params)
  }catch(error){
    console.warn('Reef could not start',error)
    el('display').hidden=false;el('dive').hidden=true
    el('scene').classList.add('gallery')
    el('tides').hidden=true
    el('engine').textContent='Still view'
    el('title').querySelector('h2').textContent='Snapper'
    el('fallback').hidden=false
    el('fallback').innerHTML='The interactive reef needs Three.js and WebGL 2. <a href="?mode=film">Open the whale film</a>'
  }
}
