import {names} from './meadow.mjs'
import {bee,tui,fantail} from './wildlife.mjs'
import {bouquet} from './flowers.mjs'
export function atlas(canvas){
 canvas.width=2048;canvas.height=1088
 const c=canvas.getContext('2d')
 names.forEach((kind,i)=>{
   for(let n=0;n<4;n++){
     const j=i*4+n
     c.save()
     c.translate(j%8*256+128,Math.floor(j/8)*272+252)
     bouquet(c,kind,j*137+89)
     c.restore()
   }
 })
 return canvas
}
export function still(c,plants,sheet,H,t){
 for(const f of plants){
   const u=Math.max(0,Math.min(1,(t-f.birth)*1.9)),s=f.h/208*(1-(1-u)**3)
   if(!s)continue
   c.save()
   c.translate(f.x,f.y);c.rotate(.024*Math.cos(t*1.7+f.x*.012+f.phase*.2))
   c.scale(f.flip*s,s)
   c.globalAlpha=Math.min(1,f.y/H+.43)
   c.drawImage(sheet,(f.index%8)*256,Math.floor(f.index/8)*272,256,272,-128,-252,256,272)
   c.restore()
 }
}
export function flight(c,plan,W,H,t,hour){
 const S=Math.min(W*1.38,H),petals=plan.flora
 for(const p of plan.fauna){
   const a=p.id*4.31,b=p.kind==='bee',isTui=p.kind==='tui'
   if(p.kind==='fish')continue
   let x=p.x,y=p.y,dx=0,dy=0
   if(b){
     const bloom=petals[(p.id*31+7)%petals.length]
     if(p.id<1000&&bloom&&bloom.y<H*.93){
       x=bloom.x;y=bloom.y-bloom.h*.83
     }
     dx=Math.cos(t*1.64+a)*.05*S
     dy=(Math.sin(t*2+a)*.026+Math.cos(t*5+a)*.006)*S
   }else{
     dx=Math.sin(t*.57+a)*Math.min(.117*W,S*.157)
     dy=(Math.cos(t*.9+a)*.05+Math.sin(t*2.3)*.008)*S
   }
   c.save()
   c.translate(x+dx,y+dy)
   const s=(b?.65:isTui?.91:.81)*(p.scale||1)*S/750
   c.scale((b?-Math.sin(t*1.64+a):Math.cos(t*.57+a))>0?s:-s,s)
   c.rotate((b?.22:.105)*Math.sin(t*2.03+a))
   ;(b?bee:isTui?tui:fantail)(c,t+a,p.id)
   c.restore()
 }
 for(let j=0;j<(W<650?42:91);j++){
   const u=t*.08+j*61.739,x=W*((t*.016+.5+.48*Math.sin(j*5.13))%1)
   const y=H*(.534+.337*Math.sin(u)+.038*Math.sin(j*4.1+t))
   const glow=(1+Math.sin(t*1.89+j))*.5,r=(1.1+glow)*Math.min(1.5,S/720)
   c.globalAlpha=.24+.57*glow
   c.fillStyle=hour===2?'#e8ff99':'#fffbd0'
   c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
   c.globalAlpha=.063+.07*glow
   c.beginPath();c.arc(x,y,r*3,0,Math.PI*2);c.fill()
 }
 c.globalAlpha=1
}
export function light(c,W,H,hour){
 const g=c.createLinearGradient(0,0,0,H)
 g.addColorStop(0,'rgba(241,194,180,0)')
 g.addColorStop(.33,hour===2?'#9687e52a':hour===1?'#ffb4763d':'#fff7c418')
 g.addColorStop(.76,hour===2?'#15155282':hour===1?'#a92e4514':'#255d5d0a')
 g.addColorStop(1,hour===2?'#102443ba':'#082d356e')
 c.fillStyle=g;c.fillRect(0,0,W,H)
}
