// Flight poses rendered offline from this garden’s own animals.mjs rigs
// (Assembl Manu measurements, original Bloom meshes, Three.js r187).
// Each row is a cycle of articulated poses. Rows turn the bird from its
// tail to its beak. Mirroring gives the opposite sweep at no extra cost.
const {sin,cos,abs,min,max,atan2,PI,round,floor}=Math
const phase=(time,n)=>floor((time-floor(time))*n)

// Reserve room for the tail and fins as well as a refracted sightline.
function room(f,height){
 for(const r of [.25,.14,.06,0]){
   const margin=.59*f.h+r
   let wet=true
   for(let i=0;i<16&&wet;i++){
     const a=i*PI/8
     const dx=cos(a),dz=sin(a)
     wet=height(f.x+margin*dx,f.z+margin*dz)<-.014
     if(wet&&r>.1&&i%2===0)wet=height(f.x+r*dx,f.z+r*dz)<-.028
   }
   if(wet)return r
 }
 return 0
}

// Make the underwater light pass once per hour change, not per animal.
// Keep translucent fins and attenuate the warm scales through green water.
function submerged(sheet,hour){
 const water=document.createElement('canvas')
 water.width=638;water.height=78
 const ctx=water.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(sheet,0,2592,1276,156,0,0,638,78)
 ctx.globalCompositeOperation='source-atop'
 ctx.fillStyle=['#19413833','#523f354d','#092e497a'][hour]
 ctx.fillRect(0,0,638,78)
 return water
}

export async function makeFlight(){
 const sheet=new Image()
 sheet.src=new URL('./flight.webp',import.meta.url).href
 await sheet.decode()
 const radii=new WeakMap(),water=[]
 const shade=document.createElement('canvas')
 shade.width=64;shade.height=32
 const brush=shade.getContext('2d')
 brush.scale(1,.5)
 const shadow=brush.createRadialGradient(32,32,0,32,32,32)
 shadow.addColorStop(0,'#011d1f');shadow.addColorStop(1,'#011d1f00')
 brush.fillStyle=shadow;brush.fillRect(0,0,64,64)
 return function fly(c,model,project,t,underwater,hour=0){
   const opacity=c.globalAlpha*(hour===2?.67:hour===1?.93:1)
   for(const f of model.fauna){
     const {kind,x,y,z,h,seed=0}=f
     const fish=kind==='fish'
     if(fish!==underwater)continue
     const offset=seed*2.399963,sign=seed%2?-1:1
     if(fish){
       let r=radii.get(f)
       if(r===undefined){r=room(f,model.height);radii.set(f,r)}
       const a=t*(.48+.075*sin(seed))+offset+.24*sin(.73*t+seed)
       const u=cos(a),v=sin(a)
       const cx=x+r*.83*u,cz=z+.61*r*sign*v
       const floorDepth=max(.01,.025-model.height(cx,cz))
       const depth=min(floorDepth*.72,.025-y+.045*sin(.87*t+offset)+.025*cos(1.36*a))
       // Underwater sightline points towards the eye. Reserve the final
       // part of the orbit for this offset, especially near cut banks.
       const bend=min(.17*r,.76*depth)
       const px=cx-bend*cx/(4.58-cz),pz=cz+bend
       const p=project(px,.025,pz)
       const q=project(px-.1*v,.025,pz+.073*sign*u)
       const heading=atan2(q.y-p.y,q.x-p.x)
       const length=p.s*h*1.13
       const cell=phase(t*(1.18+.11*cos(seed))+offset+.17*sin(a*2),11)
       const dapple=sin(16*cx+27*cz+t*2.7)+.54*cos(24*cx-7*cz-t*1.83)
       const tint=water[hour]??=submerged(sheet,hour)
       c.save()
       c.translate(p.x,p.y)
       c.rotate(heading)
       c.scale(length*(1-.39*u*u),length)
       c.globalAlpha=opacity*.28
       c.drawImage(shade,-.59,-.21,1.18,.55)
       c.globalAlpha=opacity*(.71+.054*dapple)*Math.exp(-3.1*depth)
       c.drawImage(tint,cell*58,abs(seed%3)*26,58,26,-.5,-13/58,1,26/58)
       c.restore()
       continue
     }
     const bee=kind==='bee',small=kind==='fantail'
     // Independent, bounded sweeps. Velocity determines the pose so the
     // bird leads each bank with its head, including the return leg.
     const beat=t*(bee?2.15:small?2.14:1.43)+offset+(bee?0:small?-1.1:1.5)
     const a=beat+.37*sin(beat*.74)+.19*sin(beat*1.47)
     const u=cos(a),v=sin(a),b=.41*beat+seed
     const spread=bee?.058+.025*cos(b):small?.225+.052*cos(b):.301+.079*cos(b)
     const lift=bee?.018:small?.067:.081
     const dy=lift*(sin(1.63*a)+.59*cos(b))+.012*sin(t*5.3+offset)
     const p=project(x+spread*u,y+dy,z+spread*.57*sin(a+.23*cos(b))*sign)
     const yaw=atan2(.57*cos(a+.23*cos(b))*sign,abs(v))
     const pitch=bee?.21+.23*cos(a):-.24*cos(1.63*a)*abs(v)
     const ticks=t*(bee?13.4:small?6.35:4.62)+offset+.16*sin(a)+.082*cos(b)
     c.save()
     c.translate(p.x,p.y)
     c.scale(v>0?-1:1,1)
     c.rotate(pitch)
     c.globalAlpha=opacity
     if(bee){
       const w=max(9,h*p.s*1.5)*1.52
       c.drawImage(sheet,phase(ticks,11)*64,2748+(1+round(yaw*.91))*64,64,64,-w*.5,-w*.5,w,w)
     }else{
       const w=h*p.s*1.88*(small?1.18:1.08)
       const glide=sin(b*1.84)+.41*cos(a*.85)>(small?.95:.48)&&abs(v)>.49
       const row=(small?4:13)+round(yaw*8/PI)
       c.drawImage(sheet,(glide?10:phase(ticks,10))*144,row*144,144,144,-w*.5,-w*.5,w,w)
     }
     c.restore()
   }
 }
}
