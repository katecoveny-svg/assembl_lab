// The coastal pavilion is an architectural concept with two authored exposures.
// Only the water surface is simulated. Use the same view on all rendering tiers.
const cuts = {
  wide: {w:1672,h:941,mask:[[340,619],[410,610],[1672,783],[1672,941],[1189,941],[590,753],[476,703],[358,669]]},
  tall: {w:941,h:1672,mask:[[101,914],[122,915],[941,1037],[941,1672],[168,1672],[174,1380],[144,1182],[114,1090]]}
}
export function createCoast({reduced,portrait}) {
  const root = document.documentElement
  const layer = document.getElementById('coast-study')
  const photo = layer.querySelector('.coast-photo')
  const status = layer.querySelector('[role=status]')
  const button = document.getElementById('coast-light')
  let on=false, shown='', desired='', tone='day', pool, load=0
  function fit(cut) {
    const {w,h}=cuts[cut], scale=Math.max(innerWidth/w,innerHeight/h)
    const width=Math.ceil(scale*w), height=Math.ceil(scale*h)
    Object.assign(photo.style, {width:width+'px',height:height+'px',
      left:Math.round((innerWidth-width)*(cut==='wide' ? .49 : .45))+'px',
      top:Math.round((innerHeight-height)*(cut==='wide' ? .55 : .5))+'px'})
  }
  function label() {
    const dusk=tone==='dusk'
    button.textContent=dusk?'View by day':'View at dusk'
    button.setAttribute('aria-pressed',String(dusk))
    button.disabled=false
  }
  async function surface(cut,seq) {
    if(reduced||navigator.connection?.saveData)return
    try {
      const {mountPool}=await import('./coast-pool.js?v=coast1')
      if(!on||seq!==load)return
      const {w,h,mask}=cuts[cut]
      pool=mountPool(photo,mask.map(([x,y])=>[x/w,y/h]),{
        width:cut==='wide'?11:7,depth:7,glint:tone==='dusk' ? .68 : .32,
        strength:tone==='dusk' ? .65 : .86
      })
    } catch { /* The light study also works without canvas. */ }
  }
  async function choose(next) {
    const cut=portrait()?'tall':'wide', key=next+'-'+cut
    if(desired===key)return
    desired=key
    const seq=++load
    if(shown===key) {label();return}
    const img=new Image()
    img.alt='Coastal pavilion concept at '+(next==='dusk'?'dusk':'late afternoon')+', with a timber roof over the terrace, a pool and a view across the bay.'
    img.decoding='async'
    img.fetchPriority='high'
    if(shown)button.textContent='Changing light…'
    else status.textContent='assembling'
    button.disabled=true
    img.src='/showcase/stills/coast-'+key+'.webp'
    try {
      await img.decode()
    } catch {
      if(seq!==load||!on)return
      desired=shown
      label()
      if(!shown)button.textContent='Retry image'
      status.textContent='This view couldn’t load. Please try again.'
      return
    }
    if(seq!==load||!on)return
    status.textContent=''
    // A rotation or second tap can land during a previous light change.
    // Complete that exposure before fitting a different photograph.
    for(const stale of photo.querySelectorAll('img:not(.on)')) stale.remove()
    const old=photo.querySelector('img.on')
    old?.getAnimations?.().forEach(a=>a.finish())
    pool?.dispose();pool=null
    fit(cut)
    img.className='on'
    photo.append(img)
    old?.classList.remove('on')
    old?.setAttribute('aria-hidden','true')
    const blend=shown.endsWith(cut)&&old&&!reduced&&img.animate
    if(blend) {
      const a=img.animate([{opacity:0},{opacity:1}],{duration:560,easing:'ease-in-out'})
      a.onfinish=a.oncancel=()=>old.remove()
    } else old?.remove()
    shown=key;tone=next;label()
    surface(cut,seq)
  }
  button.addEventListener('click',()=>choose(!shown?'day':tone==='day'?'dusk':'day'))
  function resize() {
    if(!on)return
    if(shown)fit(shown.split('-')[1])
    choose(desired.split('-')[0]||tone)
  }
  addEventListener('resize',resize)
  function display(visible) {
    if(visible===on)return
    on=visible
    root.classList.toggle('coast-active',on)
    layer.hidden=button.hidden=!on
    if(on) choose(tone)
    else {
      ++load
      desired=shown=''
      pool?.dispose();pool=null
      photo.replaceChildren()
    }
  }
  return {display}
}
