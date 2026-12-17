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
  const bark=batch(),wax=batch(),paper=batch(),clay=batch()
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
  for(const s of [-1,1])for(let j=0;j<75;j++){
    const u=(j+r(0,.5))/75,x=256,y=926-908*u
    const l=(.21+.78*sin(u**.78*PI)**.62)*r(165,246)
    const dx=s*l*(1-.54*u**4),dy=-l*r(.36,.69)-52*u
    g.fillStyle=choose(['#b6b792','#bab897','#f0edc6','#fffdd9','#d7dbbd'])
    g.beginPath()
    g.moveTo(x,y)
    g.quadraticCurveTo(x+.52*dx,y+.73*dy-6,x+dx,y+dy)
    g.quadraticCurveTo(x+.48*dx,y+.7*dy+6,x,y+8)
    g.fill()
  }
  g.fillStyle='#cba45d'
  g.beginPath();g.moveTo(249,1024);g.lineTo(255,0);g.lineTo(264,1024);g.fill()
  for(let j=0;j<2;j++){
    g.save()
    g.translate(768,256+512*(j>>1))
    if(j%2)g.scale(-1,1)
    const paint=(x,y,a,l,w,c)=>{
      g.save();g.translate(x,y);g.rotate(a);g.fillStyle=c
      g.beginPath();g.moveTo(0,0)
      g.bezierCurveTo(-w,-l*.18,-w*.51,-l*.62,0,-l)
      g.bezierCurveTo(w*.89,-l*.61,w*.52,-l*.18,0,0)
      g.fill();g.restore()
    }
    for(let i=0;i<61;i++){
      const a=i*spiral,d=155+46*sin(4*a)*sqrt(i/61),x=d*cos(a),y=d*sin(a)
      paint(x,y,a+r(.73,2.44),r(27,61),r(12,34),choose(['#294020','#557028','#3b601d','#78913c','#274923']))
    }
    for(let i=0;i<(j===0?57:5);i++){
      const a=r(0,tau),d=(155+46*sin(4*a))*sqrt(r()),x=d*cos(a),y=d*sin(a)
      for(let m=0;m<3;m++)paint(x,y,a+2.09*m,r(14,29),r(11,24),choose(['#d7114c','#ff3283','#eb125c','#ff789e','#ba0045','#ff437d']))
      if(r()<.48){g.fillStyle='#fff4a2';g.fillRect(x,y,4,5)}
    }
    g.restore()
  }
  // Tapering split tips in the outer half of a pleated fan. Dry fronds
  // curl below the crown on a much narrower version of the same surface.
  for(let j=0;j<52;j++){
    const x=518+j*9.61,h=r(306,490),w=r(3.8,6.6),lean=r(-12,12)
    const draw=(side,fill)=>{
      g.fillStyle=fill
      g.beginPath()
      g.moveTo(x+side*7,1023)
      g.lineTo(x+side*w,811)
      g.lineTo(x+lean*.33+side*w*.57,1023-h*.78)
      g.lineTo(x+lean,1023-h)
      g.lineTo(x+lean*.33,1023-h*.78)
      g.lineTo(x,1023)
      g.fill()
    }
    draw(1,choose(['#fbfada','#e1e3b2','#def1c3','#fff4d6']))
    draw(-1,choose(['#b5b9a6','#d2c896','#a4ac8c']))
  }
  const map=new T.CanvasTexture(atlas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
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
        const l=vert(b,q,col,k*(1+.32*flute),j/n*2,p.y*.46)
        if(i&&j)strip(b,l,n+1)
      }
    }
  }
  function palm(x,z,h,lean,bend,date=false,far=false){
    seed=Math.floor(98521+4847*x+82800*z)>>>0
    const start=V(x,-.13,z),size=r(.87,1.17)*(date?1.19:1)
    const root=(date?.258:.18)*size
    const trunk=t=>V(x+lean*t*(1.76-.76*t),h*t-.13,z+bend*t+.155*sin(t*6))
    const rows=[[start,1.67*root,.31]]
    const count=Math.ceil(h*(far?.85:low?2.6:3.2))
    for(let i=1;i<=count;i++){
      const t=i/count
      const radius=root*(1.05-.31*t+.44*(1-t)**19+.46*t**13)
      rows.push([trunk(t),radius,r(.85,1.21)*(1-.54*t**8)])
      if(!far&&!low&&i<count)rows.push([trunk(t+.22/count),radius*1.024,.79*(1-.44*t**8)])
    }
    tube(bark,rows,far?6:low?8:11,0xefd9c1)
    const c=trunk(1),phase=r(0,tau),leaves=far?15:low?26:35
    for(let j=0;j<leaves;j++){
      const a=j*spiral+phase,age=(j+.4)/leaves
      const origin=at(c,a,.059,.21-.55*age)
      const length=size*r(.89,1.27)
      const side=V(-sin(a),r(-.25,.25),cos(a)).normalize()
      const tint=choose([0x768948,0x566936,0x767e4a,0x718254,0x475d3a,0x7b8446])
      const brightness=r(.76,1.35)*(1-.44*age)
      if(date){
        const n=far?4:low?6:9
        for(let k=0;k<=n;k++){
          const f=k/n
          const m=at(origin,a,length*f*(.6+2.45*sin(age*2.13)),length*f*(2.61-3.88*age+(1-f)*(1.1+3.45*age)))
          const w=length*(.41+.23*sin(PI*f))
          for(let u=0;u<3;u++){
            const point=m.clone().addScaledVector(side,w*(u-1))
            if(u!==1)point.y-=.36*w
            const l=vert(paper,point,0x8c9d69,brightness*(.51+.61*f),.002+.248*u,.002+.996*f,.12*f*f)
            if(k&&u)strip(paper,l,3)
          }
        }
      }else{
        const angle=1.48-age*2.65+r(-.16,.16)
        const axis=V(cos(a)*cos(angle),sin(angle),sin(a)*cos(angle))
        const heel=origin.clone().addScaledVector(axis,length*r(.41,.95))
        const stem=vert(wax,origin.clone().addScaledVector(side,-.047),0x8a8334,.4)
        vert(wax,origin.clone().addScaledVector(side,.047),0x8a8334,.5)
        vert(wax,heel.clone().addScaledVector(side,-.029),0xb3a252,.88,0,0,.032)
        vert(wax,heel.clone().addScaledVector(side,.029),0xb3a252,.88,0,0,.032)
        strip(wax,stem+3,2)
        // Fan blades open on a pleated surface then split into ribbons.
        const ribs=far?3:low?4:7
        const bow=r(.11,.33)+age*.49,reach=length*r(1.02,1.54)
        const width=r(1.08,1.48)
        const alt=V().crossVectors(side,axis).normalize()
        const base=vert(paper,heel,tint,.46*brightness,.75,.002,.032)
        for(let k=0;k<=ribs;k++){
          const b=(k/ribs-.5)*2*width,u=.504+.49*k/ribs
          const v=axis.clone().multiplyScalar(cos(b)).addScaledVector(side,.81*sin(b))
          const mid=heel.clone().addScaledVector(v,.47*reach)
          mid.addScaledVector(alt,.088*reach*(k%2))
          const q=heel.clone().addScaledVector(v,reach)
          q.y-=bow*reach*r(.88,1.17)
          const light=brightness*r(.88,1.19)
          vert(paper,mid,tint,light,u,.236,.067)
          const l=vert(paper,q,tint,1.25*light,u,.495,.121)
          if(k)paper.i.push(base,l-3,l-1,l-3,l-2,l,l-3,l,l-1)
        }
      }
    }
    const skirt=(date?.66:1)*size*r(.57,1.31)
    for(let j=0;j<(far?12:low?18:31);j++){
      const a=j*spiral,len=skirt*r(.67,2.2),col=choose([0x8a572d,0x955936,0x633c20,0x725136,0xbf9155])
      const base=at(c,a,root*.64,-r(.04,.51))
      const d=r(.173,.45)*size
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
    [-10.89,-6.4,8.4,1.29,-.35],[-12,-7,11.6,-.78,.85],
    [-6.1,-10.42,9.68,-1.47,.62,true],[-3.61,-12.3,8.47,.07,.88],
    [3.5,-11,7.4,-.45,.36,true],[6.4,-10.3,11.7,1.44,-.84,true],
    [10.91,-6.4,9.6,.57,.27],[11.3,-4.1,7.48,1.68,.28],
    [-11.92,2.62,5.86,.81,.48,true],[-10.94,6.1,9.88,1.47,.54],
    [10.68,3,7.4,-.8,.58,true],[11.56,7.33,8.9,-1.77,.62],
    [10.98,9.07,6.43,.04,-.52],[-9.35,11.88,6.3,1.24,.12,true],
    [-6.36,12.3,9.64,1.68,.76,true],[4.74,12.1,7.62,-.8,.85],[7.76,12.81,5.1,1.05,1.71,true]
  ])palm(...item)
  for(let i=0;i<16;i++){
    const a=i*spiral,d=38+14*sin(i*41)
    palm(d*cos(a),d*sin(a),r(6,15),r(-2,2),r(-1,1),i%5===1,true)
  }
  function bougainvillea(x,z,h,w,axis=0){
    seed=Math.floor(189213+481*x+1380*z)>>>0
    const p=V(x,-.09,z)
    const count=low?16:25
    for(let j=0;j<count;j++){
      const progress=(j+.5)/count,y=h*r(.35,1.19)
      const end=at(p,axis,(progress-.5)*w*1.25+r(-.41,.41),y)
      const tip=at(end,axis+PI/2,r(-.8,.8),r(-.65,.12))
      const bent=p.clone().lerp(end,.48).add(V(r(-.29,.32),r(-.27,.17),r(-.27,.33)))
      tube(bark,[[p,.037,.51],[bent,.022,.9],[end,.021,.61],[tip,.004,.72]],3,0x77553e)
      const green=r()
      for(let i=0;i<14;i++){
        const f=i/13,a=i*spiral+j
        const c=f<.56?bent.clone().lerp(end,f/.56):end.clone().lerp(tip,(f-.56)/.44)
        const size=r(.32,.67)*(low?1.23:1)
        const side=V(-sin(a),r(-1.32,1.32),cos(a)).normalize().multiplyScalar(size*.51)
        const dir=V(cos(a),r(-.94,1.45),sin(a)).normalize().multiplyScalar(size)
        const tint=green<.22||f<.16?0x5ea249:0xffebed
        for(let k=0;k<3;k++){
          const m=c.clone().addScaledVector(dir,k*.48)
          m.y+=k===1?.116:0
          for(let u=0;u<2;u++){
            const l=vert(paper,m.clone().addScaledVector(side,u*2-1),tint,
              (.58+.49*f)*(.66+.42*k),.503+.494*u,.504+.246*k,.014+.016*k)
            if(k&&u)strip(paper,l,2)
          }
        }
      }
    }
  }
  for(const side of [-1,1]){
    bougainvillea(side*9.5,-.57,2.45,3.6,PI/2)
    bougainvillea(side*10.83,-5.47,2.87,5.4,PI/2)
    bougainvillea(side*11.6,5.78,2.2,4.41,PI/2)
    bougainvillea(side*8.74,12.59,2.67,5.6)
    bougainvillea(side*4.7,-10.52,2.74,5.75)
  }
  bougainvillea(-1.83,13.1,1.55,4.2)
  // Soft contact rings bind the ceramic feet to the paving. Nearby
  // ground rosettes on the sand get a broader, less dense version.
  const contacts=batch()
  function contact(p,size,density,y){
    const n=low?6:9
    for(const width of [.01,.35,.53,.89]){
      const opacity=density*(width<=.35?.89:width<=.53?.44:0)
      for(let j=0;j<=n;j++){
        const point=V(p.x+cos(j*tau/n)*size*width,y,p.z+sin(j*tau/n)*size*width)
        const l=vert(contacts,point,0xffffff,1)
        contacts.c.push(opacity)
        if(width>.01&&j)strip(contacts,l,n+1)
      }
    }
  }
  function agave(p,h,small=false){
    if(p.y<0)contact(p,h*.85,.56,-.016)
    const n=small?(low?8:12):(low?15:25)
    const tint=choose([0x658c81,0x87a69a,0x477163,0x6c8152,0x547871])
    for(let j=0;j<n;j++){
      const f=(j+.36)/n,a=j*spiral,len=h*r(.74,1.18)
      const w=len*r(.075,.129)
      const segments=p.y>0?8:low||small?3:5
      for(let i=0;i<=segments;i++){
        const t=i/segments
        const m=at(p,a,len*t*(.061+f*1.12),len*t*(1.18-.91*f*f-(p.y>0?.14:.39)*f*sin(PI*t)))
        const span=w*(.47+.75*sin(t*PI))*(1-t**4)
        for(let u=0;u<3;u++){
          const q=at(m,a+PI/2,span*(u-1),u===1?0:(.41+.23*sin(7*a+u+t))*span)
          const l=vert(wax,q,t===1?0x826441:tint,(.31+.79*t)*(u===1?.81:1.18),u*.5,t,.014*t*t)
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
      rows.push([V(p.x,p.y+h*(sin(a)+.76)*.55,p.z),h*.462*cos(a),(.28+t*1.2)])
    }
    tube(wax,rows,low?22:30,0x788b36,low?11:15)
    if(p.y<0)return
    // Golden barrel cactus areoles and radiating amber spines.
    const ribs=low?11:15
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
    const tint=choose([0x738752,0x64764f,0x657852,0x647e60])
    const n=low?16:22
    const column=(rows,rad)=>{
      const cap=rows[rows.length-1][0]
      for(let k=1;k<=4;k++)rows.push([cap.clone().add(V(0,rad*sin(PI*k/8),0)),rad*cos(PI*k/8),1+.15*k])
      tube(wax,rows,n,tint,n/2)
    }
    const a=r(0,tau)
    column([[p,.158,.38],[points(a,.005,.36),.218],[points(a,.012,.84),.185],[points(a,.012,1),.164]],.164)
    for(let i=0;i<3;i++){
      const y=r(.22,.72),b=a+i*spiral
      column([[points(b,0,y),.117,.51],[points(b,.097,y),.135],[points(b,.139,y+.03),.14],
        [points(b,.15,y+.09),.122],[points(b,.147,y+r(.14,.32)),.101]],.101)
    }
  }
  for(const side of [-1,1]){
    seed=side<0?45122:233042
    for(const [z,x,h] of [[9.6,11.7,3.68],[-3.5,12.24,4.26],[12.8,3.54,2.43],[-9.79,2.55,3.32],[1.4,11.47,2.47]])giant(side*x,z,h)
    for(let j=0;j<24;j++){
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
  const shade=new T.BufferGeometry()
  shade.setAttribute('position',new T.Float32BufferAttribute(contacts.p,3))
  shade.setAttribute('color',new T.Float32BufferAttribute(contacts.c,4))
  shade.setIndex(contacts.i)
  const ao=new T.Mesh(shade,new T.MeshBasicMaterial({
    color:0x3f240c,side:T.DoubleSide,transparent:true,depthWrite:false,vertexColors:true,forceSinglePass:true
  }))
  ao.name='Ground contacts'
  group.add(ao)
  const time={value:0},dusk={value:0}
  function add(b,name,props={}){
    const geometry=new T.BufferGeometry()
    for(const [key,values,n] of [['position',b.p,3],['color',b.c,3],['uv',b.uv,2],['sway',b.wind,1]])
      geometry.setAttribute(key,new T.Float32BufferAttribute(values,n))
    geometry.setIndex(b.i)
    geometry.computeVertexNormals()
    for(const values of Object.values(b))values.length=0
    const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.81,envMapIntensity:.51,...props})
    if(b===paper||b===wax){
      material.customProgramCacheKey=()=>'coachella-wind'
      material.onBeforeCompile=s=>{
        s.uniforms.gardenTime=time
        s.uniforms.evening=dusk
        s.vertexShader='uniform float gardenTime;attribute float sway;\n'+s.vertexShader.replace('#include <begin_vertex>',`
          float phase=gardenTime*1.19-dot(position.xz,vec2(.63,.51));
          float motion=sway*(.71*sin(phase)+.22*sin(2.7*phase+position.y*1.72));
          vec3 transformed=position+vec3(motion,-.2*motion,.32*motion);
        `)
        s.fragmentShader='uniform float evening;\n'+s.fragmentShader.replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          vec3 sunDir=normalize(mat3(viewMatrix)*vec3(16.,20.-18.*evening,12.));
          float scatter=max(0.,-dot(normal,sunDir));
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.47,.37,.19)*scatter*(1.-.87*evening);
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
  add(paper,'Palms and bougainvillea',{map,alphaTest:.33})
  add(clay,'Wheel-thrown ceramic planters',{roughness:.44})
  return {update(t,e=0){time.value=t;dusk.value=e},dispose(){map.dispose()}}
}
