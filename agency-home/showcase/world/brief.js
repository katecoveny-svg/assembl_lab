// An enquiry is always a local draft. Only the explicit email link hands it
// to a mail client. A shared room carries codes and dimensions, never notes.
import {coastal,selection,describe,fitText,fit,sizeText,basePath} from '/showrooms/shared/coastal.mjs'
import {copyLink} from '/showrooms/shared/decision.mjs'
import {interest} from '/showrooms/shared/journeys.mjs'
import {unpack as readSpec,pack as writeSpec,ledger,money,lightNames,brief as specificationBrief,studioPath} from '/showrooms/shared/specification.mjs'

const $=id=>document.getElementById(id)
const servicesByName={
  'Agents':'AI agents',
  'AI agents':'AI agents',
  'Agentic AI':'agentic AI',
  'Enquiries and quotes':'help with enquiries and quotes',
  'Customer tools':'a tool for our customers',
  '3D showroom':'an interactive 3D showroom',
  'Plans and property':'plans and property',
  'Live data':'live data people can use',
  'Strategy':'strategy',
  'AI strategy':'AI strategy',
  'Campaign':'a campaign',
  // The older showcase page, still at /showcase/, names them like this.
  'Interactive 3D':'an interactive 3D experience',
  'Architecture':'an architectural walkthrough and selections schedule',
  'Service design':'service design',
  'Campaigns':'a campaign'
}
const joinServices=values=>typeof Intl.ListFormat==='function'?
  new Intl.ListFormat('en-NZ',{style:'long',type:'conjunction'}).format(values):values.join(' and ')
// The Lab's supplier worksheet asks about stock, samples and delivery.
// This is a separate business-to-business brief about building a showroom.
function exampleRoom(s,url){
  return ['Coastal House · illustrative furniture',describe(s),
    ...selection(s).map(p=>p.qty+' × '+p.name+' · '+p.id+' / '+p.finish+' ('+p.option+') · '+p.size),
    ...(s.mode||s.progress?['Example delivery check · '+fitText(s)]:[]),
    'Reopen the example',url].join('\n')
}
export function contact(go){
  const form=$('ask'),chips=[...form.querySelectorAll('.chip-btn')]
  const context=$('context'),box=$('buyer'),draft=$('draft'),body=$('copy-body')
  // One inbox for every page. Never read a recipient from a deep link or draft.
  const recipient='assemblnz@outlook.com'
  let example=null,subject='assembl',previous=''
  for(const chip of chips)chip.addEventListener('click',()=>chip.setAttribute('aria-pressed',String(chip.getAttribute('aria-pressed')!=='true')))
  function route(){
    const params=new URLSearchParams(location.hash.slice(1))
    const token=params.get('decision')
    const spec=params.get('spec')
    const room=readSpec(spec)
    const visit=interest(params)
    const state=visit?null:coastal.unpack(token)
    context.replaceChildren();context.hidden=!token&&!visit&&!spec
    for(const c of chips)c.setAttribute('aria-pressed','false')
    example=null
    if(!token&&!visit&&!spec&&location.hash!=='#ask')return
    if(room){
      // Only a bounded numeric camera can accompany the selection. Lab
      // validates it again against the occupied floor cells before use.
      const raw=params.get('eye')||''
      const [x,y,z,yaw,pitch]=(/^-?\d{1,5}(,-?\d{1,5}){4}$/.test(raw)?raw.split(',').map(Number):[])
      const eye=x>=-7000&&x<7000&&z>=-8000&&z<3300&&y>=1150&&y<=1770&&yaw>=-18000&&yaw<18000&&pitch>=-7800&&pitch<=7600?
        '&eye='+[x,y,z,yaw,pitch].join(','):''
      const returned='https://lab.assembl.co.nz'+studioPath+'#spec='+writeSpec(room)+eye
      const budget=ledger(room),side=room.side?'B':'A'
      const a=document.createElement('a'),line=document.createElement('span'),list=document.createElement('ul')
      a.href=returned;a.textContent='Coastal House · '+side+' ↗'
      line.textContent=lightNames[room.light]+' · B − A '+money(budget.delta,true)+' NZD incl GST · '+budget.count+'/12 matched'
      const current=budget.rows[room.focus][side.toLowerCase()]
      const chosen=budget.shortlist.length?budget.shortlist:[current]
      for(const item of chosen.slice(0,2)){
        const li=document.createElement('li')
        li.textContent=item.status+' · '+item.code+' · '+item.finish+' · '+item.quantity+' '+item.unit
        list.append(li)
      }
      if(chosen.length>2){
        const more=document.createElement('li')
        more.textContent='Plus '+(chosen.length-2)+' more shortlisted in the review.'
        list.append(more)
      }
      context.append(a,line,list)
      example=specificationBrief(eye?{...room,eye:{x,y,z,yaw,pitch}}:room,returned)
      chips.find(c=>c.textContent==='Architecture')?.setAttribute('aria-pressed','true')
    }else if(spec){
      context.textContent='This specification link is incomplete. Describe your project below.'
    }else if(visit){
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
      (chips.find(c=>c.textContent.trim()==='3D showroom')||chips[0]).setAttribute('aria-pressed','true')
      example=visit.description
    }else if(state){
      const url='https://lab.assembl.co.nz'+basePath+'#decision='+coastal.pack(state)
      example=exampleRoom(state,url)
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
      if(state.mode||state.progress){
        const {across,above,pivot}=fit(state)
        const margin=Math.min(across,above,pivot)
        const where=margin===across?'door width':margin===above?'door height':'turn'
        const li=document.createElement('li');li.textContent='Delivery · '+sizeText(margin)+' at the '+where
        list.append(li)
      }
      context.append(a,description,list)
      (chips.find(c=>c.textContent.trim()==='3D showroom')||chips[0]).setAttribute('aria-pressed','true')
    }else if(token){
      context.textContent='This room link is incomplete. You can still describe your project below.'
    }
    requestAnimationFrame(go)
  }
  form.addEventListener('submit',event=>{
    event.preventDefault()
    const services=chips.filter(c=>c.getAttribute('aria-pressed')==='true').map(c=>c.textContent.trim())
    const goal=$('ask-text').value.trim()
    const intro=services.length?'I’d like to discuss '+joinServices(services.map(s=>servicesByName[s]||s))+' for my business.':'I’d like to discuss a project with assembl.'
    const content=[intro,goal,example?'Example for discussion\n'+example:''].filter(Boolean).join('\n\n')
    if(content!==previous){body.value=content;previous=content}
    subject=services[0]||'assembl'
    syncEmail()
    $('draft-status').textContent='Nothing has been sent.'
    draft.showModal()
  })
  function syncEmail(){
    $('mail-link').href='mailto:'+recipient+'?subject='+encodeURIComponent('Project enquiry · '+subject)+'&body='+encodeURIComponent(body.value)
  }
  body.addEventListener('input',()=>{
    syncEmail()
    $('draft-status').textContent='Draft edited. Nothing has been sent.'
  })
  $('copy-draft').addEventListener('click',async()=>{
    const ok=await copyLink(body.value,body)
    $('draft-status').textContent=ok?'Draft copied. Nothing sent.':'Select the draft above and copy it.'
  })
  $('examples').addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0||!box.showModal)return
    e.preventDefault();box.showModal();box.scrollTop=0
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
