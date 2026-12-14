import {clamp,phase} from '../shared/decision.mjs'
import {journeys} from '../shared/journeys.mjs'
import {space} from '../../architecture/yacht/src/equipment.mjs'
import {solar,stamp} from './seasons.mjs'

const lerp=(a,b,t)=>a+(b-a)*t
const mm=n=>(n>0?'+':'')+Math.round(n)+' mm'
const duration=h=>Math.floor(Math.round(h*60)/60)+' h '+String(Math.round(h*60)%60).padStart(2,'0')+' min'
export const date='14 Dec 2026'
export const baseBoat={length:20.4,width:5.5,draft:1.45}
export const refits=['Cockpit galley','Flybridge lounge','Both']
export const berth=journeys.berth.codec
export const track=[[0,-3.65,1.02],[.17,-2.64,.15],[.48,-.42,-.69],[.81,2.06,-.58],[1,3.49,-1.28]]
// This is a deliberately schematic spline, without GPS or chart coordinates.
export function point(u){
  const i=track.findIndex(([t])=>t>=u),k=Math.max(1,i)
  const a=track[k-1],b=track[k]
  const d=(u-a[0])/(b[0]-a[0])
  return [lerp(a[1],b[1],d),lerp(a[2],b[2],d)]
}
export function passage(s){
  const fit=space({...baseBoat,cargo:'Custom envelope',extension:s.ext/100,
    customLength:s.length/100,customBeam:s.beam/100,margin:s.margin})
  const p=s.t/100,progress=clamp((p-.12)/.88)
  const leg=1-Math.abs(progress*2-1)
  const [x,z]=point(leg)
  const [x1,z1]=point(clamp(leg-.035)),[x2,z2]=point(clamp(leg+.035))
  const yaw=Math.atan2(z1-z2,x2-x1)+Math.PI*phase(progress,.47,.53)
  const nm=s.leg*2,time=nm/s.speed,litres=time*s.burn
  const where=p<.12?'At the berth':s.t===100?'Back at the berth':progress<.47?'Outward leg':progress<=.53?'Man O’ War':'Return leg'
  const gap=Math.min(fit.side,fit.end)||0,status=gap<0?'Overlap':gap===0?'At limit':'Within outline'
  const ask=gap<0?'Please review the tender outline and the platform option before quoting.':'Please confirm the swept space, restraints, loads and the refit specification with the yard.'
  return {fit,gap,x,z,yaw,leg,progress,nm,time,litres,where,status,ask,
    headline:where+' · '+(progress*nm).toFixed(1)+' of '+nm+' nm',
    metrics:[[mm(gap),'Tightest margin'],[duration(time),'Return time'],[Math.round(litres)+' L','Return fuel']],
    notes:[refits[s.refit]+' with '+(s.ext?s.ext+' cm extension':'standard platform')+'.',
      'Platform '+fit.across.toFixed(3)+' × '+fit.depth.toFixed(2)+' m. Tender '+fit.length.toFixed(2)+' × '+fit.beam.toFixed(2)+' m with '+s.margin+' mm on each side.',
      status+' after allowances. Across '+mm(fit.side)+', fore and aft '+mm(fit.end)+'.',
      'Two equal legs of '+s.leg+' nautical miles at '+s.speed+' knots and '+s.burn+' litres per hour total. '+duration(time)+' and '+litres.toFixed(1)+' litres underway. Excludes stops, reserves and conditions.']}
}

export const building=journeys.build.codec
export const stages=['Set out','Foundations','Delivery','Module set','Roof & screens','Handback']
export const sites=['West bay','East bay']
export const paths=['Front path','Side route']
export function assembly(s){
  const p=s.t/100,w=s.module/100,gate=s.gate/100
  const ix=[0,14,35,54,72,92].filter(v=>s.t>=v).length-1
  const working=ix===2||ix===3,margin=150
  const spare=Math.round((gate-w)*1000)-2*margin
  const blocked=working&&spare<0,fit=spare>=0
  const area=s.yard===0?-1.76:1.76,gateX=area
  // The two transfers share the same opening. A narrow opening holds both
  // modules outside. The final example assumes that issue was resolved.
  const targetX=-Math.sign(area)*(w+.118)/2,otherX=-targetX
  const second=p>=.55&&fit
  const transfer=second?(p-.55)/.17:(p-.35)/.20
  const u=clamp(transfer)
  const z=lerp(4.64,blocked?4.28:2.41,phase(u,0,.335))
  const lift=fit?phase(u,.395,.835):0
  const height=fit?Math.sin(Math.PI*phase(u,.28,.982))*1.82:0
  const dest=second?otherX:targetX
  const mx=lerp(gateX,dest,lift),mz=lerp(z,-1.47,lift)
  const my=.828-.327*lift+height
  const placed=!working?(p>=.72?2:0):second?1:0
  const trailerZ=z+2.69*phase(u,.474,.811)
  const hook=fit&&working&&u>=.262&&u<=.981
  const route=working?(s.corridor===0?'Front closed':'Side route shown'):'Front open'
  const routeDetail=working
    ?(s.corridor?'The front path is closed in this example. The dotted side route needs owner and access review.':'The example delivery zone intersects the front path. Compare the temporary side route.')
    :'The front path is shown outside the delivery interval.'
  const phaseName=blocked?'Hold at gate':stages[ix]
  return {ix,working,spare,fit,blocked,gateX,otherX,targetX,mx,my,mz,z,height,lift,w,gate,route,phaseName,margin,placed,u,hook,trailerZ,
    headline:'Stage '+(ix+1)+' / 6 · '+phaseName,
    metrics:[[mm(spare),'Gate remainder'],[sites[s.yard],'Delivery'],[route,'Access']],
    notes:[phaseName+' · '+Math.round(s.t)+'% of the illustrative sequence. '+sites[s.yard]+' selected.',
      'Opening '+gate.toFixed(2)+' m, module '+w.toFixed(2)+' m, assumed '+margin+' mm on each side. '+(fit?'Remaining '+mm(spare)+'.':'Opening short by '+(-spare)+' mm. The later stages assume this is resolved.'),
      routeDetail,'The translucent area marks a conceptual working zone. It does not determine a lift radius or public access approval.'],
    ask:fit?'Confirm access dimensions, the delivery window and an alternative walking route with the project team.':'Review the opening or module size and agree a new access snapshot before progressing.'}
}

export const stay=journeys.stay.codec
export const seasons=['Summer','Autumn','Winter','Spring'],weather=['Clear','Rain','Wind'],access=['Steps','Step-free request'],pastimes=['Garden','Food','Sketching']
const calendar=[17,108,199,290]
const days=['Fri','Sat','Sun']
// Metres, in the same model frame used by both the overhead drawing
// and the 3D walkway. Entries run from the garden to the door.
export const arrivals=[
  [[-4.731,.097,4.759],[-4.731,.097,3.042],[-.735,.095,3.042],[-.735,.095,2.348],
    ...Array.from({length:5},(_,i)=>[-.735,.134*(i+1)+.032,2.204-i*.317]),[-.735,.69,.542],[-.434,.691,.302]],
  [[-4.731,.097,4.759],[-4.731,.097,1.583],[3.737,.734,1.583],[3.737,.734,.302],[-.434,.734,.302]]
]
export const weekendPoints=[[0,'Arrive'],[6,'Supper'],[39,'Breakfast'],[50,'Afternoon'],[62,'Evening'],[96,'Brunch'],[100,'Depart']]
export function weekend(s){
  // Friday 16:00 to Sunday noon. Local solar light is calculated at the
  // same Auckland regional reference point as the backyard example.
  const quarters=64+Math.round(176*s.t/100)
  const day=Math.floor(quarters/96),clock=quarters%96
  const sun=solar(calendar[s.season]+day,clock)
  const daylight=sun.pos.elevation>1,wet=s.weather===1,windy=s.weather===2,indoors=wet||windy
  const when=days[day]+' '+stamp(clock)
  const route=s.path?'Veranda ramp':'Stone steps'
  const destination=indoors||!daylight?'Fire room':s.path?'Garden terrace':'Orchard'
  const label=pastimes[s.activity]
  const alternatives=[
    [s.path?'Raised herb beds':'Orchard walk','Pot herbs under cover'],
    ['Picnic on the veranda','Soup at the long table'],
    ['Sketch the inlet','Sketch by the windows']
  ]
  const afternoon=alternatives[s.activity][+indoors]
  const programme=[
    ['Fri 16:00','Arrive via the '+route.toLowerCase()],
    ['Fri 18:30','Welcome supper in the lodge'],
    ['Sat 09:00',wet?'Coffee in the fire room':'Breakfast on the sheltered veranda'],
    ['Sat 14:00',afternoon],
    ['Sat 19:00',s.season===2?'Winter supper by the hearth':'Shared table in the lodge'],
    ['Sun 10:00','Brunch and check-out by noon']
  ]
  const index=[64,74,132,152,172,232].filter(n=>quarters>=n).length-1
  const action=s.t===100?'Depart':programme[index][1]
  const notes=[seasons[s.season]+' · '+weather[s.weather].toLowerCase()+' scenario for '+s.group+(s.group===1?' guest.':' guests.'),
    (s.path?'Step-free route requested. Confirm slopes, doors, surfaces and bathroom access with the host.':'The example route uses stone steps. Confirm the route with the host.'),...programme.map(([d,x])=>d+' · '+x)]
  return {day,clock,sun,daylight,wet,windy,when,route,arrival:arrivals[s.path],destination,label,afternoon,programme,index,action,
    headline:when+' · '+(daylight?weather[s.weather]:'After dark'),metrics:[[seasons[s.season],'Season'],[destination,'At this time'],[s.group+' '+(s.group===1?'guest':'guests'),label]],notes,
    ask:'Please confirm the itinerary, dates, facilities and access requirements before we make arrangements.'}
}
