import {space,craft} from './equipment.mjs'
import {coatings,hardware} from './deck.mjs'
import {schemes} from './palettes.mjs'
const [rib,ski]=Object.keys(craft)
export const stops=[
  ['Above','Come aboard','Explore a 20.4 m flybridge concept. Drag to look around, try finishes at each stop and share your shortlist at the end.'],
  ['Above','From the air','Compare deck colours against the roof glazing and sun pads.',['deck',['Teak','Silvered teak']]],
  ['Exterior','Choose a hull','Keep this angle and watch the highlight along the shoulder change.',['hull',['Deep jade','Pacific pearl','Kauri bronze']],['coating',Object.keys(coatings)]],
  ['Rails','Along the rail','Match the handrail, feet and cleats to the paint. Drag for a closer look.',['hardware',Object.keys(hardware)]],
  ['Platform','What fits aft?',null,['cargo',['Clear',rib,ski]],['extension',[0,.4]]],
  ['Saloon','Inside at anchor','Compare the upholstery, cabinetry and stone together under the same light.',['palette',Object.keys(schemes)]],
  ['Joinery','At the helm seats','Compare the stitched hide, curved timber and contrasting pocket on each chair. Drag to inspect the fittings.',['palette',Object.keys(schemes)]],
  ['Upper lounge','Up on the flybridge','Look down the teak deck to the second helm. Compare the covered lounge with the open sky.',['skyOpen',[false,true]]],
  ['Upper table','Drinks on deck','See how stone and woven cushions change in evening light.',['palette',Object.keys(schemes)],['light',['Afternoon','Sunset','Blue hour']]],
  ['Upper helm','Take the helm','Try the panoramic display. All readings are simulated.',['sounder',['Radar','Sonar','Energy','Engines']]],
  ['Lounge','Stay for sunset','Watch the cabin lights and table lamp change with the sky.',['light',['Afternoon','Sunset','Blue hour']]],
  ['Harbour','Your shortlist','Email Assembl about this concept or send the shortlist to your own builder for pricing and a fit check.']
]
export function readChoices(query){
  const state={skyOpen:false,style:'Flybridge',drive:'Panoramic',sounder:'Radar',hull:'Deep jade',light:'Afternoon',palette:'Bay linen'}
  for(const [,,, ...fields] of stops)for(const [key,values] of fields){
    const v=values.find(a=>String(a)===query.get(key))
    if(v!==undefined)state[key]=v
  }
  return {...state,...schemes[state.palette]}
}
export function shareURL(state,href){
  const u=new URL('./',href)
  u.searchParams.set('tour','1')
  for(const [,,, ...fields] of stops)for(const [key] of fields)u.searchParams.set(key,state[key])
  return u.href
}
function fit(s){
  if(s.cargo==='Clear')return 'Try a tender or jet ski with 50 mm per edge. Concept deck only.'
  const f=space(s),mm=x=>Math.abs(x)+' mm '+(x<0?'short':'spare')
  return 'Across '+mm(f.side)+' · depth '+mm(f.end)+'. Includes 50 mm per edge. Footprint only. Check loads and access separately.'
}
export function voyage(s,update,view){
  const card=document.getElementById('voyage')
  document.body.classList.add('touring')
  let i=0
  function draw(move){
    const [pose,title,copy,...fields]=stops[i]
    const end=i===stops.length-1
    const node=(tag,text,parent=card)=>{
      const el=document.createElement(tag)
      el.textContent=text
      parent.append(el)
      return el
    }
    const button=(name,fn,parent)=>{
      const el=node('button',name,parent)
      el.onclick=fn
      return el
    }
    card.replaceChildren()
    const info=node('div','')
    node('small',end?'ASSEMBL   /   20.4 M':i?'ON BOARD   /   '+String(i).padStart(2,'0')+' OF '+String(stops.length-2).padStart(2,'0'):'BAY OF ISLANDS   /   20.4 M',info)
    const heading=node('h2',title,info)
    heading.tabIndex=-1
    node('p',copy??fit(s),info)
    const options=node('div','')
    for(const [key,values] of fields){
      const row=node('div','',options)
      row.className='choices'
      for(const value of values){
        const name=key==='skyOpen'?(value?'Open sky':'Hardtop'):key==='extension'?(value?'Add 400 mm':'Standard platform'):value===ski?'Sea-Doo Spark':value
        const b=button(name,()=>{
          if(s[key]===value)return
          const patch=key==='palette'?{palette:value,...schemes[value]}:{[key]:value}
          s={...s,...patch}
          update(patch)
          draw(false)
          card.querySelectorAll('.choices button')[index].focus({preventScroll:true})
        },row)
        const index=card.querySelectorAll('.choices button').length-1
        b.setAttribute('aria-pressed',String(s[key]===value))
      }
    }
    if(end){
      const link=shareURL(s,location.href)
      const brief=['Assembl · 20.4 m flybridge concept',s.hull+' / '+s.coating+' / '+s.hardware+' fittings',s.deck+' / '+s.palette+' / '+s.fabric+' / '+s.trim+' / '+s.top,(s.skyOpen?'Open sky':'Hardtop')+' / '+s.drive+' / '+s.sounder+' / '+s.light,s.cargo+' / platform +'+s.extension+' m',fit(s),link].join('\n')
      node('p',brief.split('\n').slice(1,5).join(' · '),options)
      const copy=button('Copy tour link',async()=>{
        try{await navigator.clipboard.writeText(link);copy.textContent='Link copied'}
        catch{const field=node('input','',options);field.readOnly=true;field.value=link;field.select()}
      },options)
      const email=node('a','Send to my builder ↗',options)
      email.href='mailto:?subject=Assembl%20yacht%20fit-out%20enquiry&body='+encodeURIComponent('Could you review and price this concept?\n\n'+brief)
      email.title='Add your builder’s address in your email app'
      const ask=node('a','Enquire with Assembl ↗',options)
      ask.href='mailto:assembl@assembl.co.nz?subject=Yacht%20studio%20enquiry&body='+encodeURIComponent('Please contact me about this yacht concept.\n\n'+brief)
    }
    const nav=node('div','')
    nav.className='journey'
    if(i)button('Back',()=>{i--;draw(true)},nav)
    button(!i?'Start tour →':end?'Replay ↻':i===stops.length-2?'Shortlist →':'Next →',()=>{i=end?0:i+1;draw(true)},nav).className='go'
    if(move){
      card.scrollTop=0
      requestAnimationFrame(()=>{view(pose);heading.focus({preventScroll:true})})
    }
  }
  draw(true)
}
