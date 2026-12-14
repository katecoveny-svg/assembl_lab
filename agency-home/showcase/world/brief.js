// An enquiry is always a local draft. Only the explicit email link hands it
// to a mail client. A shared room carries codes and dimensions, never notes.
import {coastal,selection,describe,brief,basePath} from '/showrooms/shared/coastal.mjs'
import {copyLink} from '/showrooms/shared/decision.mjs'
import {interest} from '/showrooms/shared/journeys.mjs'

const $=id=>document.getElementById(id)
export function contact(go){
  const form=$('ask'),chips=[...form.querySelectorAll('.chip-btn')]
  const context=$('context'),box=$('buyer'),draft=$('draft'),body=$('copy-body')
  let example=null
  for(const chip of chips)chip.addEventListener('click',()=>chip.setAttribute('aria-pressed',String(chip.getAttribute('aria-pressed')!=='true')))
  function route(){
    const params=new URLSearchParams(location.hash.slice(1))
    const token=params.get('decision')
    const visit=interest(params)
    const state=visit?null:coastal.unpack(token)
    context.replaceChildren();context.hidden=!token&&!visit
    example=null
    if(!token&&!visit&&location.hash!=='#ask')return
    if(visit){
      const a=document.createElement('a'),description=document.createElement('span')
      a.textContent=visit.title+' ↗';a.href=visit.url
      description.textContent=visit.topic
      context.append(a,description)
      if(visit.lines.length){
        const list=document.createElement('ul')
        for(const value of visit.lines){
          const li=document.createElement('li');li.textContent=value;list.append(li)
        }
        context.append(list)
      }
      chips[0].setAttribute('aria-pressed','true')
      example=visit.description
    }else if(state){
      const url='https://lab.assembl.co.nz'+basePath+'#decision='+coastal.pack(state)
      example=brief(state,url)
      const a=document.createElement('a')
      a.textContent='Coastal House ↗';a.href=url
      const description=document.createElement('span')
      description.textContent=describe(state)
      const list=document.createElement('ul')
      for(const item of selection(state)){
        const li=document.createElement('li')
        li.textContent=item.qty+' × '+item.name+' · '+item.finish+' · '+item.option
        list.append(li)
      }
      context.append(a,description,list)
      chips[0].setAttribute('aria-pressed','true')
    }else if(token){
      context.textContent='This room link is incomplete. You can still describe your project below.'
    }
    requestAnimationFrame(go)
  }
  form.addEventListener('submit',event=>{
    event.preventDefault()
    const services=chips.filter(c=>c.getAttribute('aria-pressed')==='true').map(c=>c.textContent.trim())
    const goal=$('ask-text').value.trim()
    const intro=services.length?'I’m interested in '+services.join(', ')+'.':'I’d like to discuss a project with assembl.'
    const content=[intro,goal,example?'Example for discussion\n'+example:''].filter(Boolean).join('\n\n')
    body.value=content
    $('mail-link').href='mailto:assembl@assembl.co.nz?subject='+encodeURIComponent('Project enquiry · '+(services[0]||'assembl'))+'&body='+encodeURIComponent(content)
    $('draft-status').textContent='Nothing has been sent.'
    draft.showModal()
  })
  $('copy-draft').addEventListener('click',async()=>{
    const ok=await copyLink(body.value,body)
    $('draft-status').textContent=ok?'Draft copied. Nothing sent.':'Select the draft above and copy it.'
  })
  $('examples').addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0||!box.showModal)return
    e.preventDefault();box.showModal()
  })
  for(const d of [box,draft]){
    d.querySelector('.close').addEventListener('click',()=>d.close())
    d.addEventListener('click',e=>{
      if(e.target!==d)return
      const r=d.getBoundingClientRect()
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
    })
  }
  // A failed script must never send a visitor's input as a URL parameter.
  // The plain email link remains available until the draft can be reviewed.
  if(typeof draft.showModal==='function'){
    form.querySelector('button[type=submit]').disabled=false
    $('direct-contact').hidden=true
    $('draft-note').hidden=false
    form.classList.add('can-draft')
  }
  addEventListener('hashchange',route)
  route()
}
