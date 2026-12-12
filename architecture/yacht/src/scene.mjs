import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {cacheMirror,reflectionProgram} from '../../../shared/garden/surface.mjs'
import {shell,section,station,strip,wing} from './model.mjs'

export const views=['Exterior','Bow','Stern','Above','Saloon','Helm']
const colours={'Kauri bronze':0x967255,'Deep jade':0x095351,'Pacific pearl':0xd7e3e5,Titanium:0x78868d,Midnight:0x132434,Champagne:0xf6c587,Porcelain:0xf8f6ef,'Harbour blue':0x1c415b,Graphite:0x394451,'Sea mist':0x90b7b3,Ink:0x142336,Silver:0xbec6cc,Copper:0xad6233}
const vec=p=>new T.Vector3(...p)

function sea(camera,root,wind,light){
  const size=camera.aspect<1?512:1024
  const sea=new Reflector(new T.PlaneGeometry(500,500),{textureWidth:size,textureHeight:size,multisample:0,clipBias:.002})
  sea.rotation.x=-Math.PI/2
  const m=sea.material
  m.uniforms.clock={value:0}
  m.uniforms.wind={value:{Calm:.32,Breeze:1,Chop:1.65}[wind]}
  m.uniforms.light={value:light==='Blue hour'?.16:light==='Sunset'?.62:1}
  reflectionProgram(m,`
    uniform float light;
    uniform float clock,wind;
    vec2 waterSlope(vec2 p){
      vec2 s=vec2(0.);
      float phase=clock*.83;
      mat2 turn=mat2(.8,.6,-.6,.8);
      vec2 d=vec2(.66,.75);
      float a=.038;
      for(int i=0;i<9;i++){
        float w=dot(p,d)+phase+sin(dot(p,d.yx)*.63-phase*.42)*.8;
        s+=d*cos(w)*a;
        p=p*1.58+s*1.4;
        d=turn*d;
        phase=phase*1.19+4.;
        a*=.91;
      }
      return s;
    }
  void main(){
    vec3 eye=normalize(cameraPosition-world);
    float dist=length(cameraPosition-world);
    vec2 waves=wind*(waterSlope(world.xz*1.9)+waterSlope(world.zx*3.5+77.)*.7);
    waves*=1.-.84*smoothstep(22.,70.,dist);
    vec3 normal=normalize(vec3(waves.x,1.,waves.y));
    vec2 uv=vUv.xy/vUv.w;
    vec3 reflectCol=texture2D(tDiffuse,uv+waves*vec2(.068,.135)).rgb;
    float f=.10+.86*pow(clamp(1.-dot(eye,normal),0.,1.),4.);
    vec3 colour=mix(vec3(.001,.019,.044),vec3(.003,.225,.217),smoothstep(-.15,.45,eye.y+waves.x));
    vec3 R=reflect(-eye,normal);
    float glint=pow(max(0.,dot(R,normalize(vec3(-.38,.43,-.82)))),430.);
    float adjacent=1.-smoothstep(0.,1.36,length(max(abs(world.xz)-vec2(8.2,2.1),0.)));
    vec3 ocean=mix(colour*light*(1.-.64*adjacent),reflectCol,f)+glint*light*2.;
    ocean+=vec3(.0,.3,.34)*adjacent*(1.-light)*pow(.5+.5*cos(world.x*3.7+waves.x*6.),4.);
    vec4 base=vec4(mix(ocean,mix(vec3(.063,.089,.167),mix(vec3(1.,.57,.33),vec3(.72,.86,.95),smoothstep(.65,1.,light)),smoothstep(.16,.62,light)),smoothstep(37.,76.,dist)),1.);
  `)
  cacheMirror(sea,camera)
  root.add(sea)
  return (time,dirty)=>{
    if(dirty)sea.userData.invalidate()
    m.uniforms.clock.value=time
  }
}

export function createYacht(){
  return function draw(s,{root,scene,camera,add,finish,rod,sun,ambient,sky}){
    const night=s.light==='Blue hour',warm=s.light==='Sunset'
    scene.environmentIntensity=night?.074:warm?.27:.48
    sky.material.customProgramCacheKey=()=>s.light
    sky.material.onBeforeCompile=sh=>{
      sh.fragmentShader=sh.fragmentShader.replace('#include <colorspace_fragment>',`
        gl_FragColor.rgb*= ${night?'vec3(.047,.089,.159)':warm?'vec3(1.,.61,.44)':'vec3(.85,.93,1.)'};
        gl_FragColor.rgb+=${warm?'vec3(.99,.31,.052)':night?'vec3(.13,.055,.089)':'vec3(.03)'}*exp(-abs(n.y)*9.);
        #include <colorspace_fragment>
      `)
    }
    sky.material.needsUpdate=true
    scene.fog.density=.006
    scene.fog.color.set(night?0x324474:warm?0xffb683:0xc4dfef)
    sun.position.set(-6,warm?4:10,8)
    sun.color.set(warm?0xffbd86:0xfff9f3)
    sun.intensity=night?.23:warm?2.85:3.48
    ambient.intensity=night?.48:warm?.81:.97
    camera.far=290
    camera.updateProjectionMatrix()
    sky.scale.setScalar(3.1)
    const {length:L,width:B}=s
    const cabin=B*.365,stern=-.5*L
    const enamel=(color,roughness=.28)=>new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide})
    const white=enamel(0xfffdf6),hull=new T.MeshPhysicalMaterial({color:colours[s.hull],side:T.DoubleSide,metalness:.43,roughness:.24,clearcoat:1,clearcoatRoughness:.085}),ink=enamel(0x111d27)
    const alloy=enamel(0xc7d6db,.19),stripe=enamel(colours[s.stripe]),below=enamel(0x162732)
    const trim=finish(s.trim==='Oak'?0xd3ae80:0x966649,true)
    const teak=finish(s.deck==='Teak'?0xd9ac78:0xc7c3b6,true)
    // Two illustrative instrument faces, drawn at high resolution for close camera views.
    function instrument(chart,z){
      const c=document.createElement('canvas')
      c.width=1024;c.height=512
      const g=c.getContext('2d')
      g.fillStyle='#081820';g.fillRect(0,0,1024,512)
      g.fillStyle='#a6e4ea';g.font='500 25px monospace'
      g.fillText(chart?'BAY OF ISLANDS    /    CONCEPT CHART':'TWIN DRIVE    /    SYSTEMS',34,42)
      g.fillText('DEMO',914,42)
      if(chart){
        g.fillStyle='#163949';g.fillRect(0,63,1024,449)
        for(let j=0;j<2;j++){
          g.save()
          if(j){g.translate(1024,512);g.rotate(Math.PI)}
          for(let k=7;k>=0;k--){
            g.beginPath();g.moveTo(0,64)
            for(let y=64;y<=520;y+=4)g.lineTo(180+19*k+84*Math.sin(.013*y)+28*Math.cos(y*.046)+14*Math.sin(y*.091),y)
            g.lineTo(0,520);g.closePath()
            g.strokeStyle='#407986';g.stroke()
            if(!k){g.fillStyle='#a7aa80';g.fill()}
          }
          g.restore()
        }
        g.strokeStyle='#8ecad577';g.lineWidth=1
        for(let i=0;i<1024;i+=64){g.beginPath();g.moveTo(i,63);g.lineTo(i,512);g.moveTo(0,i+64);g.lineTo(1024,i+64);g.stroke()}
        g.strokeStyle='#f8bb77';g.lineWidth=4;g.setLineDash([10,8])
        g.beginPath();g.moveTo(394,490);g.lineTo(536,289);g.lineTo(449,81);g.stroke()
        g.fillStyle='white';g.beginPath();g.moveTo(536,250);g.lineTo(559,309);g.lineTo(536,299);g.lineTo(513,309);g.fill()
      }else{
        for(const x of [263,761]){
          for(let i=0;i<=60;i++){
            const a=2.35+4.72*i/60
            g.beginPath();g.arc(x,281,165,a,a+.054)
            g.strokeStyle=i<19?'#68e3d2':i>53?'#df9365':'#395866';g.lineWidth=i%5?10:22;g.stroke()
          }
          g.textAlign='center';g.font='64px sans-serif';g.fillStyle='#e8faf7';g.fillText('0.0',x,293)
          g.font='24px monospace';g.fillText(x<500?'PORT':'STBD',x,225);g.fillText('RPM × 1000',x,338)
          g.fillStyle='#7ed3c9';g.fillText('STANDBY',x,459)
        }
      }
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
      const face=new T.MeshBasicMaterial({map,toneMapped:false})
      face.userData.ownsMap=true
      const slope=.91
      soft(2.52,2.741,z,.506,.095,.966,carbon,.046).rotation.z=slope
      const display=add(new T.PlaneGeometry(.884,.442),face,2.479,2.773,z)
      display.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0,0,1),new T.Vector3(Math.cos(slope),Math.sin(slope),0),new T.Vector3(-Math.sin(slope),Math.cos(slope),0)))
      display.castShadow=false
    }
    const cloth=finish({Oyster:0xfff4e2,Saddle:0xbf7744,Sage:0x91ab96,Marine:0x244e6b}[s.fabric])
    const glass=enamel(s.glass==='Smoke'?0x203744:0x285965,.11)
    glass.transparent=true
    const carbon=enamel(0x101b24,.15)
    const chrome=enamel(0xd8e1e6,.15)
    chrome.metalness=.62
    const warmLine=new T.MeshBasicMaterial({color:night?0xffbc61:0xffe0ae})
    glass.opacity=night?.4:.88
    glass.onBeforeRender=(_r,_s,cam)=>{glass.opacity=cam.position.length()<7.5?.21:(night?.4:.88)}
    glass.depthWrite=false
    // Keep the horizon reflected across the continuous curved cabin belt.
    for(const m of [glass,hull,chrome,carbon]){
      m.onBeforeCompile=sh=>{
        sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 R=normalize((vec4(reflect(-normalize(vViewPosition),normal),0.)*viewMatrix).xyz);
          float t=R.y+.017*sin(14.*R.x)+.012*cos(R.z*19.);
          float level=${night?'.26':warm?'.65':'.98'};
          vec3 skyBand=mix(vec3(.009,.036,.048),vec3(.27,.4,.54),smoothstep(.013,.067,t))*exp(-max(0.,t)*3.7);
          vec3 ribbon=skyBand+vec3(.75,.77,.68)*exp(-abs(t-.094)*47.);
          outgoingLight=outgoingLight*${m===glass?'.28':'1.'}+ribbon*level*${m===glass?'.56':m===chrome?'.88':'.25'};
          #include <opaque_fragment>
        `)
      }
      m.customProgramCacheKey=()=>s.light+m.type+(m===glass?'glass':m===chrome?'chrome':'paint')
    }
    function patch(g,m){
      const geom=new T.BufferGeometry()
      geom.setAttribute('position',new T.Float32BufferAttribute(g.points.flat(),3))
      geom.setAttribute('uv',new T.Float32BufferAttribute(g.points.flatMap(([x,y,z])=>[x/2,z*.82+y]),2))
      geom.setIndex(g.indices)
      geom.computeVertexNormals()
      return add(geom,m)
    }
    // Rounded furniture and coamings are projected onto a smaller box plus radius.
    function soft(x,y,z,w,h,d,m,r=.04){
      r=Math.min(w/2,h/2,d/2,r)
      const g=new T.BoxGeometry(w,h,d,12,8,10)
      const a=g.attributes.position,n=g.attributes.normal
      const lim=new T.Vector3(w/2-r,h/2-r,d/2-r),lo=lim.clone().negate()
      for(let i=0;i<a.count;i++){
        const p=new T.Vector3().fromBufferAttribute(a,i)
        // Concentrate bevel samples near the edge, keeping the centre planar.
        for(const axis of ['x','y','z']){
          const half=lim[axis]+r
          const t=p[axis]/half
          p[axis]=Math.abs(t)<.001?0:Math.sign(t)*(lim[axis]+r*Math.abs(t))
        }
        const c=p.clone().clamp(lo,lim)
        const v=p.sub(c).normalize()
        c.addScaledVector(v,r)
        a.setXYZ(i,c.x,c.y,c.z)
        n.setXYZ(i,v.x,v.y,v.z)
      }
      return add(g,m,x,y,z)
    }
    function line(points,r,m){
      const curve=new T.CatmullRomCurve3(points.map(vec))
      return add(new T.TubeGeometry(curve,Math.max(16,points.length*2),r,8),m)
    }
    const path=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
    const body=shell(s)
    for(const g of body.sides)patch(g,{below,stripe,hull}[g.finish])
    patch(body.aft,hull)
    teak.side=T.DoubleSide
    patch(body.deck,teak)
    // Plank caulking follows the sheer, clipped to the beam at each station.
    for(let j=-18;j<=18;j++){
      const z=j*.135
      let end=1
      while(end>0&&section(s,end,1,1)[2]<Math.abs(z))end-=.005
      if(Math.abs(z)>section(s,0,1,1)[2])continue
      line(path(20,t=>{const p=station(s,t*end);return [p.x,p.y+.002,z]}),.004,ink)
    }
    for(const side of [-1,1]){
      function edge(t,lift=0){
        const [x,y,z]=section(s,t,1,side)
        return [x,y+lift,z]
      }
      line(path(82,t=>edge(t,.012)),.042,chrome)
      line(path(82,t=>edge(t,-.066)),.023,stripe)
      // Recessed side lights follow the flare and taper at either end.
      for(const [a,b] of [[.215,.535],[.54,.889]]){
        const glazing=strip(u=>[0,1].map(v=>{
          const t=a+(b-a)*u
          const taper=Math.min(1,Math.pow((1-u)*6,.75),Math.pow(u*8,.64))
          const h=.59+.125*t+(v-.5)*.25*taper
          const p=section(s,t,h,side)
          p[2]+=.019*side
          return p
        }),76)
        patch(glazing,carbon)
      }
      line(path(52,t=>{
        const p=section(s,.19+.74*t,.28+t*.18,side)
        p[2]+=.011*side
        return p
      }),.017,hull)
      const z=side*(section(s,.12,1,1)[2]+(s.open?wing.width/2:.035))
      if(s.open){
        soft(stern+2.55,1.19,z,wing.length,.095,wing.width,teak)
        for(let j=-4;j<=4;j++)rod([stern+.96,1.239,z+j*.12],[stern+4.13,1.239,z+j*.12],.004,trim)
      }else{
        soft(stern+2.55,1.06,z,wing.length,wing.width,.08,hull)
        soft(stern+2.55,1.65,z,wing.length,.044,.085,stripe)
      }
      for(let k=0;k<4;k++){
        soft(stern-1.15+k*.32,.5+.177*k,side*(B*.334),.42,.186,.76,hull)
        soft(stern-1.15+k*.32,.61+.177*k,side*(B*.334),.42,.033,.74,teak)
        soft(stern-1.36+k*.32,.558+.177*k,side*(B*.334),.012,.016,.64,warmLine)
      }
    }
    soft(stern-.49,.38,0,1.83,.23,B*.87,hull,.11)
    soft(stern-.49,.506,0,1.8,.038,B*.85,teak)
    for(let j=-18;j<=18;j++)rod([stern-1.37,.527,j*.12],[stern+.39,.527,j*.12],.004,trim)
    // Recessed transom locker, polished pull and illuminated step reveal.
    soft(stern-.022,.825,0,.049,.49,2.58,ink,.022)
    soft(stern-.051,.825,0,.026,.457,2.54,hull,.012)
    soft(stern-.073,.987,0,.034,.032,.49,chrome)
    soft(stern-.052,1.106,0,.04,.014,2.74,warmLine)
    soft(stern+1.31,1.346,0,2.48,.42,3.13,carbon,.16)
    for(let j=-1;j<=1;j++){
      soft(stern+1.32,1.63,j*1.001,2.34,.216,.988,cloth,.093)
      for(const side of [-1,1]){
        const z=j*1.001+side*.472
        line([[stern+.23,1.681,z],[stern+.27,1.707,z],[stern+.4,1.709,z],
          [stern+2.21,1.709,z],[stern+2.36,1.707,z],[stern+2.41,1.681,z]],.005,cloth)
      }
      soft(stern+2.26,1.817,j*1.001,.38,.18,.84,cloth,.089).rotation.z=.25
    }
    soft(stern+2.74,1.65,0,.25,.71,3.08,cloth,.118).rotation.z=.16
    const rear=-L*.218,front=L*.278,base=1.52
    soft(-.16,1.38,0,L*.51,.28,cabin*2+.12,hull,.12)
    soft(-.16,base,0,L*.51,.052,cabin*2,teak)
    const express=s.style==='Open express'
    function screen(t,h){
      if(express)h*=.53
      const angle=t*Math.PI/2
      return [front-3.12*h-1.18*(1-Math.cos(angle)),base+.21+h*1.67,(cabin-.25*h)*Math.sin(angle)]
    }
    patch(strip(t=>[screen(t*2-1,0),screen(t*2-1,1)]),glass)
    line(path(60,t=>screen(t*2-1,0)),.067,carbon)
    line(path(60,t=>screen(t*2-1,1)),.065,carbon)
    for(const side of [-1,1]){
      const corner=h=>{
        if(express)h*=.53
        return [rear+1.66*h,base+.21+1.67*h,side*(cabin-.25*h)]
      }
      const sideWindow=(t,h)=>corner(h).map((v,i)=>v*(1-t)+screen(side,h)[i]*t)
      patch(strip(t=>[sideWindow(t,0),sideWindow(t,1)],36),glass)
      for(const t of [0,.46,.82,1])rod(sideWindow(t,0),sideWindow(t,1),.027,carbon)
      for(const h of [.01,.98])rod(corner(h),screen(side,h),.054,carbon)
      if(night)rod(sideWindow(0,.03),sideWindow(1,.03),.019,warmLine)
      if(!express){
        // Targa buttress sweeps back to the aft cockpit.
        const buttress=(t,d)=>[rear-2.12+3.79*t+d*(1.63-.87*t),1.26+2.14*t,side*(cabin+.31-.51*t)]
        patch(strip(t=>[buttress(t,0),buttress(t,1)],22),hull)
        for(const d of [0,1])line(path(20,t=>buttress(t,d)),.045,hull)
        line(path(20,t=>buttress(t,.11)),.017,stripe)
      }
      // Raised sculpted shoulders bridge the teak side decks and windscreen.
      patch(strip(t=>{
        const a=.145+.683*t
        const p=section(s,a,1,side)
        const lift=.11+.42*Math.sin(t*Math.PI)
        return [p,[p[0],p[1]+lift,p[2]*.921]]
      }),hull)
      line(path(48,t=>{
        const p=section(s,.145+.683*t,1,side)
        return [p[0],p[1]+.11+.42*Math.sin(Math.PI*t),p[2]*.921]
      }),.026,stripe)
      soft(.11,1.61,side*cabin,L*.45,.23,.125,carbon,.056)
      for(let j=0;j<3;j++)soft(stern+3.41+j*.56,1.58,side*1.55,.55,.27,.82,cloth,.087)
      soft(stern+3.97,1.73,side*1.97,1.78,.64,.19,cloth,.081)
      // Saloon joinery, stitched seating and exterior sun pads.
      soft(-1.74,1.98,side*1.37,4.3,.44,.88,trim)
      for(let j=0;j<4;j++)soft(-3.31+j*1.05,2.28,side*1.32,1.04,.24,.91,cloth,.108)
      soft(-1.74,2.52,side*1.76,4.28,.78,.24,cloth,.11).rotation.x=side*.14
      const z=side*.8
      // Telescoping stainless pedestal, foot ring, floating shell and fluted leather.
      for(const [y,r,h,m] of [[1.58,.246,.065,carbon],[1.621,.207,.025,chrome],[1.78,.1,.32,ink],[1.996,.072,.26,chrome],[2.106,.19,.08,carbon]]){
        add(new T.CylinderGeometry(r,r*1.04,h,40),m,1.49,y,z)
      }
      add(new T.TorusGeometry(.224,.017,8,44),chrome,1.49,1.84,z).rotation.x=Math.PI/2
      for(const d of [-1,1])rod([1.49,1.84,z],[1.49,1.84,z+d*.222],.013,chrome)
      soft(1.48,2.152,z,.751,.113,.714,trim,.056)
      soft(1.49,2.242,z,.7,.16,.68,cloth,.078)
      soft(1.109,2.555,z,.108,.844,.73,trim,.053).rotation.z=.165
      soft(1.18,2.566,z,.182,.808,.71,cloth,.09).rotation.z=.165
      for(let j=-3;j<=3;j++){
        soft(1.277,2.574,z+j*.073,.066,.539,.076,cloth,.032).rotation.z=.165
      }
      soft(1.155,2.921,z,.213,.178,.52,cloth,.086).rotation.z=.165
      for(const d of [-1,1]){
        const a=z+d*.322
        line([[1.65,2.248,a],[1.37,2.265,a],[1.251,2.382,a],[1.21,2.65,a],[1.115,2.88,a]],.065,cloth)
        line([[1.69,2.307,a],[1.37,2.322,a],[1.283,2.39,a],[1.249,2.65,a],[1.147,2.89,a]],.005,trim)
        rod([1.4,2.19,a],[1.4,2.491,a],.024,chrome)
        soft(1.463,2.496,a,.453,.069,.101,carbon,.031)
        soft(1.463,2.54,a,.458,.063,.107,cloth,.029)
      }
      instrument(side<0,side*.51)
      for(let j=0;j<4;j++){
        const x=-3.31+j*1.05
        soft(x,2.607,side*1.625,1.037,.548,.188,cloth,.09).rotation.x=side*.19
        line([[x-.48,2.326,side*.927],[x,2.341,side*.883],[x+.48,2.326,side*.927]],.005,trim)
      }
      soft(-1.74,1.659,side*1.37,4.19,.218,.74,carbon)
      soft(-1.74,1.747,side*.973,4.14,.014,.023,warmLine)
      soft(2.68,2.053,side*.9,.82,1.014,1.76,trim)
      for(let i=0;i<12;i++)soft(2.246,2.071,side*(.055+i*.138),.059,.791,.12,trim,.018)
      soft(L*.332,1.915,side*.57,L*.124,.207,1.125,cloth,.092).rotation.z=.074
      soft(L*.282,1.99,side*.57,.5,.35,1.11,cloth,.148).rotation.z=.39
      for(const j of [-1,1])rod([L*.276,1.89,side*1.23+j*.009],[L*.39,2.045,side*1.23+j*.009],.027,chrome)
    }
    soft(-1.8,2.35,0,2.18,.09,1.09,trim)
    const porcelain=enamel(0xe6e1d3)
    const accent=finish(s.fabric==='Marine'?0xe1d7c3:0x436a7c)
    const lum=new T.MeshBasicMaterial({color:0xffeed7})
    for(const side of [-1,1]){
      for(const x of [-3.28,-.3]){
        soft(x,2.64,side*1.45,.58,.54,.23,accent,.11).rotation.set(side*.29,side*.25,.18)
      }
      soft(-1.75,2.17,side*1.32,4.22,.04,.953,white)
      if(!s.cut&&s.style!=='Open express'){
        for(const x of [-3.9,-2.3,-.7,.9,1.8]){
          add(new T.CylinderGeometry(.075,.075,.015,20),lum,x,3.37,side*1.24)
        }
        soft(-1.32,3.38,side*.91,7.21,.016,.032,lum)
      }
    }
    if(!s.cut&&s.style!=='Open express'){
      soft(-1.4,3.34,0,7.42,.11,1.71,trim)
      for(let j=-9;j<=9;j++)soft(-1.4,3.28,j*.086,7.36,.03,.074,teak,.008)
      for(const x of [-2.6,.94]){
        const light=new T.PointLight(0xffebd3,night?14:2.5,4,2)
        light.position.set(x,3.05,0)
        root.add(light)
      }
    }
    for(const x of [-2.41,-2.07]){
      add(new T.CylinderGeometry(.095,.072,.13,32),porcelain,x,2.46,.16)
      add(new T.CylinderGeometry(.082,.082,.002,32),ink,x,2.526,.16)
      add(new T.TorusGeometry(.044,.01,8,28),porcelain,x+.093,2.46,.16)
    }
    soft(-1.37,2.42,-.085,.51,.042,.34,accent).rotation.y=.26
    soft(-1.37,2.418,-.085,.50,.032,.35,white).rotation.y=.26
    for(const x of [-2.58,-1.02])rod([x,1.74,0],[x,2.34,0],.082,alloy)
    soft(2.7,2.14,0,1,.78,3.55,trim)
    soft(2.147,2.44,0,.094,.032,3.502,warmLine)
    soft(2.145,2.492,0,.124,.078,3.548,trim)
    for(let j=-14;j<=14;j++)soft(-.99,1.551,j*.126,6.43,.009,.006,ink)
    for(const side of [-1,1]){
      soft(2.547,2.643,side*1.302,.386,.134,.485,carbon,.061)
      for(const d of [-1,1]){
        const z=side*1.302+d*.074
        rod([2.535,2.707,z],[2.447,2.841,z],.021,chrome)
        soft(2.446,2.841,z,.134,.072,.099,ink,.034)
        soft(2.446,2.879,z,.067,.004,.04,chrome)
      }
    }
    for(let j=0;j<8;j++){
      const z=-.955+j*.167
      soft(2.246,2.599,z,.133,.036,.106,carbon,.012)
      soft(2.214,2.619,z,.014,.004,.048,warmLine)
    }
    rod([1.976,2.45,.78],[2.06,2.45,.78],.087,chrome)
    rod([1.966,2.45,.78],[1.98,2.45,.78],.073,ink)
    rod([1.96,2.45,.78],[1.967,2.45,.78],.026,stripe)
    soft(2.64,2.53,0,1.06,.12,3.6,ink)
    const wheel=add(new T.TorusGeometry(.224,.026,14,64),carbon,2.02,2.45,.78)
    wheel.rotation.y=Math.PI/2
    for(let i=0;i<3;i++)rod([2.02,2.45,.78],[2.02,2.45+.22*Math.sin(i*2.094),.78+.22*Math.cos(i*2.094)],.015,alloy)
    rod([2.02,2.45,.78],[2.34,2.45,.78],.055,ink)
    if(!s.cut&&s.style!=='Open express'){
      // Compound-curved roof. A slim metal rim encloses the glass centre.
      const canopy=(u,v,offset=0)=>{
        const a=Math.abs(v)
        return [(-.349+.046*a**3+u*(.48-.102*a**3))*L,
          3.45+.17*Math.sin(Math.PI*u)-.17*a*a+offset,
          v*(B*.38-.15*u-.13*u**6)]
      }
      for(let j=0;j<22;j++){
        const a=j/11-1,b=(j+1)/11-1
        patch(strip(t=>[canopy(t,a),canopy(t,b)],40),Math.abs(a+b)<1.34?carbon:hull)
        patch(strip(t=>[canopy(t,a,-.127),canopy(t,b,-.127)],40),carbon)
      }
      for(const sign of [-1,1]){
        patch(strip(t=>[canopy(t,sign),canopy(t,sign,-.127)],48),hull)
        line(path(48,t=>canopy(t,sign,-.093)),.019,night?warmLine:stripe)
      }
      for(const u of [0,1])patch(strip(t=>[canopy(u,2*t-1),canopy(u,2*t-1,-.127)],44),carbon)
      if(s.style==='Flybridge'){
        soft(-2.05,3.68,0,5.9,.18,3.09,hull,.085)
        soft(-2.05,3.78,0,5.73,.038,2.94,teak)
        for(const side of [-1,1]){
          soft(-2.05,4.02,side*1.47,5.76,.49,.092,hull)
          soft(-3.24,4.12,side*1.05,2.87,.28,.72,cloth,.12)
          soft(-3.24,4.39,side*1.36,2.87,.52,.16,cloth,.078)
          for(const x of [-4.35,.36])rod([x,4.12,side*1.43],[x-.74,5.89,side*1.27],.043,chrome)
          soft(-.84,4.24,side*.52,.67,.19,.65,cloth,.09)
          rod([-.84,3.79,side*.52],[-.84,4.2,side*.52],.08,chrome)
          soft(-1.12,4.51,side*.52,.16,.64,.65,cloth,.078)
        }
        soft(.51,4.15,0,.56,.73,2.85,hull,.09)
        soft(.68,4.73,0,.046,.61,2.86,glass).rotation.z=.39
        soft(-2.48,5.89,0,5.98,.126,2.96,carbon,.06)
      }else{
        soft(-1.72,3.674,0,1.59,.185,.72,carbon,.088)
        soft(-1.4,3.774,0,.67,.086,.55,chrome,.042)
        for(const z of [-.26,.26])rod([-1.47,3.74,z],[-1.9,4.12,z],.028,carbon)
        soft(-1.87,4.119,0,.34,.061,1.28,carbon)
      }
    }
    anchorage(add,night,warm)
    const animate=sea(camera,root,s.sea,s.light)
    return {animate,positions(label,aspect){
      const zoom=Math.max(1,1.56/aspect),k=L/20.4
      const q=zoom*k
      const phone=aspect<1
      switch(label){
        case 'Bow':return [[L*.65,3.45,1.15],[1,2.26,0],phone?69:50]
        case 'Stern':return [[stern-7.75*zoom,4.26*zoom,4.2],[stern+3,2,0],49]
        case 'Above':return phone?[[-1,25*k,0],[0,0,0],57]:[[0,16*q,2],[0,0,0],54]
        case 'Saloon':return [[rear-.34,2.956,.64],[-1.28,2.465,-.16],phone?78:59]
        case 'Helm':return [[1.19,3.033,-.051],[2.54,2.674,.215],phone?79:61]
        default:return phone?[[22*k,7.9,8.42*k],[2,1.66,0],54]:[[13*q,4.69*q,16.33*q],[.82,1.37,0],34]
      }
    }}
  }
}

// A procedural coastline, with overlapping ridges, sheltered sand and rocky points.
// Separate ranges keep the silhouettes moving in parallax when orbiting.
function anchorage(add,night,warm){
  const haze=new T.Color(night?0x455371:warm?0xb9a293:0x9ebac8)
  const canopy=new T.IcosahedronGeometry(1,1)
  let seed=3789
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const leaves=[],tones=[]
  for(let layer=0;layer<3;layer++){
    const points=[],colours=[],indices=[]
    const steps=1024,levels=12
    for(let i=0;i<=steps;i++){
      const a=i/steps*Math.PI*2
      const wave=n=>Math.sin(n*a+layer*3.7+n*.73)
      const bay=.48+.32*wave(3)+.15*wave(7)+.065*wave(14)
      const height=Math.max(0,bay-.32+layer*.035)*(7.6+layer*3.2)
      const r=52+layer*32+7*wave(4)+4*wave(9)+wave(23)
      const sand=wave(5)+wave(17)*.28>.06
      const sun=.54+.25*wave(11)+.14*wave(28)
      for(let j=0;j<levels;j++){
        const f=j/(levels-1)
        const radius=r+f*(sand?14:7)+.28*wave(44)
        const rough=.12*wave(19)+.08*wave(48)+.04*wave(133)+.016*wave(317)
        const y=j===0?-.45:height*(f**1.16+rough*f)-.19
        const x=Math.sin(a)*radius,z=-Math.cos(a)*radius
        points.push(x,y,z)
        const beach=y<.19&&sand
        const color=new T.Color(beach?0xdac49e:y<.28?0x655a4b:0x475935)
        color.multiplyScalar(.58+sun+.18*wave(173))
        color.lerp(haze,.055+.23*layer)
        colours.push(...color.toArray())
        const k=i*levels+j
        if(i&&j)indices.push(k-levels-1,k-1,k,k-levels-1,k,k-levels)
        if(layer===0&&y>.29&&(j===levels-1||random()<.43)){
          const size=.085+.24*random()
          leaves.push([x+random()*.45-.225,y-.06+random()*.14,z+random()*.45-.225,size])
          tones.push(new T.Color(0x374527).multiplyScalar(.51+sun+random()*.5))
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
    g.setIndex(indices)
    const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
    // Anchor fine bush and rock variation to the coast in both direct and mirror views.
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 coastPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        coastPoint=position;
      `)
      shader.fragmentShader=`
        varying vec3 coastPoint;
        float coastHash(vec2 p){
          vec3 q=fract(p.xyx*.1031);
          q+=dot(q,q.yzx+33.33);
          return fract((q.x+q.y)*q.z);
        }
        float scrub(vec2 p){
          vec2 c=floor(p),u=fract(p);
          u=u*u*(3.-2.*u);
          return mix(mix(coastHash(c),coastHash(c+vec2(1.,0.)),u.x),
            mix(coastHash(c+vec2(0.,1.)),coastHash(c+1.),u.x),u.y);
        }
      `+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 uvCoast=coastPoint.xz+coastPoint.y*vec2(.21,.37);
        float grain=.47*scrub(uvCoast*1.8)+.33*scrub(uvCoast*5.)+.2*scrub(uvCoast*12.);
        diffuseColor.rgb*=1.+(grain-.5)*.95;
        diffuseColor.rgb*=${night?'vec3(.14,.23,.42)':warm?'vec3(.91,.72,.62)':'vec3(1.)'};
      `)
    }
    mat.customProgramCacheKey=()=>night?'night':warm?'warm':'day'
    const land=add(g,mat)
    land.castShadow=land.receiveShadow=false
  }
  const group=add(canopy,new T.MeshLambertMaterial())
  const crowns=new T.InstancedMesh(canopy,group.material,leaves.length)
  const transform=new T.Matrix4()
  leaves.forEach(([x,y,z,size],i)=>{
    transform.makeScale(size*1.32,size,size*1.24).setPosition(x,y,z)
    crowns.setMatrixAt(i,transform)
    crowns.setColorAt(i,tones[i])
  })
  group.parent.add(crowns)
  group.removeFromParent()
}
