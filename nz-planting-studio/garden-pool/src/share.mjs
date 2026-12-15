import {brushes,initial,conflict,fit} from './model.mjs'
import {flyers} from './strokes.mjs'

// Versioned, strictly allowlisted public view. No client name, upload,
// parcel, rate, allowance, cost, approval status or derived total.
const dimensions={length:[4,12],width:[2,6],depth:[.5,3],shelf:[0,2],x:[-6,6],z:[-4,5],
  house:[4,14],span:[2,5],height:[2,5],deck:[.5,4],endBoards:[0,14,1],age:[1,15,1],month:[1,12,1]}
const options={shape:['Rectangle','Oval','L'],light:['Late sun','Dusk','Midday'],boards:['Honey','Umber','Ash','Coal','Flax','Smooth 140','Kwila 140'],
  finish:['Silvered timber','Charred','Cedar','Rustic'],stone:['Limestone','Basalt'],cleaner:[false,true],
  lining:['Lagoon','Porcelain','Basalt','Cobalt','Crystal','Ocean blue','Nature green','Aquamarine','Fibreglass']}
const marks=['Harakeke','Tī kōuka','Hebe','Pōhutukawa','Carex testacea','Marlborough rock daisy','Bougainvillea',
  'Italian cypress','Kōhūhū','Mamaku','Carex comans bronze','Harakeke purpureum','Moss','Lawn','Gravel','Paving','Pond',
  'Tūī','Pīwakawaka','Kererū','Kahukura']
// The g1 offset for length starts at 4 m. g2 adds the shorter shell and
// factory finish while preserving byte-for-byte re-opening of older studies.
const compact={...dimensions,length:[3,12]}
export function encode(s){
  const bytes=[],second=s.length<4||s.lining==='Fibreglass'
  for(const [key,[min]] of Object.entries(second?compact:dimensions))bytes.push(Math.round((s[key]-min)*(dimensions[key][2]?1:10)))
  for(const [key,list] of Object.entries(options))bytes.push(list.indexOf(s[key]))
  for(const p of [...s.items,...s.wild]){
    const x=Math.round(100*p.x)+800,z=Math.round(100*p.z)+1000
    bytes.push(marks.indexOf(p.type),x>>8,x&255,z>>8,z&255)
  }
  return (second?'g2-':'g1-')+btoa(String.fromCharCode(...bytes)).replaceAll('/','_').replaceAll('+','-').replace(/=+$/,'')
}
export function decode(token){
  try{
    const s=initial()
    if(typeof token!=='string'||!/^g[12]-[A-Za-z0-9_-]{27,2210}$/.test(token))return
    const bytes=[...atob(token.slice(3).replaceAll('_','/').replaceAll('-','+'))].map(c=>c.charCodeAt(0))
    let i=0
    for(const [key,[min,max,int]] of Object.entries(token.startsWith('g2-')?compact:dimensions)){
      s[key]=Math.round(10*min+bytes[i++]*(int?10:1))/10
      if(!(s[key]>=min&&s[key]<=max))return
    }
    for(const [key,list] of Object.entries(options)){
      s[key]=list[bytes[i++]]
      if(s[key]===undefined)return
    }
    if(!fit(s)||(bytes.length-i)%5!==0)return
    s.items=[]
    while(i<bytes.length){
      const p={type:marks[bytes[i++]],x:((bytes[i++]<<8)+bytes[i++]-800)/100,z:((bytes[i++]<<8)+bytes[i++]-1000)/100}
      if(!p.type||Math.abs(p.x)>8||p.z< -9||p.z>6||conflict(s,p))return
      if(flyers.includes(p.type)){
        if(p.z< -5+s.deck||s.wild.some(v=>v.type===p.type))return
        s.wild.push(p)
      }else if(brushes.includes(p.type))s.items.push(p)
      else return
    }
    if(s.items.length>320||encode(s)!==token)return
    return s
  }catch{return}
}
export function clientLink(s,view){
  const token=encode(s)
  if(!decode(token))return null
  const url=new URL(location.pathname,location.origin)
  url.searchParams.set('view',view.toLowerCase())
  url.hash=token
  return url.href
}
