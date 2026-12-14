// Local coordinates run from the tip of the mouth (s=0) to the longest
// tail ray (s=1). Each station defines crown, belly and half breadth.
export const species=[
  {
    id:'snapper',name:'Snapper',local:'Tāmure',latin:'Chrysophrys auratus',page:206,
    note:'Look for tiny blue spots across a copper-pink back. The belly turns silvery below the gill cover.',
    clue:'Find a rounded forehead and blue spots scattered over a pink back.',
    detail:'Turn the fish towards you to see how narrow the head is. Look along the back for the separate spines.',
    colour:'#df8d75',length:.52,cruise:.34,frequency:1.08,
    eye:[.117,.021,.026],mouth:-.072,
    body:[[0,-.067,-.075,.006],[.021,-.031,-.093,.029],[.071,.048,-.113,.055],[.136,.124,-.136,.078],[.23,.169,-.157,.095],[.346,.193,-.169,.103],[.46,.184,-.157,.097],[.558,.151,-.132,.079],[.658,.093,-.078,.049],[.74,.054,-.042,.024],[.803,.046,-.032,.015],[.833,.032,-.018,.002]],
    crest:[.24,.723,.095,23],anal:[.516,.725,.065,12],tail:[.177,.111],fork:.881
  },{
    id:'maomao',name:'Blue maomao',local:'Blue maomao',latin:'Scorpis violacea',page:208,
    note:'Follow the brilliant blue flank to a deeply forked tail. The soft dorsal and anal fins almost mirror each other.',
    clue:'Look for an oval, electric-blue fish with a deep fork in its tail.',
    detail:'Rotate towards the tail. Compare the long soft fins above and below the tail base.',
    colour:'#64c8f7',length:.31,cruise:.42,frequency:1.7,
    eye:[.115,.032,.026],mouth:-.022,
    body:[[0,-.016,-.028,.007],[.035,.041,-.069,.031],[.108,.101,-.112,.053],[.196,.149,-.158,.069],[.365,.189,-.185,.078],[.515,.168,-.153,.064],[.635,.116,-.094,.039],[.738,.045,-.036,.021],[.792,.035,-.026,.014],[.82,.024,-.018,.003]],
    crest:[.187,.731,.065,32],anal:[.369,.737,.066,26],tail:[.19,.095],fork:.841
  },{
    id:'kahawai',name:'Kahawai',local:'Kahawai',latin:'Arripis trutta',page:207,
    note:'Dark flecks break up the green-blue back. The sides are silver and the body is much longer and slimmer than a snapper’s.',
    clue:'Find the streamlined silver fish with dark flecks across a green-blue back.',
    detail:'Inspect the gap between the spiny and soft sections of the dorsal fin and the long, forked tail.',
    colour:'#a3c5ac',length:.61,cruise:.66,frequency:1.27,
    eye:[.105,.018,.017],mouth:-.019,
    body:[[0,-.014,-.026,.004],[.027,.012,-.045,.021],[.096,.053,-.073,.043],[.201,.086,-.099,.061],[.347,.112,-.103,.068],[.458,.105,-.091,.059],[.59,.072,-.052,.043],[.71,.039,-.028,.022],[.782,.027,-.022,.014],[.816,.022,-.015,.002]],
    crest:[.311,.718,.065,24],anal:[.568,.715,.045,13],tail:[.139,.087],fork:.842
  }
]
const {sin,cos,PI,sqrt,max,min,abs}=Math
export function profile(f,t){
  const rows=f.body
  const i=max(1,rows.findIndex(v=>v[0]>=t))
  if(t>rows.at(-1)[0])return rows.at(-1).slice(1)
  const a=rows[i-1],b=rows[i],p=rows[i-2]||a,q=rows[i+1]||b
  const len=b[0]-a[0],u=max(0,(t-a[0])/len)
  return [1,2,3].map(k=>a[k]+(b[k]-a[k])*u*u*(3-2*u)+u*(1-u)*len*((1-u)*(b[k]-p[k])/(b[0]-p[0])-u*(q[k]-a[k])/(q[0]-a[0])))
}
export function anatomy(T,index,detailed=true){
  const f=species[index],p=[],coords=[],parts=[],faces=[]
  function sheet(tag,n,m,fn){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m,k=parts.length
      const [s,y,z]=fn(u,v)
      p.push(s-.5,y,z);parts.push(tag);coords.push(u,v)
      if(i*j)faces.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
    }
  }
  function width(s,y){
    const [h,b,w]=profile(f,s)
    return w*sqrt(max(.001,1-((2*y-h-b)/(h-b))**2))
  }
  const gill=t=>.231+.024*sin(3.9*t)-.043*t**3
  const end=f.body.at(-1)[0]
  sheet(0,detailed?112:41,detailed?56:24,(u,v)=>{
    const a=2*PI*v,[h,b,w]=profile(f,u*end),y=(h+b+(h-b)*cos(a))*.5
    const fold=.0029*Math.exp(-(((u*end-gill((y-b)/(h-b)))/.012)**2))
    return [u*end,y,(w+fold)*sin(a)]
  })
  // Rounded chin and peduncle caps.
  for(const s of [0,end]){
    const [h,b,w]=profile(f,s)
    sheet(0,1,16,(u,v)=>[s,(h+b)*.5+u*(h-b)*.5*cos(v*2*PI),w*u*sin(v*2*PI)])
  }
  const [sx,sy,r]=f.eye
  for(const side of [-1,1]){
    // A domed cornea in a slightly larger orbital socket.
    sheet(1,detailed?40:18,detailed?13:5,(u,v)=>{
      const a=u*2*PI,b=v*PI*.5
      const x=sx+cos(a)*sin(b)*r*1.099,y=sy+sin(a)*sin(b)*r*1.03
      return [x,y,side*(width(x,y)+r*.46*cos(b)+.0017)]
    })
    const line=(part,n,fn,radius)=>{
      sheet(part,n,detailed?7:4,(u,v)=>{
        const [x,y]=fn(u),a=v*PI*2,rr=radius*(.19+.81*sin(PI*u)**.4)
        const [x0,y0]=fn(u-.001),[x1,y1]=fn(u+.001)
        const theta=Math.atan2(y1-y0,x1-x0)
        return [x-rr*sin(theta)*cos(a),y+rr*cos(theta)*cos(a),side*(width(x,y)+rr*sin(a)+.001)]
      })
    }
    const jaw=t=>[.002+t*(index===2?.11:.088),f.mouth-.003*sin(PI*t)+t*(index===2?.006:-.014)]
    line(2,20,t=>[jaw(t)[0],jaw(t)[1]+.0045],.0036)
    line(2,20,t=>[jaw(t)[0],jaw(t)[1]-.0045],.0039)
    line(3,20,jaw,.0022)
    const cheek=t=>[.19+.045*sin(PI*t)+.012*t,(.49-t)*(index===2?.124:.214)-.016]
    line(4,28,cheek,.0028)
    line(3,28,t=>[cheek(t)[0]+.004,cheek(t)[1]],.0013)
    if(detailed){
      line(4,20,t=>[.155+.047*sin(t*2.44),sy-.013-.094*t],.0017)
      line(3,12,t=>[sx-.057+t*.009,sy-.011+.004*sin(PI*t)],.00175)
    }
  }
  const solid=faces.length
  // Individual ray tips scallop the membranes. The fin roots go just
  // inside the skin so body bending does not open seams along the back.
  function ridge([x0,x1,height,rays],direction){
    sheet(direction>0?5:9,rays*(detailed?5:2),detailed?9:4,(u,v)=>{
      const x=x0+(x1-x0)*u
      const [h,b]=profile(f,x)
      const spiny=index!==1&&direction>0&&u<.52
      const scallop=abs(sin(PI*u*rays))
      let shape=sin(PI*u)**.46
      if(index===0&&direction>0)shape*=.92+.21*sin(2*PI*u)-.24*Math.exp(-(((u-.54)/.09)**2))
      if(index===2&&direction>0)shape*=.12+.96*Math.exp(-(((u-.19)/.17)**2))+.81*Math.exp(-(((u-.7)/.17)**2))
      if(index===1)shape*=.43+.91*u
      const d=height*shape*(1-(spiny?.35:.064)*scallop**.55)
      return [x+v*(.03+.062*u)*shape,(direction>0?h:b)+direction*(v*d-.004*(1-v)),.0018*scallop*v]
    })
  }
  ridge(f.crest,1);ridge(f.anal,-1)
  const [span]=f.tail
  sheet(6,detailed?80:40,detailed?16:6,(u,v)=>{
    const s=u*2-1,e=abs(s)
    const root=.742+.236*e**1.65
    const trailing=f.fork+(1-f.fork)*e**2.37-.002*abs(sin(PI*22*u))
    return [root+(trailing-root)*v,.006+s*span*(1-.10*v*(1-e)),.003*sin(4.5*s)*v]
  })
  for(const side of [-1,1]){
    sheet(7,detailed?36:12,9,(u,v)=>{
      const x=.237+.029*u,y=-.01-u*.043
      const sail=.058*u+.184*(1-u)+.057*sin(PI*u)
      return [x+v*sail,y-(.026+.021*sin(u*PI))*v,side*(width(x,y)+.002+v*(.042+.023*sin(PI*u)))]
    })
    sheet(8,18,6,(u,v)=>{
      const x=.297+.049*u,y=profile(f,x)[1]
      return [x+(.112-.061*u)*v,y-.082*v*(1-.45*u)*(index===2?.6:1)+.009,side*(.014+v*.045)]
    })
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
  g.setAttribute('sectionId',new T.Float32BufferAttribute(parts,1))
  g.setIndex(faces)
  g.addGroup(0,solid,0);g.addGroup(solid,faces.length-solid,1)
  g.computeVertexNormals()
  g.computeBoundingSphere();g.boundingSphere.radius+=.115
  return g
}
