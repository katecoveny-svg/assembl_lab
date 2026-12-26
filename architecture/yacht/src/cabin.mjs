import {pilotChair,upholstery} from './pilot.mjs?v=5'
import {surfaceDetail} from './finishes.mjs?v=5'
import * as T from 'three'
import {foredeck} from './davit.mjs'
import {lighting} from './palettes.mjs?v=room2'

// Small, seamless, deterministic swatches. Each owns its map so the studio
// releases GPU memory on a finish change, alongside the two chart displays.
function swatch(color,stone=false){
  const n=256,data=new Uint8Array(n*n*4)
  let seed=418
  for(let i=0;i<n*n;i++){
    const x=i%n,y=i>>8,u=2*Math.PI*x/n,v=2*Math.PI*y/n
    seed=Math.imul(1664525,seed)+1013904223|0
    const grain=seed/2147483648
    const a=3*u+2*v+.54*Math.sin(5*v+u)+.12*Math.sin(9*u-12*v)+.05*grain
    const thread=Math.sin(u*64)*Math.cos(v*64)
    const tone=stone?223+19*Math.sin(a)+7*grain-73*Math.exp(-32*Math.abs(Math.sin(a)))
      :202+25*grain+20*thread+8*Math.cos(v*31)
    data.fill(Math.round(tone),4*i,4*i+3)
    data[i*4+3]=255
  }
  const map=new T.DataTexture(data,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.setScalar(stone?1.3:5)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  const mat=new T.MeshStandardMaterial({color,map,roughness:stone?.26:.87})
  mat.userData.ownsMap=true
  mat.bumpMap=map
  mat.bumpScale=stone?.00018:.00054
  return surfaceDetail(mat,stone?'stone':'linen')
}

export function cabin(s,kit){
  const {root,add,soft,rod,line,finish,cloth,chrome,carbon,trim,ink,white}=kit
  const bow=foredeck(s,kit)
  const k=s.length/20.4,power=lighting(s)
  const linen=swatch(cloth.color)
  const stone={'Pietra grey':0x615d5a,Carrara:0xf9f6ef,Travertine:0xe8d3b5}
  const top=stone[s.top]?swatch(stone[s.top],true):trim
  const metal=new T.MeshStandardMaterial({color:0xe0b67e,metalness:.67,roughness:.24})
  const strip=new T.MeshBasicMaterial({color:0xffc07f})
  strip.color.multiplyScalar(power*1.9)
  const accent=swatch(s.fabric==='Marine'?0xe7cb9d:0x234354)
  const contrast=swatch(s.fabric==='Saddle'?0x79958e:0xb46842)
  const cylinder=(x,y,z,r,h,m,b=r)=>add(new T.CylinderGeometry(r,b,h,40),m,x,y,z)
  const ring=(x,y,z,r,t,m)=>{
    const a=add(new T.TorusGeometry(r,t,8,48),m,x,y,z)
    a.rotation.x=Math.PI/2
    return a
  }
  function pool(x,y,z,watts,radius){
    if(!power)return
    const lamp=new T.PointLight(0xffd3a0,watts*power,radius,2)
    lamp.position.set(x,y,z)
    root.add(lamp)
  }
  // Two bowed textile panels meeting at a piped edge. Pull in the centre
  // of each edge and gather the fabric near the four stitched corners.
  function scatter(cx,cz,side){
    for(const end of [-1,1]){
      const pos=(u,v,face)=>{
        const puff=Math.max(0,(1-u*u)*(1-v*v))**.56
        const pleat=.018*Math.cos(26*u+3*v)*v**6
        return [cx+end*(1.32*k+.245*u*(.91+.09*v*v)+.039*v),
          2.222+.216*v*(.96+.04*u*u)-.026*u,
          cz+side*(.05+.064*v+.056*u+face*(.15+pleat)*puff)]
      }
      const m=end===side?accent:contrast
      const g=new T.PlaneGeometry(1,1,20,20)
      const uv=g.attributes.uv
      for(const face of [1,-1]){
        const panel=g.clone()
        for(let i=0;i<uv.count;i++)panel.attributes.position.setXYZ(i,...pos(
          face*end*side*(2*uv.getX(i)-1),2*uv.getY(i)-1,face))
        panel.computeVertexNormals()
        add(panel,m)
      }
      const seam=[]
      for(let i=0;i<12;i++){
        const t=i/6-1
        seam.push([t,-1])
      }
      const points=[]
      for(let j=0;j<4;j++)for(let [u,v] of seam){
        for(let i=0;i<j;i++)[u,v]=[-v,u]
        points.push(pos(u,v,0))
      }
      line([...points,points[0]],.004,finish(0xd3b385))
    }
  }

  function dress(x,y){
    const z=.105,lx=x+.435*k
    const rug=swatch(s.fabric==='Marine'?0xd2b995:0x576465)
    soft(x,1.56,0,3.21*k,.012,1.73,ink)
    soft(x,1.568,0,3.13*k,.009,1.66,rug)
    for(const side of [-1,1]){
      for(const d of [0,.045,.061])soft(x,1.573,side*(.76-d),3.09*k,.002,.008,finish(0xe1caa6))
    }
    // Stacked linen-bound folios, fluted carafe and a brass reading lamp.
    for(let i=0;i<2;i++){
      const a=i?.14:-.08
      const level=y+.021+.042*i
      for(const j of [-1,0,1])soft(x-.346*k,level+j*.019,-.052,.387+.009*Math.abs(j),j?.005:.034,.278,j?(i?accent:contrast):white,.003).rotation.y=a
    }
    const shade=new T.MeshStandardMaterial({color:0xfff2d2,emissive:0xffb762,emissiveIntensity:power*3,roughness:.54})
    cylinder(lx,y+.012,z,.103,.024,metal,.115)
    cylinder(lx,y+.158,z,.013,.29,metal)
    cylinder(lx,y+.315,z,.092,.134,shade,.14)
    ring(lx,y+.25,z,.14,.005,metal)
    cylinder(lx,y+.385,z,.089,.009,metal)
    cylinder(lx,y+.395,z,.017,.018,metal)
    pool(lx,y+.208,z,.245,.96)
    const glass=new T.MeshStandardMaterial({color:0xb2dde2,transparent:true,opacity:.38,roughness:.08,depthWrite:false})
    for(const [vx,vz,h,r] of [[x+.01,.119,.205,.052],[x+.16,-.068,.102,.044],[x+.01,-.144,.102,.044]]){
      const geo=new T.LatheGeometry([[0,0],[r,0],[r,h*.6],[r*(h>.15?.58:1),h],[r*(h>.15?.58:1)-.004,h],[r-.004,h*.6],[r-.004,.012],[0,.012]].map(p=>new T.Vector2(...p)),32)
      add(geo,glass,vx,y,vz)
      ring(vx,y+.008,vz,r,.003,chrome)
      ring(vx,y+h,vz,r*(h>.15?.58:1),.002,chrome)
    }
    if(s.audio==='Premium'){
      for(const sign of [-1,1]){
        const c=sign*1.38
        rod([2.17,1.951,c],[2.24,1.951,c],.148,chrome)
        rod([2.15,1.951,c],[2.17,1.951,c],.134,carbon)
        rod([2.14,1.951,c],[2.15,1.951,c],.052,metal)
        add(new T.TorusGeometry(.107,.008,8,40),ink,2.14,1.951,c).rotation.y=Math.PI/2
      }
    }
    if(s.cut||s.style==='Open express')return
    soft(-1.4*k,3.349,0,7.12*k,.114,1.87,carbon)
    for(let j=-9;j<=9;j++)soft(-1.4*k,3.283,j*.09,7.06*k,.036,.079,trim,.009)
    for(const sign of [-1,1]){
      soft(-1.4*k,3.288,sign*.898,7.06*k,.018,.021,strip)
      for(const dx of [-4,-2.3,-.6,1.1]){
        cylinder(dx*k,3.26,sign*.7,.074,.019,metal)
        cylinder(dx*k,3.249,sign*.7,.053,.005,strip)
      }
    }
    pool(-2.66*k,2.88,0,3.35,3.84)
    pool(.91*k,2.91,0,2.65,3.84)
  }
  const wheel=new T.Group()
  const sweep={value:0}
  const hide=upholstery(T,cloth.color)
  const welt=new T.MeshStandardMaterial({color:({Oyster:0x705242,Marine:0x122530,Saddle:0x693a23,Sage:0x374942}[s.fabric]??0x694a31),roughness:.57,side:T.DoubleSide})
  const thread=new T.MeshStandardMaterial({color:0xd5b98d,roughness:.8,side:T.DoubleSide})
  function chair(z){pilotChair(T,z,kit,hide,metal,welt,thread)}
  function bridge(){
    // Padded dash brow, welt and brushed metal reveal.
    const brow=Array.from({length:35},(_,i)=>{
      const u=i/17-1
      return [2.115+.142*u**6,2.565-.018*u*u,1.747*u]
    })
    line(brow,.051,hide)
    line(brow.map(([x,y,z])=>[x-.049,y+.009,z]),.0035,metal)
    // Integrated joystick and illuminated mode selector beside the wheel.
    const x=2.229,z=1.404
    cylinder(x,2.602,z,.087,.026,metal)
    cylinder(x,2.621,z,.081,.019,ink)
    ring(x,2.632,z,.069,.003,strip)
    cylinder(x,2.669,z,.022,.083,chrome,.047)
    cylinder(x,2.718,z,.041,.04,carbon,.034)
    ring(x,2.739,z,.032,.003,metal)
    for(const sign of [-1,1]){
      const w=sign*1.58
      cylinder(2.265,2.596,w,.059,.016,metal)
      cylinder(2.265,2.62,w,.046,.044,ink)
      ring(2.265,2.643,w,.038,.0025,strip)
    }
    const start=root.children.length
    add(new T.TorusGeometry(.224,.026,12,72),carbon).rotation.y=Math.PI/2
    add(new T.TorusGeometry(.223,.003,6,72),metal,-.026,0,0).rotation.y=Math.PI/2
    for(const a of [-.24,Math.PI+.24,1.5*Math.PI]){
      for(const d of [-1,1]){
        const spoke=(r,t)=>[r*.176-.039,r*Math.sin(t),r*Math.cos(t)]
        rod(spoke(.067,a+.24*d),spoke(.215,a+.065*d),.009,chrome)
      }
    }
    soft(0,.224,0,.054,.054,.018,metal,.008)
    wheel.add(...root.children.slice(start))
    wheel.position.set(2.02,2.45,.78)
    root.add(wheel)
    for(const c of [-1.11,1.11]){
      soft(2.399,2.627,c,.191,.15,.139,carbon,.035)
      rod([2.222,2.645,c],[2.31,2.645,c],.048,chrome)
      rod([2.203,2.645,c],[2.223,2.645,c],.041,carbon)
      rod([2.201,2.663,c],[2.201,2.681,c],.003,strip)
    }
  }
  function radar(face){
    face.onBeforeCompile=shader=>{
      shader.uniforms.scan=sweep
      shader.fragmentShader='uniform float scan;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec2 pt=(vMapUv-vec2(.495,.459))*vec2(2.,1.);
        float lag=mod(atan(pt.y,pt.x+.00001)+scan,6.283185);
        diffuseColor.rgb+=vec3(.12,.87,.45)*(exp(-lag*3.8)*.46+.39*exp(-lag*70.))*(1.-smoothstep(.397,.41,length(pt)));`)
    }
  }
  return {bow,strip,linen,metal,top,power,scatter,dress,chair,bridge,radar,animate(time){
    bow?.animate(time)
    sweep.value=(time*1.42+.67)%(2*Math.PI)
    wheel.rotation.x=.22*Math.sin(time*.7)
  }}
}

