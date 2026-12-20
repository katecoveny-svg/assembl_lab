import {kitchen} from './kitchen.mjs?v=section15'

// Coordinates in metres. Fixed furnishings share the house's material
// batches. A clear strip through the middle joins the sliders to the hall.
export function interiors(ctx){
  const {T,low,PI,sin,cos,V,rand,surface,fibre,trim,bronz,clay,wood,travertine,
    lamp,fabric,paint,floor,upper,member,box,cylinder,turn,contact,shadeRoom}=ctx
  const {place}=ctx
  place(-1.338,6.20,-PI/2)
  kitchen(ctx)
  place()
  const ink=0x302921,rust=0xa45334,flax=0xe1cfb4,fern=0x586144
  const mirror=surface(0xdfddd5,.14,.72,null,0,{envMapIntensity:1.7})
  shadeRoom?.(mirror)
  function rod(m,a,b,r,c=0xffffff,t=r,n=7){
    const d=b.clone().sub(a)
    const g=new T.CylinderGeometry(t,r,d.length(),n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()))
    member(m,g,...a.clone().lerp(b,.5).toArray(),c,1,1)
  }
  function path(m,points,r,c=0xffffff,closed=false,count=20){
    const axis=new T.CatmullRomCurve3(points,closed)
    member(m,new T.TubeGeometry(axis,count,r,low?4:6,closed),0,0,0,c)
  }
  function orb(m,x,y,z,r,c=0xffffff,h=r){
    member(m,new T.SphereGeometry(1,low?14:22,low?9:13).scale(r,h,r),x,y,z,c)
  }
  function pot(x,y,z,h,r,c){
    const p=[[0,0],[.59,0],[.64,.057],[.93,.34],[1,.53],[.92,.69],[.45,.85],[.42,.98],[.45,1],[.34,1],[.32,.86],[0,.76]]
    turn(clay,x,y,z,p.map(([a,b])=>[r*a,h*b]),c)
    cylinder(paint,x,y+h*.947,z,r*.34,.002,0x201c18)
  }
  function book(x,y,z,w,c,angle=0,h=.046){
    const d=w*.721
    box(paint,x,y+h/2,z,w-.012,h-.009,d-.012,0xe3d4bd,0,angle)
    for(const dy of [.002,h-.002])box(paint,x,y+dy,z,w,.004,d,c,0,angle)
    box(paint,x+(d-.005)*sin(angle)/2,y+h/2,z+(d-.005)*cos(angle)/2,w,h,.005,c,0,angle)
    for(const u of [-.43,-.33,.12]){
      const a=w*u
      box(paint,x+a*cos(angle)+(d+.001)*sin(angle)/2,y+h*.51,z-a*sin(angle)+(d+.001)*cos(angle)/2,
        w*(u<-.4?.03:.115),.003,.0016,0xe9dfc8,0,angle)
    }
  }
  function bedside(x,y,z){
    cylinder(bronz,x,y+.009,z,.111,.018)
    turn(travertine,x,y+.018,z,[[0,0],[.093,0],[.086,.067],[.069,.192],[.062,.231],[0,.231]],0xf2e2cd)
    cylinder(bronz,x,y+.248,z,.032,.048)
    orb(lamp,x,y+.348,z,.143,0xffefc3,.111)
    cylinder(bronz,x,y+.458,z,.027,.009)
  }

  // Three separate works on one atlas. Keep paint randomness local so
  // changing the artwork never shifts the furniture grain or cushions.
  function artwork(){
    let seed=72094
    const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=1024
    const ctx=canvas.getContext('2d')
    function paper(x,y,w,base,draw){
      ctx.save();ctx.translate(x,y)
      ctx.beginPath();ctx.rect(0,0,w,512);ctx.clip()
      ctx.fillStyle=base;ctx.fillRect(0,0,w,512)
      draw()
      for(let i=0;i<w*8;i++){
        ctx.fillStyle=noise()>.5?'#fff6d8':'#241807'
        ctx.globalAlpha=.025+.155*noise()
        ctx.fillRect(noise()*w,noise()*512,.6+noise()**4*9,noise()*2)
      }
      ctx.restore()
    }
    // A dry brush splits into individual hairs as it leaves the paper.
    function stroke(col,points,width){
      ctx.strokeStyle=col
      for(let i=0;i<width*2;i++){
        const d=noise()-.5
        ctx.globalAlpha=.23+.61*noise()
        ctx.lineWidth=.43+noise()*1.72
        ctx.beginPath()
        for(let j=0;j<points.length;j++){
          const [x,y,v,h]=points[j],a=x+d*v*width+noise()*3,b=y+d*h*width+noise()*3
          if(!j)ctx.moveTo(a,b)
          else ctx.lineTo(a,b)
        }
        ctx.stroke()
      }
      ctx.globalAlpha=1
    }
    paper(0,0,1024,'#e7dac1',()=>{
      ctx.fillStyle='#b25332'
      ctx.beginPath();ctx.arc(695,184,136,0,2*PI);ctx.fill()
      ctx.fillStyle='#c29861';ctx.fillRect(85,284,148,228)
      stroke('#38372f',[[137,526,1,0],[181,374,1.25,.13],[286,219,1,.53],[439,145,.68,.94],[603,119,.24,.81],[760,142,-.1,.28],[865,175,-.23,.21]],107)
      stroke('#1e2b29',[[306,528,.93,.28],[383,376,.8,.68],[516,286,.56,1],[610,275,0,.8],[801,329,-.52,.74],[934,402,-.35,.4]],67)
      stroke('#655b41',[[605,534,1,.35],[662,416,.91,.5],[811,261,.79,.5],[939,92,.32,.22]],30)
      stroke('#f5ecd5',[[30,442,0,1],[320,241,.2,.9],[582,161,0,1],[966,243,0,.17]],8)
      stroke('#2c2c21',[[19,178,0,1],[332,107,.1,1],[695,99,0,.4]],4)
    })
    paper(0,512,512,'#ded2b5',()=>{
      // Irregular vertical flax threads, gathered into interlocking blocks.
      for(let i=0;i<132;i++){
        const x=19+i*3.61,h=236+101*sin(i*.039)+27*sin(i*.106)
        ctx.fillStyle=['#465849','#876a46','#222e2b','#a28a63'][i%4]
        ctx.fillRect(x,26+noise()*19,1+noise()*2,h)
        ctx.fillStyle=i%7===2?'#c1904a':'#435454'
        ctx.fillRect(x,67+h,1.4+noise()*1.41,414-h-noise()*11)
      }
    })
    paper(512,512,512,'#e6e0ce',()=>{
      // Indigo tide lines. A narrow strip of untouched paper splits the wash.
      for(let i=0;i<164;i++){
        ctx.globalAlpha=.26+.7*noise()
        ctx.strokeStyle=i%4?'#193949':'#588388';ctx.lineWidth=1+noise()*3
        ctx.beginPath()
        for(let j=0;j<=56;j++){
          const y=90+i*2.52+(.41+i*.003)*76*sin(j*.097+i*.032)+noise()*6
          if(j===0)ctx.moveTo(0,y);else ctx.lineTo(j*10,y)
        }
        ctx.stroke()
      }
    })
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const art=surface(0xffffff,.89,0,map,.0007)
    art.addEventListener('dispose',()=>map.dispose())
    shadeRoom?.(art)
    function panel(x,y,w,h,u,v,width){
      const z=-3.158
      box(wood,x,y,z,w+.056,h+.056,.063,0x896a48,.003)
      box(paint,x,y,z+.032,w+.024,h+.024,.003,ink)
      box(paint,x,y,z+.045,w,h,.022,0xc2af94)
      const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv
      for(let j=0;j<4;j++)uv.setXY(j,(u+4+uv.getX(j)*(width-8))/1024,1-(v+4+uv.getY(j)*504)/1024)
      member(art,g,x,y,z+.057)
    }


    panel(-8.29,upper+1.756,1.23,.954,0,512,512)
    panel(8.147,floor+1.746,1.345,.929,512,512,512)
  }
  artwork()

  // Sample two matched skins, concentrating vertices at the pulled edges.
  // A single contour is used for both faces and for the raised welt.
  function pad(m,x,y,z,w,h,d,tint,tilt=0,yaw=0,roll=0,loose=false,welt=false){
    const X=low?10:loose?16:14,Z=low?8:loose?14:10
    const p=[],uv=[],ix=[],outline=[],tone=[],phase=rand()*7
    const orient=new T.Euler(tilt,yaw,roll,'YXZ')
    for(const s of [1,-1])for(let j=0;j<=Z;j++)for(let i=0;i<=X;i++){
      const u=-cos(i*PI/X),v=-cos(j*PI/Z)
      const a=Math.abs(u),b=Math.abs(v),e=Math.max(a,b)
      // Loose fill settles into the lower corners. Keep both faces
      // coincident along their shared welt, even on the low-detail grid.
      const back=tilt>.85,settled=back&&v>0?v:0
      const fullness=((1-a**(loose?2.34:6.8))*(1-b**(loose?2.26:5.4)))**(loose?.47:.255)
      const draw=(a,b,k)=>(1-Math.abs(sin(a*8.3+b*2.2+k)))**2*Math.abs(b)**3
      const crease=Math.min(1,draw(u,v,phase)+draw(v,u,phase+.4))
      const stress=sin(u*5.1+phase)*cos(v*4.8+phase*.3)
      const squish=loose?.13*settled:.037*(1-e)
      const lift=1-squish-(loose?.48:.18)*crease+(loose?.126:.039)*stress
      const tuck=back?settled**3:Math.max(0,-v)**4
      tone.push((s===1?1.045:.85)*(1-.25*crease-.205*e**9-.182*tuck))
      const edge=loose?.023:.013
      const dip=loose?.026*(1-a*a)*(.67+.33*sin(phase+4*u)):0
      const pt=V(u*(w*.5-edge*b**4-(loose?.035:.003)*(1-b*b)+(loose?.008:0)*settled),
        h*(s*fullness*lift*.5+(loose?.077:.015)*e*sin(4*u+3*v+phase)),
        v*(d*.5-edge*a**5-dip)).applyEuler(orient)
      const k=p.length/3,l=k+X+1
      // Consistent linen scale on the cushions and the upholstered base.
      // Offset adjacent pieces so the same slub never repeats in a row.
      p.push(...pt.toArray())
      uv.push((u*w+.21*h*u**7)*1.15+phase,(v*d+.21*h*v**7)*1.15+phase*.53)
      if(i<X&&j<Z){
        if(s>0)ix.push(k,l,k+1,k+1,l,l+1)
        else ix.push(k,k+1,l,k+1,l+1,l)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(ix);g.computeVertexNormals()
    // Keep the two indexed cloth skins intact through batching.
    member(m,g,x,y,z,tint)
    const colour=g.attributes.color
    // Darken the pinched seam and gathered folds, not the broad faces.
    for(let i=0;i<tone.length;i++){
      const shade=tone[i]
      colour.setXYZ(i,colour.getX(i)*shade,colour.getY(i)*shade,colour.getZ(i)*shade)
    }
    if(welt){
      const add=(i,j)=>outline.push(V().fromArray(p,(i+(X+1)*j)*3).add(V(x,y,z)))
      for(let i=0;i<X;i++)add(i,0)
      for(let i=0;i<Z;i++)add(X,i)
      for(let i=X;i>0;i--)add(i,Z)
      for(let i=Z;i>0;i--)add(0,i)
      path(m,outline,.0037,new T.Color(tint).multiplyScalar(.72),true,low?32:52)
    }
  }
  // The wool pile has a woven border and combed strands along the
  // short edges. Thin inserts turn the weave without adding a second map.
  function rug(x,y,z,w,d,c,detail=false){
    box(fibre,x,y+.012,z,w,.024,d,c,.009)
    if(!detail)return
    for(const s of [-1,1]){
      for(const [inset,k] of [[.044,.46],[.063,.7],[.109,.75],[.139,.87],[.147,.54]]){
        box(fibre,x+s*(w/2-inset),y+.024,z,.007,.0015,d-.021,c,0,0,k)
        box(fibre,x,y+.024,z+s*(d/2-inset),w-.32,.0015,.006,c,0,0,k)
      }
      for(let i=0;i<(low?87:157);i++){
        const t=i/(low?87:157)
        const fringe=new T.PlaneGeometry(.039+.025*rand(),.008+.008*rand()).rotateX(-PI/2).rotateY((rand()-.5)*.27)
        member(fibre,fringe,x+s*(w/2+.017),y+.005,z+d*(t-.5),c,.66+rand()*.57)
      }
    }
    for(let i=0;i<12;i++){
      const u=x-w*.398+w*.796*i/11
      box(fibre,u,y+.024,z,.012+rand()*.016,.001,d-.32,c,0,0,.826+rand()*.123)
    }
  }
  place(-3.42)
  rug(-3.013,floor,-.066,4.965,3.88,0xdabfa8,true)
  function salon(){
    const x=-3.433,z=-1.359,w=3.39,y=floor+.025
    ctx.takeoff?.count('sofa-main','sofa','Living level',1,'Modeled salon sofa, width '+w+' m')
    contact(x,y,z,w*1.45,2.08)
    box(wood,x,y+.099,z,w-.25,.153,.798,0x6e5241,.024)
    box(fabric,x,y+.211,z,w,.184,.995,0xe1d3bf,.069)
    box(fabric,x,y+.518,z-.396,w,.652,.204,0xeadfcd,.086)
    for(const sign of [-1,1]){
      const u=x+sign*(w-.219)*.5
      box(fabric,u,y+.441,z+.03,.217,.481,.937,0xe6dac6,.079)
      pad(fabric,u,y+.679,z+.041,.206,.061,.86,0xf7edda)
    }
    for(let i=-1;i<=1;i++){
      const q=x+i*.981
      pad(fabric,q,y+.393,z+.087,.978,.21,.87,0xfffaf0,0,0,0,false,true)
      pad(fabric,q,y+.694,z-.12,.991,.229,.576,0xfdf5e6,1.39+i*.015,.019*i,.025*i,false,true)
    }
    pad(fibre,x-1.187,y+.724,z+.095,.526,.238,.493,fern,1.262,.27,-.21,true,true)
    pad(fibre,x-.847,y+.68,z+.187,.463,.225,.412,0xd99a63,1.217,.206,.164,true,true)
    pad(fibre,x+1.17,y+.706,z+.139,.529,.26,.498,rust,1.29,-.38,-.2,true,true)
    pad(fibre,x+.866,y+.622,z+.236,.51,.17,.288,flax,1.21,-.22,.06,true,true)
    // A folded wool runner follows the seat crown, turns over the
    // front piping and hangs free. The woven end has two ivory bands.
    const cloth=new T.BufferGeometry(),pos=[],uv=[],tri=[],value=[]
    const folds=low?20:34
    const profile=[[.221,.496],[.286,.507],[.364,.504],[.432,.497],
      [.49,.479],[.521,.452],[.539,.404],[.542,.325],[.543,.257],
      [.545,.203],[.546,.191],[.546,.178],[.546,.17],[.547,.156],[.547,.146],[.547,.115]]
    function drape(i,j){
      const u=i/folds,[depth,height]=profile[j],hang=Math.min(1,Math.max(0,(.47-height)*5))
      const wave=sin(18*u+depth*3.6)+.47*sin(34*u+height*7)+.24*cos(45*u)
      const ridge=.016+.011*wave
      return V(x-1.155+u*.624+.066*depth-.031*hang,
        y+height+ridge*(1-hang)+hang*.016*cos(u*9.7),
        z+depth+hang*(ridge*1.52+.015*cos(7*u))+.012*cos(4*u))
    }
    for(let j=0;j<profile.length;j++)for(let i=0;i<=folds;i++){
      const u=i/folds,k=pos.length/3,b=k-folds-1
      pos.push(...drape(i,j).toArray())
      uv.push(u*1.5,(profile[j][0]-profile[j][1])*2.28)
      const stripe=j===10||j===11||j===13||i===2||i===folds-2
      value.push(new T.Color(stripe?0xffe8bd:0x96a28a).multiplyScalar((.87+.16*sin(u*18+2))*(i%2?.89:1)))
      if(i&&j)tri.push(b-1,k-1,b,k-1,k,b)
    }
    cloth.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    cloth.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    cloth.setIndex(tri);cloth.computeVertexNormals()
    member(fibre,cloth,0,0,0)
    value.forEach((c,i)=>cloth.attributes.color.setXYZ(i,c.r,c.g,c.b))
    for(let i=0;i<=(low?32:55);i++){
      const q=drape(i*folds/(low?32:55),profile.length-1)
      rod(fibre,q,q.clone().add(V(.009*sin(i),-.044-.011*sin(i*7),.007)),.0037,0xdac69f,.002,3)
    }
    // Bent walnut arms frame the sling chairs on the opposite side.
    function chair(a,b,t,c){
      const loc=(u,h,v)=>V(a+u*cos(t)+v*sin(t),y+h,b+v*cos(t)-u*sin(t))
      contact(a,y,b,1.37,1.27)
      box(wood,a,y+.304,b,.759,.057,.717,0xbc926e,.024,t)
      for(const sign of [-1,1])rod(wood,loc(-.37,.273,.277*sign),loc(.37,.273,.277*sign),.022,0xae7c50)
      pad(fibre,a,y+.416,b,.744,.186,.738,c,.084,t,0,false,true)
      pad(fibre,...loc(0,.669,-.277).toArray(),.727,.204,.59,c,1.216,t,0,false,true)
      for(const s of [-1,1]){
        rod(wood,loc(.361*s,.001,.32),loc(.394*s,.6,.214),.017,0xcdac8c,.031)
        for(const end of [.32,-.354]){
          const q=loc((end>0?.361:.385)*s,.002,end)
          contact(q.x,y,q.z,.158,.158)
        }
        rod(bronz,loc(.414*s,.568,.22),loc(.427*s,.568,.22),.008,0xce9857)
        rod(wood,loc(.385*s,.001,-.354),loc(.386*s,.634,-.226),.019,0xc8ab8e,.032)
        const palm=loc(.394*s,.59,.289)
        path(wood,[palm,loc(.395*s,.602,.224),loc(.398*s,.607,-.107),loc(.38*s,.663,-.27),loc(.333*s,.812,-.433),loc(.28*s,.84,-.477)],.027,0xc8ab8e,false,low?13:23)
        orb(wood,palm.x,palm.y,palm.z,.027,0xc8ab8e)
        for(let i=0;i<6;i++){
          const u=.255-.034*i
          rod(wood,loc(.305*s,.324,-.309),loc(u*s,.836,-.471),.0054,0xd9bd95,.004,4)
        }
        // A turned end grain plug and a recessed bronze fixing.
        rod(wood,loc(.328*s,.843,-.474),loc(.345*s,.843,-.474),.034,0xb88e6a,.026,low?7:12)
        rod(bronz,loc(.345*s,.843,-.474),loc(.348*s,.843,-.474),.011,0xffdd99,.009)
        rod(wood,loc(.28*s,.319,-.307),loc(.28*s,.845,-.483),.024)
      }
      rod(wood,loc(-.336,.843,-.474),loc(.336,.843,-.474),.034)
    }
    chair(-4.431,1.022,2.496,0xb87045)
    chair(-1.128,.031,-1.93,0xa85e39)
    contact(-3.12,y,-.064,2.1,1.51)
    // Recessed brass feet, reeded walnut pedestals and a bullnose edge.
    for(const a of [-.411,.411]){
      const cx=-3.12+a
      contact(cx,y,-.064,.82,.82)
      cylinder(bronz,cx,y+.012,-.064,.174,.024,0xaa8466)
      const flutes=low?24:38
      const drum=new T.CylinderGeometry(.152,.195,.347,flutes*3,1,true)
      const v=drum.attributes.position
      for(let i=0;i<v.count;i++){
        const f=(i%(flutes*3+1))%3===1?.946:1
        v.setXYZ(i,v.getX(i)*f,v.getY(i),v.getZ(i)*f)
      }
      drum.computeVertexNormals()
      member(wood,drum,cx,y+.193,-.064,0xe0b990)
    }
    const rim=[[0,.362],[.944,.362],[.982,.368],[.997,.38],[1,.396],[.995,.407],[.986,.415],[.966,.418],[0,.418]]
    const top=new T.LatheGeometry(rim.map(([r,h])=>new T.Vector2(r,h)),low?32:58).scale(.827,1,.533)
    member(travertine,top,-3.12,y,-.064,0xffedd6,1,1)
    const h=y+.418
    book(-3.37,h,.015,.375,0x445047,-.13)
    book(-3.355,h+.046,.01,.308,0xd8af7b,.097,.035)
    pot(-2.86,h,-.181,.218,.105,0x553b31)
    foliage(-2.86,h+.208,-.181,.27,4)
    pot(-2.69,h,-.067,.138,.069,0xdfcba6)
    turn(wood,-3.074,h,.148,[[0,0],[.056,0],[.113,.034],[.122,.046],[.113,.046],[.08,.026],[0,.009]],0x874324)
    // Offset oxidised brass stem with a folded opal diffuser.
    const u=-1.245,v=-1.59
    contact(u,y,v,.73,.73)
    cylinder(travertine,u,y+.071,v,.166,.138,0xe9d4b9)
    rod(bronz,V(u,y+.13,v),V(u,y+1.653,v),.014,0x92744b)
    path(bronz,[V(u,y+1.649,v),V(u-.024,y+1.773,v),V(u-.121,y+1.871,v),V(u-.285,y+1.899,v),V(u-.364,y+1.836,v)],.014,0x92744b)
    cylinder(bronz,u-.364,y+1.799,v,.041,.094)
    orb(lamp,u-.364,y+1.638,v,.184,0xffe5c7,.145)
    turn(bronz,u-.364,y+1.653,v,[[.254,0],[.25,.026],[.219,.091],[.164,.138],[.082,.166],[0,.169]],0x654e40)
  }
  salon()

  // Curled, pointed leaves attached to alternating nodes along each shoot.
  // Combine the crown before submitting it to the shared lacquer batch.
  function foliage(x,y,z,size,count){
    const pos=[],st=[],index=[],segments=size>1?(low?6:9):4
    for(let i=0;i<count;i++){
      const a=i*2.399+.31,h=(.72+.56*rand())*size,r=(.21+rand()*.38)*size
      const p=V(x,y,z),mid=V(x+r*.46*cos(a),y+h*.51,z+r*.41*sin(a))
      const tip=V(x+r*cos(a),y+h,z+r*sin(a))
      rod(paint,p,mid,.012*size,0x675938,.007*size,4)
      rod(paint,mid,tip,.007*size,0x675938,.002*size,4)
      for(let k=0;k<8;k++){
        const start=mid.clone().lerp(tip,k/7)
        const angle=a+k*2.399,dx=cos(angle),dz=sin(angle)
        const l=size*(.162+.129*rand()),u=l*(.13+.57*rand())
        const first=pos.length/3
        for(let j=0;j<=segments;j++){
          const t=j/segments,half=l*(.002+(.17+.051*sin(i*5+k))*sin(t*PI)**.76*(.89+.15*sin(4*t)+.044*cos(t*21+i)))
          const curl=.27*sin(angle*3)*t*t,fall=l*t*t*(.13+.13*cos(i+3*k))
          for(let s=-1;s<=1;s++){
            pos.push(start.x+dx*t*l-dz*(curl*l+s*half),
              start.y+u*t-fall+(.167+.062*sin(i+k))*l*sin(PI*t)-.4*half*Math.abs(s)+s*.73*half*sin(angle+2*t),
              start.z+dz*t*l+dx*(curl*l+s*half))
            st.push(t,s*.5+.5)
            if(j&&s!==-1){
              const n=first+j*3+s+1
              for(const [a,b,c] of [[n-4,n-1,n],[n-4,n,n-3]])index.push(a,b,c)
            }
          }
        }
      }
    }
    // Duplicate faces for the undersides so their normals oppose the upper
    // leaves. Face culling stays active on all other ceramic objects.
    const leaves=new T.BufferGeometry(),n=pos.length/3
    leaves.setAttribute('position',new T.Float32BufferAttribute(pos.concat(pos),3))
    leaves.setAttribute('uv',new T.Float32BufferAttribute(st.concat(st),2))
    leaves.setIndex(index.concat(index.map(i=>i+n).reverse()))
    leaves.computeVertexNormals()
    member(paint,leaves,0,0,0,0x799452)
    const tint=leaves.attributes.color
    for(let i=0;i<tint.count;i++){
      const t=leaves.attributes.uv.getX(i),side=leaves.attributes.uv.getY(i)
      const tone=(.64+.72*t)*(side===.5?1.17:.87)*(.97+.28*sin(Math.floor((i%n)/(3*(segments+1)))*3.78))
      tint.setXYZ(i,tint.getX(i)*tone,tint.getY(i)*tone,tint.getZ(i)*tone)
    }
  }
  // A single woody stem, with short side shoots springing from the forks.
  // One material across the leaves and one shared pair of leaf textures.
  function indoorTree(x,y,z){
    let seed=672
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    const sheet=document.createElement('canvas')
    sheet.width=256;sheet.height=128
    const g=sheet.getContext('2d'),wash=g.createLinearGradient(0,0,0,128)
    ;['#a39777','#eeeccc','#fcfff3','#cdcfb7','#f0f0df','#afac93'].forEach((c,i)=>wash.addColorStop([0,.3,.49,.512,.66,1][i],c))
    g.fillStyle=wash;g.fillRect(0,0,256,128)
    for(let i=0;i<4600;i++){
      g.fillStyle=random()>.5?'#f8fac925':'#302d171a'
      g.fillRect(random()*256,random()*128,2,1)
    }
    for(const s of [-1,1])for(let i=0;i<16;i++){
      const u=i*15+random()*8
      g.strokeStyle='#ffffc97a';g.lineWidth=.85
      g.beginPath();g.moveTo(u,64);g.quadraticCurveTo(u+26,64+s*52,u+65,64+s*65);g.stroke()
    }
    g.fillStyle='#ffffca';g.beginPath();g.moveTo(0,61);g.lineTo(256,64);g.lineTo(0,66);g.fill()
    const map=new T.CanvasTexture(sheet)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const leaf=surface(0xffffff,.51,0,map,0,{side:T.DoubleSide})
    leaf.addEventListener('dispose',()=>map.dispose())
    shadeRoom?.(leaf)
    const pos=[],uv=[],idx=[],tints=[],rows=low?5:8,cols=low?2:4
    function blade(base,a,reach,lift){
      const n=pos.length/3,tilt=random()*1.68-.84,arc=.14+random()*.27
      const bend=(random()-.5)*.43,width=.15+random()*.072
      const colour=new T.Color().setHSL(.205+.065*random(),.24+random()*.19,.32+.15*random())
      for(let j=0;j<=rows;j++){
        const t=j/rows,edge=Math.pow(sin(t*PI),.74)*width*(.92+.21*t)
        for(let i=0;i<=cols;i++){
          const s=2*i/cols-1,d=edge*s,twist=tilt+.55*t
          const lateral=d*cos(twist)+bend*t*t
          pos.push(base.x+reach*(t*cos(a)-lateral*sin(a)),
            base.y+reach*(lift*t+arc*sin(PI*t*.92)-.23*t*t+d*sin(twist)-.34*Math.abs(d)),
            base.z+reach*(t*sin(a)+lateral*cos(a)))
          uv.push(t,i/cols)
          const b=(.60+.54*t)*(1-.19*Math.abs(s))
          tints.push(colour.r*b,colour.g*b,colour.b*b)
          if(i&&j){const v=n+j*(cols+1)+i;idx.push(v-cols-2,v-1,v,v-cols-2,v,v-cols-1)}
        }
      }
    }
    function limb(a,b,thick,tip){
      if(thick<.004)rod(paint,a,b,thick,0x766747,tip,4)
      else{
        const p=a.clone().lerp(b,.46).add(V(.015*sin(a.y*27),-.018,.024*cos(b.x*33)))
        const colour=thick>.015?0x6a5340:0x75634c
        rod(paint,a,p,thick,colour,(thick+tip)*.51,low?5:8)
        rod(paint,p,b,(thick+tip)*.52,colour,tip,low?5:8)
      }
      return b
    }
    const foot=V(x,y-.02,z)
    const trunk=[foot,V(x+.047,y+.21,z+.026),V(x-.014,y+.43,z+.07),
      V(x-.035,y+.67,z+.04),V(x+.039,y+.88,z-.034),V(x+.003,y+1.043,z-.12),V(x+.105,y+1.226,z-.17)]
    for(let i=1;i<trunk.length;i++)limb(trunk[i-1],trunk[i],.042-.005*i,.036-.005*i)
    for(let i=0;i<13;i++){
      const a=i*2.4+.16,start=trunk[2+Math.floor(i*5/13)]
      const span=.295+.24*random()-.012*i
      const pt=(r,h,angle)=>start.clone().add(V(r*cos(angle),h,r*sin(angle)))
      const elbow=limb(start,pt(span*.44,.09+random()*.13,a-.28),.014,.009)
      const joint=limb(elbow,pt(span,.26+random()*.085,a),.009,.005)
      for(let k=0;k<4;k++){
        const root=k?joint:elbow
        const b=a+(k-1.5)*1.12,tip=root.clone().add(V(.19*cos(b),.09+.18*random(),.19*sin(b)))
        limb(root,tip,.005,.0013)
        for(let j=0;j<8;j++){
          const node=root.clone().lerp(tip,.082+j*.131),heading=b+2.399*j
          const end=limb(node,node.clone().add(V(.031*cos(heading),.024,.031*sin(heading))),.0018,.001)
          blade(end,heading,.105+.09*random(),random()*.76-.27+j*.079)
        }
      }
    }
    const mesh=new T.BufferGeometry()
    mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    mesh.setIndex(idx);mesh.computeVertexNormals()
    member(leaf,mesh,0,0,0)
    mesh.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  }
  const treeX=-.755,treeZ=-2.31
  contact(treeX,floor,treeZ,1.063,1.012)
  turn(travertine,treeX,floor,treeZ,[[0,0],[.186,0],[.242,.392],[.238,.475],[.223,.475],[.219,.428],[0,.413]],0xb29b80)
  cylinder(paint,treeX,floor+.429,treeZ,.224,.011,ink)
  indoorTree(treeX,floor+.429,treeZ)

  place()
  // Recessed desktop beneath the gallery light on the guest side.
  box(wood,3.064,floor+.717,-2.849,2.042,.095,.696,0xdcb788,.015)
  box(wood,2.432,floor+.342,-2.821,.511,.678,.596,0xcc9c68)
  for(let i=0;i<3;i++)box(wood,2.432,floor+.127+i*.215,-2.509,.496,.205,.054,0xe8bd8a)
  box(wood,4.019,floor+.357,-2.816,.059,.714,.652,0xd6ad85)
  pot(2.39,floor+.765,-2.714,.214,.136,0xb27954)
  foliage(2.39,floor+.968,-2.714,.531,8)
  book(3.81,floor+.767,-2.862,.334,ink,.038)
  box(fibre,3.36,floor+.455,-2.246,.509,.083,.434,0xa68e76,.04)
  box(wood,3.36,floor+.717,-2.037,.477,.298,.047,0x955f34,.018)
  for(const a of [-1,1])for(const b of [-1,1])
    rod(wood,V(3.36+.211*a,floor,-2.246+.201*b),V(3.36+.181*a,floor+.43,-2.246+.177*b),.019,0xac805a)

  function dining(){
    const x=3.675,z=.043,y=floor
    contact(x,y,z,3.776,2.31)
    for(const sign of [-1,1]){
      const u=x+sign*.728
      const base=new T.CylinderGeometry(.211,.285,.694,low?18:27).scale(.663,1,1.366)
      member(wood,base,u,y+.347,z,0xf4c296,1,1)
      for(const off of [-.773,0,.773]){
        const q=x+off,v=z+sign*.793
        contact(q,y,v,.944,.891)
        for(const i of [-1,1])for(const j of [-1,1])
          rod(wood,V(q+i*.205,y+.002,v+j*.19),V(q+i*.162,y+.438,v+j*.152),.015,0xfece9d,.024)
        box(wood,q,y+.426,v,.473,.046,.431,0xe9c8a3,.021)
        pad(fibre,q,y+.475,v,.48,.073,.419,0xbe976e)
        const pt=(a,b,c)=>V(q+a,y+b,v+sign*c)
        for(const s of [-1,1])rod(wood,pt(s*.17,.438,.15),pt(s*.195,.777,.164),.019)
        // Steam-bent crest, tapered tips and a rounded lip. Sweep the
        // section along the chair back with the grain following the arc.
        const rail=new T.BufferGeometry(),pos=[],uv=[],idx=[],steps=low?10:18
        const profile=[[-.009,-.058],[.009,-.058],[.015,-.049],[.016,.049],[.009,.058],[-.009,.058],[-.016,.049],[-.015,-.049]]
        const count=profile.length
        for(let j=0;j<=steps;j++){
          const u=2*j/steps-1,sweep=.24-.111*u*u
          for(let k=0;k<count;k++){
            const [d,h]=profile[k],r=pos.length/3,t=r-k+(k+1)%count
            pos.push(...pt(u*(.245+.83*d),.782+.018*cos(u*PI)+h*(1-.67*u**6),sweep+d+h*.125).toArray())
            uv.push(.5*u,h+off)
            if(j)idx.push(r-count,t-count,r,t-count,t,r)
          }
        }
        for(let k=1;k<count-1;k++){
          const end=steps*count
          idx.push(0,k+1,k,end,end+k,end+k+1)
        }
        rail.setAttribute('position',new T.Float32BufferAttribute(pos,3))
        rail.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
        rail.setIndex(sign<0?idx:idx.reverse());rail.computeVertexNormals()
        member(wood,rail,0,0,0,0xf4c197)
        for(const s of [-1,1])rod(bronz,pt(s*.193,.766,.165),pt(s*.202,.766,.191),.007,0xffd08f,.006)
      }
    }
    const bevel=[[0,-.034],[.933,-.034],[.989,-.016],[1,.003],[.999,.023],[.992,.033],[.976,.035],[0,.035]]
    const top=new T.LatheGeometry(bevel.map(([r,h])=>new T.Vector2(r,h)),low?36:64).scale(1.343,1,.58)
    member(wood,top,x,y+.728,z,0xffe2be,1,1)
    const h=y+.763
    pot(x-.107,h,z,.192,.097,0x83573d)
    foliage(x-.107,h+.179,z,.321,5)
    turn(travertine,x+.321,h,z+.069,[[0,0],[.07,0],[.162,.061],[.17,.083],[.16,.083],[.131,.053],[0,.011]],0xceb499)
    // Turned rice-paper pendant with dark wire ribs and a small brass rose.
    cylinder(bronz,x,y+2.367,z,.064,.055)
    cylinder(trim,x,y+2.207,z,.006,.331)
    const y0=y+1.785
    orb(lamp,x,y0,z,.436,0xffebbc,.261)
    for(let i=-4;i<=4;i++){
      const t=i*.201
      member(bronz,new T.TorusGeometry(.436*Math.sqrt(1-t*t),.0026,4,low?24:40).rotateX(PI/2),x,y0+t*.261,z,0x805231)
    }
    cylinder(bronz,x,y0+.26,z,.083,.029)
    cylinder(bronz,x,y0-.249,z,.094,.016)
  }
  dining()

  // A draped quilt and a folded throw have separate crowns and drops.
  // The drape follows the mattress over its foot and both side returns.
  function cover(x,y,z,w,d,fall,tint,band=false){
    const cols=low?20:31,rows=low?13:18
    const g=new T.PlaneGeometry(1,1,cols,rows)
    const {position:p,uv}=g.attributes
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const idx=j*(cols+1)+i
      const u=(2*i-cols)/(cols-6),v=j/(rows-(band?0:3))
      const a=Math.min(1,Math.abs(u)),edge=Math.max(0,Math.abs(u)-1)*(cols-6)/6
      const foot=band?0:Math.max(0,v-1)*(rows-3)/3
      const rip=sin(u*31+v*3)+.44*sin(46*u-v*6)+.42*sin(5*u+21*v)
      const roll=sin(u*5+v*7.87)
      const fold=band?.007:.015
      const X=Math.sign(u)*(a*w*.5+sin(1.88*edge)*.083+edge*.023*roll)
      const Z=d*Math.min(v,1)+sin(1.71*foot)*.086+.014*rip
      const Y=fold*(.72*rip+roll)-fall*(edge**1.34+foot**1.3)*.98+.017*edge*roll
      p.setXYZ(idx,X,Y,Z)
      uv.setXY(idx,1.36*u*w,2.35*v*d)
    }
    g.computeVertexNormals()
    member(fibre,g,x,y,z,tint)
  }
  function suite(x,y,w,col,art=false){
    const z=-1.858
    rug(x,y,z+.684,w+1.404,3.171,0xbca585)
    for(const s of [-1,1])for(let i=0;i<3;i++)
      box(fibre,x,y+.024,z+.684+s*(1.551-i*.031),w+1.372,.0014,.011,0x675741)
    // Walnut bench on through tenons. A rolled bolstered seat overlaps
    // the curved apron. Keep the aisle open beside the dressing desk.
    const bz=-.231
    contact(x,y+.025,bz,2.11,1.19)
    for(const s of [-1,1]){
      const a=x+s*.574
      box(wood,a,y+.204,bz,.061,.361,.391,0xd8ad85,.016)
      for(const t of [-1,1])box(wood,a,y+.365,bz+.131*t,.063,.097,.052)
    }
    box(wood,x,y+.365,bz,1.437,.066,.451,0xebc48a,.029)
    pad(fibre,x,y+.463,bz,1.409,.149,.434,col,0,0,0,false,true)
    if(x< -6){
      book(x-.383,y+.532,bz,.346,0x554331,.17)
      book(x-.354,y+.578,bz,.297,0xd9c5a2,-.051,.029)
    }
    contact(x,y+.025,z,w*1.878,3.86)
    box(wood,x,y+.158,z,w-.155,.263,1.94,0x6a452c,.03)
    box(fibre,x,y+.303,z,w+.012,.23,2.137,0xc4b09c,.073)
    box(wood,x,y+.568,-3.074,w+1.676,1.112,.187,0xf3c394,.012)
    for(const sign of [-1,1]){
      box(fibre,x+sign*(w*.25+.043),y+.746,-2.899,w*.5+.076,.811,.172,0xbb9f80,.083)
      const q=x+sign*1.264
      contact(q,y,-2.563,.984,.922)
      box(wood,q,y+.244,-2.563,.446,.457,.432,0x85674f)
      box(wood,q,y+.429,-2.563,.535,.269,.506,0xffddbd,.018)
      box(wood,q,y+.423,-2.302,.503,.226,.024,0xefd1ad,.009)
      rod(bronz,V(q,y+.469,-2.298),V(q,y+.469,-2.264),.015)
      bedside(q,y+.565,-2.563)
    }
    box(fibre,x,y+.494,z,w,.222,2.095,0xfffafa,.083)
    cover(x,y+.659,z-.426,w,1.487,.212,0xfff9f1)
    cover(x,y+.693,z+.452,w+.051,.636,.299,col,true)
    pad(fibre,x,y+.678,z-.379,w+.072,.118,.247,0xf6eddd)
    for(const s of [-1,1]){
      pad(fibre,x+s*w*.236,y+.797,z-.718,w*.469,.282,.527,0xfff9ed,1.069,.037*s,.02*s,true,true)
      pad(fibre,x+s*w*.218,y+.757,z-.501,w*.445,.246,.446,0xe8dcc5,.879,-.029*s,-.062*s,true)
    }
    pad(fibre,x,y+.765,z-.227,.688,.189,.296,col,1.15,.05,.027,true,true)
    if(!art){
      for(const u of [-.419,.419]){
        box(wood,x+u,y+1.788,-3.153,.664,.935,.079)
        box(fibre,x+u,y+1.788,-3.108,.599,.866,.018,u>0?fern:rust)
      }
    }
  }

  // Thin bonded stone and a floating walnut bureau on the shared wall.
  // The opening below the drawers is left clear for the upholstered stool.
  function bureau(){
    const x=-6.449,z=.445,y=upper
    const face=x-.313
    for(let i=0;i<9;i++){
      const v=-1.789+i*.538
      box(wood,-6.134,y+1.218,v,.029,2.424,.534,0xceac8f)
      box(wood,-6.164,y+1.218,v-.252,.04,2.423,.019,0x716253)
    }
    box(wood,x,y+.638,z,.564,.17,2.136,0xb8997e,.012)
    box(travertine,x,y+.743,z,.611,.046,2.186,0xf2e2c9,.011)
    for(let i=-1;i<=1;i++){
      box(wood,x-.285,y+.636,z+i*.706,.042,.148,.695,0xf6debe,.004)
      box(bronz,face-.003,y+.642,z+i*.706,.018,.014,.146)
    }
    const mx=-6.22
    member(bronz,new T.TorusGeometry(.448,.016,6,low?36:56).rotateY(-PI*.5),mx,y+1.399,z)
    member(mirror,new T.CircleGeometry(.441,low?32:56).rotateY(-PI*.5),mx+.004,y+1.399,z)
    for(const side of [-1,1]){
      const v=z+side*.672
      box(bronz,mx+.004,y+1.416,v,.073,.491,.068)
      cylinder(lamp,mx-.042,y+1.416,v,.032,.418)
      for(const t of [-1,1])cylinder(bronz,mx-.042,y+1.416+.224*t,v,.034,.032)
    }
    const h=y+.766
    book(x,h,z-.739,.317,0xe9cb9f,1.32)
    book(x,h+.046,z-.727,.25,0x3a4435,1.64)
    pot(x,h,z+.793,.224,.086,0xc4ae95)
    foliage(x,h+.211,z+.793,.397,5)
    pot(x-.08,h,z+.562,.12,.061,0x463631)
    const u=x-.387
    contact(u,y,z,.927,.934)
    cylinder(wood,u,y+.171,z,.194,.339,0xc18d68,.161)
    cylinder(bronz,u,y+.329,z,.202,.038)
    cylinder(fibre,u,y+.388,z,.223,.106,0xe0c6a5)
    orb(fibre,u,y+.442,z,.222,0xe0c6a5,.031)
  }
  place(1.43)
  bureau()
  place()
  suite(-8.29,upper,1.807,0x806c50,true)
  // Full height wardrobe then a single, quiet work room behind the suite.
  const sy=upper
  for(let i=0;i<3;i++){
    const x=-6.28+i*.513
    box(wood,x,sy+1.407,-2.86,.508,2.812,.646,0xe3bb8d)
    box(bronz,x+.193,sy+1.09,-2.52,.013,.377,.026)
  }
  box(wood,-3.076,sy+.736,-1.872,2.31,.077,.736,0xdcb182,.018)
  for(const side of [-1,1])box(wood,-3.076+side*.968,sy+.35,-1.872,.055,.709,.69,0xab7953)
  book(-3.85,sy+.775,-1.71,.338,ink,.13)
  book(-3.84,sy+.821,-1.68,.26,flax,.028)
  pot(-2.277,sy+.775,-1.97,.273,.142,0xdbcdbe)
  foliage(-2.277,sy+1.008,-1.97,.571,9)
  box(fabric,-3.16,sy+.461,-1.15,.557,.089,.489,0xafa69d,.044)
  box(wood,-3.16,sy+.71,-.913,.542,.324,.055,0xa26e42,.018)
  for(const sign of [-1,1])for(const e of [-1,1]){
    rod(wood,V(-3.16+.234*sign,sy,-1.15+.219*e),V(-3.16+.197*sign,sy+.432,-1.15+.193*e),.022,0xc59772)
  }
  contact(-3.16,sy,-1.15,1.03,1.1)
  for(let i=0;i<3;i++)box(wood,-3.21,sy+1.37+.373*i,-3.047,2.267,.04,.282,0xc28b5d)
  for(let i=0;i<12;i++)box(paint,-4.2+i*.062,sy+1.513,-3.065,.058,.215+rand()*.058,.212,[ink,flax,fern,rust][i%4])

  suite(8.147,floor,1.81,0x63705d,true)
}
