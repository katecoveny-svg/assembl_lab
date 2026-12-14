import {sunPosition,sunVector,nzOffsetMinutes} from '../../roof-solar/sun.mjs'
import {clamp} from '../shared/decision.mjs'
import {journeys} from '../shared/journeys.mjs'
import {horizon} from './horizon.mjs'

// Coordinates east, up, south in metres. These dimensions also drive the
// geometry. No parcel, address or ownership record is queried.
export const lot={
  site:[-6,6,-5,5],house:[-5.6,5.45,2.02,4.83,3.13],
  deck:[-4.85,.15,-1.2,2.02,.19],pool:[.84,4.27,-3.91,1.16,.035],
  height:2.91,blades:14,chord:.23,thickness:.032,slope:22,
  walls:[[-6,-5.91,-5,5,1.72],[5.91,6,-5,5,1.72],[-6,6,-5,-4.91,1.25]]
}
const RAD=Math.PI/180
const ny=new Intl.DateTimeFormat('en-NZ',{timeZone:'Pacific/Auckland',day:'numeric',month:'short'})
export const seasons=journeys.seasons.codec
export const tiles=['Lagoon','Limestone','Basalt']
export const stone=['#3f9e9e','#afc9be','#30585f']
export const bladeCentre=i=>lot.deck[2]+(i+.5)*lot.chord
export function instant(day,quarter){
  // Convert civil wall time, including clock changes within a day.
  const civil=Date.UTC(2026,0,day,0,quarter*15)
  let stamp=civil-12*3600000
  for(let i=0;i<2;i++)stamp=civil-nzOffsetMinutes(new Date(stamp))*60000
  return new Date(stamp)
}
export function solar(day,quarter){
  const date=instant(day,quarter)
  const pos=sunPosition(date,horizon.lat,horizon.lon)
  const [e,n,u]=sunVector(pos),az=pos.azimuth
  const bin=Math.round(az/horizon.step)%horizon.angles.length
  const ridge=horizon.angles[bin]??0
  return {pos,date,dir:[e,u,-n],ridge,light:pos.elevation>ridge,
    offset:nzOffsetMinutes(date)===780?'NZDT':'NZST'}
}
function slab(o,v,lo,hi){
  if(Math.abs(v)<1e-9)return o>=lo&&o<=hi?[-Infinity,Infinity]:[Infinity,-Infinity]
  return v<0?[(hi-o)/v,(lo-o)/v]:[(lo-o)/v,(hi-o)/v]
}
export function shadeRay(x,y,z,dir,angle){
  const [a,b,c]=dir
  if(b<=0)return 'horizon'
  for(const [u,v,w,k,h] of [lot.house,...lot.walls]){
    const [tn,tf]=slab(x,a,u,v),[zn,zf]=slab(z,c,w,k)
    if(Math.max(0,tn,zn)<Math.min(tf,zf,(h-y)/b))return 'building or fence'
  }
  // Transform the ray into each blade's local axes. The same rotation is
  // applied to the mesh. Thickness still casts a shadow with blades upright.
  const [near,far]=slab(x,a,lot.deck[0],lot.deck[1])
  const dy=y-lot.height,rad=angle*RAD,A=Math.cos(rad),B=Math.sin(rad)
  const t=-dy/b,spread=(lot.chord+lot.thickness)*.5/b
  if(near>t+spread||far<t-spread)return ''
  const va=A*b+B*c,vb=-B*b+A*c
  for(let i=0;i<lot.blades;i++){
    const dz=z-bladeCentre(i)
    const [yn,yf]=slab(A*dy+B*dz,va,-lot.thickness/2,lot.thickness/2)
    const [zn,zf]=slab(-B*dy+A*dz,vb,-lot.chord/2,lot.chord/2)
    if(Math.max(0,near,yn,zn)<Math.min(far,yf,zf))return 'louvre'
  }
  return ''
}
export function exposure(rect,sun,angle,cols=27,rows=23){
  const [l,r,b,t,y]=rect
  const cells=[]
  let lit=0
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    // Offset each strip so the rows do not alias the regular louvre pitch.
    const x=l+(i+.5)*(r-l)/cols,z=b+(j+.05+.9*((.618034*i+.414214*j)%1))*(t-b)/rows
    const open=sun.light&&!shadeRay(x,y,z,sun.dir,angle)
    if(open)lit++
    cells.push(open)
  }
  return {cells,cols,rows,percent:Math.round(100*lit/(rows*cols))}
}
export const stamp=hour=>String(Math.floor(hour/4)).padStart(2,'0')+':'+String(hour%4*15).padStart(2,'0')
export function garden(s){
  const day=1+Math.round(s.t*364/100),sun=solar(day,s.clock)
  const deck=exposure(lot.deck,sun,s.open),pool=exposure(lot.pool,sun,s.open)
  const incidence=sun.light?clamp(sun.dir[1]*Math.cos(lot.slope*RAD)-sun.dir[2]*Math.sin(lot.slope*RAD)):0
  const when=ny.format(sun.date)+' · '+stamp(s.clock)+' '+sun.offset
  const roof=Math.round(100*incidence)
  const season=['Summer','Summer','Autumn','Autumn','Autumn','Winter','Winter','Winter','Spring','Spring','Spring','Summer'][new Date(Date.UTC(2026,0,day)).getUTCMonth()]
  const action=sun.light?(deck.percent<25?'A sheltered table':deck.percent>72?'An open table':'Dappled light'):'Sun below the horizon'
  return {sun,day,when,season,deck,pool,roof,action,
    headline:season+' · '+when,
    metrics:[[deck.percent+'%','Deck in sun'],[pool.percent+'%','Pool in sun'],[roof+'%','Roof angle factor']],
    notes:[action+'. '+s.open+'° louvres and '+tiles[s.lining].toLowerCase()+' pool lining.',
      'Sun '+sun.pos.elevation.toFixed(1)+'° above horizontal at '+Math.round(sun.pos.azimuth)+'° clockwise from north. Local terrain horizon '+sun.ridge.toFixed(1)+'°.',
      'The roof factor compares direct rays on a north-facing 22° roof with a surface facing the sun. It excludes weather and power output.'],
    ask:'Please compare the louvre layout, finish samples and shade at this time on the measured site.'}
}
