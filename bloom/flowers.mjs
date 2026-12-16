// Garden Bloom • original botanical studies, painted once into the sprite cache.
// Ground line at 0. Plant envelope 250 × 264. A seed stays the same on replay.
const tau = Math.PI * 2, {sin, cos, atan2, hypot} = Math
function brush(seed) {
  let n = Math.imul(seed,2654435761) >>> 0
  return (a = 0,b = 1) => {
    n = (Math.imul(n,1664525)+1013904223) >>> 0
    return a + (b-a) * n / 4294967296
  }
}

export function bouquet(ctx,kind,seed=1) { study(ctx,kind,seed,false) }
export function blossom(ctx,kind,seed=1) { study(ctx,kind,seed,true) }

function study(c, kind, seed, portrait) {
  const r = brush(seed), pick = list => list[Math.floor(r(0,list.length))]
  function at(x,y,angle,s,t,paint) {
    c.save()
    c.translate(x,y)
    c.rotate(angle)
    c.scale(s,t)
    paint()
    c.restore()
  }
  function wash(x,y,u,v,...colours) {
    const g = c.createLinearGradient(x,y,u,v)
    colours.forEach((p,i) => g.addColorStop(i/(colours.length-1),p))
    return g
  }
  function spot(x,y,w,h,a,p) {
    c.fillStyle=p
    c.beginPath()
    c.ellipse(x,y,w,h,a,0,tau)
    c.fill()
  }
  function line(x,y,u,v,X,Y,width,paint) {
    c.strokeStyle=paint
    c.lineWidth=width
    c.beginPath()
    c.moveTo(x,y)
    c.quadraticCurveTo(u,v,X,Y)
    c.stroke()
  }
  // Thin lit edges and folded halves prevent leaves turning into flat ribbons.
  const foliage=[
    ['#102f30','#245345','#659353','#c2c768'],
    ['#173638','#3f6a50','#889e52','#ead87b'],
    ['#183738','#466e61','#82a27d','#dfe3b6'],
    ['#102a32','#17483d','#37755a','#96bc78'],
    ['#362c33','#774034','#ae6d37','#f2bf6e']
  ]
  function blade(x,y,u,v,X,Y,w,k=0,arch=false) {
    const [dark,low,mid,lit]=foliage[k], l=hypot(X-x,Y-y)||1
    const dx=w*(y-Y)/l,dy=w*(X-x)/l
    const p=arch?0.12:.48
    c.fillStyle=wash(x,y,X,Y,dark,low,mid,r()>.5?mid:lit)
    c.beginPath()
    c.moveTo(x,y)
    c.quadraticCurveTo(u-dx,v-dy,X,Y)
    c.quadraticCurveTo(u+dx,v+dy,x,y)
    c.fill()
    c.fillStyle=arch?'#0c282351':'#152e2c55'
    c.beginPath()
    c.moveTo(x,y)
    c.quadraticCurveTo(u+dx*p,v+dy*p,X,Y)
    c.quadraticCurveTo(u+dx,v+dy,x,y)
    c.fill()
    line(x,y,u-dx*.94,v-dy*.94,X,Y,Math.min(.76,w*.08),lit+'8c')
    if(w>4) line(x,y,u+dx*p,v+dy*p,X,Y,.62,lit+'5e')
  }
  function stalk(x,y,mX,mY,X,Y,w,red=false) {
    line(x,y,mX,mY,X,Y,w,red?'#462833':'#163a31')
    line(x-w*.18,y,mX-w*.15,mY,X-w*.08,Y,w*.61,
      red?wash(x,y,X,Y,'#5b3024','#954632','#db8037'):wash(x,y,X,Y,'#305947','#73934a','#a0ae61'))
    if(w>1.6)line(x-w*.37,y,mX-w*.35,mY,X-w*.23,Y,.45,'#ffeca17d')
  }
  function rosette(n,len,width,k) {
    for(let i=0;i<n;i++){
      const a=i*2.4+r(-.13,.13), x=sin(a)*r(.45,1)*len
      const y=-len*(.54+.37*cos(a))*r(.55,1.15)
      blade(r(-10,10),r(-2,6),x*.32,y*.8-r(8,37),x,y,r(.54,1)*width,k??pick([0,1,2,3]))
    }
  }

  function daisy(radius,pink) {
    // A high crown on the near side, curling ray florets behind it.
    const rows=pick([18,21,23])
    for(let layer=0;layer<2;layer++){
      const cool=layer?'#fff1ea':'#c7b5cf'
      const tint=pink?pick(['#f7afbe','#efb5c7','#f9b2b5']):pick(['#eee3da','#fbeddc','#f8e3db'])
      const colour=wash(0,-radius,0,0,layer?'#fffff1':cool,tint,layer?'#fcdfbf':'#b68e8a')
      for(let i=0;i<rows;i++){
        const a=(i+.45*layer)*tau/rows+r(-.09,.09)
        const h=r(.84,1.03)*radius*(layer?.91:1)
        const w=radius*r(.083,.16),curl=r(-1.2,1.2)*w
        at(0,0,a,1,1,()=>{
          c.beginPath()
          c.moveTo(0,-.18*h)
          c.bezierCurveTo(-w,-.47*h,curl-1.3*w,-h,curl-.23*w,-h)
          c.quadraticCurveTo(curl,-.95*h,curl+.3*w,-h)
          c.bezierCurveTo(curl+1.3*w,-h,w,-.57*h,0,-.18*h)
          c.fillStyle=colour
          c.fill()
          if(layer){
            line(0,-h*.3,.17*curl,-.76*h,curl,-h*.94,.54,pink?'#ba4e715a':'#b0808250')
            line(0,-h*.29,.12*curl-w*.55,-.71*h,curl-w*.3,-h*.95,.76,'#fffef7d6')
          }
        })
      }
    }
    const d=radius*.331
    spot(0,d*.13,d*1.12,d,.03,'#8b3d1c9e')
    spot(0,0,d,d,0,wash(0,-d,0,d,'#fff48d','#ffad10','#b85121'))
    for(let i=0;i<62;i++){
      const a=i*2.4,l=d*Math.sqrt(i/62)
      spot(cos(a)*l,sin(a)*l,d*r(.06,.16),d*.12,a,
        i<12?pick(['#cc7017','#d79017','#a06425']):sin(a)<0?pick(['#fff390','#ffde33','#fff9c7']):pick(['#ffe637','#d87e19','#ffbf00']))
    }
  }
  const silks=[
    ['#ffe3a3','#ff9862','#f24829','#9c1931'],
    ['#ffc3a8','#ff846b','#f83e45','#960c35'],
    ['#ff9271','#ff5438','#df1c30','#850e28'],
    ['#ffefc4','#ffbe83','#ff7852','#ab3735'],
    ['#ffd2c3','#fb8a81','#e73b55','#972033']
  ]
  function poppy(radius,ink) {
    for(let i=0;i<7;i++){
      const ang=i*2.41+r(-.22,.22)
      const h=radius*r(.78,1.05),w=h*r(.51,.75)
      const [lit,main,mid,base]=ink
      at(0,0,ang,1,1,()=>{
        c.fillStyle=wash(-w*.3,-h,0,0,cos(ang)>.24?lit:main,main+'f6',mid+'ee',base)
        c.beginPath()
        c.moveTo(0,0)
        c.bezierCurveTo(-w*.3,-h*.14,-w*1.3,-h*.43,-w*.85,-h*.76)
        const edge=[]
        for(let j=0;j<10;j++) {
          const x=w*(j/9-.5)*1.68,y=h*(-1+.24*(x/w)**2+r(-.06,.04))
          edge.push([x,y])
          c.quadraticCurveTo(x-w*.14,y-h*r(.01,.075),x,y)
        }
        c.bezierCurveTo(w*1.18,-h*.45,w*.42,-h*.11,0,0)
        c.fill()
        edge.forEach(([x,y],j)=>{
          line(x*.09,-h*.13,x*.69,-h*.55,x,y*.98,r(.27,1.17),j%2?lit+'67':base+'41')
          if(j>0&&r()>.36)line(...edge[j-1],x-w*.14,y-h*.04,x,y,.65,lit+'cb')
        })
        spot(0,-h*.18,h*.095,h*.15,.06,base+'9c')
      })
    }
    const d=radius*.2
    spot(0,.5,d*1.18,d*1.09,0,'#511c36')
    for(let i=0;i<31;i++) {
      const a=tau*i/31,m=d*r(.9,1.75),x=cos(a)*m,y=sin(a)*m
      line(0,0,x*.68,y*.62,x,y,.7,'#362138')
      spot(x,y,d*.11,d*.23,a,pick(['#2b2436','#e99a2c','#451430','#ffca37']))
    }
    spot(0,0,d*.72,d*.74,0,wash(-d,-d,d,d,'#fff298','#b4ac45','#46422d'))
    for(let j=0;j<8;j++)line(0,0,0,0,d*.59*cos(j*tau/8),d*.59*sin(j*tau/8),.7,'#554b2c')
  }
  function meadow() {
    const isDaisy=kind==='daisy'
    if(portrait){
      at(0,0,-.41,.94,.87,()=>isDaisy?daisy(39,false):poppy(37,silks[0]))
      return
    }
    const pink=r()<.43
    const ink=pick(silks)
    rosette(isDaisy?20:13,isDaisy?95:82,isDaisy?16:7,isDaisy?2:0)
    const n=isDaisy?Math.floor(r(5,9)):Math.floor(r(4,7))
    for(let i=0;i<n;i++) {
      const u=i<3?(i===0?r(-.25,.25):i===1?-1:1):sin(i*2.4)
      const x=u*r(56,88),y=i===0?-r(166,211):i<3?-r(124,173):-r(61,139)
      const from=r(-16,16),mx=x*r(.24,.93)+r(-37,37),my=y*r(.33,.83)
      const h=(i===0?r(23,30):r(13,23))*(isDaisy?.93:1)
      stalk(from,4,mx,my,x,y,r(1.5,2.9))
      if(!isDaisy){
        // Dissected poppy leaves, gathered along one short side stalk.
        const sx=from*.25+mx*.5+x*.25, sy=my*.5+y*.25
        const side=r()>.5?-1:1
        at(sx,sy,side*.88,.78,.78,()=>{
          for(let j=0;j<8;j++)blade(0,-j*5,side*3,-j*5-10,(-1)**j*r(6,13),-j*5-r(11,24),r(3,7),3)
          line(0,0,1,-18,0,-46,1,'#8ca970')
        })
      }
      const tilt=i===0?r(.74,.95):r(.37,.89)
      at(x,y,r(-.66,.66),1,tilt,()=>isDaisy?daisy(h,pink&&r()<.54):poppy(h,r()>.59?pick(silks):ink))
    }
    if(!isDaisy) for(const k of [-1,1]) {
      const x=k*r(32,75),y=-r(88,154)
      stalk(3,1,x*.6,y*1.36,x,y,1.4)
      spot(x,y,4.1,7,-k*.65,wash(x-5,y,x+3,y,'#d6cd7e','#7b9a52','#264231'))
    }
    rosette(9,68,isDaisy?13:6,isDaisy?2:1)
  }

  const spikes=[
    ['#fff7e9','#f8bed3','#e6679c','#9c2856','#591936'],
    ['#f2eeff','#cebaff','#9675e6','#6640a4','#322365'],
    ['#fffaf0','#ffe9be','#e8ad94','#b16975','#814150'],
    ['#fdf4ff','#f7b9ec','#cf71cf','#903b98','#52215d'],
    ['#f7f2ff','#bdb2ff','#7666d8','#493493','#302258']
  ]
  function spire(h,palette,pea) {
    const [frost,lit,mid,shade,base]=palette,turn=h*r(-.11,.11)
    const center=t=>turn*t*t
    line(0,0,0,-h*.51,turn,-h,pea?2.4:1.6,'#7e8852')
    // Florets open from the bottom, with closed buds at the tip.
    const n=pea?48:63
    for(let i=n;i>=0;i--) {
      const t=i/n,angle=i*2.4,x0=center(t),y=-t*h
      const w=(1-t*.89)**.6*(pea?13:8.2)*r(.78,1.14)
      const x=x0+sin(angle)*w
      if(pea){
        const hot=sin(angle)<0
        spot(x,y,w*.7,w*.55,.21*sin(angle),cos(angle)<0?base:shade)
        spot(x-w*.1,y-w*.34,w*.58,w*.52,.37*sin(angle),
          wash(x-w*.36,y-w*.82,x,y+w*.12,hot?lit:mid,mid,shade))
        spot(x-w*.13,y-w*.05,w*.35,w*.36,-.27,hot?mid:shade)
        if(cos(angle)>.08) {
          spot(x-w*.12,y-w*.3,w*.24,w*.16,.34*sin(angle),r()>.5?lit:frost)
          spot(x-w*.13,y-w*.06,w*.16,w*.1,0,'#ffcf64')
        }
        line(x-w*.46,y-w*.54,x-w*.32,y-w*.92,x+w*.1,y-w*.8,w*.064,lit)
      }else {
        const a=r(0,tau),s=w*.43
        spot(x,y,s*1.24,s*1.34,angle,shade)
        if(t>.78)spot(x-.31*s,y-.47*s,s*.87,s*1.3,.29,lit)
        else for(let j=0;j<4;j++){
          const p=a+j*tau/4
          spot(x+.69*s*cos(p),y+.69*s*sin(p),.81*s,.53*s,p,cos(angle)>.12?lit:mid)
        }
        spot(x,y,.29*s,.29*s,0,frost)
        if(i%3===0)line(x,y,x+2*sin(angle),y-2,x+4*sin(angle),y-4,.49,frost)
      }
    }
  }
  function raceme() {
    const pea=kind==='lupin'
    const p=pea?pick(spikes):pick([spikes[1],spikes[3],spikes[4]])
    if(portrait){
      at(-9,28,.34,.78,.77,()=>spire(81,pea?spikes[0]:spikes[1],pea))
      blade(-11,31,-27,20,-27,1,9,0)
      blade(-10,31,10,11,31,13,14,3)
      return
    }
    const n=pea?4:7
    for(let i=0;i<n;i++){
      const a=i===0?r(-.11,.11):i%2?r(-.51,-.18):r(.16,.53)
      const x=i===0?r(-13,13):Math.sign(a)*r(15,58)
      const y=pea?(i===0?-118:-r(57,110)):(i===0?-135:-r(61,126))
      const h=pea?Math.min(r(64,113),231+y,(116-Math.abs(x))/(Math.abs(sin(a))+.11)):r(40,73)
      const mx=x*.45+r(-9,9),my=y*.78
      stalk(0,4,mx,my,x,y,pea?3:2.5)
      at(x,y,a,1,1,()=>spire(h,r()>.75?pick(pea?spikes:[spikes[1],spikes[4]]):p,pea))
      for(let j=0;j<(pea?2:6);j++){
        const t=(j+2)/(pea?4:8)
        const cx=2*mx*t*(1-t)+x*t*t,cy=2*my*t*(1-t)+y*t*t
        if(pea){
          const sx=cx+(j?1:-1)*r(9,26),sy=cy+r(-10,3)
          line(cx,cy,sx,sy+7,sx,sy,1.2,'#537847')
          for(let l=0;l<9;l++){
            const u=l*tau/9+.44*j
            blade(sx,sy,sx+cos(u)*14,sy+sin(u)*13-8,sx+cos(u)*r(17,31),sy+sin(u)*20,r(5,9),pick([0,2,3]))
          }
        }else for(const d of [-1,1]){
          const a=d*r(.64,1.51),l=r(21,37)
          blade(cx,cy,cx+sin(a)*l*.61,cy-l*.58,cx+sin(a)*l,cy-cos(a)*l,11,pick([0,2,3]))
        }
      }
    }
    rosette(11,57,12,3)
  }

  // Chatham Island forget-me-not. Rounded lobes turn violet as they age.
  // Botanical reference https://www.nzpcn.org.nz/flora/species/myosotidium-hortensia/
  function blue(bud,age) {
    const p=age?['#e6dcf8','#997de1','#8837b9','#2b155a']:['#daffff','#69bff8','#2e5fd9','#1c215c']
    for(let j=0;j<5;j++){
      const a=tau*(j+.12)/5, x=cos(a)*bud*.54, y=sin(a)*bud*.54
      spot(x,y,bud*.46,bud*.41,a,
        wash(x,y-bud*.5,x,y+bud*.5,p[0],p[1],p[2],p[3]))
      spot(x*.79,y*.79,bud*.34,bud*.21,a,p[2]+'70')
    }
    spot(0,0,bud*.35,bud*.35,0,p[3])
    for(let i=0;i<5;i++){
      const a=tau*(i+.12)/5
      spot(cos(a)*bud*.22,sin(a)*bud*.22,bud*.14,bud*.081,a,p[1])
    }
  }
  function chatham() {
    if(portrait){
      blue(40,false)
      return
    }
    for(let i=0;i<15;i++){
      const angle=i*2.4, x=sin(angle)*r(45,69), y=-r(22,37)*(2+cos(angle))
      stalk(0,3,x*.36,y*.56,x,y,5)
      at(x,y,x*.019,r(.71,1.11),r(.5,1),()=>{
        c.beginPath()
        c.moveTo(0,0)
        c.bezierCurveTo(-22,18,-49,-20,0,-51)
        c.bezierCurveTo(39,-29,30,17,0,0)
        c.fillStyle=wash(-12,-49,16,3,'#b4c872','#508b59','#185e48','#103a3a')
        c.fill()
        line(0,0,-2,-28,0,-51,1.23,'#bdd586a1')
        for(const d of [-1,1])for(let j=0;j<4;j++) {
          const h=-j*8
          line(0,h,d*13,h-5,d*(20-2.1*j),h-14,.89,'#cee29382')
        }
      })
    }
    for(let i=0;i<4;i++){
      const x=i===0?r(-21,21):i===1?-56:i===2?58:r(-39,38)
      const y=i===0?-r(154,193):i===3?-r(71,105):-r(103,141)
      stalk(0,0,x*.49,y*.61,x,y,4.4)
      for(let j=29;j>=0;j--){
        const t=j*2.4, d=Math.sqrt(j)*r(4,6.1)
        const u=x+sin(t)*d,v=y+cos(t)*d*.71
        line(x,y+8,u-2,v+9,u,v,1.8,'#285c5d')
        at(u,v,t,1,r(.78,1),()=>blue(r(5.3,8.67),j>17&&r()<.4))
      }
    }
  }

  function korari(h){
    // Flax flowers project from alternating side branches like little flames.
    stalk(0,0,-3,-h*.5,0,-h,4.5,true)
    for(let j=0;j<5;j++){
      const dy=-h*(j*.2+.08),side=j%2?1:-1,w=h*(.44-j*.057)
      const x=side*w,y=dy-w*.56
      stalk(0,dy,-side*4,dy-w*.19,x,y,3.1,true)
      for(let l=0;l<8;l++){
        const u=(l+1)/8,f=side*u*(w*u-8*(1-u)),g=dy-w*(.38*u+.18*u*u)
        const a=side*r(.04,1.1),m=r(10,21)
        at(f,g,a,1,1,()=>{
          const flower=wash(0,0,0,-m,'#60112b','#da1126',pick(['#ff6835','#ff4831','#ffc154']))
          c.fillStyle=flower
          c.beginPath()
          c.moveTo(0,0)
          c.bezierCurveTo(-4,-m*.27,-2,-m*.83,-4,-m)
          c.quadraticCurveTo(-1,-m*.77,2,-m)
          c.quadraticCurveTo(4,-m*.26,0,0)
          c.fill()
          line(-1,-1,-2,-m*.6,-2,-m*.93,.82,'#ffb640')
          if(l<5) {
            line(0,-m*.8,-2,-m,-4,-m-4,.62,'#f08424')
            spot(-4,-m-4,1.2,.8,-.4,'#ffdf6d')
          }
        })
      }
    }
  }
  function flax(){
    if(portrait){
      at(-4,24,.22,.68,.66,()=>korari(67))
      blade(-6,32,-19,-3,-34,-10,12,3)
      blade(-6,32,8,11,34,4,12,0)
      return
    }
    for(let i=0;i<24;i++){
      const a=r(-1.25,1.25),x=94*sin(a),y=-r(91,149)*cos(a)
      blade(r(-11,11),3,x*.48,y-23,x,y,r(7,18),pick([0,1,3,4]))
    }
    for(let i=0;i<3;i++){
      const x=i===0?r(-12,12):i===1?r(-56,-32):r(28,58)
      const h=i===0?r(197,213):r(126,178)
      const y=-h*.65
      stalk(x*.27,0,x*.69,y*.63,x,y,5,true)
      at(x,y,x*.004,1,1,()=>korari(h*.35))
    }
    for(let i=0;i<15;i++){
      const a=r(-1.47,1.47),x=sin(a)*r(58,117),y=-r(46,110)*cos(a)
      blade(r(-19,19),r(-4,4),x*.5,y-r(18,62),x,y,r(7,16),pick([0,3,3,1,4]))
    }
  }
  function plumes() {
    if(portrait){
      at(-4,30,.11,.283,.28,grass)
      return
    }
    grass()
  }
  function grass(){
    for(let i=0;i<109;i++){
      const a=r(-1.38,1.38),x=sin(a)*r(36,106),y=-r(49,118)*cos(a)
      const x0=r(-24,24)
      blade(x0,r(-5,8),(x+x0)*.55+r(-14,14),y-r(9,70),x,y,r(.58,3.6),pick([1,1,0,3,4,2]),true)
    }
    for(let i=0;i<16;i++){
      const x=r(-93,93),y=-r(106,212)+Math.abs(x)*.51,mx=r(.13,.55)*x,my=y*r(.57,.87)
      const tone=wash(0,0,x,y,'#3d5838','#9a8747','#f6df97')
      line(r(-17,17),1,mx,my,x,y,.91,tone)
      at(x,y,atan2(x-mx,my-y),1,1,()=>{
        for(let l=0;l<18;l++){
          const h=r(4,14),w=(l%2?1:-1)*r(.11,.58)*h
          const p=pick(['#ffdfa2','#f8d180','#e5ad56','#dab26f','#ffeec6'])
          line(0,l*1.73,w*.7,l*1.73-h*.64,w,l*1.73-h,.4,p)
          spot(w*.36,l*1.73-h*.41,r(.45,1.22),h*.41,atan2(w,h),p+'cc')
        }
      })
    }
  }

  function frond(x,y,mx,my,sz,tone) {
    const spine=wash(0,0,x,y,'#154038','#8da449','#b5ca63')
    line(0,0,mx,my,x,y,2.9,spine)
    for(let j=0;j<27;j++){
      const t=.18+.82*j/27
      const sx=2*mx*t*(1-t)+x*t*t,sy=2*my*t*(1-t)+y*t*t
      const a=atan2(mx*(1-2*t)+x*t,-my*(1-2*t)-y*t)
      for(const d of [-1,1]){
        const l=Math.pow(sin(Math.PI*(t-.1)/.92),.71)*r(.91,1.09)*sz
        const w=Math.min(8,l*.3)
        at(sx,sy,a+d*(1.5-t*.79),1,1,()=>{
          // A scalloped pinna tapers into a sunlit tip.
          c.fillStyle=wash(0,0,0,-l,foliage[tone][0],foliage[tone][2],foliage[tone][t>.71?3:2])
          c.beginPath()
          c.moveTo(0,0)
          for(let p=1;p<=14;p++){
            const k=p/14
            c.lineTo((p%2?.33:.55)*w*sin(k*Math.PI)+d*k*k*4,-k*l)
          }
          for(let p=13;p>0;p--){
            const k=p/14
            c.lineTo(-(p%2?.38:.58)*w*sin(k*Math.PI)+d*k*k*4,-k*l)
          }
          c.fill()
          line(0,0,0,-l*.58,d*4,-l,.49,'#b9d98695')
        })
      }
    }
  }
  function fern(){
    if(portrait){
      at(-16,30,.12,.36,.34,()=>frond(70,-173,24,-130,48,3))
      return
    }
    frond(r(-38,36),-r(153,198),r(-64,34),-172,36,pick([0,3]))
    for(const side of [-1,1]){
      frond(side*r(71,94),-r(95,149),side*37,-182,31,0)
      frond(side*89,-r(31,66),side*r(52,89),-123,25,3)
    }
    frond(r(-32,39),-r(85,132),-15,-83,26,1)
    if(r()<.28)return
    const x=pick([1,-1])*r(16,43),y=-r(147,192)
    line(0,1,x+14,-85,x,y,3.8,'#91af57')
    c.beginPath()
    c.moveTo(x,y)
    for(let i=0;i<63;i++){
      const a=-i*.22,l=11-i*.157
      c.lineTo(x-11+cos(a)*l,y+sin(a)*l)
    }
    c.strokeStyle='#bbcd66'
    c.lineWidth=3.38
    c.stroke()
  }

  c.save()
  c.lineCap='round'
  c.lineJoin='round'
  if(kind==='grass')plumes()
  else if(kind==='fern')fern()
  else if(kind==='hebe'||kind==='lupin')raceme()
  else if(kind==='flax')flax()
  else if(kind==='chatham')chatham()
  else meadow()
  c.restore()
}
