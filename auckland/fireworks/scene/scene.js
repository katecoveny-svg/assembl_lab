import {attribute,vec3} from 'three/tsl'
import {addSkyline} from './skyline.js'
// The real city at midnight, and fireworks over it. The city is the one flown over in tamaki-from-the-air; the sky, the light and the shells are here.
import * as T from 'three/webgpu'
import {open as openCity} from '../../../tamaki-from-the-air/city/city.js'
import {night as starfield,stars as fetchStars} from '../../../waitemata-tides/bay/night.js'
import {float} from 'three/tsl'
import {shells,letters,CLIMB} from './shells.js'
import {midnight as darken,lamps,smoke,LIGHTS} from './night.js'
import {SHELLS,KINDS} from './recipes.js'
import {PLACES,TOWER} from './places.js'
import {midnight as programme,LENGTH} from './show.js'
import {dots} from './word.js'
export {SHELLS,KINDS,PLACES,LENGTH}
const SEA=-.55,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),MIDNIGHT=Date.parse('2027-01-01T00:00+13:00')/1000,SOUND=343,BEGUN=2.35

// Boats out to watch: small ones closer in, bigger ones off the wharves. Where they lie is ours.
function moorings(low){
 let seed=3;const r=()=>(seed=seed*48271%2147483647)/2147483647,o=[];for(let i=0;i<(low?26:46);i++){const sail=r()<.55,far=r(),x=-900+r()*2100,z=-1330-far*330,long=sail?9+r()*6:8+r()*9;if(Math.hypot(x+70,z+1590)<150||z<-1640||Math.abs(x+90)<60)continue;o.push({x,z,turn:Math.round(((.62+(r()-.5)*.5)/(2*Math.PI)*256+256)%256),long:Math.round(long*4),wide:Math.round(long*(sail?.31:.35)*10),high:Math.round((sail?long*1.1:long*.27+1)*10),kind:sail?1:0})}
 return o
}

export async function open(canvas,{low=false,webgl=false,tick=null,home=null,stars=null,heard=null}={}){
 const extra=moorings(low);let mine=null,place=PLACES[0],look=null,t0=0,now=0,size=[canvas.clientWidth||innerWidth,canvas.clientHeight||innerHeight]
 const list=stars?await fetchStars(stars,'?r=1').catch(()=>null):null
 const city=await openCity(canvas,{low,webgl,time:MIDNIGHT,rise:1,tick,home,paint:({sky,noise,scene,renderer})=>{const n=darken({sky,noise});return {night:n,noise,boats:extra}}})
 city.set({still:true,bright:1.55,trees:1,trunks:false,quality:1})

 function attach(){
  const s=city.stage;if(!s||s===mine?.stage)return;const {scene,own:o,parts}=s,F=shells(scene,{low}),W=[letters(scene,{low}),letters(scene,{low}),letters(scene,{low})],S=smoke(scene,{noise:o.noise,night:o.night,low})
  // riding lights: a white one at the head of each mast, and now and then a warm cabin
  const B=s.boats,pts=[];let seed=11;const r=()=>(seed=seed*48271%2147483647)/2147483647
  const lit=(x,z,L,sail,near)=>{if(!near&&r()>.42)return;const y=SEA+(sail?L*1.42:L*.36+1.2);pts.push({x,y,z,size:.30,ink:[2.6,2.4,2.0]});if(near||r()<.3)pts.push({x:x+(r()-.5)*L*.3,y:SEA+L*.10+.7,z:z+(r()-.5)*L*.2,size:.42,ink:[2.4,1.35,.55]})}
  for(let i=0;i<B.x.length;i++)lit(B.x[i],B.z[i],B.long[i]/4,B.kind[i]===1,false);for(const b of extra)lit(b.x,b.z,b.long/4,b.kind===1,true)
  // Share the existing depth-tested light batch with the city and its reflection.
  const lights=addSkyline({...T,attribute,vec3},s,low,pts)
  const L=lamps(scene,pts,calm);let sky=null;if(list){sky=starfield(scene,{...s.sky,blot:()=>float(.5)},list,0);sky.dark.value=.14;sky.at(MIDNIGHT,-36.8485,174.7633,[0,-1,0],[0,-1,0]);sky.moon.visible=false}
  parts.halo.strength.value=.32;parts.halo.radius.value=.39;parts.halo.threshold.value=1.33;parts.sea.breeze.value=.50
  mine?.off();mine={lights,stage:s,F,W,S,L,sky,N:o.night,parts,off(){}}
 }
 const flares=[],due=[];let any=Math.random
 /** Which way a place in the picture lies, and where that is so many metres off. */
 const ray=new T.Vector3(),eye=new T.Vector3()
 function reach(u,v,far){const c=mine.stage.cam;eye.copy(c.position);ray.set(u*2-1,1-v*2,.5).unproject(c).sub(eye).normalize();const k=far/Math.max(Math.hypot(ray.x,ray.z),.12);return [eye.x+ray.x*k,Math.max(70,eye.y+ray.y*k),eye.z+ray.z*k]}
 const from=p=>Math.hypot(p[0]-eye.x,p[1]-eye.y,p[2]-eye.z)
 const said=(kind,at,p,more={})=>heard?.({kind,at,d:from(p),late:from(p)/SOUND,...more})

 /** One shell: up from `foot` (or the water below), and open at `p`. */
 function send(name,p,{at=now,foot=null,big=1,quick=1,quiet=false}={}){
  const R=SHELLS[name];if(!R||!mine)return null;const F=mine.F,rise=foot?clamp(Math.hypot(p[0]-foot[0],p[1]-foot[1],p[2]-foot[2])/230,.22,.9):(.42+p[1]/470)*quick,f=foot??[p[0]+(any()-.5)*46,SEA,p[2]+(any()-.5)*20],open_=at+rise,pair=R.pairs?.[Math.floor(any()*R.pairs.length)]
  F.put({kind:CLIMB,p,at,a:[6.4,4.2,1.9],b:[4.2,1.7,.3],reach:9,life:rise,k:1.6,g:.9,trail:.13,drift:[f[0]-p[0],f[1]-p[1],f[2]-p[2]],n:foot?18:54,size:1.7,glitter:.8})
  for(const b of R.breaks){const[a,c]=pair?(b.swap?[pair[1],pair[1]]:pair):[b.a,b.b];F.put({...b,p,at:open_,a,b:c,reach:b.reach*big*(.95+any()*.1),size:b.size*(.6+.4*big),drift:[(any()-.5)*9,7,(any()-.5)*9],turn:b.turn??any()*2.4-1.2})}
  const l=R.light??pair[0].map(x=>x*.62);flares.push({p,at:open_,ink:l.map(x=>x*big),last:R.last});for(let i=0;i<(low?1:2);i++)mine.S.puff([p[0]+(any()-.5)*40*big,p[1]+(any()-.5)*34*big,p[2]+(any()-.5)*40*big],open_+.05,75*big,10+any()*4,.217)
  if(!quiet){said(foot?'volley':'lift',at,f,{big,near:!foot});said('boom',open_,p,{big:big*R.boom,shell:name});if(R.crackle)said('crackle',open_+R.crackle,p,{big});if(name==='willow')said('sizzle',open_+.5,p,{big})}
  return {at,open:open_,p,name}
 }
 let turn=0,turnW=0
 const calm=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false
 let epoch=null
 const api={city,PLACES,
  startScore(at){epoch=at},
  sparkLight(p,at,ink,last=.63){flares.push({p,at,ink,last});mine?.S.puff(p,at,28,7,.192)},
  smoke(p,at,radius,life,density){mine?.S.puff(p,at,radius,life,density)},
  get stage(){return mine},get now(){return now},get place(){return place},get playing(){return due.length>0||now<api.until},until:-1,
  /** Send one up to break where you touched. u and v run 0 to 1 across and down the picture. */
  cue(u,v,name,{far,big=1,at=now,rise=1}={}){
   attach();const p=reach(u,v,far)
   return send(name,p,{at,big,quick:rise/(.42+p[1]/470)})
  },
  tap(u,v,name=null,{big=1}={}){attach();const f=place.far,p=reach(clamp(u,.02,.98),clamp(v,.03,.62),f[0]+Math.random()*(f[1]-f[0]));return send(name??KINDS[turn++%KINDS.length],p,{big})},
  /** The first two, a little way into opening, always alike. */
  begin(at=now){attach();let n=20270101;any=()=>(n=n*48271%2147483647)/2147483647;const w=size[0],h=size[1],tall=w<=h,f=place.far[0]+135,lens=mine.stage.cam.projectionMatrix.elements[5]/2
   const k=Math.min(1,w/h*1.03)/lens
   send('pohutukawa',reach(tall?.226:.256,tall?.267:.299,f),{at:at-BEGUN,quiet:true,big:Math.min(1.55,k*f*(tall?.206:.188)/110)})
   send('willow',reach(tall?.744:.744,tall?.204:.247,f+60),{at:at-BEGUN-.46,quiet:true,big:Math.min(1.6,k*(f+60)*(tall?.209:.185)/128)})
   any=Math.random},
  /** Twelve o'clock. */
  midnight(at=now){due.length=0;for(const x of programme())due.push({...x,at:at+x.t});api.until=at+LENGTH;return api.until},
  stop(){epoch=null;due.length=0;api.until=-1},
  /** A word in the sky. */
  async spell(text,{at=null,stay=3.4,v=.30,rise=.9,big=1}={}){
   attach();const words=[...text.trim()].slice(0,18).join(''),W=mine.W[turnW++%3];if(!words)return null;const d=await dots(words,{most:Math.min(W.most*(low?.92:.60),260*[...words].length+120)});if(!d.stars.length)return null
   const[w,h]=size,c=mine.stage.cam,D=(place.far[0]+place.far[1])/2,lens=mine.F.lens.value/ (mine.stage.pixels?.[2]||1),mpp=D/lens,span=Math.min(w*(w<h?.86:.62),h*(w<h?.15:.24)/Math.max(d.tall,.02))*mpp*big
   const mid=reach(.5,(place.id==="tower"||place.id==="crown")?Math.min(v,w<h?.230:.211):v,D),R=new T.Vector3(1,0,0).applyQuaternion(c.quaternion).setY(0).normalize(),when=(at??now)+rise,n=Math.max(1,d.letters),cx=Array.from({length:n},()=>[0,0,0]);for(const[x,y,l]of d.stars){cx[l][0]+=x;cx[l][1]+=y;cx[l][2]++}
   const stars=d.stars.map(([x,y,l])=>{const m=cx[l],q=m[0]/m[2],z=m[1]/m[2],jx=x+(Math.random()-.5)*.003,jy=y+(Math.random()-.5)*.003;return [mid[0]+R.x*jx*span,mid[1]+jy*span,mid[2]+R.z*jx*span,mid[0]+R.x*q*span,mid[1]+z*span,mid[2]+R.z*q*span,l*.15]})
   W.size.value=clamp(span/Math.sqrt(d.stars.length)*.116,.43,2.4);W.write(stars,when,{stay});const each=[.62,.40,.17]
   for(let l=0;l<n;l++)if(cx[l][2]){const p=[mid[0]+R.x*cx[l][0]/cx[l][2]*span,mid[1]+cx[l][1]/cx[l][2]*span,mid[2]+R.z*cx[l][0]/cx[l][2]*span],o=when+l*.15;mine.F.put({kind:CLIMB,p,at:o-rise,a:[6.4,4.2,1.9],b:[4.2,1.7,.3],reach:9,life:rise,k:1.6,g:.9,trail:.13,drift:[(Math.random()-.5)*30,SEA-p[1],(Math.random()-.5)*20],n:46,size:1.6,glitter:.8});flares.push({p,at:o,ink:each,last:1.5,hold:stay});said('lift',o-rise,[p[0],0,p[2]],{big:.5,near:true});said('pop',o,p,{big:.55})}
   api.until=Math.max(api.until,when+stay+3);return {at:when,letters:n}
  },
  go(id){const n=PLACES.find(p=>p.id===id);if(n){place=n;aim()}},
  resize(w,h){size=[w,h];city.resize(w,h);aim()},
  /** A little way to look round, from where you stand. */
  lean(x,y){look={x,y}},
  draw(t){
   now=t;attach();if(!mine)return false;const{F,W,S,L,N,sky,stage}=mine,[pw,ph,dpr]=stage.pixels
   while(due.length&&due[0].at<=t+.02){const x=due.shift();x.tower?tower(x):send(x.kind,abeam(x),{at:Math.max(x.at,t),big:x.big})}
   aim(t);mine.lights?.(t,epoch==null?-1:t-epoch);stage.parts.night.value=1.5;const cam=stage.cam,lens=cam.projectionMatrix.elements[5]*ph/2;eye.copy(cam.position)
   for(const q of[F,...W,L]){q.res.value.set(pw,ph);q.lens.value=lens;q.dot.value=Math.max(1,dpr*.9)}
   F.step(t);for(const w of W)w.step(t);S.step(t);L.clock.value=t;N.clock.value=t;if(sky){sky.clock.value=t;sky.pixel.value=1/lens}
   // the brightest few light the city
   for(let i=flares.length-1;i>=0;i--)if(t-flares[i].at>(flares[i].hold??0)+flares[i].last*5)flares.splice(i,1)
   const lit=flares.filter(f=>t>=f.at).map(f=>{const a=t-f.at,h=f.hold??0;return {f,k:.84*(1-Math.exp(-a*38))*(1+1.05*Math.exp(-a*9))*Math.exp(-Math.max(0,a-h)/f.last)*(.93+.07*Math.sin(t*41+f.at*9))}}).sort((a,b)=>b.k*(b.f.ink[0]+b.f.ink[1])-a.k*(a.f.ink[0]+a.f.ink[1])).slice(0,LIGHTS)
   for(let i=0;i<LIGHTS;i++){const x=lit[i];if(x){N.at.array[i].set(...x.f.p,1);N.ink.array[i].set(...x.f.ink.map(c=>c*x.k),1)}else N.ink.array[i].set(0,0,0,0)}
   return city.draw(t)
  },
  wind(x,z){attach();for(const q of[mine.F,...mine.W,mine.S])q.wind.value.set(x,0,z)},
  get report(){return city.report},get real(){return city.real},get pixels(){return city.pixels},set(x){city.set(x)},dispose(){city.dispose()}
 }
 // where one of the show's shells opens: across the picture at its own distance, or off the tower
 const abeam=x=>{const c=mine.stage.cam,far=x.far??(place.far[0]+place.far[1])/2*(.95+Math.random()*.2),w=size[0]/size[1],half=far*Math.tan(Math.atan(Math.tan(c.fov*Math.PI/360)*w)),yaw=c.rotation.y,fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw);return [c.position.x+fx*far+rx*half*x.s*.9,x.h*(w<1?1.25:.82),c.position.z+fz*far+rz*half*x.s*.9]}
 function tower(x){const c=mine.stage.cam,yaw=c.rotation.y,rx=Math.cos(yaw),rz=-Math.sin(yaw),d=x.s*84,p=[TOWER.x+rx*d+(Math.random()-.5)*12,TOWER.top+x.up,TOWER.z+rz*d+(Math.random()-.5)*12],lev=x.up<-20?TOWER.pod-20:x.up<40?TOWER.pod+24:TOWER.top-60;send(x.kind,p,{foot:[TOWER.x+Math.sign(d)*6,lev,TOWER.z],big:x.big*1.55})}
 // Keep the antenna in frame from portrait through ultra-wide. Yaw follows
 // the horizontal arc, keeping the optical axis centred on the real tower.
 function aim(t=now){
  const [w,h]=size,portrait=w<=h,v=portrait?place.tall:place.view
  const b=place.id==='above'?0:1,l=look??{x:0,y:0}
  const hero=place.id==='tower',close=place.id==='crown'
  const aspect=w/h,scale=portrait?aspect*1.3:Math.max(.92,aspect*.66)
  const limit=hero?(portrait?.848:1.15):close?(portrait?.694:.89):Infinity
  const focal=Math.min(v.focal,limit/scale)
  let theta=0
  if((hero||close)&&epoch!==null&&!calm){
   const smooth=(x,a,b)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)}
   const s=t-epoch
   theta=(hero?1:-1)*(.094*smooth(s,0,10.5)+.157*smooth(s,17.7,34.5))
  }
  const co=Math.cos(theta),si=Math.sin(theta),dx=v.x-TOWER.x,dz=v.z-TOWER.z
  const bob=calm?0:b
  city.set({at:{...v,focal,x:TOWER.x+dx*co+dz*si,z:TOWER.z+dz*co-dx*si,
   y:v.y+Math.sin(t*.62)*.1*bob,yaw:v.yaw+theta-l.x*.07,
   pitch:v.pitch-l.y*.018+Math.sin(t*.47)*.0016*bob}})
 }
 attach();aim(0);return api
}
