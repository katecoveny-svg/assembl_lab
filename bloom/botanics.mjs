// Garden Bloom. All whorls, ligules, anthers and foliage have real depth.
// Distances within a specimen are fractions of its mature height.
import * as T from '../lab/v3/r187/three.mjs'
const {sin,cos,PI}=Math, TAU=PI*2, gold=PI*(3-Math.sqrt(5))
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), up=V(0,1,0)
const C=hex=>new T.Color(hex)
const radial=(a,h,r)=>V(cos(a)*r,h,sin(a)*r)
const point=(o,d,l)=>o.clone().addScaledVector(d,l)
function random(seed){
  let n=seed|0
  return (a=0,b=1)=>{
    n=(Math.imul(n,1664525)+1013904223)|0
    return a+(b-a)*(n>>>0)/4294967296
  }
}
function axes(n) {
  const i=V().crossVectors(Math.abs(n.y)>.84?V(0,0,-1):up,n).normalize()
  return [i,V().crossVectors(n,i)]
}
function ray(pair,a){return pair[0].clone().multiplyScalar(cos(a)).addScaledVector(pair[1],sin(a))}
const green=C(0x516537),stem=C(0x788444), sage=C(0x859972), jade=C(0x457354), brown=C(0x61362b)
const goldTip=C(0xffce48), ochre=C(0xc58419), maroon=C(0x48192a)
const ivory=C(0xfff9e9), white=C(0xfffdf6), salmon=C(0xeb685e)

function specimen(kind,variant,compact,distant,bed) {
  const r=random(3754+variant*9973),pos=[],col=[],vein=[],ix=[]
  const lod=(wide,small)=>compact?small:wide
  function vert(p,c,k=1,x=0,t=0,skin=0){
    pos.push(p.x,p.y,p.z);col.push(c.r*k,c.g*k,c.b*k);vein.push(x,t,skin)
    return pos.length/3-1
  }
  function grid(m,n,make,loop=false){
    const start=pos.length/3,stride=loop?n:n+1
    for(let j=0;j<=m;j++){
      for(let i=0;i<stride;i++)make(i/n,j/m,i,j)
      if(!j)continue
      for(let i=0;i<n;i++){
        const a=start+(j-1)*stride+i,b=a+1-(loop&&i===n-1?n:0)
        ix.push(a,b,a+stride,b,b+stride,a+stride)
      }
    }
  }
  function stemLine(a,b,ra,rb,color,m=1,n=4,curve=V()){
    const d=b.clone().sub(a),pair=axes(d.clone().normalize())
    if(distant){m=Math.max(1,Math.ceil(m*.6));n=3}
    const path=t=>point(point(a,d,t),curve,4*t*(1-t))
    grid(m,n,(u,t)=>vert(point(path(t),ray(pair,u*TAU),ra+(rb-ra)*t),color,.52+.48*t),true)
    return path
  }
  function bead(o,n,h,radius,color,m=3,sides=6){
    const pair=axes(n)
    if(distant){m=2;sides=Math.min(sides,6)}
    grid(m,sides,(u,t)=>{
      const v=(t-.5)*PI
      vert(point(point(o,n,h*sin(v)),ray(pair,u*TAU),radius*Math.max(.03,cos(v))),color,.47+.56*t)
    },true)
  }
  function pointBud(o,n,rad,ht,color){
    const basis=axes(n),tip=vert(point(o,n,ht),color,1.13)
    for(let i=0;i<4;i++)vert(point(o,ray(basis,i*PI*.5),rad),color,.55)
    for(let i=0;i<4;i++)ix.push(tip,tip+i+1,tip+(i+1)%4+1)
  }
  function leaf(base,a,len,width,lift,fall,tint,steps=4,splits=2,shape='sword'){
    const curl=r(-.17,.17),tilt=r(-.37,.37)
    const broad=shape==='heart'
    const pigment=broad?tint.clone().lerp(C(0x93ae48),.12+.11*sin(a*4)):tint
    if(distant){steps=broad?4:Math.max(2,Math.ceil(.6*steps));splits=broad?2:1}
    grid(steps,splits,(u,v)=>{
      // Extra samples at the rounded shoulders of a Chatham leaf. Arch
      // either side of the petiole backwards to form the basal notch.
      const t=broad?.5-.5*cos(PI*v):v,s=2*u-1
      const wa=Math.pow(Math.max(0,sin(PI*t)),broad?.47:shape==='spoon'?.55:.75)
      const w=width*(.012+wa*(broad?1.26-.61*t:shape==='spoon'?.55+.59*t:1))
      const angle=a+curl*t*t
      const back=broad?.48*w*s*s*(1-t)**3:0
      const center=radial(angle,len*t*(lift-t*fall)-back*.48,len*t*(.57+.41*t)-back)
      const edge=broad?.065*sin(17*t+a+2*s)+.037*cos(31*t-2*s):0
      center.add(base).add(radial(angle+PI/2,w*(s*tilt+s*s*(.22+edge)-.1*Math.abs(s)),s*w*(1+edge*.36)))
      vert(center,pigment,(.35+t*.76)*(1-.12*s+.11*s*s),s,t,broad?-2:-1)
    })
  }
  // A tapered, cupped strip. Longitudinal rows describe the
  // keel and the independently curling edges. Local coordinates drive striae.
  function rayPetal(o,n,pair,a,R,w,angle,droop,colour,m=4,cols=2,ruffle=0) {
    const d=ray(pair,a),side=ray(pair,a+PI*.5)
    const bend=r(-.21,.21),twist=r(-.27,.27),tone=r(.83,1.04),phase=r(0,TAU)
    const ligule=kind==='daisy'&&colour!==green
    const tissue=colour===green?-1:ruffle?2:ligule?3:kind==='chatham'?4:5
    // Preserve the whorl and random sequence. Simplify each tiny
    // face separately so a distant plant still has a complete silhouette.
    if(distant){m=ruffle?4:2;cols=ruffle?7:1}
    const sample=(s,t)=>{
      const ss=s*s
      const profile=.075+.925*Math.pow(Math.max(.001,sin(t*(ruffle?2.04:ligule?2.47:2.39))),.62)
      // Pleats start at the claw and fan out to an asymmetric, torn rim.
      const ridge=ruffle?sin(s*11.3+phase+t*1.31)+.46*sin(17.4*s-t*1.8):0
      const roll=ruffle*(.038*ridge+.078*sin(3.6*s+phase))*t*t
      const end=ruffle?.28*ss+.048*ss*ss:ligule?.031*ss+.064*ss*ss+.009*cos(6.28*s):.23*ss
      const x=t*R*(1.-end*t*t+.52*roll+.024*ridge*t**4)
      const curl=ligule?.19*sin(phase+4.3*t)*ss*t*t:0
      const y=R*t*(angle+droop*t+roll)+w*profile*((ruffle?.16:.29)*ss+twist*s+curl)
      const z=w*(s*profile*(bed&&ligule?1.-.31*t**8:1.)+bend*t*t)
      const p=point(point(point(o,d,x),side,z),n,y)
      return vert(p,colour,tone*(.38+.60*Math.sqrt(t)+.12*ss),s,t,tissue)
    }
    if(distant&&bed&&ligule){
      // Collapse the hidden claw to a point. Spend the freed vertices
      // rounding the shoulder and end of each ray even at field scale.
      const p=sample(0,.065)
      for(const t of [.37,.72,.945]){sample(-1,t);sample(1,t)}
      sample(0,1)
      ix.push(p,p+2,p+1,p+1,p+2,p+3,p+2,p+4,p+3,p+3,p+4,p+5,p+4,p+6,p+5,p+5,p+6,p+7)
    }else grid(m,cols,(u,t)=>sample(u*2-1,t))
  }
  // Fused lobes share a throat and a continuous, scalloped outer edge.
  // A ring near the centre of larger cups turns the petal faces outward.
  function floret(o,n,R,tint,lobes,phase){
    const blue=lobes===5,frame=axes(n),rim=blue?(distant?4:compact?5:7):(compact?3:4)
    const count=lobes*rim,skin=blue?4:5,deep=blue&&!distant
    const p=vert(o,tint,.53,0,0,skin)
    for(let i=0;i<count;i++){
      const f=(i%rim)/rim,a=TAU*i/count+phase
      const span=sin(PI*f)**.57
      const radius=(blue?.62:.45)+(blue?.38:.55)*span+.057*sin(3*a+phase)
      const axis=ray(frame,a)
      const lift=(blue?.36:.47)+.106*cos(2*a-phase)-.14*span
      const edge=point(point(o,axis,R*radius),n,R*lift)
      vert(edge,tint,1.02+.18*span+.09*sin(a),sin(TAU*f),1,skin)
    }
    const inner=p+count+1
    for(let k=0;k<lobes;k++){
      let hub=p
      const start=p+1+k*rim
      if(deep){
        // One node per lobe, with a short bridge to the next inner node.
        const axis=ray(frame,TAU*(k+.5)/lobes+phase)
        hub=vert(point(point(o,axis,R*.35),n,R*.19),tint,.76,0,.37,skin)
        const last=inner+(k+lobes-1)%lobes
        ix.push(p,last,hub,hub,last,start)
      }
      for(let j=0;j<rim;j++)ix.push(hub,start+j,start+j+1===inner?p+1:start+j+1)
    }
  }
  function cup(o,n,R,sepals){
    bead(point(o,n,-.052*R),n,.14*R,.34*R,green,2,8)
    const frame=axes(n)
    for(let i=0;i<sepals;i++)rayPetal(point(o,n,-.15*R),n,frame,i*TAU/sepals,R*.46,R*.12,.46,-.31,green,2,1)
  }
  function daisy(o,n,R,side=false) {
    const frame=axes(n),N=side?lod(15,11):lod(16,14)
    cup(o,n,R,side?4:bed&&distant?5:9)
    for(let row=0;row<(side?1:2);row++){
      const tint=variant===1?C(row?0xfff6ee:0xfedfd8):row?white:ivory
      for(let j=0;j<N;j++){
        const a=(j+row*.48)*TAU/N+r(-.056,.056),open=row?.8:1
        rayPetal(o,n,frame,a,R*r(.88,1.07)*open,R*(side?.175:.146),r(.17,.36)+row*.13,r(-.49,-.17),tint,side?lod(3,2):4,side?2:lod(4,2))
      }
    }
    const centre=point(o,n,.068*R),count=side?lod(23,12):lod(75,39)
    bead(centre,n,.152*R,.322*R,ochre,3,side?7:12)
    for(let j=0;j<count;j++){
      const d=Math.sqrt(j/count),dir=ray(frame,j*gold)
      const base=point(point(centre,dir,R*.306*d),n,R*.135*Math.sqrt(1-d*d))
      const normal=point(n,dir,.94*d*d).normalize()
      const tint=j<count*.19?ochre:j%4?goldTip:C(0xffb21b)
      const height=R*r(.04,.082)
      if(!distant||j%4===0)pointBud(base,normal,R*(side?.064:.044),height,tint)
    }
  }
  function poppy(o,n,R) {
    // Two offset, overlapping pairs. The inner pair holds its cup
    // as the outer pair unfurls. Keep the maroon centre in the shade.
    const frame=axes(n),petal=[salmon,C(0xd83e4b),C(0xffb6a1)][variant]
    const lift=[.62,.81,.49][variant],phase=r(0,TAU)
    cup(o,n,R,3)
    for(let i=0;i<4;i++){
      const inner=i>=2
      const a=phase+(i%2)*PI+(inner?PI/2:0)+r(-.13,.13)
      const tint=petal.clone().lerp(ivory,r(.006,.062))
      rayPetal(point(o,n,inner?.036*R:0),n,frame,a,R*r(.92,1.03),R*r(.87,1.03),
        lift+r(-.11,.11)+(inner?.17:0),r(-.55,-.27),tint,lod(7,5),lod(20,13),1)
    }
    const crown=point(o,n,R*.115)
    bead(crown,n,R*.156,R*.23,maroon,3,10)
    const N=lod(38,14)
    for(let i=0;i<N;i++){
      const d=ray(frame,i*gold),end=point(point(o,d,R*r(.18,.34)),n,R*r(.23,.39))
      stemLine(point(crown,d,R*.105),end,R*.012,R*.008,maroon,1,3)
      pointBud(end,d,R*.027,R*.053,i%5?C(0x402330):goldTip)
    }
    const bulb=point(o,n,R*.265)
    bead(bulb,n,.145*R,.125*R,C(0x929748),4,9)
    for(let i=0;i<8;i++){
      const top=point(bulb,n,.147*R)
      pointBud(top,ray(frame,i*PI/4),R*.017,R*.108,C(0x62462c))
    }
  }
  function single(){
    const pap=kind==='poppy'
    const a=r(0,TAU),top=radial(a,r(.81,.99),r(.062,.187))
    const face=radial(a+r(-.52,.6),1,r(.26,1.16)).normalize()
    const stalk=stemLine(V(),top,.006,.0034,stem,lod(10,7),lod(6,4),radial(a+1.37,0,r(.021,.113)))
    if(pap) {
      poppy(top,face,[.143,.126,.158][variant])
      const end=radial(a+PI*.67,.61,.18)
      stemLine(stalk(.22),end,.004,.0026,green,6,4,radial(a+.34,.171,.067))
      const axis=radial(a+1,-1,.65).normalize()
      bead(point(end,axis,.035),axis,.046,.031,sage,lod(5,3),7)
      for(let j=0;j<5;j++){
        const b=j*gold,L=r(.1,.21),base=stalk(.04+.107*j),direction=radial(b,.74,1)
        const rib=stemLine(base,point(base,direction,L),.004,.001,green,2,3)
        for(let i=1;i<=4;i++){
          for(let v of [-1,1])leaf(rib(i*.19),b+v*r(.66,1.3),L*(.6-i*.065),.014,.82,.38,green,lod(3,2))
        }
      }
    }else {
      daisy(top,face,[.139,.146,.163][variant])
      if(variant!==1){
        const q=a+2.18,off=radial(q,r(.58,.73),.21)
        stemLine(V(),off,.006,.0037,stem,6,4,radial(q+1,0,.047))
        daisy(off,radial(q,1,.54).normalize(),.097,true)
      }
      for(let i=0;i<lod(16,11);i++){
        const L=r(.165,.34)
        leaf(V(),i*gold,L,r(.021,.036),r(1.05,1.81),.87,i%2?sage:jade,lod(6,4),2,'spoon')
      }
    }
  }

  function chatham(){
    // Kopakopa. Fleshy cordate leaves, branching cymes, blue five-lobed cups.
    for(let j=0;j<lod(10,8);j++){
      const a=gold*j,rise=r(.1,.3),foot=radial(a,rise,.184)
      stemLine(V(),foot,.018,.011,jade,2,4)
      leaf(foot,a,r(.19,.31),r(.128,.16),1.63,r(.81,1.47),jade,lod(8,6),lod(6,4),'heart')
    }
    const p=[C(0x74aeeb),C(0x647cd1),C(0xa2c7ed),C(0x979fdf)]
    const N=lod(19,13)
    for(let j=0;j<2;j++){
      const top=radial(j*PI+r(-.33,.33),r(.69,.86)-j*.2,r(.094,.169)+j*.08)
      stemLine(V(),top,.018,.009,jade,4,5,radial(2.52,0,.049))
      const count=j?Math.floor(N*.57):N
      for(let i=0;i<count;i++){
        const v=Math.sqrt(i/count)
        const n=radial(i*gold+r(-.18,.18),1.16-v,1.08*v).normalize()
        const origin=point(top,n,r(.117,.176)*(j?.79:1)),R=r(.043,.061)
        stemLine(top,origin,.004,.0023,green,1,3)
        const color=p[(i+variant)%4]
        floret(origin,n,R,color,5,i*gold+j)
        if(!distant)pointBud(point(origin,n,.13*R),n,.197*R,.16*R,C(0xffeaab))
      }
    }
  }

  function spire(){
    const pea=kind==='lupin', spikes=pea?1:3
    const lilac=pea?(variant?C(0xe6c6c8):C(0xb6a5d9)):C(0xd8cce8)
    const violet=pea?(variant?C(0x954864):C(0x493b81)):C(0x735688)
    for(let j=0;j<spikes;j++){
      const theta=j*gold+r(.35,.84),top=radial(theta,r(.84,1.04)-j*.11,r(.033,.117)+j*.086)
      const stalk=stemLine(V(),top,.009,.0028,green,7,4,radial(theta+1,.018,.047))
      const count=pea?lod(49,28):lod(16,11)
      for(let i=0;i<count;i++){
        const t=(i+r(0,.43))/count, a=i*gold+j+r(-.23,.23)
        const pos=stalk(1-(1-t)*(pea?.48:.39)),length=(pea?.069:.056)*(1-.77*t**2)*r(.83,1.11)
        const n=radial(a,.27+.83*t,1).normalize(),q=axes(n)
        const throat=point(pos,n,length*.53)
        const tone=violet.clone().lerp(lilac,r(.14,.66)+.31*t)
        pointBud(pos,n,length*.307,length,tone)
        if(pea){
          rayPetal(throat,n,q,1.57,length*.74,length*.57,.74,-.50,tone,2,lod(3,2))
          for(let d of [-1,1])rayPetal(throat,n,q,1.57+d*2.08,length*.54,length*.38,.89,-.19,lilac,2,2)
          pointBud(point(throat,n,.42*length),n,length*.091,length*.11,i%4?ivory:goldTip)
        }else{
          for(let l=0;l<4;l++)rayPetal(throat,n,q,l*PI/2,length*.44,length*.31,.6,-.21,lilac,2,lod(2,1))
          if(i%2===0)pointBud(point(pos,n,length*.89),n,length*.064,length*.29,ivory)
        }
      }
      for(let i=0;i<5;i++){
        const a=i*gold+j,root=stalk(.058+i*.092)
        if(pea){
          const end=radial(a,.174+i*.091,.161)
          stemLine(root,end,.005,.0028,green,1,3)
          for(let v=0;v<7;v++)leaf(end,v*TAU/7+a,.178,.025,r(.23,.81),.32,jade,lod(4,2))
        }else for(let v of [0,PI])leaf(root,v+a,.145,.043,.93,.52,jade,lod(3,2))
      }
    }
  }
  function korari(){
    for(let i=0;i<lod(22,14);i++){
      const len=r(.154,.436),a=r(-.17,.17)+(i%2)*PI+variant*1.64
      const base=radial(a+1.56,.001,r(-.063,.063))
      leaf(base,a,len,.029,r(1.71,2.45),.98,i%3?green:C(0x717936),lod(7,5))
    }
    const apex=radial(1.09,.926,.074),stalk=stemLine(V(),apex,.014,.006,brown,8,5)
    const carmine=C(0xb51f28),vermilion=C(0xeb4224)
    for(let j=0;j<6;j++) {
      const a=gold*j,b=stalk(.53+j*.079)
      const branch=stemLine(b,point(b,radial(a,.34,1),.16-j*.013),.008,.004,brown,3,4,radial(a,-.016,.008))
      const count=lod(7,4)
      for(let i=0;i<count;i++){
        const base=branch(.25+.73*i/count),n=radial(a+(i%2?1:-1)*.65,1,r(.32,1.1)).normalize()
        const tip=point(base,n,r(.039,.067))
        stemLine(base,tip,.009,.006,i%3?carmine:vermilion,2,4)
        for(let k=0;k<lod(2,1);k++){
          const end=point(point(tip,n,.023),radial(a+k*PI,0,1),.008)
          stemLine(tip,end,.0015,.0008,vermilion,1,3)
          pointBud(end,n,.0024,.008,goldTip)
        }
      }
    }
  }
  if(bed?.[kind])bed[kind]({r,variant,compact,distant,grid,vert,pointBud,stemLine,rayPetal,axes,floret})
  else if(kind==='chatham')chatham()
  else if(kind==='flax')korari()
  else if(kind==='hebe'||kind==='lupin')spire()
  else single()
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  g.setAttribute('botanic',new T.Float32BufferAttribute(vein,3))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}

// Apply the same rooted bend and growth to the visible and depth passes.
function motion(shader,wind){
  shader.uniforms.breezeTime=wind
  shader.vertexShader='uniform float breezeTime;\nattribute float germination;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 root=instanceMatrix[3].xyz;
    float u=clamp((breezeTime-germination)*1.64,0.,1.);
    float phase=breezeTime*1.77+root.x*1.1-root.z*.34;
    float gust=sin(phase)+.39*sin(2.7*phase+root.z*2.9);
    float angle=position.y*.053*gust;
    // Inverse rotation of the wind field keeps neighbouring flowers in phase.
    vec3 windDir=normalize(vec3(.94,.0,.34)*mat3(instanceMatrix));
    transformed+=windDir*position.y*angle;
    transformed.y*=1.-.5*angle*angle;
    transformed*=max(.0001,1.-pow(1.-u,3.)+.071*sin(u*3.1415926));
  `)
}
function surface(wind){
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.69})
  material.onBeforeCompile=s=>{
    motion(s,wind)
    s.vertexShader='attribute vec3 botanic;\nvarying vec3 vTissue;\n'+s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nvTissue=botanic;')
    // Use Three's shadowed directional irradiance for thin petal transmission.
    const lights=T.ShaderChunk.lights_fragment_begin.replace(
      /RE_Direct\( directLight,[^;]+;/g,
      `$&
       reflectedLight.directDiffuse+=diffuseColor.rgb*directLight.color*RECIPROCAL_PI*
         max(0.,-dot(geometryNormal,directLight.direction))*tissueLight*tissueTint;
      `)
    s.fragmentShader='varying vec3 vTissue;\n'+s.fragmentShader
      .replace('#include <lights_fragment_begin>',lights)
      .replace('#include <color_fragment>',`
      #include <color_fragment>
      float across=abs(vTissue.x), along=vTissue.y;
      float skin=step(.5,abs(vTissue.z)), petal=step(.5,vTissue.z);
      float widthPx=fwidth(vTissue.x), lengthPx=fwidth(vTissue.y);
      float closeup=1.-smoothstep(.08,.55,widthPx);
      float tissueLight=skin*mix(.32,.52,petal)*(.64+.41*along);
      vec3 tissueTint=mix(vec3(1.22,1.09,.52),vec3(1.08,.98,.94),petal);
      if(vTissue.z<-.5){
        float margin=smoothstep(.84,1.,across);
        float rib=1.-smoothstep(.008,.043+.29*widthPx,across);
        float p=along*7.1-across*(1.66-.73*across)+.11*vTissue.x;
        float branch=(1.-smoothstep(.01,.1,abs(fract(p+.5)-.5)))*(1.-smoothstep(.025,.085,lengthPx));
        float vein=rib*(1.-.56*along)+.43*branch*(1.-across)*step(1.5,-vTissue.z);
        float swell=.084*cos(6.283*p)*sin(3.14*across)*(1.-smoothstep(.03,.12,lengthPx));
        diffuseColor.rgb*=1.+vec3(.82,.52,.19)*closeup*(vein+.28*margin)+swell*closeup;
        tissueLight*=1.-.42*vein*closeup;
      }else if(vTissue.z>.5){
        float tip=smoothstep(.61,1.,along);
        float edge=smoothstep(.82,1.,max(along,across));
        float stripe=vTissue.x*(25.+10.*along)+.8*sin(8.*along);
        float lines=cos(stripe)+.48*sin(stripe*1.84+.72);
        float fade=1.-smoothstep(.04,.125,widthPx+.25*lengthPx);
        diffuseColor.rgb*=.89+.15*tip+.19*edge+.074*lines*fade;
        tissueLight*=.79+.42*tip;
        if(vTissue.z<2.5){
          // Dark papery basal blotch fading out into coral, then gold.
          float flare=smoothstep(.22,.49,along+.13*across+.03*lines*fade);
          diffuseColor.rgb*=mix(vec3(.11,.045,.34),vec3(1.,.97,1.),flare);
          // A pale, translucent petal margin. Fade the finer fluting
          // to the base colour when it becomes smaller than a pixel.
          float flute=sin(2.5*stripe-.63*along)*fade;
          diffuseColor.rgb+=vec3(.065,.066,.054)*tip*(1.+.35*flute);
          tissueLight*=.88+.27*tip+.14*flute;
          tissueLight*=flare;
        }else if(vTissue.z<3.5){
          diffuseColor.rgb*=mix(vec3(.92,.59,.40),vec3(1.),smoothstep(.18,.64,along));
        }else if(vTissue.z<4.5){
          float eye=smoothstep(.15,.35,along+.04*across);
          diffuseColor.rgb=mix(vec3(1.,.95,.78),diffuseColor.rgb,eye);
        }else{
          diffuseColor.rgb*=mix(vec3(.54,.45,.72),vec3(1.09,1.,1.04),smoothstep(.19,.93,along));
        }
      }
    `)
  }
  return material
}

// Templates contain only CPU attributes. Per-bed instanced attributes,
// materials and shadow data are owned by the caller's scene.
const templates=new Map()
export function botanics(group,plants,wind,compact=false,distant=false,bed=null) {
  const batches=new Map()
  for(const p of plants){
    if(!(p.h>0))continue
    const n=p.kind==='daisy'||p.kind==='poppy'?3:2
    const variant=Math.abs(p.seed|0)%n,key=p.kind+variant+(distant?'d':compact?'s':'l')+(bed?'-bed':'')
    if(!batches.has(key)){
      if(!templates.has(key))templates.set(key,specimen(p.kind,variant,compact,distant,bed))
      batches.set(key,[])
    }
    batches.get(key).push(p)
  }
  const material=surface(wind)
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  depth.onBeforeCompile=s=>motion(s,wind)
  const helper=new T.Object3D()
  for(const [key,list] of batches){
    const g=templates.get(key).clone()
    const births=new T.InstancedBufferAttribute(new Float32Array(list.length),1)
    g.setAttribute('germination',births)
    const mesh=new T.InstancedMesh(g,material,list.length)
    list.forEach((p,i)=>{
      const rnd=random(Math.imul(p.seed|0,2790179))
      helper.position.set(p.x,p.y,p.z)
      // Independent growth proportions without adding geometry batches.
      const spread=rnd(.79,1.12)
      helper.scale.set(p.h*spread,p.h*rnd(.91,1.08),p.h*spread*rnd(.88,1.14))
      helper.rotation.set(rnd(-.154,.154),rnd(0,TAU),rnd(-.148,.148))
      helper.updateMatrix()
      mesh.setMatrixAt(i,helper.matrix)
      mesh.setColorAt(i,new T.Color(rnd(.85,1.06),rnd(.84,1.03),rnd(.81,1.04)))
      births.setX(i,Number.isFinite(p.born)?p.born:-10)
    })
    mesh.name='Bloom • '+key
    mesh.customDepthMaterial=depth
    mesh.castShadow=true
    mesh.receiveShadow=true
    group.add(mesh)
  }
  return {dispose(){
    for(const mesh of group.children.slice()){
      if(mesh.material!==material)continue
      group.remove(mesh)
      mesh.geometry.dispose()
      mesh.dispose()
    }
    depth.dispose()
    material.dispose()
  }}
}
