import {rng,tau} from './meadow.mjs'
import {fish} from './wildlife.mjs'
function wash(c,x,y,r,a,b){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,a);g.addColorStop(1,b)
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function band(c,y,h,colors){
 const g=c.createLinearGradient(0,y,0,y+h)
 colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k))
 c.fillStyle=g
}
function spot(c,x,y,w,h,tint,angle=0){
 c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fillStyle=tint;c.fill()
}
export function valley(c,W,H,seed,hour){
 const rnd=rng(seed+23),S=Math.min(W*1.38,H),night=hour===2
 const colors=[
 ['#639fb4','#b4d7d4','#ffefd3','#fde6ce','#efc49f'],
 ['#9194b1','#dfacb1','#ffd2b0','#ffe1a8','#ffcfb6'],
 ['#16213f','#394778','#8877a8','#d895ac','#e6aba1']
 ][hour]
 band(c,0,.37*H,colors);c.fillRect(0,0,W,H)
 const X=W*.39,Y=H*(hour===1?.239:.176)
 for(let i=0;i<56;i++){
    const x=rnd()*W,y=(.059+rnd()*.193)*H,u=(.02+rnd()*.12)*S
    for(let j=0;j<17;j++)spot(c,x+u*(rnd()-.5),y+(rnd()-.5)*u*.19,u*(.1+rnd()*.5),u*.062,night?'#ffafc508':'#fff2d415',-.066)
 }
 if(night)for(let i=0;i<190;i++)spot(c,rnd()*W,rnd()*H*.29,rnd()*1.05,.85,'#ffebcdb9')
 wash(c,X,Y,S*.363,night?'#f7c4fd57':'#fff9cbef','#ffe8c100')
 spot(c,X,Y,S*.038,S*.038,night?'#fff4e6':'#fffde4')
 // A weathered alpine skyline behind a misty lake. Many different wavelengths
 // keep the edges craggy while the ridgelines recede into aerial perspective.
 for(let i=0;i<5;i++){
    const ridge=x=>H*(.287+i*.024-.065*Math.pow(Math.abs(x-.49)*2,1.62)+.035*Math.sin(x*9+i*2.45)+.013*Math.sin(18*x+5*i)+.006*Math.sin(63*x+i))
    const skyline=[]
    c.beginPath();c.moveTo(0,H)
    for(let x=0;x<=W+1;x++){
      const y=ridge(x/W)+S*(.002*Math.cos(x*.123)+rnd()*.002)
      skyline.push(y);c.lineTo(x,y)
    }
    c.lineTo(W,H);c.closePath()
    band(c,.2*H,.2*H,(night?
     [['#716492','#c091a9'],['#514d79','#8c759a'],['#424974','#736892'],['#243951','#5b6480'],['#152945','#2d3b58']]:
     [['#968497','#f6d2c5'],['#666f89','#f4d2ba'],['#50637a','#dcb9ac'],['#455d67','#a9aaaa'],['#213e4a','#839489']])[i]);c.fill()
    if(i>1)for(let j=0;j<W*.6;j++){
      const x=Math.floor(rnd()*W),y=skyline[x],h=rnd()*S*.015
      spot(c,x,y,S*.002,h,night?'#1b2c4c88':'#38576246',rnd()*.42-.21)
    }
 }
 band(c,.339*H,.107*H,[night?'#b696b5':'#ffe0b6',night?'#6c7194':'#9fbab9',night?'#475b85':'#658f92'])
 c.fillRect(0,.338*H,W,.18*H)
 for(let i=0;i<650;i++)spot(c,rnd()*W,(.34+rnd()*.09)*H,S*rnd()*.038,.15+rnd()*.46,'#fff1d088')
 wash(c,X,Y,.3*S,night?'#eecbf253':'#ffeeba9a','#ffe5a200')
 const shore=x=>H*(.448-.16*Math.pow(Math.abs(x-.49)*2,1.32)+.025*Math.sin(x*11+1))
 c.beginPath();c.moveTo(0,H);for(let x=0;x<=W+2;x+=2)c.lineTo(x,shore(x/W))
 c.lineTo(W,H);c.closePath()
 band(c,.33*H,.67*H,night?['#3f5261','#25464e','#0c2636','#0b1725']:['#9aa05d','#798743','#445f34','#142f29','#11222b']);c.fill()
 for(let i=0;i<4100;i++){
   const x=rnd()*W,y=shore(x/W)+rnd()**2*H*.58
   spot(c,x,y,(.5+rnd()*4)*S/875,(1+rnd()*4)*S/740,['#213e3466','#a0b34d44','#c5cd7866','#fcd98966'][i%4],rnd()*1.4-.7)
 }
 // Tree ferns, tī kōuka and mānuka silhouettes framing the view.
 for(let i=0;i<92;i++){
   const u=rnd()**1.22*.372,x=i%2?u*W:(1-u)*W,y=shore(x/W)+rnd()*S*.036
   const h=(.378-u)*S*(.18+rnd()*.32)
   for(let j=0;j<56;j++){
     const a=rnd()*tau,d=rnd()*.42,nx=x+d*h*Math.cos(a),ny=y-h*.34+d*h*Math.sin(a)
     spot(c,nx,ny,h*(.04+rnd()*.15),h*(.05+rnd()*.15),ny<y-h*.42?(night?'#2b3855':'#628061'):(night?'#202d45':'#35564c'))
   }
 }
 for(const [u,q] of [[.049,.2],[.132,.164],[.881,.136],[.959,.222],[.8,.105]]){
    const x=u*W,y=shore(u)*1.32,h=S*q
    for(let k=0;k<3;k++){
      const X=x+h*(rnd()-.55)*.39,Y=y-h*(.65+rnd()*.46)
      c.strokeStyle=night?'#192037':'#3c3f37';c.lineWidth=h*.032
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x,y-h*.5,X,Y);c.stroke()
      for(let j=0;j<128;j++){
        const a=j*2.4,t=rnd()*.46,g=Math.cos(a)*t*h,l=Math.sin(a)*h*t
        c.beginPath();c.moveTo(X,Y);c.quadraticCurveTo(X+g*.5,Y+l-h*.19,X+g,Y+l*.77+h*.086)
        c.quadraticCurveTo(X+g*.64,Y+l-h*.18,X,Y)
        c.fillStyle=night?'#192d42':['#233e35','#355844','#526337','#213c37','#3f5637'][j%5];c.fill()
      }
    }
 }
 if(!night)wash(c,X,Y,.58*S,hour===1?'#ffb96762':'#fff0b344','#ffdda900')
}
export function pools(c,W,H,ponds,hour,Path=Path2D){
 const mask=new Path(),rand=rng(143),S=Math.min(H,W)
 for(const {x,y,rx,ry,id} of ponds){
   for(let i=0;i<68;i++){
     const a=tau*i/68,r=1+.06*Math.sin(a*5+id)+.044*Math.cos(a*3)
     mask[i?'lineTo':'moveTo'](x+rx*Math.cos(a)*r,y+ry*Math.sin(a)*r)
   }
   mask.closePath()
 }
 if(!ponds.length)return mask
 c.save()
 c.strokeStyle='#a1aa6977';c.lineWidth=10;c.stroke(mask)
 c.clip(mask);c.fillStyle='#376865';c.fillRect(0,0,W,H)
 for(const {x,y,rx,ry} of ponds){
   c.save();c.translate(x,y);c.scale(rx,ry)
   const g=c.createRadialGradient(-.21,-.14,0,0,0,1.15)
   const hues=hour===2?['#243452','#233755','#405577','#5a8090']:['#175960','#2c817f','#69aaa2','#b9bb88']
   hues.forEach((x,i)=>g.addColorStop(i*.29,i===3?'#83afa7cc':x));g.addColorStop(1,'#44887900');c.fillStyle=g;c.beginPath();c.arc(0,0,1.13,0,tau);c.fill();c.restore()
 }
 for(let i=0;i<600;i++){
   const {x,y,rx,ry}=ponds[Math.floor(rand()*ponds.length)]
   const xx=x+rx*(rand()-.5)*2.1,yy=y+ry*(rand()-.5)*2
   spot(c,xx,yy,(.2+rand())*S*.021,.34+rand()*1.3,Math.abs(xx-W*.412)<W*.048?'#ffe6ad65':(i%2?'#fff5b822':'#113d4c26'),.01)
 }
 for(let i=0;i<Math.min(14,ponds.length*7);i++){
   const p=ponds[i%ponds.length],angle=i%2?-.46+rand()*.8:2.27+rand()*1.13
   const x=p.x+p.rx*(.61+rand()*.29)*Math.cos(angle),y=p.y+p.ry*.75*Math.sin(angle),r=(.008+rand()*.017)*S
   spot(c,x,y+r*.16,r*1.1,r*.58,'#0b4f45aa')
   c.fillStyle=i%2?'#55855b':'#88a759';c.strokeStyle='#caca83';c.lineWidth=.9
   c.beginPath();c.moveTo(x,y);c.ellipse(x,y,r,r*.56,-.12,i+.24,i+tau);c.closePath();c.fill();c.stroke()
   if(i%4===1){
     for(let j=0;j<12;j++){
       const a=j*2.4
       spot(c,x+Math.cos(a)*r*.39,y-r*.31-Math.sin(a)*r*.24,r*.44,r*.14,j<5?'#ef91b2':'#ffe7e0',-.6+Math.cos(a))
     }
     spot(c,x,y-r*.37,r*.21,r*.12,'#f6bc58')
   }
 }
 c.restore();return mask
}
export function swimmers(c,mask,ponds,fauna,W,H,t){
 if(!ponds.length)return
 c.save();c.clip(mask)
 const S=Math.min(H,W*1.38)
 const school=fauna.filter(x=>x.kind==='fish')
 const count=Math.min(5,ponds.length+2)
 for(let i=0;i<count+school.length;i++){
   const f=school[i-count],p=f||ponds[i%ponds.length],k=p.id+i
   const a=t*(.32+.047*(k%4))+k*2.47,rx=f?.044*S:p.rx*.54,ry=f?.021*S:p.ry*.46
   const x=p.x+rx*Math.sin(a),y=p.y+ry*Math.cos(a)
   const scale=f?.46*f.scale:Math.min(.71,p.rx*2.2/S)
   c.save();c.translate(x,y);c.rotate(Math.atan2(-ry*Math.sin(a),rx*Math.cos(a)))
   c.scale(S*scale/830,S*scale/980);c.globalAlpha=.9;fish(c,t,k);c.restore()
 }
 for(let i=0;i<46;i++){
   const p=ponds[i%ponds.length],q=i*49.3
   spot(c,p.x+p.rx*Math.sin(q)*.86,p.y+p.ry*Math.sin(3.7*q+t*.16)*.82,S*(.003+.006*Math.cos(q)**2),.76,'rgba(253,255,214,'+(.28+.27*Math.cos(t*2+q))+')')
 }
 for(let i=0;i<4;i++){
   const p=ponds[i%ponds.length],r=(t*.29+i*.33)%1
   c.beginPath();c.ellipse(p.x+p.rx*.54*Math.cos(i*2.2),p.y+p.ry*.3*Math.sin(i*3.7),p.rx*.36*r,p.ry*.27*r,0,0,tau)
   c.lineWidth=.9;c.strokeStyle='rgba(255,246,215,'+(.48*(1-r))+')';c.stroke()
 }
 c.restore()
}
