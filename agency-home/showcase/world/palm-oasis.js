// Nikau, harakeke and coastal grasses.
export function oasis({T,group,low,tex,sun,deck=false}){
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
  // A botanical atlas drawn at load. Only individual botanical shapes are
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
  // Each shape occupies one atlas cell. The triangles of each
  // leaf meet along the central vein, with independently angled
  // sides. No geometry is aligned with the observer.
  for(let cell=0;cell<2;cell++){
    const cx=640+256*cell
    g.save();g.translate(cx,480);g.scale(1,-1)
    g.beginPath()
    g.moveTo(0,0)
    g.bezierCurveTo(-32,102,-101,210,0,448)
    g.bezierCurveTo(85,245,61,159,0,0)
    const light=g.createLinearGradient(-55,88,51,96)
    light.addColorStop(0,'#fcfbeb');light.addColorStop(.45,'#dbdbcc')
    light.addColorStop(.51,'#fffff5');light.addColorStop(.56,'#d6d6ca')
    light.addColorStop(1,'#f8f4ec')
    g.fillStyle=light;g.fill();g.clip()
    for(let j=0;j<14;j++){
      const y=36+j*26
      for(const side of [-1,1]){
        g.lineWidth=1.25
        g.strokeStyle='rgba(255,255,242,.61)'
        g.beginPath();g.moveTo(0,y)
        g.quadraticCurveTo(side*40,y+28,side*78,y+127)
        g.stroke()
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
        const length=radius*(1+.125*flute)
        const q=p.clone().addScaledVector(norm,length*cos(a)).addScaledVector(cross,length*sin(a))
        const l=vert(b,q,col,k*(1+.38*flute),ribs?3+j*ribs/n:j/n*2,p.y*.46)
        if(i&&j)strip(b,l,n+1)
      }
    }
  }
  function nikau(x,z,h,lean,bend){
    seed=Math.floor(98521+4847*x+82800*z)>>>0
    const start=V(x,-.13,z),size=r(1.02,1.21),root=.137*size
    contact(start,.71,.77,-.015)
    const trunk=t=>V(x+lean*t*(1.72-.72*t),h*t-.13,z+bend*t*(2.1-1.1*t))
    const rows=[[start,root*1.8,.38]]
    for(let i=1;i<=32;i++){
      const t=(i+.18*sin(i*3.71+x)*(i<32?1:0))/32,d=root*(1+.48*(1-t)**8+.09*sin(6*t))
      rows.push([trunk(t-.004),d*1.022,.79],[trunk(t),d,.68])
    }
    tube(bark,rows,low?8:12,0xb4b6a2)
    const c=trunk(1),phase=r(0,tau),leaves=low?21:26
    tube(wax,[[c,root,.44],[at(c,0,0,.08),.193,.52],[at(c,0,0,.35),.215,.77],[at(c,0,0,.79),.163,1],[at(c,0,0,.95),.09,.81]],12,0x677b3f)
    // Pendulous fruit below the crownshaft, offset from the ringed trunk.
    for(let j=0;j<8;j++){
      const a=phase+j*spiral
      const p=at(c,a,.13,.08),q=at(c,a,r(.19,.34),-.055)
      const tip=at(q,a,.028,-r(.18,.37))
      tube(wax,[[p,.014],[q,.01],[tip,.003]],4,0x84603b)
      for(let k=0;k<7;k++){
        const axis=q.clone().lerp(tip,k/7),az=a+k*spiral
        const b=at(axis,az,.033+.021*sin(j+k),-.055)
        tube(wax,[[axis,.004,.6],[b,.002,.8]],3,0x8d5c42)
        const red=choose([0x953921,0x702617,0xa94c29])
        for(let m=0;m<(low?2:3);m++){
          const fruit=at(b,az+2.1*m,.013,-m*.009)
          tube(wax,[[fruit,.004,.78],[at(fruit,a,0,-.014),.012,1],[at(fruit,a,0,-.027),.003,.61]],4,red)
        }
      }
    }
    for(let j=0;j<leaves;j++){
      const a=j*spiral+phase+r(-.16,.16),age=(j+.4)/leaves
      const origin=at(c,a,.09,.94-.37*age)
      // Folded leaf bases clad the swollen crownshaft.
      const sheath=at(c,a,.171,.23+.16*(1-age))
      tube(wax,[[sheath,.029,.49],[at(c,a,.15,.57),.042,.78],[origin,.027,.93]],5,0x80904a)
      const length=size*r(.81,1.17)
      const side=V(-sin(a),r(-.18,.18),cos(a)).normalize()
      const tint=choose([0x55783a,0x39623a,0x657d37,0x3b703f,0x648444])
      const brightness=r(.84,1.17)*(1.05-.49*age)
      {
        const n=low?9:13
        for(let k=0;k<=n;k++){
          const f=k/n
          const m=at(origin,a,length*f*(.27+2.28*age+.18*sin(PI*f)),length*f*(2.65-3.35*age+(1-f)*(.67+1.95*age)))
          m.addScaledVector(side,.135*sin(f*3.7+a)*f)
          const w=length*(.067+.421*sin(PI*f)**.83)*(1-.74*f**6)
          // A raised midrib remains visible between the split pinnae.
          const mid=vert(wax,at(m,a+PI/2,-.014*(1-.91*f),.004),0x839446,.72,0,0,.12*f*f)
          vert(wax,at(m,a+PI/2,.014*(1-.91*f),.004),0x9ca559,.8,0,0,.12*f*f)
          if(k)strip(wax,mid+1,2)
          for(let u=0;u<3;u++){
            const point=m.clone().addScaledVector(side,w*(u-1)*(1+.09*sin(f*13+a)))
            if(u!==1)point.y-=w*(.33+.37*sin(7*f+a*3)+.16*(u-1)*sin(a+4*f))
            const l=vert(paper,point,tint,brightness*(.89+.86*f+.13*sin(f*16+a)),.002+.248*u,.002+.996*f,.12*f*f)
            if(k&&u)strip(paper,l,3)
          }
        }

      }
    }
  }
  if(deck){
    for(const item of [[-6.8,-4.2,4.6,.44,-.41],[-7.4,-3.6,2.95,-.25,-.15],[5.4,-6.9,4.1,.61,.13],[-5.7,6.1,3.7,.13,.18]])nikau(...item)
  }else for(const item of [[-11.3,2.62,5.86,.72,-.42],[-9.17,11.63,3.86,.27,-.65],
   [-11.2,-6.2,6.9,-.61,.68],[-10.8,-7,4.1,.42,-.19],
   [-5.2,-10.2,5.7,-.54,-.22],[4.8,-10.3,4.9,.54,-.3],[6.3,-10.8,6.6,-.44,.17],
   [11.88,3.13,6.57,-.47,.17],[9.61,11.78,4.69,-.68,.59],[-5.4,12.1,5.3,.33,.52],[8,12,5.9,.28,.2]])nikau(...item)
  // Bougainvillea. Every ovate leaf folds around a raised midrib and
  // every flower has three separate papery bracts around its own stem.
  // Leaves and bracts share the same wind field as their supporting shoots.
  function lamina(base,angle,reach,lift,width,roll,tint,k,tipWind,bract=false){
    const u=bract?.875:.625
    const side=V(-sin(angle),roll,cos(angle)).normalize().multiplyScalar(width*2.02)
    const axis=V(cos(angle)*reach,lift,sin(angle)*reach)
    const tip=base.clone().add(axis)
    const rib=base.clone().addScaledVector(axis,.5)
    rib.y+=width*(bract?.64:.55)
    const a=rib.clone().sub(side),b=rib.clone().add(side)
    const i=vert(paper,base,tint,.55*k,u,.53125,tipWind)
    vert(paper,a,tint,.86*k,u-.117,.75,tipWind)
    vert(paper,b,tint,1.19*k,u+.117,.75,tipWind)
    vert(paper,tip,tint,1.42*k,u,.96875,tipWind)
    paper.i.push(i,i+1,i+3,i,i+3,i+2)
  }
  function bougainvillea(x,z,h,w,axis=0,young=false){
    seed=Math.floor(189213+481*x+1380*z)>>>0
    const p=V(x,-.09,z)
    contact(p,h*.72,.69,-.017)
    // The pool entry adjoins the SE corner. More branches go there. Keep
    // the same thicket from all directions, including the view from inside.
    const near=(x>3&&z>=5)||(z>10&&Math.abs(x)<3)
    const medium=z>9||(x>0&&z>=-.6)
    const count=young?(low?4:6):near?(low?11:14):medium?(low?9:11):(low?7:9)
    const leafTones=[0x3a5e38,0x617f3f,0x576d36,0x567342,0x426333,0x345123]
    const hues=choose([[0xb41a50,0xd21e61,0xee526c,0xcc4564],[0xc51751,0xc6285e,0xcf3274,0xf76489],[0xbf1958,0xc13160,0xf7537c,0xdf376a]])
    for(let j=0;j<count;j++){
      const along=(j+r(.08,.92))/count-.5,angle=j*spiral
      const spread=.81*w*along, cross=sin(angle)*r(.31,.67)
      const high=h*(1.04-.94*along*along)*(j%3===0?r(.49,.67):r(.76,1.03))
      const bend=at(at(p,axis,.37*spread+r(-.21,.21),high*.31),axis+PI/2,cross*.36,0)
      const shoulder=at(at(p,axis,.77*spread,high*.86),axis+PI/2,cross*.8,0)
      const end=at(at(p,axis,spread,high),axis+PI/2,cross,0)
      tube(bark,[[p,.031,.55],[bend,.017,.78],[shoulder,.009,.71],[end,.003,.59]],3,0xa38961)
      const nodes=young?5:near?9:medium?6:5
      const flowering=r()<.89
      for(let i=0;i<nodes;i++){
        const f=(i+r(.12,.94))/nodes,a=angle+spiral*i+r(-.4,.4)
        const base=f<.56?bend.clone().lerp(shoulder,f/.56):shoulder.clone().lerp(end,(f-.56)/.44)
        const mid=at(base,a,r(.147,.346),r(.132,.354))
        const tip=at(mid,a+r(-.44,.44),r(.14,.33),r(-.21,.18))
        const sun=.59+.44*f+.15*cos(a)+.13*sin(a)
        const sway=r(.019,.05)
        // Slender curving lateral shoots. Their cross sections narrow
        // from a few millimetres to a loaded blossom tip.
        let last
        for(const [k,point] of [base,mid,tip].entries()){
          const w=young?.0089-.0024*k:.0067-.0021*k
          for(const sign of [-1,1])last=vert(wax,at(point,a+PI/2,sign*w,0),0x78603b,.66+k*.15,0,0,k*.5*sway)
          if(k)strip(wax,last,2)
        }
        if(near){
          // Give a close-up twig depth even when the first face is edge-on.
          // The new third rail meets the two edges of the first ribbon.
          const first=last-5
          for(const [k,point] of [base,mid,tip].entries()){
            const j=vert(wax,at(point,a,-.004,young?.012-.003*k:.007-.0019*k),0x95784c,.77+k*.09,0,0,k*.5*sway)
            if(!k)continue
            const m=first+k*2
            wax.i.push(j-1,m-2,m,m,j,j-1,j-1,j,m+1,m+1,m-1,j-1)
          }
        }
        const leaves=near?(low?7:9):medium?(low?6:7):(low?5:6)
        const length=(near?.149:.182)*r(.94,1.19)*(low?1.09:1)
        const tint=choose(leafTones)
        for(let l=0;l<leaves;l++){
          const t=(l+r(.13,.84))/leaves
          const root=t<.5?base.clone().lerp(mid,2*t):mid.clone().lerp(tip,2*t-1)
          const dir=a+(l%2?1:-1)*r(.48,1.59)
          const span=length*r(.76,1.22)*(1-.36*t**3)
          lamina(root,dir,span,r(-.49,.67)*span,span*r(.286,.405),r(-.97,.97),
            t>.84?0x788945:tint,sun*(.53+.61*t),t*sway)
        }
        if(!flowering||f<.19||r()>.88)continue
        const tintPink=choose(hues)
        const n=near||z>10?3:2
        for(let k=0;k<n;k++){
          const t=1-.09*k,root=mid.clone().lerp(tip,2*t-1)
          const offset=a+k*spiral,sz=r(.061,.093)*(near?1.1:1.31)
          for(let j=0;j<3;j++){
            const d=offset+j*tau/3+r(-.24,.24)
            lamina(root,d,sz*r(.76,1.04),sz*r(-.55,1.22),sz*.52,r(-.78,.78),
              j===1?choose(hues):tintPink,sun*r(.8,1.43),t*sway,true)
          }
          if(!k&&near){
            const c=vert(wax,at(root,a,.005,0),0xf4c766,.65,0,0,sway)
            vert(wax,at(root,a,.016,.045),0xffeda3,1.25,0,0,sway)
            vert(wax,at(root,a+PI/2,.012,.047),0xffefa9,1.05,0,0,sway)
            wax.i.push(c,c+1,c+2)
          }
        }
      }
    }
  }
  if(deck)for(const side of [-1,1]){
    bougainvillea(side*10.31,-.57,2.45,3.6,PI/2)
    bougainvillea(side*10.83,-5.47,2.87,5.4,PI/2)
    bougainvillea(side*11.6,5.78,2.2,4.41,PI/2)
    bougainvillea(side*8.92,13.09,2.41,5.6)
    bougainvillea(side*4.7,-10.52,2.74,5.75)
  }
  if(deck)bougainvillea(-1.83,13.1,1.55,4.2)
  if(deck)bougainvillea(1.94,12.89,1.11,1.73,.09,true)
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
  // Opposed flax fans, outer leaves folded down under their own weight.
  function flax(p,h,small=false){
    const heading=r(0,PI)
    if(p.y<0)contact(p,h*.66,.71,-.018)
    for(let j=0;j<(small?8:18);j++){
      const f=(j+.5)/(small?8:18),a=heading+(j%2)*PI+r(-.31,.31)+(j%3)*.56
      const len=r(.77,1.28)*h,w=(.028+.016*f)*len,tint=choose([0x566d31,0x697737,0x485e35,0x898642])
      const segments=low?4:6
      for(let i=0;i<=segments;i++){
        const t=i/segments,twist=.33*Math.sin(j*5+heading)*t*t
        const q=at(p,a+twist,len*t*(.09+.88*f*(.46+.54*t)),len*t*(1.19-.19*f-.94*t*t*f*f))
        for(let k=-1;k<=1;k++){
          const v=at(q,a+1.57+twist*2,k*w*(1-t**3),Math.abs(k)*w*.38*(1-t))
          const l=vert(wax,v,t>.82&&f>.73?0xa68b56:tint,(.27+.89*t)*(k===1?.74:1),1.5+k*.5,t,.046*t*t)
          if(i&&k>-1)strip(wax,l,3)
        }
      }
    }
  }
  for(const side of [-1,1]){
    for(let j=0;j<(low?16:21);j++){
      seed=(side<0?7357672:543765)+j*781
      const a=side*(10.57+r(0,1.04)),b=r(-10,11)
      const p=j%2?V(a,-.022,b):V(b,-.022,side>0?a+.97:a+1.46)
      flax(p,r(.63,1.34))
      for(let k=0;k<(low?1:2);k++){
        const q=at(p,r(0,tau),r(.45,.91),0)
        if(Math.abs(q.x)<10.22&&q.z<11.26&&q.z>-8.24)continue
        if(r()>.56)tussock(q,r(.33,.68),true)
        else flax(q,r(.31,.62),true)
      }
    }
    for(const [x,z,h,tint] of [[8.24,1.24,.79,0xf3ecda],[7.54,1.32,.46,0xb66037],[7.87,1.73,.31,0x844932]]){
      seed=side<0?979:3881
      const p=V(x*side,.001,z)
      contact(p,h,.78,.002)
      const profile=[[0,.35,.29],[.04,.37,.58],[.19,.44,.87],[.45,.48,1],[.68,.465,1],[.98,.39,1],[1,.38,1],[.994,.337,.85],[.89,.327,.41],[.887,0,.11]]
      tube(clay,profile.map(([y,d,k])=>[V(p.x,y*h,p.z),h*d,k]),low?16:28,tint)
      p.y=h*.92
      if(h>.5){
        p.y=h*.942
        flax(p,.74)
        tussock(p,.67,false)
        for(let i=0;i<4;i++)flax(at(p,i*spiral,.136,0),r(.31,.52),true)
      }else{
        tussock(p,h*1.02,h<.4)
        for(let i=0;i<3;i++)flax(at(p,i*spiral,h*.19,0),h*r(.54,1.13),true)
      }
    }
  }
  // Interleaved drifts of straw and green deer grass follow
  // the dry gravel curb. Break the stems at uneven heights, and root
  // multiple clumps around each larger specimen.
  seed=17112
  function tussock(p,h,straw){
    const blades=low?9:19,a0=r(0,tau),radius=r(.55,.94)*h
    const tint=straw?choose([0xd6b277,0xbfa064,0xd7bc8d]):choose([0x9ba379,0x85884c,0x878549])
    contact(p,h*.83,.54,-.019)
    for(let j=0;j<blades;j++){
      if(straw&&j<(low?2:4)&&h>.29){
        const az=a0+j*spiral,rise=h*(1.14+.27*Math.sin(az*3))
        const neck=at(p,az,h*.34,rise)
        tube(wax,[[p,.002,.34],[at(p,az,.12*h,.72*rise),.002,1],[neck,.0015,1]],3,0xb39a60)
        tube(wax,[[neck,.002,.72],[at(neck,az,.073*h,.09*h),.009,1],[at(neck,az,.21*h,.19*h),.001,1.28]],4,0xdaca96)
      }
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
  if(deck){
    for(let i=0;i<178;i++){
      const a=i*spiral,d=r(5.1,8.8),p=V(d*cos(a),-.055,d*sin(a))
      const h=r(.28,.79)*(1+.24*sin(4*a))
      if(i%4===0)flax(p,h*1.65)
      else tussock(p,h,i%6===0)
    }
  }
  for(let j=0;j<(low?26:46);j++){
    const edge=j%4,side=edge<2?1:-1
    const cross=r(-9.7,10.1),dist=r(.55,1.79)
    const p=edge%2?V(cross,-.057,side>0?11+dist:-8-dist):V(side*(10+dist),-.057,cross)
    const h=r(.23,.63),straw=r()>.66
    tussock(p,h,straw)
    for(let k=0;k<2;k++)tussock(at(p,r(0,tau),h*r(.51,.89),0),h*r(.44,.82),straw)
  }
  // Multi-age plantings meet the paving. The older plants cast
  // short shadows across the smaller offshoots.
  seed=3806
  for(let i=0;i<80;i++){
    const a=i*spiral,p=V(12.45*cos(a),-.06,12.96*sin(a))
    if(Math.abs(p.x)<10.5&&p.z<11.45&&p.z>-8.7)continue
    const h=r(.43,1.07)
    flax(p,h,true)
    tussock(at(p,a,.39,0),.74*h,i%3===0)
  }
  flax(V(2.45,-.021,12.67),.76)
  flax(V(2.04,-.021,12.92),.32,true)
  tussock(V(2.61,-.038,12.39),.31,true)
  // Coastal broadleaf shelter pockets. Build into the existing leaf atlas
  // and branch buffers, with darker, wider leaves on the shaded lower shoots.
  seed=48307
  function shelter(x,z,h){
    const foot=V(x,-.07,z),phase=r(0,tau)
    contact(foot,h*1.13,.83,-.022)
    const tint=choose([0x354f32,0x475d32,0x406043,0x546638])
    for(let j=0;j<(low?8:11);j++){
      const a=phase+j*spiral,f=(j+.4)/(low?8:11)
      const joint=at(foot,a,h*(.06+.29*f),h*r(.17,.36))
      const tip=at(joint,a,h*r(.12,.38),h*(.78-.58*f)*r(.7,1.11))
      tube(wax,[[foot,.019,.31],[joint,.011,.52],[tip,.002,.7]],3,0x625035)
      for(let k=0;k<5;k++){
        const base=joint.clone().lerp(tip,.21+k*.19)
        const dir=a+k*spiral,end=at(base,dir,r(.065,.18),r(.03,.124))
        tube(wax,[[base,.004,.5],[end,.001,.9]],3,0x655d38)
        const flex=.009+.014*k/5
        for(let m=0;m<7;m++){
          const u=m/6,leaf=base.clone().lerp(end,u)
          lamina(leaf,dir+(m%2?1:-1)*r(.18,1.63),r(.074,.158),r(-.062,.11),r(.032,.059),r(-.7,.7),m>5&&k>2?0x84934a:tint,(.42+.63*k/4)*r(.68,1.2),flex)
        }
      }
    }
  }
  // Harakeke fans, dark kōrari and staggered red flower spikes at the seaward edge.
  if(!deck)for(const [x,z,h] of [[-3.8,11.7,1.18],[-4.54,11.84,.86],[2.5,11.62,1.01],[2.96,11.9,.61],[-10.9,2.8,1.24],[-10.72,3.58,.79],[10.8,-2,1.06]]){
   const foot=V(x,-.02,z)
   flax(foot,h)
   tussock(at(foot,.47,.43,0),h*.51,false)
   if(h<1)continue
   const tip=at(foot,x,.22,h*1.86)
   tube(wax,[[foot,.021],[tip,.009]],6,0x492d23)
   for(let j=0;j<6;j++){
    const a=j*2.73,base=foot.clone().lerp(tip,.64+j*.059)
    const end=at(base,a,.16-.015*j,.11)
    tube(wax,[[base,.009],[end,.005]],5,0x633024)
    for(let k=0;k<9;k++){
     const q=base.clone().lerp(end,.45+k*.068),az=a+k*2.4
     tube(wax,[[q,.004],[at(q,az,.023,.025),.009],[at(q,az,.027,.052),.004]],4,k%3?0x992f21:0xcd5726)
    }
   }
  }
  const pockets=deck?[[-5,-3,1.25],[-3.7,-5,.98],[3.8,-5.6,1.26],[5.5,-1.8,1.03],[-5.4,3.2,.91],[1,6.1,.85]]:
    [[-11.74,4.75,1.38],[-11.43,7.3,.94],[-11.6,-4.1,1.64],[-7,-10.2,1.54],[-3.85,-9.86,.91],[3.5,-10.4,1.22],[10.9,4,1.36],[10.9,6.1,.92],[6,12.7,1.53],[-3,12.73,1.26]]
  for(const [x,z,h] of pockets){
    shelter(x,z,h)
    for(const sign of [-1,1]){
      const a=Math.atan2(z,x)+sign*PI/2
      const edge=at(V(x,0,z),a,.81*h,0)
      shelter(edge.x,edge.z,h*r(.47,.77))
    }
  }
  if(!deck)for(let i=0;i<24;i++){
    const p=V(r(10.48,11.37),-.02,-8.55+i*.442)
    if(i%4===0)flax(p,r(.54,1.13))
    else tussock(p,r(.25,.59),i%3===0)
    if(i%7===0)shelter(p.x+.53,p.z,r(.75,1.35))
  }
  // Kiokio under the coastal shelter. Each pinna shares the motion of its
  // central rib. The entire bank goes into the existing wax leaf batch.
  if(!deck)for(const [x,z,h] of [[-10.72,3.8,.99],[-10.65,4.52,.7],[-10.82,6.24,.88],
    [10.82,-5.6,.74],[10.88,4.85,.96],[-4.5,11.69,.68],[3.3,11.7,.91],[-5.3,-9.5,.87]]){
    const base=V(x,-.04,z)
    for(let j=0;j<(low?7:10);j++){
      const a=spiral*j+r(-.22,.22),reach=h*r(.58,.94),rise=h*r(.26,.69)
      const tint=choose([0x6c883c,0x657733,0x455c29,0x92a148])
      const count=low?13:18
      for(let i=0;i<=count;i++){
        const t=i/count,lift=rise*(1.43*sin(t*1.91)-.65*t*t)
        const mid=at(base,a,reach*t**1.5,lift),wind=.036*t*t
        for(const side of [-1,1]){
          const across=a+side*PI*.5
          const k=vert(wax,at(mid,across,.006*(1.2-t),0),0x9b9b55,.35+t,0,0,wind)
          if(i&&side===1)strip(wax,k,2)
        }
      }
      for(let i=2;i<count;i++)for(const side of [-1,1]){
        const t=(i+(side>0?.34:0))/count,across=a+side*(1.32-t*.65)
        const mid=at(base,a,reach*t**1.5,rise*(1.43*sin(t*1.91)-.65*t*t))
        const l=h*.145*sin(PI*t)**.68*r(.82,1.15),wind=.036*t*t
        const k=vert(wax,mid,tint,.24+.55*t,0,0,wind)
        for(const s of [-1,1])vert(wax,at(mid,across+s*.24,l*.53,.014+s*.008),tint,.53+.55*t+s*.11,0,0,wind)
        vert(wax,at(mid,across,l,.052*(.4-t)),tint,.7+.38*t,0,0,wind+.004)
        wax.i.push(k,k+1,k+2,k+2,k+1,k+3)
      }
    }
  }
  // Karamū at the edge of the terrace. Tapered stems, opposite pairs
  // and small translucent clusters under the outermost leaf nodes.
  if(!deck)for(const [x,z,h] of [[-10.72,6.22,1.12],[-10.49,5.63,.88],[-10.7,2.14,1.29],
    [-10.58,1.57,.66],[10.76,4.51,1.22],[-5.21,11.64,.91],[3.9,11.6,.73]]){
    const origin=V(x,-.06,z)
    contact(origin,h*.55,.81,-.024)
    for(let j=0;j<(low?8:13);j++){
      const az=spiral*j,reach=r(.19,.49)*h,end=at(origin,az,reach,h*r(.62,1.09))
      const node=at(origin,az,reach*.29,h*.35)
      tube(wax,[[origin,.016,.52],[node,.01,.58],[end,.003,.84]],4,0x795036)
      for(let k=0;k<7;k++){
        const f=(k+.74)/7
        const base=node.clone().lerp(end,f),angle=az+k*1.51
        for(const side of [-1,1]){
          const a=angle+side*1.43,width=r(.019,.034)
          lamina(base,a,width*3.74,r(.008,.089),width,r(-.67,.53),k>5?0x91a24e:0x3b652f,.5+.68*f,.022*f)
          if(k===4&&j%3===1)for(let m=0;m<3;m++){
            const p=at(base,a+m*.53,.029,.015-.013*m)
            tube(wax,[[p,.003],[at(p,a,0,.009),.01],[at(p,a,0,.017),.003]],4,0xb75824)
          }
        }
      }
    }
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
  const time={value:0},dusk={value:0},beam={value:new T.Vector3(11,13.55,16.5).normalize()}
  function add(b,name,props={}){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(b.p,3))
    // Normals and colours occupy half the usual memory. Half precision
    // preserves light values above one on translucent fronds.
    for(const [key,values,n] of [['color',b.c,3],['uv',b.uv,2]]){
      const a=new T.Float16BufferAttribute(values.length,n)
      for(let i=0;i<values.length;i++)a.array[i]=T.DataUtils.toHalfFloat(values[i])
      geometry.setAttribute(key,a)
    }
    if(b===paper||b===wax){
      // Quantise 12.75 cm of possible displacement to half a millimetre.
      const breeze=Uint8Array.from(b.wind,h=>Math.round(2000*h))
      geometry.setAttribute('sway',new T.BufferAttribute(breeze,1,false))
    }
    geometry.setIndex(b.i)
    geometry.computeVertexNormals()
    const normals=geometry.attributes.normal.array
    const packed=new Int16Array(normals.length)
    for(let k=0;k<normals.length;k++)packed[k]=Math.round(normals[k]*32767)
    geometry.setAttribute('normal',new T.BufferAttribute(packed,3,true))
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
            if(u>=1.){
              float lip=smoothstep(.476-width,.5,abs(u-1.5));
              vec2 grid=vec2(u*13.,v*50.);
              float patchiness=.5+.5*sin(3.27*grid.x+sin(grid.y))*sin(grid.x+grid.y);
              float seed=fract(sin(dot(floor(grid),vec2(123.5,72.7)))*3673.7);
              float spot=step(.948,seed)*(1.-smoothstep(.08,.21,length(fract(grid)-.5)));
              float fibre=.5+.5*cos(u*382.+2.44*sin(v*7.+u*9.));
              float freshet=1.-smoothstep(.002,.018,width);
              float tooth=1.-smoothstep(.025,.25,abs(fract(27.*v+.28*cos(7.*v))-.5));
              float rim=smoothstep(.398,.492,abs(u-1.5));
              float blanch=smoothstep(.56,.98,v);
              diffuseColor.rgb*=.91+.14*patchiness+.11*rim-.19*spot;
              diffuseColor.rgb*=.87+.05*cos(v*19.+u*35.)+.134*freshet*fibre+.14*blanch;
              diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.145,.222,.22),.08*smoothstep(.17,.52,v));
              diffuseColor.rgb+=vec3(.14,.09,.048)*tooth*rim;
              diffuseColor.rgb+=vec3(.19,.125,.045)*lip*smoothstep(0.,.56,v);
            }
          `)
        }
        s.uniforms.gardenTime=time
        s.uniforms.evening=dusk
        s.uniforms.gardenSun=beam
        s.vertexShader='uniform float gardenTime;attribute float sway;\n'+s.vertexShader.replace('#include <begin_vertex>',`
          float phase=gardenTime*1.13-dot(position.xz,vec2(.63,.51));
          float gust=.61+.23*sin(gardenTime*.63+position.x*.27)+.18*sin(.28*phase+position.z*.33);
          float motion=.0005*sway*gust*(.97*sin(phase)+.33*sin(2.7*phase+position.y*1.72)+.13*sin(5.1*phase+position.z*1.76));
          vec3 transformed=position+vec3(motion,-.2*motion,.32*motion);
        `)
        s.fragmentShader='uniform float evening;uniform vec3 gardenSun;\n'+s.fragmentShader.replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          vec3 sunDir=normalize(mat3(viewMatrix)*gardenSun);
          float through=max(0.,-dot(normal,sunDir));
          float scatter=through*(.38+.83*pow(max(0.,dot(-normalize(vViewPosition),sunDir)),4.));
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
          vec2 p=vec2(v*2.,vMapUv.x*.714);
          vec3 stria=texture2D(map,p).rgb;
          diffuseColor.rgb*=.80+1.31*stria.r;
          float scale=sin(v*9.2)+.46*sin(v*24.);
          vec3 fibre=texture2D(map,vec2(vMapUv.x*2.5,v*9.6)).rgb;
          float y=v*15.12+.123*sin(u+v*14.)+.48*scale+.065*sin(3.*u+v*8.);
          float scar=.5+.5*cos(4.*u+2.8*y);
          float band=y+.12*scar+.68*stria.g+1.18*fibre.r;
          float wear=.55+.22*sin(2.*u-6.*v)+.12*scale;
          float relief=1.-smoothstep(.14,.80,fwidth(band));
          // Old leaf bases split diagonally. Keep scars local and let
          // the bark texture dominate when they resolve below a pixel.
          float line=abs(fract(band)-.5);
          float ridge=smoothstep(.06,.27,line)-.5;
          float fissure=1.-smoothstep(.026,.121+fwidth(band),line);
          float remnant=smoothstep(.47,.87,scar)*smoothstep(.107,.36,line);
          diffuseColor.rgb*=1.+relief*(remnant*.16-.22*fissure);

          diffuseColor.rgb*=vec3(1.43,1.49,1.52)*(1.+relief*wear*(.29*ridge+.23*(scar-.5)));
          diffuseColor.rgb*=.84+1.08*fibre.r+.083*scale+.055*sin(13.*u+sin(v*19.));
          float barkHeight=.005*relief*(1.4*stria.r+.86*fibre.r+.44*remnant-.54*fissure);
        `).replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          // Differentiate the same scar field, in metres, on the lit
          // cylinder. No second texture, tangent buffer or lighting pass.
          vec3 tangentX=-dFdx(vViewPosition),tangentY=-dFdy(vViewPosition);
          vec3 cx=cross(tangentY,normal),cy=cross(normal,tangentX);
          float det=dot(tangentX,cx);
          vec3 slope=dFdx(barkHeight)*cx+dFdy(barkHeight)*cy;
          normal=normalize(normal-sign(det)*slope/max(abs(det),1.e-8));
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
  add(wax,'Harakeke and grasses')
  add(paper,'Palm fronds, leaves and bracts',{map,alphaTest:.366,alphaToCoverage:true})
  add(clay,'Wheel-thrown ceramic planters',{roughness:.44})
  const layer=deck?null:coastGarden(T,group,low)
  return {update(t,e=0){layer?.update(t,e);time.value=t;dusk.value=e;if(sun)beam.value.copy(sun.position).normalize()},dispose(){layer?.dispose();map.dispose()}}
}

// Coastal shrub and canopy sprays. Each spray is bent over a branch in
// world space. The four texture cells depict twigs, never entire trees.
export function coastGarden(T,group,low,night=false){
 let seed=350772
 const r=(lo=0,hi=1)=>lo+(hi-lo)*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const {sin,cos,sqrt,PI}=Math, tau=2*PI
 const atlas=document.createElement('canvas')
 atlas.width=atlas.height=1024
 const pen=atlas.getContext('2d')
 function line(x,y,a,b,w,color){
  pen.beginPath();pen.moveTo(x,y);pen.lineTo(a,b);pen.lineWidth=w;pen.strokeStyle=color;pen.stroke()
 }
 function leaf(x,y,a,l,w,k){
  pen.save();pen.translate(x,y);pen.rotate(a)
  const col=f=>'rgb('+[152,173,104].map(v=>Math.floor(v*k*f)).join(',')+')'
  for(const side of [-1,1]){
   pen.fillStyle=col(side===1?1:.73)
   pen.beginPath();pen.moveTo(0,0)
   pen.bezierCurveTo(l*.33,w*side,l*.85,w*side,l,0)
   pen.quadraticCurveTo(l*.52,w*.07,0,0);pen.fill()
  }
  line(0,0,l*.92,0,.9,col(1.4));pen.restore()
 }
 for(let cell=0;cell<4;cell++){
  pen.save();pen.translate((cell%2)*512+256,(cell>>1)*512+501)
  if(cell===3){
   for(let j=0;j<142;j++){
    const s=r(-1,1),reach=s*r(155,241),h=r(252,478)*(1-.42*s*s)
    pen.beginPath();pen.moveTo(s*32,0)
    pen.bezierCurveTo(s*51,-.64*h,.65*reach,-h,reach,-h*(1-.43*s*s))
    pen.bezierCurveTo(.69*reach,-h+5,s*57+4,-.66*h,s*32+6,0)
    const grad=pen.createLinearGradient(0,0,0,-h)
    grad.addColorStop(0,'#181d0a');grad.addColorStop(.55,r()<.3?'#859047':'#a69e56')
    grad.addColorStop(1,r()<.4?'#deba70':'#e6da9a');pen.fillStyle=grad;pen.fill()
   }
  }else{
   const n=cell===2?19:14
   for(let j=0;j<n;j++){
    const s=(j%2?-1:1)*r(.23,1),x0=r(-40,40),h=r(276,457),spread=s*r(110,200)
    let x=x0,y=0
    for(let m=1;m<=9;m++){
     const u=m/9,b=x0*(1-u)+spread*u**1.32+r(-6,6),d=-u*h*(1-.37*s*s)
     line(x,y,b,d,6-4*u,'#635634');x=b;y=d
     if(m<3)continue
     for(let l=0;l<3;l++){
      const size=r(25,55)*(cell===2?.76:1)
      leaf(x,y,-1.54+s*.56+(l-1)*r(.58,1.57),size,size*r(.22,.43),(.47+.57*u)*r(.59,1.34))
     }
    }
    // Tufts of crimson stamens occur on exposed terminal shoots.
    if(cell===1&&j%3===1)for(let k=0;k<95;k++){
     const a=-PI*.5+r(-1.36,1.36),l=r(12,34)
     const bx=x+l*cos(a),by=y+l*sin(a)
     line(x,y,bx,by,1.35,k%4?'#bd251d':'#ff5232')
     pen.fillStyle=k%4?'#e23819':'#ffaa51';pen.fillRect(bx,by,1.85,1.85)
    }
   }
  }
  pen.restore()
 }
 const map=new T.CanvasTexture(atlas);map.colorSpace=T.SRGBColorSpace
 const P=[],C=[],UV=[],I=[],W=[]
 const pt=(x,y,z)=>new T.Vector3(x,y,z)
 const off=(p,a,w,h)=>pt(p.x+w*cos(a),p.y+h,p.z+w*sin(a))
 function spray(p,a,len,h,w,tile,shade){
  const k=P.length/3,slant=r(-.22,.22),v=(tile>>1)*.5
  const sun=.91+.25*cos(a-.78),gold=r(.83,1.15)
  for(let j=0;j<3;j++){
   const t=j*.5,m=off(p,a,len*t,h*t+len*t*(1-t)*.56)
   for(const s of [-1,1]){
    const q=off(m,a+PI/2,s*w*(.33+.74*t),s*slant*w*t)
    P.push(q.x,q.y,q.z)
    const value=tile===3?.91:tile===2?.53:.35
    const l=shade*sun*(.13+.9*t)*r(.77,1.16)*(night?1:value)
    // Bake amber uplight into the border foliage, without per-frame lights.
    const u=night?Math.exp(-.77*(q.z+4.6)**2-1.33*q.y)*(
      Math.exp(-1.24*(q.x+3.45)**2)+Math.exp(-1.13*(q.x-2.67)**2)):0
    C.push(l*gold*(tile<2?.69:.92)*(1+11*u),l*(1+4.5*u),l*(tile===3?.76:1.13))
    W.push(t*t*(.012+.038*len))
    UV.push((tile%2)*.5+.25+s*.248,1-v-.497+.494*t)
   }
   const b=k+2*j
   if(j)I.push(b-2,b-1,b,b,b-1,b+1)
  }
 }
 // Branch collars share a buffer with the shaded rock outcrops.
 const wood=[],tint=[],faces=[]
 function limb(nodes,stone=false){
  // Round each fork through its growth nodes, then transport a tapered
  // cross section along the curve. Keep the angular rock sections.
  if(!stone&&nodes.length>2){
   const stem=nodes,curve=new T.CatmullRomCurve3(stem.map(row=>row[0]))
   const count=3*(stem.length-1)
   nodes=Array.from({length:count+1},(_,j)=>{
    const i=Math.min(stem.length-2,Math.floor(j/3)),u=j/3-i
    return [curve.getPoint(j/count),stem[i][1]*(1-u)+stem[i+1][1]*u]
   })
  }
  const offset=wood.length/3,n=stone?8:7
  let right=pt(0,0,1)
  nodes.forEach(([p,w],i)=>{
   const axis=nodes[Math.min(nodes.length-1,i+1)][0].clone().sub(nodes[Math.max(0,i-1)][0]).normalize()
   right.addScaledVector(axis,-right.dot(axis)).normalize()
   const up=axis.clone().cross(right)
   for(let j=0;j<n;j++){
    const a=j*tau/n,rad=w*(.97+.071*sin(a*3+i*.59)+.033*cos(a*4-i*.11))
    const q=p.clone().addScaledVector(right,rad*cos(a)).addScaledVector(up,rad*sin(a))
    wood.push(q.x,q.y,q.z)
    const wash=night?Math.exp(-.32*((q.x+5.8)**2+(q.z+2.74)**2)-.52*Math.max(0,q.y-.32)):0
    const k=(stone?.11+.05*i:.36)*r(.56,1.12)*(night?.054+.64*wash:1)
    tint.push(k*.29,k*(stone?.27:.195),k*(stone?.23:.128))
    const b=offset+i*n+j,c=offset+i*n+(j+1)%n
    if(i)faces.push(b-n,c-n,b,c-n,c,b)
   }
  })
 }
 function tree(x,z,h,lean){
  const p=pt(x,-.12,z),joint=off(p,lean,h*.135,h*.29)
  limb([[p,h*.059],[off(p,lean-.35,h*.05,h*.24),h*.038],[joint,h*.041]])
  for(let j=0;j<9;j++){
   const a=j*2.4+lean,dir=a+sin(j)*.6
   const elbow=off(joint,dir,h*r(.04,.09),h*r(.064,.15))
   const b=off(elbow,a,h*r(.07,.21),h*r(.043,.142))
   const end=off(b,a+r(-.6,.6),h*r(.075,.26),h*r(.105,.28))
   limb([[joint,h*.022],[elbow,h*.016],[b,h*.011],[off(b,a+.19,.039*h,.046*h),h*.008],[end,h*.005]])
   for(let k=0;k<5;k++){
    const f=a+k*2.4,tip=off(end,f,h*r(.06,.17),h*r(-.02,.21))
    limb([[end,h*.005],[off(end,f+.22,h*.038,h*.017),h*.0032],[tip,h*.0012]])
    if(k===1||k===3)for(let m=0;m<7;m++){
     spray(b,f+m*2.4,h*.108,h*r(.017,.129),h*.085,m%2,r(.62,1.1))
    }
    const size=h*r(.117,.21)
    for(let m=0;m<(low?7:10);m++){
     const phi=f+m*2.4,l=1-m/10
     spray(tip,phi,size*(1.42-.63*l),size*(l*1.6-.45),size*.94,r()<.2?1:0,r(.56,1.21)*(.65+.48*l))
    }
   }
  }
 }
 function bush(x,z,h,grass=false){
  const p=pt(x,-.085,z),start=r(0,tau)
  const count=grass?5:low?10:15
  for(let k=0;k<count;k++){
   const f=k/count,a=start+k*2.4
   spray(p,a,h*(.21+.89*f),h*(1-.69*f*f)*r(.82,1.31),h*r(.38,.69),grass?3:2,r(.62,1.17)*(grass?1.13:.88))
  }
 }
 function bed(x,z,dir,len,height){
  for(let j=0;j<len*4;j++){
   const t=j*.25,offset=r(-.69,.69),a=x+t*cos(dir)-offset*sin(dir),b=z+t*sin(dir)+offset*cos(dir)
   const u=.65+.27*sin(.97*t+z)+.11*sin(3*t+x)
   const h=height*r(.65,1.2)*u
   bush(a,b,h+.13)
   bush(a-.47*sin(dir),b+.47*cos(dir),r(.26,.61)*(.43+u*.65),true)
   if(j%3===0&&!night){
    const q=pt(a-.61*sin(dir),-.17,b+.61*cos(dir)),w=r(.21,.48)
    limb([[q,w],[off(q,0,.04,w*.47),.88*w],[off(q,.7,.12,w*.76),.52*w],[off(q,.7,.13,w*.82),0]],true)
   }
  }
 }
 // Planted pockets are offset from the edge of the decking. Curled tips,
 // spent blades and paired seed heads break the outline against the inlet.
 function fan(x,z,size,heading){
  const root=pt(x,-.055,z)
  for(let j=0;j<20;j++){
   const side=j%2?1:-1,f=j/20
   const a=heading+(side<0?PI:0)+r(-.29,.29)
   const h=size*r(.92,1.24)*(1-f*.48)
   const reach=size*(.08+.71*f),w=size*r(.019,.046)
   const tint=r(.6,1.18)
   for(let k=0;k<=7;k++){
    const t=k/7,l=tint*(.11+.89*t)
    const m=off(root,a,reach*(1.43*t-.43*t*t),h*(t-.71*f**3*t**3))
    const before=P.length/3
    for(const side of [-1,1]){
     const q=off(m,a+PI/2,side*w*(1-t**3),side*w*.42*sin(t*3))
     P.push(q.x,q.y,q.z)
     const g=l*(side<0?.83:1.37)
     C.push(g*(f>.86?2.6:1.21),g*1.47,g*.91)
     UV.push(.75+side*.012,.057+.26*t)
     W.push(.037*t*t)
    }
    if(k)I.push(before-2,before-1,before,before,before-1,before+1)
   }
  }
  if(size<1.1)return
  const top=off(root,heading,.17*size,1.34*size)
  limb([[root,.012],[top,.004]])
  for(let j=0;j<7;j++){
   const base=root.clone().lerp(top,.63+j*.056),az=heading+j*2.45
   const end=off(base,az,.17-.011*j,.086)
   limb([[base,.006],[end,.004]])
   for(let i=0;i<4;i++){
    const start=base.clone().lerp(end,.51+i*.157)
    limb([[start,.012],[off(start,az,.023,.063),.003]])
   }
  }
 }
 if(night){
  tree(-7.42,-4.89,4.55,2.1);tree(6.35,-5.11,4.49,3.4)
  tree(-6.84,-7.92,3.61,-1.42)
  for(const [x,z,h,a] of [[-5.4,-4.31,1.32,.41],[-4.45,-4.61,.91,.14],[-3.84,-4.56,1.53,-.73],
    [-1.95,-4.87,.86,-.43],[.86,-4.97,.69,.22],[2.39,-4.71,1.23,.44],[3.68,-4.61,1.64,-.21],
    [4.57,-4.71,.78,.4],[-5.89,-1.61,1.42,-1.1],[-5.75,.28,.77,-.91]])fan(x,z,h,a)
  for(let j=0;j<25;j++){
   const x=r(-5.8,5.9),h=.23+.45*Math.abs(sin(x*1.1))
   bush(x,-4.16+r(-.34,.22),h*.74,true)
   if(j%4===0)bush(x,-5.32,h*2.05)
  }
  const skirt=new T.Mesh(new T.BoxGeometry(12.02,.54,10.02),new T.MeshStandardMaterial({color:0x241b16,envMapIntensity:.08,roughness:.97}))
  skirt.position.y=-.274;group.add(skirt)
  bed(-6,-4.82,0,12,.38)
  bed(-6,-5.23,0,12,.92);bed(-6.24,3.2,-PI/2,8,1.13);bed(6.05,-5,PI/2,7.7,1.14)
  // The deck runs into a sheltered bank, including the camera side.
  // Lower sedges in the centre preserve the dining sightline.
  for(let j=0;j<58;j++){
   const x=r(-6,6),z=r(4.94,5.67)
   const h=.32+.51*Math.abs(Math.sin(.53*x))+.23*r()
   bush(x,z,h*(x>-.1?.61:1),j%3!==0)
   if(j%3===0)bush(x,4.8,h*.4,true)
  }
  bed(6.16,2.55,PI/2,3.2,.9)
 }else{
  // Leave a clear arrival path and a low sightline over the bay.
  tree(-11.42,-8.61,5.99,1.42);tree(-12.27,.41,4.86,2.81)
  tree(9.32,-10.39,5.65,2.91);tree(12.37,-.62,5.33,-.85)
  tree(-6.85,12.56,4.12,.38)
  // Tuck low, wind-pruned stems around the outer corners of the paving.
  for(const side of [-1,1])for(let i=0;i<28;i++){
   const x=side*r(9.26,11.25),z=r(10.28,12.07)
   bush(x,z,.34+.69*r()+r(-.23,.23),i%3===0)
  }
  bed(-11.48,10.78,-PI/2,20.8,1.71);bed(11.42,-9.55,PI/2,20,1.38)
  bed(-10.4,-9.56,0,9.85,1.06);bed(1.26,-9.4,0,9.53,1.13)
  bed(-2.7,-10.82,0,6,.56)
  bed(-9.36,-11.25,0,7.96,1.83);bed(2.87,-11.43,0,7.5,1.67)
  bed(-10,12.58,0,20,.92)
  // Ground the sunbeds in a low, continuous border with gaps at eye level.
  for(const side of [-1,1])for(let i=0;i<56;i++){
   const z=.4+i*.17+r(-.14,.14),x=side*r(10.31,10.74)
   const height=.54+.28*cos(z*1.94+side)+.22*sin(z*3.7)
   bush(x,z,r(.21,.52)+height*.43,i%4!==0)
   if(i%3===2)bush(x+side*.88,z+.21,height*r(.89,1.6),false)
  }
  // A lower fringe behind the entry, with room for the path.
  for(let i=0;i<42;i++){
   const x=r(-4.5,3.26)
   if(x>-.84 && x<.85)continue
   bush(x,-r(8.52,9.33),r(.21,.53),true)
  }
 }
 const geo=new T.BufferGeometry()
 for(const [key,arr,n] of [['position',P,3],['color',C,3],['uv',UV,2],['wind',W,1]])geo.setAttribute(key,new T.Float32BufferAttribute(arr,n))
 geo.setIndex(I)
 const tick={value:0},light={value:night?1:0}
 const leafMat=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.38,alphaToCoverage:true})
 leafMat.onBeforeCompile=s=>{
  s.uniforms.gust=tick;s.uniforms.evening=light
  s.vertexShader='uniform float gust, evening; attribute float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   float drift=wind*(sin(position.x*.82+position.z*.46+gust*1.29)+.36*sin(position.z*2.1+gust*2.35));
   vec3 transformed=position+vec3(drift,.13*drift,.41*drift);
   float skyward=smoothstep(.1,3.6,position.y);
   vec3 skyFill=mix(vec3(.092,.105,.123),vec3(.13,.20,.29),skyward);
   skyFill*=.87+.22*cos(dot(position,vec3(2.2,5.1,1.7)));
   vColor.rgb*=mix(vec3(1.),skyFill,evening);
  `)
 }
 const plants=new T.Mesh(geo,leafMat)
 plants.name='Windward canopy and coastal understory'
 const frame=new T.BufferGeometry()
 frame.setAttribute('position',new T.Float32BufferAttribute(wood,3))
 frame.setAttribute('color',new T.Float32BufferAttribute(tint,3));frame.setIndex(faces);frame.computeVertexNormals()
 const timber=new T.Mesh(frame,new T.MeshStandardMaterial({vertexColors:true,roughness:1,envMapIntensity:night?.04:.45,side:T.DoubleSide}))
 timber.material.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 trunk;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n trunk=position;')
  s.fragmentShader='varying vec3 trunk;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=trunk.xz+vec2(.016,.038)*sin(8.*trunk.y+trunk.z*3.);
   float grain=sin(191.*p.x+75.*p.y+2.*sin(p.y*37.));
   float flake=fract(52.982*fract(dot(floor(trunk*vec3(53.,19.,65.)),vec3(.0671,.005837,.302))));
   diffuseColor.rgb*=.61+.53*flake+.19*grain;
  `)
 }
 timber.castShadow=timber.receiveShadow=true
 plants.castShadow=!night
 group.add(timber,plants)
 return {update(t,e){tick.value=t;light.value=night?1:e},dispose(){map.dispose()}}
}
