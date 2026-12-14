// Character control, motion and a small persistent kelp study. The year
// and cover functions are illustrative and do not predict reef health.
import {clearance} from './relief.mjs'
const {sin,cos,hypot,exp,min,max,PI}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
const mix=(x,y,k)=>x+(y-x)*k
const turn=(x,y)=>Math.atan2(sin(y-x),cos(y-x))
const storageKey='assembl.gulf.kelp.v1'
const monthMS=3600000
const initial=(now)=>({start:now,offset:0,visits:[],active:true})
function valid(s,now){
 return !!(s&&Number.isSafeInteger(s.start)&&s.start>0&&s.start<=now+60000&&
   Number.isInteger(s.offset)&&s.offset>=0&&s.offset<=1200&&Array.isArray(s.visits)&&
   s.visits.length<=4&&s.visits.every((q,i)=>Number.isFinite(q)&&q>=0&&q<=(now-s.start)/monthMS+s.offset+.01&&
     (i===0||s.visits[i-1]<=q)))
}
// Share elapsed model minutes, never a visitor's clock. Keep whole-month
// links readable. After 100 model years a 12-month offset preserves mature
// growth across the year boundary without letting a token grow forever.
export function packStudy(total,visits){
  const reduced=total>=1200?12+total%12:total
  const t=Math.floor(reduced*60+1.e-7)
  const v=visits.map(x=>clamp(Math.floor(60*(reduced-(total-x))+1.e-7),0,t))
  return [t,...v].every(x=>x%60===0)?[t,...v].map(x=>x/60).join('-'):'m'+[t,...v].join('-')
}
function unpackStudy(preview,instant){
  const minutes=/^m[0-9]{1,5}(?:-[0-9]{1,5}){0,4}$/.test(preview)
  if(!minutes&&!/^[0-9]{1,4}(?:-[0-9]{1,4}){0,4}$/.test(preview))return null
  const [age,...visits]=(minutes?preview.slice(1):preview).split('-').map(x=>Number(x)/(minutes?60:1))
  if(age>1200||visits.some(v=>v>age))return null
  const offset=Math.floor(age)
  const s={start:instant-Math.round((age-offset)*monthMS),offset,visits}
  return valid(s,instant)?s:null
}
export function reefTime(storage,now=Date.now,preview=null){
 const instant=now()
 let s=initial(instant),local=false
 // A shared canopy opens as a detached study and cannot overwrite the
 // reef saved on this device. Accept no timestamps or user identifiers.
 const decoded=preview&&unpackStudy(preview,instant)
 if(decoded)s=decoded
 else preview=null
 if(!preview)try{
   const old=JSON.parse(storage?.getItem(storageKey)||'null')
   if(valid(old,instant))s=old
 }catch{}
 function save(){
   if(preview||!storage)return
   try{storage.setItem(storageKey,JSON.stringify({start:s.start,offset:s.offset,visits:s.visits}));local=true}catch{local=false}
 }
 save()
 function read(){
   const total=max(0,(now()-s.start)/monthMS+s.offset)
   const month=Math.floor(total)%12
   const season=['Summer','Autumn','Winter','Spring'][Math.floor(month/3)]
   const life=s.visits.map(t=>clamp((total-t)/6,0,1))
   const growth=life.reduce((sum,q)=>sum+.13+.12*Math.sqrt(q),0)
   const sun=cos(total*PI/6-.31)
   const forest=.36+.4*growth+.11*sun
   const stage=life.length===0?'Open rock':Math.min(...life)<.33?'Young fronds':growth<.54?'Shelter forming':'Kelp canopy'
   return {month,total,season,stage,growth,forest,life,sun,local,shared:!!preview,
     share:packStudy(total,s.visits)}
 }
 return {read,
   add(){if(s.visits.length===4)return false;s.visits.push(read().total);save();return true},
   undo(){if(!s.visits.length)return false;s.visits.pop();save();return true},
   later(){if(s.offset>=1200)return false;s.offset++;save();return true}}
}

export function newJelly(id,size){
 const pos=[.23,.173,.9]
 return {type:3,id,size,pos,home:pos.slice(),vel:[0,0,0],yaw:-PI/2,bank:0,pitch:0,phase:.51,amplitude:.5,turn:0}
}
export function drift(a,dt,t,current){
 const u=.5+.5*sin(a.phase)
 a.phase+=3.26*dt
 const [x,y,z]=a.home
 const dest=[x+.177*sin(t*.47)*current,y+.081*sin(t*.68)+.043*u,z+.091*sin(.3*t)]
 for(let i=0;i<3;i++){
   a.vel[i]+=dt*(5.9*(dest[i]-a.pos[i])-3.1*a.vel[i])
   a.pos[i]+=a.vel[i]*dt
 }
}
// Position and bank return to each animal's autonomous solver on release.
// The nearby school still responds to its actual position while steering.
export function pilot(){
 const held=new Set(),keys=new Set(),taps=new Map()
 let subject=null,stick=[0,0],heading=0,travel=0
 function release(){
   if(subject){
     subject.controlled=false
     if(subject.type===3)subject.home=subject.pos.slice()
     else{
       subject.visited=true
       subject.home[0]=subject.pos[0]*.97
       subject.home[1]=clamp(subject.pos[1],-.18,.8)
       subject.home[2]=subject.pos[2]*.96
     }
     for(let axis=0;axis<3;axis++)subject.vel[axis]*=.33
   }
   subject=null;idle()
 }
 function idle(){held.clear();keys.clear();taps.clear();stick=[0,0]}
 function take(a){
   if(subject===a)return
   release()
   if(!a)return
   subject=a
   a.controlled=true;heading=a.yaw
   travel=0
 }
 function advance(dt,flow){
   if(!subject)return
   const a=subject,jelly=a.type===3
   // A short key tap can start and end between rendered frames on a
   // slower device. Keep the first fraction of a stroke in model time.
   for(const [k,left] of taps){
     if(left>0){taps.set(k,left-dt);continue}
     taps.delete(k)
     if(!held.has(k))keys.delete(k)
   }
   const x=clamp(stick[0]+Number(keys.has('d'))-Number(keys.has('a')),-1,1)
   const y=clamp(stick[1]+Number(keys.has('w'))-Number(keys.has('s')),-1,1)
   const dive=Number(keys.has('e'))-Number(keys.has('q'))
   heading+=x*dt*(jelly?1.98:2.35)
   const speed=[.93,.78,1.38,.55][a.type]
   const pulse=.5+.5*sin(a.phase)
   const push=(y<0?.45*y:y)*speed*(jelly?.58+.64*pulse:1)
   const dy=(jelly?.39:speed*.68)*dive
   const angle=turn(a.yaw,heading)
   const roll=clamp(angle*2.12,-1,1)
   a.yaw+=angle*(1-exp(-7*dt))
   const v=[-cos(a.yaw)*push,dy,sin(a.yaw)*push]
   const before=a.pos.slice()
   for(let i=0;i<3;i++){
     a.vel[i]=mix(a.vel[i],v[i],1-exp(-(jelly?3.6:6.3)*dt))
     a.pos[i]+=a.vel[i]*dt
   }
   const radius=hypot(a.pos[0],a.pos[2])
   if(radius>4.45){a.pos[0]*=4.45/radius;a.pos[2]*=4.45/radius}
   // Keep the visitor off the high reef ledges and within the lit water.
   const floor=max(-.47,clearance(a.pos[0],a.pos[2])+(jelly?.26:.15))
   a.pos[1]=clamp(a.pos[1],floor,1.31)
   travel+=hypot(...a.pos.map((p,i)=>p-before[i]))
   a.pitch=mix(a.pitch,-.5*dive,1-exp(-6*dt))
   a.turn=roll;a.bank=mix(a.bank,roll*.42,1-exp(-4*dt))
   a.amplitude=mix(a.amplitude,.33+.77*Math.abs(y)+.34*Math.abs(x),1-exp(-7*dt))
   a.phase+=dt*(jelly?3.34+Math.abs(y)*1.74:(3+9*speed*Math.abs(y)+2*Math.abs(x))*(.91+.09*flow))
 }
 return {take,release,idle,advance,
   press(key,down=true){
     if(down){keys.add(key);held.add(key);taps.set(key,.16)}
     else{held.delete(key);if(!taps.has(key))keys.delete(key)}
   },
   steer(x,y){stick=[clamp(x,-1,1),clamp(y,-1,1)]},
   get subject(){return subject},get distance(){return travel}}
}
