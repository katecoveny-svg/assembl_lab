import * as T from 'three'
import {space} from './equipment.mjs'
export function fitOut(s,{add,soft,line,rod,chrome,ink,white,carbon,teak,stripe,stern,B,L,station}){
  const {length:l,beam:b,depth,across,ok}=space(s)
  const x=stern-.12-depth/2
  if(s.extension){
    soft(stern-1.4-s.extension/2,.38,0,s.extension,.23,B*.85,white,.06)
    soft(stern-1.39-s.extension/2,.506,0,s.extension+.02,.038,B*.85,teak,.01)
    for(let j=-18;j<=18;j++)rod([stern-1.39-s.extension,.527,j*.12],[stern-1.39,.527,j*.12],.004,ink)
  }
  if(s.cargo&&s.cargo!=='Clear'){
    const mark=new T.MeshBasicMaterial({color:ok?0x67ffdc:0xff6345,depthTest:false,depthWrite:false,transparent:true,opacity:.82})
    const frame=(w,d,m,y)=>{
      const a=w/2,c=d/2
      const points=[[x-c,y,-a],[x+c,y,-a],[x+c,y,a],[x-c,y,a],[x-c,y,-a]].map(p=>new T.Vector3(...p))
      const outline=new T.Line(new T.BufferGeometry().setFromPoints(points),m)
      outline.renderOrder=8
      return outline
    }
    const border=frame(across,depth,new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.8}),.55)
    const footprint=frame(l+2*s.margin/1000,b+2*s.margin/1000,new T.LineBasicMaterial({color:mark.color,transparent:true,opacity:.94,depthTest:false}),.57)
    border.material.depthTest=false
    const base=soft(x,.614,0,.15,.145,l*.64,carbon,.03)
    base.parent.add(border,footprint)
    mark.dispose()
    for(const sign of [-1,1])soft(x,.637,sign*l*.285,b*.7,.176,.09,ink,.03)
    craftMesh(s.cargo,x,l,b,{add,soft,rod,line,ink,teak,white,carbon,chrome})
  }
  if(s.windlass&&s.windlass!=='None'){
    const p=station(s,.929)
    for(const [h,r,m] of [[.025,.202,carbon],[.073,.174,chrome],[.12,.125,ink],[.18,.162,chrome],[.236,.105,chrome]])add(new T.CylinderGeometry(r,r,.056,40),m,p.x,p.y+h,0)
    for(let i=0;i<14;i++)add(new T.TorusGeometry(.023,.006,6,12),chrome,p.x+.17+i*.059,p.y+.097+i*.004,0).rotation.x=i%2*Math.PI/2
  }
  if(s.anchor&&s.anchor!=='None'){
    const a=L/2
    soft(a-.092,2.054,0,.69,.098,.165,chrome)
    rod([a+.225,2.09,0],[a+.14,1.32,0],.044,chrome)
    add(new T.TorusGeometry(.267,.022,10,40,Math.PI),chrome,a+.14,1.33,0).rotation.y=Math.PI/2
    for(const side of [-1,1])soft(a+.147,1.313,side*.134,.427,.034,.284,chrome,.015).rotation.x=.32*side
  }
  for(let i=0;i<Number(s.holders);i++){
    const side=i%2?1:-1,z=side*(B*.405-.111),u=stern+1.14+Math.floor(i/2)*.735
    const at=t=>[u-.48*t,1.21+2.48*t,z+side*.78*t]
    rod(at(0),at(.187),.047,chrome);rod(at(.18),at(.33),.026,ink);rod(at(.31),at(1),.009,carbon)
    add(new T.CylinderGeometry(.068,.068,.074,24),stripe,...at(.27)).rotation.z=Math.PI/2
    for(let j=4;j<10;j++)add(new T.TorusGeometry(.021,.003,5,12),chrome,...at(j/10))
  }
  if(s.accessory&&s.accessory!=='None'){
    const cooler=s.accessory==='Cooler'
    soft(stern+1.34,1.625,0,2.34,.22,1,teak)
    soft(stern+1.38,1.999,0,.66,.53,.946,cooler?white:ink,.071)
    soft(stern+1.38,2.287,0,.71,.072,1.02,white)
    if(!cooler){
      soft(stern+1.38,2.332,.169,.48,.024,.498,teak)
      add(new T.CylinderGeometry(.131,.13,.024,32),chrome,stern+1.38,2.332,-.241)
    }
  }
  if(s.audio==='Premium')for(const sign of [-1,1])for(const u of [-2.93,-.9]){
    const z=sign*1.77
    add(new T.CylinderGeometry(.132,.132,.063,32),ink,u,2.024,z-sign*.88).rotation.x=Math.PI/2
    add(new T.TorusGeometry(.119,.008,8,40),chrome,u,2.024,z-sign*.92)
    for(let j=-4;j<=4;j++)rod([u-.075,2.024+j*.019,z-sign*.92],[u+.075,2.024+j*.019,z-sign*.92],.003,chrome)
  }
}

export function craftMesh(name,x,l,b,{add,soft,rod,line,ink,teak,white,carbon,chrome}){
  if(name.startsWith('Highfield')){
    const tube=new T.MeshStandardMaterial({color:0xced3cf,roughness:.57})
    add(new T.SphereGeometry(.19,28,16),tube,x,1.12,1.11)
    for(const side of [-1,1]){
      const u=x+side*(b/2-.19)
      rod([u,1.01,-l/2+.19],[u,1.01,.54],.19,tube)
      add(new T.SphereGeometry(.19,28,16),tube,u,1.01,-l/2+.19)
      line([[u,1.01,.5],[u-side*.075,1.06,.81],[x+side*.31,1.1,1.04],[x,1.12,1.11]],.19,tube)
      for(const z of [-.91,-.51,.21])add(new T.TorusGeometry(.19,.009,8,36),ink,u,1.01,z)
      line([[u+side*.183,1.026,-1.102],[u+side*.184,1.026,.45],[u+side*.125,1.071,.831],[x+side*.347,1.104,1.20],[x,1.12,1.286]],.013,ink)
      for(const start of [-.89,-.315]){
        line([[u,1.20,start],[u+side*.084,1.23,start+.21],[u,1.20,start+.47]],.012,ink)
        for(const z of [start,start+.47])soft(u,1.198,z,.081,.012,.061,ink)
      }
      soft(u,1.199,-.33,.065,.032,.245,ink,.014)
    }
    soft(x,.811,0,1.03,.165,2.14,white,.076)
    soft(x,.926,-.06,.84,.09,1.85,teak)
    soft(x,1.145,.01,.99,.058,.26,white,.024)
    soft(x,1.014,-.96,.976,.424,.069,carbon)
  }else if(name.startsWith('Sea-Doo')){
    const coral=new T.MeshStandardMaterial({color:0xe55324,roughness:.32})
    // Symmetric hull sections from transom to stem, metres across the platform.
    const verts=[],idx=[],N=52
    for(let j=0;j<=N;j++){
      const t=j/N,w=.585*(.86+.14*Math.sin(t*4))*Math.sqrt(1-t**6),z=l*(t-.5)
      const y=.73+.26*t**4
      for(const [dx,dy] of [[0,0],[-.79,.09],[-1,.246],[-.84,.343],[.84,.343],[1,.246],[.79,.09],[0,0]])verts.push(x+w*dx,y+dy,z)
      if(j)for(let k=0;k<7;k++){const a=(j-1)*8+k;idx.push(a,a+1,a+8,a+8,a+1,a+9)}
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(idx);geo.computeVertexNormals()
    const shell=ink.clone();shell.side=T.DoubleSide;add(geo,shell)
    soft(x,.953,-1.382,.839,.23,.063,carbon)
    soft(x,1.166,-.181,.504,.255,1.98,coral,.12)
    soft(x,1.352,-.27,.469,.201,1.554,carbon,.099).rotation.x=-.095
    soft(x,1.38,.77,.737,.296,.878,coral,.145).rotation.x=.08
    soft(x,1.55,.675,.412,.171,.52,ink,.08)
    rod([x,1.49,.55],[x,1.75,.36],.074,ink)
    for(const side of [-1,1]){
      rod([x,1.74,.36],[x+side*.35,1.754,.29],.026,chrome)
      rod([x+side*.22,1.747,.315],[x+side*.35,1.754,.29],.04,ink)
      line([[x+side*.43,1.08,-1.33],[x+side*.565,1.1,-.32],[x+side*.49,1.16,.72],[x+side*.27,1.27,1.21],[x,1.32,1.39]],.021,coral)
    }
  }else soft(x,1.05,0,b,.66,l,new T.MeshStandardMaterial({color:0x669b99,transparent:true,opacity:.54}),.061)
}
