// Washingtonia, Phoenix, climbing bougainvillea and a dry garden.
export function oasis({T,group,low,tex}){
  const {sin,cos,sqrt,PI,max,min}=Math
  const tau=2*PI, spiral=2.39996323
  let seed=1738
  const r=(a=0,b=1)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const choose=list=>list[Math.floor(r(0,list.length))]
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  const at=(p,a,d,h)=>V(p.x+d*cos(a),p.y+h,p.z+d*sin(a))
  const colour=new Map()
  const batch=()=>({p:[],c:[],uv:[],i:[],wind:[]})
  const bark=batch(),wax=batch(),paper=batch(),clay=batch(),contacts=batch()
  function vert(b,p,col,k=1,u=0,v=0,f=0){
    if(!colour.has(col))colour.set(col,new T.Color(col))
    const c=colour.get(col)
    b.p.push(p.x,p.y,p.z)
    b.c.push(c.r*k,c.g*k,c.b*k)
    b.uv.push(u,v)
    b.wind.push(f)
    return b.wind.length-1
  }
  const strip=(b,i,n)=>b.i.push(i-n-1,i-n,i,i,i-1,i-n-1)
  // A botanical atlas drawn at load. Only leaflets and tiny bracts are
  // masked. Their supporting stems and the crowns curve in world space.
  const atlas=document.createElement('canvas')
  atlas.width=atlas.height=1024
  const g=atlas.getContext('2d')
  // Folded leaflets. Pinnae are gathered in runs with occasional
  // open channels of sky. Let the last few taper to a single spear.
  for(const s of [-1,1])for(let j=0;j<56;j++){
    const u=(j+r(0,.64))/56,x=256,y=951-924*u
    const l=(.18+.86*sin(u**.86*PI)**.66)*r(192,236)
    const dx=s*l*(1-u**4),dy=max(-y*.87,-l*(.54+.16*sin(j*.96)+r(-.14,.19))-37*u)
    const cap=x+dx,tip=y+dy,w=10+5*sin(u*PI)
    const bend=x+dx*.46,bow=y+dy*.72-5
    for(const t of [-1,1]){
      g.fillStyle=t>0?choose(['#b8bb91','#a0a473','#c8cb9c']):choose(['#fff6c7','#fefde4','#e9edc7'])
      g.beginPath();g.moveTo(x,y+t*w*.5)
      g.quadraticCurveTo(bend,bow+t*w*.73,cap,tip)
      g.quadraticCurveTo(bend,bow,x,y)
      g.fill()
    }
  }
  g.fillStyle='#cba45d'
  g.beginPath();g.moveTo(249,1024);g.lineTo(255,0);g.lineTo(264,1024);g.fill()
  // Climbing canes fork into short branches. The lower-value sprays
  // are leaf-only and run into the interior of the hedge.
  function paint(x,y,a,l,w,c){
    g.save();g.translate(x,y);g.rotate(a);g.fillStyle=c
    g.beginPath();g.moveTo(0,0)
    g.bezierCurveTo(-w,-l*.17,-w*.51,-l*.62,0,-l)
    g.bezierCurveTo(w*.89,-l*.61,w*.52,-l*.18,0,0)
    g.fill();g.restore()
  }
  function stroke(x,y,xx,yy,w,c){
    g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy)
    g.strokeStyle=c;g.lineWidth=w;g.stroke()
  }
  for(let j=0;j<2;j++){
    // The empty borders keep flowering sprays out of the fan tips in
    // lower mip levels. Clip stray leaves before applying the transform.
    g.save();g.beginPath();g.rect(525+j*252,8,223,458);g.clip()
    g.translate(635+j*252,460);g.scale(.53,.95)
    const greens=['#6f853e','#647945','#606e38','#839448','#374b2a','#385f36']
    stroke(0,4,-12,-421,7,'#5e5227')
    for(let i=0;i<16;i++){
      const f=i/16,x=-11*f,y=-405*f,s=i%2?1:-1
      const end=s*r(125,182)*(1-f**3),top=y-r(56,104)*(1-f**6)
      stroke(x,y,end,top,3.5,'#625123')
      for(let k=0;k<12;k++){
        const u=r()
        paint(x+u*(end-x),y+(top-y)*u,s*r(.05,2.15),r(38,76),r(22,44),choose(greens))
      }
      if(j||f<.17||r()<.19)continue
      for(let k=0;k<8;k++){
        const bx=end+r(-33,26),by=top+r(-21,27)
        const start=r(0,tau)
        for(let m=0;m<3;m++)paint(bx,by,start+2.09*m,r(19,34),r(18,27),
          choose(['#db2772','#fe4282','#dc3464','#ff99a0','#b31358','#ff6598']))
        g.fillStyle='#ffdda7';g.fillRect(bx,by,4,3)
      }
    }
    g.restore()
  }
  // Tapering split tips in the outer half of a pleated fan. Dry fronds
  // curl below the crown on a much narrower version of the same surface.
  for(let j=0;j<52;j++){
    const x=518+j*9.61,h=412+47*sin(j*1.19)+r(-80,41)
    const w=r(3.42,5.65),lean=r(-13,13)+11*sin(.36*j)
    const draw=(side,fill)=>{
      g.fillStyle=fill
      g.beginPath()
      g.moveTo(x+side*7,1023)
      g.lineTo(x+side*w,885)
      g.lineTo(x+lean*.33+side*w*.57,1023-h*.66)
      g.lineTo(x+lean,1023-h)
      g.lineTo(x+lean*.33,1023-h*.66)
      g.lineTo(x,1023)
      g.fill()
    }
    draw(1,choose(['#fbfada','#e1e3b2','#def1c3','#fff4d6']))
    draw(-1,choose(['#b5b9a6','#d2c896','#a4ac8c']))
  }
  const map=new T.CanvasTexture(atlas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=low?2:4
  // Ring sections with local tangents for bent stems and ribbed cactus.
  function tube(b,rows,n,col,ribs=0){
    let norm=V(0,0,1)
    for(let i=0;i<rows.length;i++){
      const [p,radius,k=1]=rows[i]
      const axis=rows[min(i+1,rows.length-1)][0].clone().sub(rows[max(i-1,0)][0]).normalize()
      if(Math.abs(axis.dot(norm))>.98)norm=V(1,0,0)
      norm.addScaledVector(axis,-norm.dot(axis)).normalize()
      const cross=V().crossVectors(axis,norm)
      for(let j=0;j<=n;j++){
        const a=tau*j/n,flute=ribs?cos(a*ribs):0
        const length=radius*(1+.101*flute)
        const q=p.clone().addScaledVector(norm,length*cos(a)).addScaledVector(cross,length*sin(a))
        const l=vert(b,q,col,k*(1+.29*flute),ribs?3+j*ribs/n:j/n*2,p.y*.46)
        if(i&&j)strip(b,l,n+1)
      }
    }
  }
  function palm(x,z,h,lean,bend,date=false,far=false){
    seed=Math.floor(98521+4847*x+82800*z)>>>0
    const start=V(x,-.13,z),size=r(.87,1.17)*(date?1.19:1)
    const root=(date?.207:.147)*size*r(.94,1.14)
    if(!far)contact(start,root*4,.82,-.015)
    const trunk=t=>V(x+lean*t*(1.76-.76*t),h*t-.13,z+bend*t+.155*sin(t*6))
    const rows=[[start,1.67*root,.31]]
    const count=Math.ceil(h*(far?.54:low?1.25:1.78))
    for(let i=1;i<=count;i++){
      const t=i/count
      const radius=root*(1-.24*t+.43*(1-t)**16+.45*t**14+.041*sin(17*t))
      rows.push([trunk(t),radius,r(.91,1.12)*(1-.50*t**8)*(.48+.52*min(t*h,1))])
      if(!far&&i<count&&t>.68)rows.push([trunk(t+.22/count),radius*1.033,.79*(1-.44*t**8)])
    }
    tube(bark,rows,far?5:low?8:10,0xe7ceb5)
    const c=trunk(1),phase=r(0,tau),leaves=far?18:low?32:43
    for(let j=0;j<leaves;j++){
      const a=j*spiral+phase,age=min(1,max(.01,(j+.4)/leaves+r(-.053,.053)))
      const origin=at(c,a,.059,.21-.55*age)
      const length=size*r(.89,1.27)
      const side=V(-sin(a),r(-.25,.25),cos(a)).normalize()
      const tint=age>.865?choose([0x92854f,0x777034,0x747046]):
        choose([0x839951,0x688744,0x677d4b,0x658a54,0x4d673e,0x808c45])
      const brightness=r(.86,1.31)*(1.06-.54*age)
      if(date){
        const n=far?4:low?6:8
        for(let k=0;k<=n;k++){
          const f=k/n
          const m=at(origin,a,length*f*(.41+2.56*sin(.05+age*2.44)),length*f*(2.14-3.98*age+(1-f)*(1.46+3.20*age)))
          const w=length*(.32+.235*sin(PI*f))*(1-.57*f**6)
          for(let u=0;u<3;u++){
            const point=m.clone().addScaledVector(side,w*(u-1)*(1+.09*sin(f*13+a)))
            if(u!==1)point.y-=w*(.47+.21*sin(7*f+a*3))
            const l=vert(paper,point,tint,brightness*(1.01+1.11*f),.002+.248*u,.002+.996*f,.12*f*f)
            if(k&&u)strip(paper,l,3)
          }
        }
      }else{
        const angle=1.46-age*2.48+r(-.21,.18)
        const axis=V(cos(a)*cos(angle),sin(angle),sin(a)*cos(angle))
        const heel=origin.clone().addScaledVector(axis,length*r(.28,.65))
        const stem=vert(wax,origin.clone().addScaledVector(side,-.047),0x8a8334,.4)
        vert(wax,origin.clone().addScaledVector(side,.047),0x8a8334,.5)
        vert(wax,heel.clone().addScaledVector(side,-.029),0xb3a252,.88,0,0,.032)
        vert(wax,heel.clone().addScaledVector(side,.029),0xb3a252,.88,0,0,.032)
        strip(wax,stem+3,2)
        // Fan blades open on a pleated surface then split into ribbons.
        const ribs=far?4:low?7:10
        const bow=r(.15,.32)+age*.54,reach=length*r(1.25,1.69)
        const width=r(.88,1.31)*min(1,.33+3.9*age)
        const alt=V().crossVectors(side,axis).normalize()
        const base=vert(paper,heel,tint,.46*brightness,.75,.002,.032)
        for(let k=0;k<=ribs;k++){
          const b=(k/ribs-.5)*2*width,u=.514+.478*k/ribs
          const v=axis.clone().multiplyScalar(cos(b)).addScaledVector(side,.79*sin(b))
          v.y-=.30*sin(b)**2*(1-age)
          const mid=heel.clone().addScaledVector(v,.47*reach)
          mid.addScaledVector(alt,reach*(.079*(k%2)+.074*age))
          const q=heel.clone().addScaledVector(v,reach*r(.92,1.08))
          q.y-=bow*reach*r(.88,1.17)
          q.addScaledVector(side,.095*reach*sin(3*age+a))
          const light=brightness*r(.88,1.19)
          vert(paper,mid,tint,light,u,.236,.067)
          const l=vert(paper,q,tint,1.25*light,u,.484,.121)
          if(k)paper.i.push(base,l-3,l-1,l-3,l-2,l,l-3,l,l-1)
        }
      }
    }
    const skirt=(date?.47:1)*size*r(.58,1.03)
    for(let j=0;j<(far?6:low?15:24);j++){
      const a=j*spiral,len=skirt*r(.77,2.48),col=choose([0x926747,0x926548,0x71452c,0x86614a,0xb08b62])
      const base=at(c,a,root*.52,-r(-.1,.32))
      const d=r(.14,.39)*size
      for(let i=0;i<3;i++){
        const q=at(base,a,[0,d,d*r(.57,1.43)][i],[0,-.19,-len][i])
        for(const side of [-1,1]){
          const l=vert(paper,at(q,a+PI/2,side*(i===2?.211:.158),0),col,[.36,.64,.88][i],.683+.061*side,.002+.244*i,i*.017)
          if(i&&side>0)strip(paper,l,2)
        }
      }
    }
  }
  for(const item of [
    [-10.89,-6.4,7.6,.83,-.35],[-12,-7,14.9,-.78,.85],
    [-6.1,-10.42,8.87,-1.04,.62,true],[-3.61,-12.3,12.7,.52,.88],
    [3.5,-11,6.5,-.45,.36,true],[6.4,-10.3,11.7,1.44,-.84,true],
    [10.91,-6.4,9.6,.57,.27],[11.3,-4.1,7.48,1.68,.28],
    [-11.92,2.62,5.86,.81,.48,true],[-10.94,6.1,9.88,1.47,.54],
    [10.68,3,7.4,-.8,.58,true],[11.56,7.33,8.9,-1.77,.62],
    [10.98,9.07,6.43,.04,-.52],[-9.35,11.88,6.3,1.24,.12,true],
    [-6.36,12.3,9.64,1.68,.76,true],[3.3,12.1,8.18,-.8,.85],[7.76,12.81,5.1,1.05,1.71,true]
  ])palm(...item)
  for(let i=0;i<16;i++){
    const a=i*spiral,d=38+14*sin(i*41)
    palm(d*cos(a),d*sin(a),r(6,15),r(-2,2),r(-1,1),i%5===1,true)
  }
  function bougainvillea(x,z,h,w,axis=0){
    seed=Math.floor(189213+481*x+1380*z)>>>0
    const p=V(x,-.09,z)
    contact(p,h*.64,.57,-.017)
    const count=low?15:19
    for(let j=0;j<count;j++){
      const progress=(j+.5)/count,y=h*r(.31,1.06)*(1.04-.83*(progress-.5)**2)
      const end=at(p,axis,(progress-.5)*w*1.25+r(-.41,.41),y)
      const tip=at(end,axis+PI/2,r(-.67,.7),r(-.49,.2))
      const bent=p.clone().lerp(end,.25).add(V(r(-.29,.32),r(-.27,.17),r(-.27,.33)))
      tube(bark,[[p,.026,.81],[bent,.019,1.02],[end,.009,.91],[tip,.002,.8]],3,0xb48a6a)
      const green=r()
      for(let i=0;i<14;i++){
        const f=i/13,a=i*spiral+j
        const c=f<.56?bent.clone().lerp(end,f/.56):end.clone().lerp(tip,(f-.56)/.44)
        const size=r(.51,.95)*(low?1.07:1)
        const side=V(-sin(a),r(-.86,.86),cos(a)).normalize().multiplyScalar(size*.35)
        const dir=V(cos(a),r(-.94,1.45),sin(a)).normalize().multiplyScalar(size)
        const tint=green<.31?0xffd7b8:0xfff3fa
        const u0=green<.14||f<r(.25,.48)?.749:.503
        for(let k=0;k<3;k++){
          const m=c.clone().addScaledVector(dir,k*.48)
          m.y+=k===1?.116:0
          for(let u=0;u<2;u++){
            const l=vert(paper,m.clone().addScaledVector(side,u*2-1),tint,
              (.51+.78*f)*(.59+.41*k),u0+.24*u,.546+.222*k,.014+.016*k)
            if(k&&u)strip(paper,l,2)
          }
        }
      }
    }
  }
  for(const side of [-1,1]){
    bougainvillea(side*10.31,-.57,2.45,3.6,PI/2)
    bougainvillea(side*10.83,-5.47,2.87,5.4,PI/2)
    bougainvillea(side*11.6,5.78,2.2,4.41,PI/2)
    bougainvillea(side*8.74,12.59,2.67,5.6)
    bougainvillea(side*4.7,-10.52,2.74,5.75)
  }
  bougainvillea(-1.83,13.1,1.55,4.2)
  // Analytic contact falloff on a single quad for each root or planter.
  function contact(p,size,density,y){
    const s=size*.91
    const k=contacts.p.length/3
    for(const x of [-1,1])for(const z of [-1,1]){
      contacts.p.push(p.x+x*s,y,p.z+z*s)
      contacts.c.push(x,z,density)
    }
    contacts.i.push(k,k+1,k+3,k,k+3,k+2)
  }
  function agave(p,h,small=false){
    if(p.y<0)contact(p,h*.85,.56,-.016)
    const n=small?(low?7:11):(low?14:24)
    const tint=choose([0x658578,0x8b9c8b,0x557366,0x7e8f6d,0x5f8371])
    for(let j=0;j<n;j++){
      const f=(j+.36)/n,a=j*spiral+2*h,len=h*r(.65,1.12)
      const w=len*r(.069,.111)
      const segments=p.y>0?7:small?2:low?3:4
      for(let i=0;i<=segments;i++){
        const t=i/segments
        const m=at(p,a+.11*sin(PI*t+a),len*t*(.056+f*1.04),len*t*(1.18-.99*f*f-(p.y>0?.16:.36)*f*sin(PI*t)))
        const span=w*(.47+.75*sin(t*PI))*(1-t**4)
        for(let u=0;u<3;u++){
          const q=at(m,a+PI/2,span*(u-1),u===1?0:(.41+.23*sin(7*a+u+t))*span)
          if(i===segments){
            // Both halves share the tip. No collapsed triangles.
            const l=vert(wax,m,0x896445,1,1.5,1,.014)
            wax.i.push(l-3,l-2,l,l-2,l-1,l)
            break
          }
          const l=vert(wax,q,tint,(.21+.84*t)*(u===1?.69:1.34),1+u*.5,t,.014*t*t)
          if(i&&u)strip(wax,l,3)
        }
      }
    }
  }
  function barrel(p,h){
    const rows=[],n=low?6:9
    if(p.y<0)contact(p,h,.72,-.016)
    for(let i=0;i<=n;i++){
      const t=i/n,a=-.89+2.45*t
      rows.push([V(p.x,p.y+h*(sin(a)+.76)*.55,p.z),h*.449*cos(a),(.28+t*1.2)])
    }
    tube(wax,rows,low?20:26,0x839050,low?10:13)
    if(p.y<0)return
    // Golden barrel cactus areoles and radiating amber spines.
    const ribs=low?10:13
    for(let j=0;j<ribs;j++){
      const a=j*tau/ribs
      for(let i=0;i<10;i++){
        const b=-.49+i*.212
        const c=at(p,a,.51*h*cos(b),h*.55*(sin(b)+.76))
        const center=at(c,a,.022*h*cos(b),.023*h*sin(b))
        for(let k=0;k<6;k++){
          const theta=k*PI/3
          const tip=at(center,a+PI/2,.058*h*sin(theta),.056*h*cos(theta)*cos(b))
          const point=at(tip,a,-.062*h*sin(b)*cos(theta),0)
          const l=vert(wax,c,0xc89a45,1)
          vert(wax,at(center,a+PI/2,.009*h,0),0xb68628,.91)
          vert(wax,point,0xffdf81,1.43)
          wax.i.push(l,l+1,l+2)
        }
      }
    }
  }
  function giant(x,z,h){
    const p=V(x,-.11,z)
    contact(p,.62,.72,-.016)
    const points=(a,d,y)=>at(p,a,h*d,h*y)
    const tint=choose([0x67704e,0x637459,0x666f4d,0x5a7460])
    const n=low?24:32
    const column=(rows,rad)=>{
      const cap=rows[rows.length-1][0]
      for(let k=1;k<=4;k++)rows.push([cap.clone().add(V(0,rad*sin(PI*k/8),0)),rad*cos(PI*k/8),1+.15*k])
      tube(wax,rows,n,tint,n/2)
    }
    const a=r(0,tau),slant=r(-.11,.095)
    column([[p,.158,.38],[points(a,slant*.34,.36),.218],[points(a,slant*.8,.84),.185],[points(a,slant,1),.164]],.164)
    const arms=r()<.31?0:r()<.53?1:2
    for(let i=0;i<arms;i++){
      const y=r(.26,.59),b=a+i*spiral
      const arm=(d,e)=>at(points(a,slant*y,y),b,h*d,h*e)
      column([[arm(0,0),.109,.47],[arm(.072,.002),.114,.61],[arm(.106,.015),.122,.73],
        [arm(.134,.048),.127,.91],[arm(.142,.104),.121],[arm(r(.119,.156),r(.165,.31)),.101]],.101)
    }
  }
  for(const side of [-1,1]){
    seed=side<0?45122:233042
    const giants=side>0
      ? [[9.6,11.7,3.17],[-3.5,12.24,4.26],[12.8,5.54,2.3],[-9.79,2.55,3.12]]
      : [[8.6,11.7,2.75],[12.6,4.87,3.31],[-9.79,3.55,2.32],[1.4,11.47,2.47]]
    for(const [z,x,h] of giants)giant(side*x,z,h)
    for(let j=0;j<21;j++){
      seed=(side<0?7357672:543765)+j*781
      const a=side*(10.57+r(0,1.04)),b=r(-10,11)
      const p=j%2?V(a,-.049,b):V(b,-.049,side>0?a+.97:a+1.46)
      agave(p,r(.63,1.34))
      for(let k=0;k<(low?1:2);k++){
        const q=at(p,r(0,tau),r(.45,.91),0)
        if(Math.abs(q.x)<10.22&&q.z<11.26&&q.z>-8.24)continue
        if(r()>.56)barrel(q,r(.33,.68))
        else agave(q,r(.31,.62),true)
      }
    }
    for(const [x,z,h,tint] of [[8.24,1.24,.79,0xf3ecda],[7.54,1.32,.46,0xb66037],[7.87,1.73,.31,0x844932]]){
      seed=side<0?979:3881
      const p=V(x*side,.001,z)
      contact(p,h,.78,.002)
      const profile=[[0,.35,.29],[.04,.37,.58],[.19,.44,.87],[.45,.48,1],[.68,.465,1],[.98,.39,1],[1,.38,1],[.994,.337,.85],[.89,.327,.41],[.887,0,.11]]
      tube(clay,profile.map(([y,d,k])=>[V(p.x,y*h,p.z),h*d,k]),low?16:28,tint)
      p.y=h*.92
      if(h>.5){p.y=h*1.006;agave(p,.735)}
      else barrel(p,h*.73)
    }
  }
  // Interleaved drifts of straw and green deer grass follow
  // the dry gravel curb. Break the stems at uneven heights, and root
  // multiple clumps around each larger specimen.
  seed=17112
  function tussock(p,h,straw){
    const blades=low?12:21,a0=r(0,tau),radius=r(.55,.94)*h
    const tint=straw?choose([0xd6b277,0xbfa064,0xd7bc8d]):choose([0x9ba379,0x85884c,0x878549])
    contact(p,h*.83,.54,-.019)
    for(let j=0;j<blades;j++){
      const age=(j+.28)/blades,a=j*spiral+a0,w=r(.008,.017)
      const arc=(1-.65*age*age)*h*r(.61,1.25)
      const reach=radius*(.29+age*1.22)
      const bend=at(p,a,reach*.43,.56*arc+.21*h)
      const root=at(p,a,reach*.22,0)
      const end=at(p,a,reach,arc)
      const base=vert(wax,at(root,a+1.57,w,0),tint,.15)
      vert(wax,at(root,a+1.57,-w,0),tint,.23)
      vert(wax,at(bend,a+1.57,w*.72,0),tint,r(.71,1.15),0,0,.015)
      vert(wax,at(bend,a+1.57,-w*.72,0),tint,.68,0,0,.015)
      vert(wax,end,straw?0xffe2b0:0xd1c480,1,0,0,.041)
      strip(wax,base+3,2)
      wax.i.push(base+2,base+3,base+4)
    }
  }
  for(let j=0;j<(low?34:46);j++){
    const edge=j%4,side=edge<2?1:-1
    const cross=r(-9.7,10.1),dist=r(.55,1.79)
    const p=edge%2?V(cross,-.057,side>0?11+dist:-8-dist):V(side*(10+dist),-.057,cross)
    const h=r(.23,.63),straw=r()>.66
    tussock(p,h,straw)
    for(let k=0;k<2;k++)tussock(at(p,r(0,tau),h*r(.51,.89),0),h*r(.44,.82),straw)
  }
  const shade=new T.BufferGeometry()
  shade.setAttribute('position',new T.Float32BufferAttribute(contacts.p,3))
  shade.setAttribute('taper',new T.Float32BufferAttribute(contacts.c,3))
  shade.setIndex(contacts.i)
  const contactShadow=new T.MeshBasicMaterial({
    color:0x392615,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true
  })
  contactShadow.onBeforeCompile=s=>{
    s.vertexShader='attribute vec3 taper; varying vec3 vTaper;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvTaper=taper;')
    s.fragmentShader='varying vec3 vTaper;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float falloff=1.-smoothstep(.025,1.,dot(vTaper.xy,vTaper.xy));
      diffuseColor.a*=vTaper.z*falloff*falloff;
    `)
  }
  const ao=new T.Mesh(shade,contactShadow)
  ao.name='Ground contacts'
  group.add(ao)
  const time={value:0},dusk={value:0}
  function add(b,name,props={}){
    const geometry=new T.BufferGeometry()
    for(const [key,values,n] of [['position',b.p,3],['color',b.c,3],['uv',b.uv,2]])
      geometry.setAttribute(key,new T.Float32BufferAttribute(values,n))
    if(b===paper||b===wax){
      // Quantise 12.75 cm of possible displacement to half a millimetre.
      const breeze=Uint8Array.from(b.wind,h=>Math.round(2000*h))
      geometry.setAttribute('sway',new T.BufferAttribute(breeze,1,false))
    }
    geometry.setIndex(b.i)
    geometry.computeVertexNormals()
    for(const values of Object.values(b))values.length=0
    const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.81,envMapIntensity:.51,...props})
    if(b===wax||b===paper){
      material.customProgramCacheKey=()=>b===paper?'coachella-wind':'succulent-bloom'
      material.onBeforeCompile=s=>{
        if(b===paper){
          // Smooth 1-pixel splits on MSAA targets while keeping each
          // leaflet opaque to depth tests on either side of the crown.
          s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
            // A nearly edge-on spray can span several atlas cells per
            // pixel. Limit the footprint to the gutter on grazing faces.
            vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
            float span=max(dot(dx,dx),dot(dy,dy));
            float limitScale=.028*inversesqrt(max(span,.000784));
            diffuseColor*=textureGrad(map,vMapUv,dx*limitScale,dy*limitScale);
            if (vMapUv.x>.5 && vMapUv.y<.5)
              diffuseColor.a*=1.-smoothstep(.44,.48,vMapUv.y);
          `).replace('#include <alphatest_fragment>',`
            float edge=.36*min(.62,fwidth(diffuseColor.a))+.038;
            diffuseColor.a=smoothstep(alphaTest-edge,alphaTest+edge,diffuseColor.a);
            if (diffuseColor.a<.01) discard;
          `)
        }
        if(b===wax){
          // Blue bloom, tapering gold edges on agaves and irregular lines
          // of areoles along each fluted cactus rib. Filter below a pixel.
          s.vertexShader='varying vec2 vBlade;\n'+s.vertexShader.replace('#include <uv_vertex>',
            '#include <uv_vertex>\nvBlade=uv;')
          s.fragmentShader='varying vec2 vBlade;\n'+s.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            float u=vBlade.x,v=vBlade.y;
            float width=max(.001,fwidth(u));
            if(u>=3.){
              float line=abs(fract(u+.5)-.5);
              float d=fract(v*45.+.33*sin(floor(u+.5)*3.)+.16*sin(29.*v));
              float dotMask=1.-smoothstep(.035,.19+width,length(vec2(line,d-.5)));
              float cover=1.-smoothstep(.2,.61,width);
              diffuseColor.rgb*=.9+.13*sin(u*6.2831853+v*1.8)+.08*sin(v*13.+u*1.36);
              diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.38,.17),cover*.46*dotMask);
            }else if(u>=1.){
              float lip=smoothstep(.47-width,.5,abs(u-1.5));
              diffuseColor.rgb*=.97+.085*cos(v*19.+u*35.);
              diffuseColor.rgb+=vec3(.19,.125,.045)*lip*smoothstep(0.,.56,v);
            }
          `)
        }
        s.uniforms.gardenTime=time
        s.uniforms.evening=dusk
        s.vertexShader='uniform float gardenTime;attribute float sway;\n'+s.vertexShader.replace('#include <begin_vertex>',`
          float phase=gardenTime*1.13-dot(position.xz,vec2(.63,.51));
          float gust=.61+.23*sin(gardenTime*.63+position.x*.27)+.18*sin(.28*phase+position.z*.33);
          float motion=.0005*sway*gust*(.97*sin(phase)+.33*sin(2.7*phase+position.y*1.72)+.13*sin(5.1*phase+position.z*1.76));
          vec3 transformed=position+vec3(motion,-.2*motion,.32*motion);
        `)
        s.fragmentShader='uniform float evening;\n'+s.fragmentShader.replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          vec3 sunDir=normalize(mat3(viewMatrix)*vec3(16.,20.-18.*evening,12.));
          float scatter=max(0.,-dot(normal,sunDir));
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.58,.55,.23)*scatter*(1.-.87*evening);
        `)
      }
    }
    if(b===bark){
      material.customProgramCacheKey=()=>'desert-scar-rings'
      material.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          float u=9.425*vMapUv.x,v=vMapUv.y;
          float scale=sin(v*9.2)+.46*sin(v*24.);
          float y=v*16.2+.127*sin(u+v*17.)+.41*scale+.057*sin(3.*u+v*8.);
          float scar=.5+.5*cos(4.*u+2.8*y);
          float band=y+.14*scar;
          float wear=.55+.22*sin(2.*u-6.*v)+.12*scale;
          float relief=1.-smoothstep(.14,.80,fwidth(band));
          // Old leaf bases split diagonally. Keep scars local and let
          // the bark texture dominate when they resolve below a pixel.
          float line=abs(fract(band)-.5);
          float ridge=smoothstep(.08,.25,line)-.5;
          diffuseColor.rgb*=vec3(1.31,1.26,1.16)*(1.+relief*wear*(.35*ridge+.24*(scar-.5)));
          diffuseColor.rgb*=.98+.083*scale+.055*sin(13.*u+sin(v*19.));
        `)
      }
    }
    if(b===clay){
      material.customProgramCacheKey=()=>'wheel-thrown'
      material.onBeforeCompile=s=>{
        s.vertexShader='varying vec2 terraUV;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nterraUV=uv;')
        s.fragmentShader='varying vec2 terraUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          float ridge=sin(terraUV.y*1040.+.41*sin(terraUV.x*10.));
          float grit=fract(sin(dot(floor(terraUV*vec2(510.,1670.)),vec2(17.33,41.97)))*5375.);
          diffuseColor.rgb*=.95+.085*ridge+.09*grit;
        `)
      }
    }
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
  }
  add(bark,'Palm bark',{map:tex('pohutukawa-bark.webp'),roughness:.97})
  add(wax,'Palm stems and succulents')
  add(paper,'Palms and bougainvillea',{map,alphaTest:.366,alphaToCoverage:true})
  add(clay,'Wheel-thrown ceramic planters',{roughness:.44})
  return {update(t,e=0){time.value=t;dusk.value=e},dispose(){map.dispose()}}
}
