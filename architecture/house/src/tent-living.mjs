// Furniture proportions and palette studied from the Devitt / Parker views
// published with Chris Tate's project. No photographed assets or scans.
import * as T from 'three'
import {eased} from './tailoring.mjs'
const {sin,cos,PI,min,max,abs}=Math

// A continuous folded shell from the toe through the seat to the shoulder.
// Sweep both skins from the same curve and stitch the exposed edges.
function shell(){
  const path=new T.CatmullRomCurve3([
    [-.19,.021],[.03,.019],[.168,.052],[.198,.155],[.129,.29],
    [-.162,.393],[-.196,.444],[-.136,.463],[.116,.431],
    [.203,.46],[.243,.56],[.257,.743],[.283,.799]
  ].map(([z,y])=>new T.Vector3(0,y,z)))
  const pos=[],index=[],cols=18,rows=76,N=(rows+1)*(cols+1)
  const quad=(a,b,c,d)=>index.push(a,b,d,b,c,d)
  for(const side of [-1,1])for(let i=0;i<=rows;i++){
    const t=i/rows,p=path.getPointAt(t),v=path.getTangentAt(t)
    const width=.215-.067*Math.exp(-((t-.33)**2)/.013)-.025*t**5
    for(let j=0;j<=cols;j++){
      const u=j/cols*2-1,edge=abs(u)**8,thick=side*(.011-.004*edge)
      const k=pos.length/3,r=k-cols-1
      pos.push(width*u,p.y+thick*v.z+.021*u*u*sin(t*PI)**3-.033*edge*t**12,
        p.z-thick*v.y-.049*u*u*t**3+.036*edge*(1-t)**20)
      if(i&&j)side<0?quad(r-1,r,k,k-1):quad(k-1,k,r,r-1)
      if(side===1){
        if(j&&i===0)quad(k-1,k,k-N,k-1-N)
        if(j&&i===rows)quad(k,k-1,k-1-N,k-N)
        if(i&&j===0)quad(k,r,r-N,k-N)
        if(i&&j===cols)quad(r,k,k-N,r-N)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// Broken flecks sit across the warm centre of the hide, thinning into the
// ivory edges. The silhouette is cut into the mesh, not an alpha rectangle.
let fleck
function hide(add,room,x,z,r){
  if(!fleck){
    let state=375
    const rnd=()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296
    const n=256,data=new Uint8Array(4*n*n)
    for(let i=0;i<data.length;i+=4){
      const k=161+85*rnd()
      data.set([k,k,k,255],i)
    }
    fleck=new T.DataTexture(data,n,n)
    fleck.wrapS=fleck.wrapT=T.RepeatWrapping
    fleck.magFilter=T.LinearFilter
    fleck.minFilter=T.LinearMipmapLinearFilter
    fleck.generateMipmaps=fleck.needsUpdate=true
  }
  const g=new T.RingGeometry(.0001,1,208,74),p=g.attributes.position,c=[],uv=g.attributes.uv
  const brown=new T.Color(0x584035),tan=new T.Color(0xa58769),ivory=new T.Color(0xf2ebda)
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getY(i),a=Math.atan2(v,u),t=Math.hypot(u,v)
    const rho=.904+.112*cos(a*4-.5)+.092*sin(a*6+.41)+.043*cos(a*11)+.008*sin(a*43)
    const gain=abs(v*.48)+abs(u*.75)+.091*sin(6*u+5*v)+.053*cos(17*u-12*v)+.037*sin(35*u+56*v)+.035*cos(113*u-v*95)+.028*sin(u*171-v*64)
    const shade=brown.clone().lerp(tan,T.MathUtils.smoothstep(gain,.21,.56))
      .lerp(ivory,T.MathUtils.smoothstep(gain+.28*t**6,.51,.67))
    c.push(shade.r,shade.g,shade.b)
    p.setXYZ(i,r*u*rho,.007+.002*cos(u*17+v*9)+.003*t**7,-v*rho*1.09)
    uv.setXY(i,2*u,2*v)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.computeVertexNormals()
  add(g,new T.MeshStandardMaterial({vertexColors:true,map:fleck,bumpMap:fleck,bumpScale:.0006,roughness:.97}),x,0,z).castShadow=false
  room.shade(x,0,z,2.7*r,2.57,.42)
}

export function loungeSuite({add,rod,room,s,cream,black,finish,radius,heightAt,loftDepth}){
  const length=min(2.03,loftDepth-.39),rear=-.58-length,centre=rear+length/2
  const living=min(s.width*.302,radius(rear)*(1-1.06/heightAt(rear))-.42+.1*(-rear))
  const linen=room.fabric.clone()
  linen.color.set(s.fabric==='Sage linen'?0x92a187:0xf5f2e8)
  linen.roughness=.87
  const trim=finish('#36352f')
  room.shade(living,0,centre,1.75,length+.89,.63)
  room.shade(living,0,centre,1.23,length+.37,.69)
  for(const offset of [-.68,.68])room.shade(living,0,centre+offset*length*.5,1.39,1.34,.49)
  for(const side of [-1,1]){
    const z=centre+side*(length/2-.142)
    for(const x of [living-.334,living+.316]){
      rod([x,0,z+.016*side],[x,.197,z],.018,trim)
      room.shade(x,0,z,.174,.15,.8)
    }
    eased(add,living,.437,centre+side*(length/2-.091),.884,.525,.184,linen,.038)
  }
  eased(add,living,.241,centre,.878,.151,length-.056,linen,.031)
  eased(add,living+.35,.512,centre,.184,.594,length-.043,linen,.036)
  for(const side of [-1,1]){
    const width=(length-.381)*.5,z=centre+side*(width+.005)/2
    room.pad(living-.085,.367,z,width,.155,.697,linen).rotation.y=-PI/2
    const back=room.pad(living+.121,.621,z,width,.433,.212,linen)
    back.rotation.order='YXZ'
    back.rotation.set(-.138,-PI/2,0)
  }
  room.pillow(living-.041,.593,centre+.5,.406,.361,.155,linen,.38,-.08).rotateOnWorldAxis(new T.Vector3(0,1,0),-1.17)
  hide(add,room,.21,-1.53,min(1.16,living-.56))
  const lx=living+.435,lz=-.34
  const opal=new T.MeshStandardMaterial({color:0xfffaf4,roughness:.38,emissive:0xffcc88,emissiveIntensity:1.24*s.lights[2]})
  room.turn(lx,0,lz,[[0,.001],[.13,.003],[.128,.014],[.016,.018],[.012,.03],[.01,.234]],cream)
  add(new T.SphereGeometry(.119,28,18),opal,lx,.337,lz)
  room.shade(lx,0,lz,.46,.44)
  return {living,lx,lz}
}

export function diningSuite({add,room,cream,s}){
  const x=-min(s.width*.232,1.75),z=-1.535
  const satin=new T.MeshStandardMaterial({color:0xf7f6f0,roughness:.32,side:T.DoubleSide})
  const shape=shell()
  for(const side of [-1,1]){
    add(shape,satin,x+.06,0,z+side*.686).rotation.y=side===1?Math.PI+.21:-.19
    room.shade(x+.06,0,z+side*.686,.73,.645,.64)
  }
  room.turn(x,0,z,[[.002,.003],[.27,.003],[.29,.009],[.276,.018],[.14,.036],[.067,.095],[.038,.235],[.036,.57],[.073,.67],[.174,.705],[.47,.712],[.493,.724],[.49,.739],[.451,.744],[0,.744]],satin)
  room.shade(x,0,z,1.02,1.02,.65)
  room.bowl(x,.745,z)
}
