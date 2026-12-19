// A travertine galley and a poolside dining nook. Everything is built in
// metres, then batched once per material for the whole room.
import {RoundedBoxGeometry,mergeGeometries} from './palm-kit.js?v=ps7'

export function dining({T,group,low,tex,swatch}){
  const {PI,sin,cos,abs,max}=Math, tau=2*PI
  const V=(...p)=>new T.Vector3(...p),up=V(0,1,0)
  const path='/architecture/house/materials/'
  const standard=(roughness,metalness=0,options={})=>new T.MeshStandardMaterial({roughness,metalness,vertexColors:true,...options})
  const linen=tex('rough_linen.webp')
  const weave={map:linen,normalMap:low?null:tex('rough_linen-n.webp',1,1,true),normalScale:new T.Vector2(.32,.32)}
  const mats={
    wood:standard(.39,0,{map:tex(path+'walnut_veneer-diff.webp')}),
    stone:standard(.43,0,{map:tex(path+'Travertine009-diff.webp')}),
    brass:standard(.27,.78),
    silk:standard(.81,0,weave),
    accent:standard(.73,0,weave),
    clay:standard(.28), rind:standard(.65),
    opal:standard(.21,.03,{emissive:0xffdfaf}),
    glass:standard(.11,.1,{transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
  }
  mats.accent.color=swatch
  const data=new Uint8Array(64*64*2)
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const r=((x-31.5)**2+(y-31.5)**2)/1024
    data[2*(y*64+x)+1]=Math.round(255*max(0,1-r)**2.7)
  }
  const soft=new T.DataTexture(data,64,64,T.RGFormat)
  soft.magFilter=soft.minFilter=T.LinearFilter
  soft.needsUpdate=true
  mats.shadow=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.62,alphaMap:soft,depthWrite:false})
  // Downlight from the three opal lenses, evaluated only on furnishings.
  // The bulbs are fixed to the island. No extra scene lights or shadow maps.
  const incandescent={value:.15}
  for(const m of [mats.wood,mats.stone,mats.rind,mats.clay,mats.silk,mats.accent]){
    m.onBeforeCompile=shader=>{
      shader.uniforms.incandescent=incandescent
      shader.vertexShader='varying vec3 roomSpot;\n'+shader.vertexShader.replace('#include <project_vertex>', `
        roomSpot=transformed;
        #include <project_vertex>
      `)
      shader.fragmentShader='varying vec3 roomSpot; uniform float incandescent;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
        float index=clamp(floor((roomSpot.x-4.65)/1.27+.5),-1.,1.);
        vec3 source=vec3(4.65+index*1.27,1.84,-4.57)-roomSpot;
        float d=max(.1,length(source));
        float fall=max(0.,dot(normal,mat3(viewMatrix)*(source/d)));
        float cone=smoothstep(.46,.97,source.y/d);
        float bounce=.095/(1.+.4*d*d);
        outgoingLight+=diffuseColor.rgb*vec3(1.,.65,.33)*incandescent*(fall*cone/(.45+d*d)+bounce);
        #include <opaque_fragment>
      `)
    }
  }
  mats.glass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
      vec3 reflected=reflect(-normalize(vViewPosition),normal);
      float strip=pow(max(0.,dot(reflected,normalize(vec3(-.68,.34,.61)))),42.);
      outgoingLight+=vec3(.73,.78,.84)*(.42*rim+strip);
      diffuseColor.a=min(1.,diffuseColor.a*.72+.75*rim+.44*strip);
      #include <opaque_fragment>
    `)
  }
  const bins=new Map(),placement=new T.Matrix4()
  const pose=(x,y,z,a=0)=>placement.makeRotationY(a).setPosition(x,y,z)
  const ivory=0xfff7dc,linenWhite=0xfff8e7,bronze=0xe4ae65,edge=0x38372b,walnut=0xffcca1
  const segments=low?12:22
  function part(kind,tint,g,x=0,y=0,z=0){
    const pos=g.attributes.position,norm=g.attributes.normal,uv=g.attributes.uv
    const colour=new Float32Array(pos.count*3),c=new T.Color(tint)
    const textured=['wood','stone','silk','accent'].includes(kind)
    g.translate(x,y,z)
    for(let i=0;i<pos.count;i++){
      const a=pos.getX(i),b=pos.getY(i),d=pos.getZ(i)
      const vy=norm.getY(i)
      if(textured){
        const face=abs(vy)>.65
        const u=abs(norm.getX(i))>.69?d:a
        const v=face?d:b
        if(kind==='wood')uv.setXY(i,(face?v:u)*.79,(face?u:v)*.79)
        else if(kind==='stone')uv.setXY(i,u*.42,v*.42)
        else uv.setXY(i,u*1.29,v*1.29)
      }
      const ao=kind==='shadow' ? 1 : (.89+.11*vy)*(b<.09&&placement.elements[13]===0 ? .75 : 1)
      colour[3*i]=c.r*ao;colour[3*i+1]=c.g*ao;colour[3*i+2]=c.b*ao
    }
    g.setAttribute('color',new T.BufferAttribute(colour,3))
    if(!g.index)g.setIndex(Array.from({length:pos.count},(_,i)=>i))
    g.applyMatrix4(placement)
    if(!bins.has(kind))bins.set(kind,[])
    bins.get(kind).push(g)
  }
  function box(m,c,x,y,z,w,h,d,r=0){
    part(m,c,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z)
  }
  function rod(m,c,a,b,r1,r2=r1,n=low?6:8){
    const p=V(...a),q=V(...b),v=q.clone().sub(p)
    const g=new T.CylinderGeometry(r2,r1,v.length(),n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v.normalize()))
    part(m,c,g,...p.lerp(q,.5).toArray())
  }
  function pipe(m,c,pts,r,n=low?10:18,radial=low?5:7){
    const line=new T.CatmullRomCurve3(pts.map(v=>V(...v)))
    part(m,c,new T.TubeGeometry(line,n,r,radial))
  }
  function turn(m,c,x,y,z,profile,n=segments){
    const g=new T.LatheGeometry(profile.map(q=>new T.Vector2(...q)),n)
    part(m,c,g,x,y,z)
  }
  function ring(m,c,x,y,z,r,b,n=low?16:28){
    const g=new T.TorusGeometry(r,b,low?4:6,n)
    g.rotateX(PI*.5)
    part(m,c,g,x,y,z)
  }
  function shadow(x,y,z,w,d){
    part('shadow',0x2e2016,new T.PlaneGeometry(w,d).rotateX(-PI*.5),x,y,z)
  }
  function fruit(x,y,z,i){
    const g=new T.SphereGeometry(1,low?7:10,low?5:7)
    g.scale(.045,.042,.043)
    g.rotateZ(i*2.4)
    part('rind',[0xf7981e,0xf3b328,0xf47918,0xdf700d][i%4],g,x,y,z)
    rod('rind',0x536024,[x,y+.037,z],[x+.006,y+.046,z+.006],.006,.003,5)
  }

  // A curved laminated rail with a rolled top edge. The shell sweeps in
  // toward the elbows and rises slightly toward the centre of the back.
  function back(m,c,height,radius,arc,h,thickness){
    const n=low?14:24
    const profile=[[0,-1],[.03,0],[.09,.78],[.89,1],[.985,.6],[1,-.22],[.96,-1],[.08,-1],[0,-1]]
    const pos=[],uv=[],index=[]
    for(let i=0;i<=n;i++){
      const end=Math.min(i,n-i)
      const a=(i/n*2-1)*arc
      const envelope=end===0 ? .001 : end===1 ? .90 : 1
      for(let j=0;j<profile.length;j++){
        const [q,v]=profile[j],u=.5+(q-.5)*envelope
        const rad=radius+.038*u+v*thickness*envelope
        pos.push(Math.sin(a)*rad,height+h*(u+.15*Math.cos(a*2)),Math.cos(a)*rad-.035)
        uv.push(i/n,u)
        if(i&&j){
          const k=pos.length/3-1,b=k-profile.length
          index.push(b-1,k-1,k,b-1,k,b)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(index);g.computeVertexNormals()
    part(m,c,g)
  }

  // Four counter stools. Dark tapering frames, solid brass foot rings and
  // a precisely turned upholstery seam just above the timber seat pan.
  function chair(stool){
    const seat=stool?.655:.447,r=stool?.19:.235,leg=stool?.162:.193
    const inset=stool?.104:.142,foot=stool?.158:.18
    const pad=stool?'silk':'accent'
    const tint=stool?0xd6985e:0xffffff
    shadow(0,.006,0,.95,1.02)
    for(const a of [-1,1])for(const b of [-1,1]){
      const X=a*leg,Z=b*foot
      shadow(X,.008,Z,.16,.16)
      rod('brass',bronze,[X,.006,Z],[X,.055,Z],.015,.015)
      rod('wood',walnut,[X,.05,Z],[a*inset,seat-.059,b*inset],.014,.024)
    }
    if(stool){
      ring('brass',bronze,0,.224,0,.207,.011)
      for(const s of [-1,1]){
        pipe('wood',walnut,[[s*.139,.56,.09],[s*.156,.63,.132],[s*.158,.75,.137]],.013,6)
      }
      back('wood',walnut,.675,.218,.98,.115,.012)
    }else{
      for(const s of [-1,1]){
        pipe('wood',walnut,[[s*.145,.338,.138],[s*.196,.456,.136],[s*.21,.608,.128],[s*.21,.70,.132]],.018,8)
        rod('brass',bronze,[s*.213,.553,.14],[s*.215,.577,.14],.019)
      }
      back('silk',linenWhite,.544,.257,1.245,.226,.042)
      const arc=[]
      for(let j=0;j<=12;j++){
        const v=(j/6-1)*(low?.96:1.12)
        arc.push([sin(v)*.30,.768+.033*cos(v*2),cos(v)*.30-.035])
      }
      pipe('silk',0xe7d4ae,arc,.006)
    }
    turn('wood',walnut,0,seat,0,[[0,-.104],[r-.026,-.091],[r,-.074],[r,-.060],[0,-.058]],segments)
    turn(pad,tint,0,seat,0,[[0,-.065],[r-.018,-.064],[r+.003,-.055],[r+.009,-.034],[r+.005,-.014],[r-.016,.004],[r*.5,.012],[0,.016]],segments)
    ring(pad,tint,0,seat-.045,0,r+.009,.0038)
  }
  for(let j=0;j<4;j++){
    pose(3.095+j*.965,0,-3.77+[.036,-.06,.026,.012][j],[.14,-.04,.065,-.14][j])
    chair(true)
  }

  // A pair of book-matched waterfall slabs flank the recessed tambour.
  pose(4.625,0,-4.59)
  const L=4.55,B=1.12,top=.923
  shadow(0,.004,-.13,6.8,2.25)
  box('wood',0x614733,0,.071,-.113,L-.42,.142,.636)
  box('wood',0xae8566,0,.466,-.119,L-.21,.716,.768,.021)
  box('brass',0x734e2f,0,.85,-.115,L-.155,.046,.779)
  for(let j=0;j<5;j++){
    box('wood',walnut,(j-2)*.854,.475,-.508,.848,.694,.024,.005)
    box('brass',bronze,(j-2)*.854,.797,-.532,.28,.014,.017)
  }
  const fluteCount=low?62:94
  for(let i=0;i<fluteCount;i++){
    const x=(i+.5-fluteCount*.5)*(L-.25)/fluteCount
    box('wood',i%3===0?0xffe4d2:walnut,x,.467,.276,(L-.25)/fluteCount*.84,.715,.032)
  }
  for(const s of [-1,1]){
    const x=s*(L-.07)/2
    box('stone',0xfff5e4,x,.431,0,.071,.863,B,.005)
    shadow(x,.007,0,.59,1.81)
  }
  box('stone',0xfff5e4,0,.893,0,L,.06,B,.006)

  // Counter still life, asymmetric and restrained. Carafe, tinted ice
  // glasses, citrus dish and a cut branch in a squat glazed vase.
  function glass(x,y,z){
    shadow(x,y+.001,z,.16,.16)
    turn('glass',0xffdcad,x,y,z,[[0,0],[.032,0],[.036,.007],[.04,.108],[.038,.111],[.035,.109],[.031,.012],[0,.012]],low?10:16)
    ring('clay',ivory,x,y+.109,z,.039,.001,low?10:16)
    turn('glass',0xf38b17,x,y,z,[[.031,.012],[.033,.058],[0,.058]],low?10:16)
    if(!low){
      for(let j=0;j<12;j++){
        const a=j*PI/6
        rod('glass',0xe0eae4,[x+.036*sin(a),y+.008,z+.036*cos(a)],[x+.038*sin(a),y+.074,z+.038*cos(a)],.0018,.0012,4)
      }
      ring('glass',0xeefdfa,x,y+.009,z,.035,.003,16)
    }
  }
  shadow(-1.49,top+.001,.039,.88,.70)
  turn('wood',walnut,-1.49,top,.039,[[0,0],[.22,0],[.255,.014],[.26,.032],[.25,.035],[.24,.015],[0,.015]])
  turn('glass',0xa5dbce,-1.54,top+.015,-.018,[[0,0],[.073,.003],[.081,.03],[.078,.166],[.051,.213],[.035,.226],[.032,.315],[.036,.32],[.028,.32],[.029,.23]],segments)
  turn('glass',0x89bbb0,-1.54,top+.015,-.018,[[.074,.032],[.073,.146],[0,.146]],segments)
  ring('glass',0xc9e9db,-1.54,top+.043,-.018,.078,.005)
  turn('wood',walnut,-1.54,top+.33,-.018,[[0,0],[.032,0],[.041,.011],[.04,.043],[0,.047]],14)
  glass(-1.39,top+.015,.074);glass(-1.51,top+.015,.172)
  shadow(.92,top+.001,.045,.74,.71)
  turn('clay',0x617150,.92,top,.045,[[0,.001],[.076,.001],[.078,.039],[.161,.075],[.214,.122],[.211,.129],[.199,.126],[.16,.089],[.093,.059],[0,.054]],segments)
  for(let i=0;i<9;i++){
    const r=i<6?.113:.052
    fruit(.92+r*sin(i*1.05),top+(i<6?.124:.188),.045+r*cos(i*1.05),i)
  }

  // A spun brass cap and a chalk-white opal lens under a bronze saucer.
  // Cable lengths follow the lifted east wing of the butterfly roof.
  for(const x of [3.38,4.65,5.92]){
    const high=3.08+(x-.65)*.196+.02
    pose(x,0,-4.57)
    rod('brass',edge,[0,2.13,0],[0,high,0],.0065)
    rod('brass',edge,[0,high-.061,0],[0,high,0],.062,.062,14)
    turn('brass',bronze,0,0,0,[[.032,1.996],[.039,2.01],[.031,2.062],[.023,2.15],[.019,2.167],[0,2.168]])
    turn('opal',0xfff7de,0,0,0,[[0,1.783],[.054,1.789],[.121,1.821],[.163,1.872],[.177,1.925],[.168,1.977],[.12,2.017],[.034,2.025]],low?16:28)
    turn('brass',0x54533b,0,0,0,[[.029,2.025],[.26,1.951],[.292,1.925],[.294,1.932],[.273,1.965],[.206,1.998],[.093,2.046],[.027,2.05]],low?20:32)
    ring('brass',bronze,0,1.931,0,.293,.005,low?20:32)
    // Vented collar and stepped spun-metal canopy.
    turn('brass',edge,0,0,0,[[.034,2.058],[.12,2.033],[.13,2.041],[.04,2.085],[.028,2.085]],low?16:28)
    ring('brass',bronze,0,2.041,0,.129,.003,low?16:28)
    for(let n=0;n<4;n++)ring('brass',bronze,0,2.094+.011*n,0,.03,.003,low?12:18)
  }

  // A single cast tulip pedestal carries a round walnut top. The near
  // chairs are deliberately drawn back by different distances.
  const dx=5.32,dz=-1.738
  for(let j=0;j<4;j++){
    const a=.636+j*PI*.5,r=[.912,.852,.895,.882][j]
    pose(dx+sin(a)*r,0,dz+cos(a)*r,a+[.095,-.028,.065,-.096][j])
    chair(false)
  }
  pose(dx,0,dz)
  shadow(0,.004,0,2.14,2.24);shadow(0,.005,0,1.25,1.25)
  turn('clay',ivory,0,0,0,[[0,.012],[.354,.012],[.388,.021],[.396,.035],[.38,.045],[.26,.065],[.152,.097],[.101,.148],[.074,.23],[.056,.343],[.054,.42],[.064,.561],[.106,.633],[.176,.684],[.345,.705],[0,.717]],low?20:38)
  ring('brass',bronze,0,.022,0,.388,.006)
  const y=.749
  turn('wood',walnut,0,y,0,[[0,-.054],[.624,-.054],[.704,-.022],[.712,-.011],[.707,-.003],[.693,0],[0,0]],low?36:56)
  ring('brass',bronze,0,y-.016,0,.706,.003,low?36:56)
  for(let j=0;j<4;j++){
    const a=.636+j*PI*.5
    pose(dx,y,dz,a)
    shadow(0,.002,.467,.55,.51)
    turn('clay',ivory,0,0,.467,[[0,.004],[.08,.004],[.092,.006],[.133,.019],[.145,.023],[.148,.026],[.146,.029],[.131,.026],[.094,.016],[.086,.014],[0,.014]],low?32:48)
    ring('clay',0x746a55,0,.028,.467,.14,.0013,low?32:48)
    // Overlapping folded linen with a rolled hem and a sprig above the band.
    const linenTone=0xb89085
    box('silk',linenTone,0,.028,.469,.086,.011,.175,.005)
    box('silk',0xc8a59b,-.007,.036,.474,.072,.008,.169,.004)
    rod('silk',0xe4c6b2,[-.042,.04,.545],[.028,.04,.545],.0014)
    rod('rind',0x526436,[.004,.045,.466],[.036,.049,.382],.0014)
    for(let k=0;k<6;k++){
      const blade=new T.SphereGeometry(1,7,5)
      blade.scale(.005,.0016,.014);blade.rotateY(k%2?.53:-.85)
      part('rind',k%2?0x556839:0x869059,blade,.013+k*.0037+(k%2?-.006:.009),.048+k*.0005,.438-k*.011)
    }
    glass(.181,.001,.337)
    for(const s of [-1,1]){
      const x=s*.17
      rod('brass',bronze,[x,.008,.436],[x,.008,.58],.004,.007,6)
      if(s<0){
        box('brass',bronze,x,.009,.422,.023,.004,.032)
        for(let k=0;k<4;k++)box('brass',bronze,x+k*.007-.0105,.009,.386,.003,.003,.041)
      }else box('brass',bronze,x-.004,.009,.392,.016,.004,.094)
    }
    box('brass',bronze,0,.046,.459,.094,.005,.018)
    ring('clay',0xd7cdb8,0,.01,.467,.082,.003,low?14:18)
  }
  pose(dx,y,dz)
  shadow(0,.002,0,.48,.41)
  turn('clay',0xddd5bf,0,0,0,[[0,.002],[.069,.002],[.083,.052],[.088,.136],[.076,.18],[.033,.214],[.026,.262],[.029,.284],[.023,.284],[.018,.234]],low?36:52)
  for(let i=0;i<5;i++){
    const a=i*2.4,x=cos(a)*(.09+i*.024),z=sin(a)*(.09+i*.024),h=.39+i*.046
    pipe('rind',0x586638,[[0,.19,0],[.003,.281,.002],[x*.56,h-.062,z*.48],[x,h,z]],.003,6,4)
    const core=new T.SphereGeometry(.008,9,6)
    part('rind',0xfab543,core,x,h+.005,z)
    for(let j=0;j<3;j++){
      const leaf=new T.SphereGeometry(1,low?9:13,low?6:8)
      leaf.scale(.019,.007,.065)
      leaf.translate(0,0,.058)
      leaf.rotateX(-.35-j*.28);leaf.rotateY(a+j*2.75)
      part('rind',j===0?0x415a35:0x69824b,leaf,x*.24,.302+j*.017,z*.24)
    }
    for(let j=0;j<5;j++){
      const petal=new T.SphereGeometry(1,low?9:13,low?6:8)
      petal.scale(.014,.003,.026)
      petal.translate(0,0,.024)
      petal.rotateX(-.23-.08*i);petal.rotateY(j*1.257+i)
      part('rind',[0xe6b9ae,0xf2e4d0,0xac5661][i%3],petal,x,h,z)
    }
  }
  for(const [kind,items] of bins){
    const g=mergeGeometries(items)
    for(const item of items)item.dispose()
    const mesh=new T.Mesh(g,mats[kind])
    mesh.name='Dining · '+kind
    mesh.castShadow=!['glass','opal','shadow'].includes(kind)
    mesh.receiveShadow=kind!=='shadow'
    if(kind==='shadow')mesh.renderOrder=1
    if(kind==='glass')mesh.renderOrder=2
    group.add(mesh)
  }
  bins.clear()
  return {
    update(t,evening){
      mats.opal.emissiveIntensity=.37+evening*1.85
      incandescent.value=.12+evening*1.24
    },
    dispose(){soft.dispose()}
  }
}
