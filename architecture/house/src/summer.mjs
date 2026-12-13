import * as T from 'three'

export const summerEvenings=['Late afternoon','Dusk']
export const louvreOptions=['Open','Half shade','Closed']
export const lidOptions=['Closed','Open']
export const louvreAngle=(name)=>[Math.PI*.46,Math.PI*.26,0][Math.max(0,louvreOptions.indexOf(name))]
export const lidAngle=(name)=>name==='Open'?-1.82:0
export const summerFits=s=>s.deck>=2.7

export function summerTerrace(s,{root,add,box,rod,finish}){
  // Unbranded conceptual models. The study doesn't imply fit, clearances,
  // approvals, supply or installation for a particular appliance.
  const left=-s.width*.435, z=s.deck*.49, canopy=-s.width*.235
  const black=finish('#323936'),cedar=finish('#b1926d',true),sand=finish('#d7c9a7')
  const stone=finish('#c4ac8a'),green=finish('#58694b'),clay=finish('#a85236')
  const inner=new T.MeshStandardMaterial({color:0x242926,roughness:.64,metalness:.68})
  const steel=new T.MeshStandardMaterial({color:0x8f9893,roughness:.27,metalness:.81})
  const lid=new T.MeshStandardMaterial({color:0x323936,roughness:.29,metalness:.64})
  const cabinet=finish('#62513b',true)
  const hinge=new T.Group()
  hinge.position.set(left,.965,z-.28)
  root.add(hinge)
  // Sculpted lid with its joint along the rear edge, rather than a
  // decorative block that translates out of its housing.
  const contour=new T.Shape()
  contour.moveTo(0,0)
  contour.lineTo(0,.105)
  contour.bezierCurveTo(.035,.248,.177,.292,.304,.285)
  contour.bezierCurveTo(.434,.279,.545,.175,.561,.057)
  contour.lineTo(.568,0)
  contour.closePath()
  const hood=new T.ExtrudeGeometry(contour,{depth:.716,bevelEnabled:true,bevelThickness:.012,bevelSize:.013,bevelSegments:3,curveSegments:26})
  hood.rotateY(-Math.PI/2)
  hood.translate(.358,0,0)
  const body=add(hood,lid,0,0,0)
  hinge.add(body)
  function lidBox(x,y,z,w,h,d,m){const part=box(x,y,z,w,h,d,m);hinge.add(part);return part}
  lidBox(0,.063,.575,.64,.032,.028,steel)
  for(const side of [-1,1])lidBox(side*.285,.062,.558,.033,.024,.08,steel)
  const dial=add(new T.CylinderGeometry(.035,.035,.014,24),steel,0,.135,.519)
  dial.rotation.x=1.23
  hinge.add(dial)
  box(left,.438,z,.754,.75,.565,cabinet)
  box(left,.066,z,.79,.067,.583,black)
  for(const side of [-1,1]){
    box(left+side*.189,.468,z+.295,.365,.634,.039,cabinet)
    for(let i=0;i<6;i++)box(left+side*.19+(i-2.5)*.055,.459,z+.321,.042,.591,.022,cedar)
    box(left+side*.075,.695,z+.34,.092,.014,.036,steel)
  }
  box(left,.870,z,.773,.178,.562,inner)
  box(left,.955,z,.757,.028,.569,steel)
  for(let i=0;i<17;i++)box(left+(i-8)*.039,.971,z,.010,.021,.478,inner)
  for(const side of [-1,1])box(left+side*.36,.961,z,.022,.028,.55,steel)
  for(let i=0;i<4;i++)add(new T.CylinderGeometry(.027,.028,.028,24),steel,left+(i-1.5)*.122,.87,z+.299).rotation.x=Math.PI/2
  // Outdoor prep counter, a shallow ceramic dish, citrus and a linen towel.
  const prep=left+.89
  box(prep,.434,z,1.03,.835,.53,cabinet)
  for(let i=0;i<17;i++)box(prep+(i-8)*.057,.456,z+.279,.043,.668,.024,cedar)
  box(prep,.872,z,1.067,.069,.577,stone)
  const platter=[[.037,0],[.094,.007],[.153,.028],[.176,.046],[.176,.054],[.162,.054],[.119,.028],[.038,.016]]
  add(new T.LatheGeometry(platter.map(v=>new T.Vector2(...v)),36),sand,prep+.22,.913,z+.067)
  const citrus=[finish('#dfa747'),finish('#a5a14d'),finish('#d78548')]
  for(let i=0;i<5;i++){
    const t=2.43*i
    const fruit=add(new T.SphereGeometry(.045,18,10),citrus[i%3],prep+.22+.077*Math.cos(t),.969+.014*(i%2),z+.067+.082*Math.sin(t))
    fruit.scale.set(1,.83,.94)
  }
  box(prep-.26,.919,z+.052,.201,.019,.363,green).rotation.y=.12
  for(let j=0;j<4;j++)box(prep-.305+j*.025,.931,z+.053,.004,.003,.351,sand).rotation.y=.12
  const low=.76, high=s.deck-.32, cy=2.51, span=Math.min(2.55,s.width*.188)
  const blades=[]
  // A separate shade bay over the table, away from the freestanding grill.
  for(const ix of [-1,1])for(const pz of [low,high]){
    box(canopy+ix*span/2,cy*.5,pz,.083,cy,.083,black)
    box(canopy+ix*span/2,.033,pz,.147,.018,.147,black)
  }
  for(const ix of [-1,1])box(canopy+ix*span/2,cy,(high+low)/2,.099,.147,high-low+.10,black)
  for(const pz of [low,high])box(canopy,cy,pz,span+.089,.147,.113,black)
  const n=Math.max(6,Math.ceil((high-low)/.218))
  for(let i=0;i<n;i++){
    const step=(high-low)/n
    const blade=box(canopy,cy+.024,low+(i+.5)*step,span-.093,.041,step-.012,cedar)
    blades.push(blade)
  }
  const tz=s.deck*.60,x=canopy
  for(const dx of [-.52,.52])for(const dz of [-.27,.27])rod([x+dx,.025,tz+dz],[x+dx*.82,.735,tz+dz],.025,black)
  box(x,.764,tz,1.42,.047,.75,cedar)
  for(const side of [-1,1]){
    const cz=tz+side*.601
    for(const dx of [-.192,.192])for(const dz of [-.152,.152])rod([x+dx,.02,cz+dz],[x+dx*.88,.44,cz+dz*.91],.016,black)
    box(x,.448,cz,.443,.077,.378,sand)
    box(x,.629,cz+side*.164,.43,.293,.052,green)
  }
  const cup=[new T.Vector2(.043,0),new T.Vector2(.052,.019),new T.Vector2(.059,.102),new T.Vector2(.054,.104),new T.Vector2(.049,.018)]
  for(const side of [-1,1])add(new T.LatheGeometry(cup,28),clay,x+side*.317,.79,tz+side*.082)
  if(s.time==='Dusk'){
    const lamp=new T.MeshStandardMaterial({color:0xffd8a4,emissive:0xffa853,emissiveIntensity:2.8})
    box(canopy,cy-.086,low+.022,span-.19,.014,.026,lamp)
    const light=new T.PointLight(0xffbc79,8,5,1.7)
    light.position.set(canopy,cy-.26,low+.29)
    root.add(light)
  }
  return {
    targets:[lidAngle(s.grillLid),louvreAngle(s.louvres)],
    set(angles){hinge.rotation.x=angles[0];for(const blade of blades)blade.rotation.x=angles[1]}
  }
}
