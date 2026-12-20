// The galley fits between the stacking doors and the living room. Work in
// local metres above the kitchen floor and merge into the house finish bins.
export function kitchen({T,low,PI,sin,cos,V,walnut,stone,light,surface,shadeRoom,
 floor,member,box,cylinder,turn,contact,lamp,clay,bronz,paint,fibre}){
 const oak=surface(0xffe8d6,.43,0,walnut,.0019)
 const shell=surface(0xfff8ed,.36,0,stone,.0013)
 const graphite=surface(0xffffff,.265,.61)
 const smoke=surface(0x293134,.114,.36,null,0,{envMapIntensity:1.65})
 // Reuse the house's contact and indirect light field for each new finish.
 for(const material of [oak,shell,graphite])shadeRoom(material)
 const woodFinish=oak.onBeforeCompile
 oak.customProgramCacheKey=()=>'galley-wood'
 oak.onBeforeCompile=s=>{
  woodFinish(s)
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float woodValue=dot(diffuseColor.rgb,vec3(.24,.56,.2));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(woodValue),.39);
  `)
 }
 // The smoked glass catches the aperture and reflected pendant diffusers.
 // Use the viewer's ray rather than drawing fixed streaks on the appliance.
 smoke.onBeforeCompile=s=>{
  s.uniforms.kitchenDimming=light
  s.fragmentShader='uniform float kitchenDimming;\n'+s.fragmentShader
  .replace('#include <opaque_fragment>',`
   vec3 ray=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
   vec3 p=cameraPosition-vViewPosition*mat3(viewMatrix);
   vec3 hit=p+ray*(2.79-p.z)/max(.01,ray.z);
   float trim=abs(fract((hit.x+9.46)/2.44)-.5);
   float frame=smoothstep(.465,.5,trim);
   float reveal=smoothstep(-9.51,-9.46,hit.x)*(1.-smoothstep(5.6,5.68,hit.y))*smoothstep(3.26,3.37,hit.y);
   vec3 tint=mix(vec3(.024,.028,.031),vec3(.09,.12,.14),smoothstep(-.15,.43,ray.y));
   outgoingLight+=tint*(.28+.65*reveal*(1.-frame))*smoothstep(.07,.24,ray.z);
   vec3 toLamp=vec3(p.x< -1.32?-2.062:-.578,4.941,-.809)-p;
   float hot=1.-smoothstep(.072,.123,length(cross(toLamp,ray)));
   outgoingLight+=max(0.,sign(dot(ray,toLamp)))*hot*vec3(.61,.43,.24)*kitchenDimming;
   #include <opaque_fragment>`)
 }
 const b=(m,x,y,z,w,h,d,c,r=0,a=0,k=1)=>box(m,x,y+floor,z,w,h,d,c,r,a,k)
 const c=(m,x,y,z,r,h,col,rt=r,n)=>cylinder(m,x,y+floor,z,r,h,col,rt,n)
 const spin=(m,x,y,z,pts,col)=>turn(m,x,y+floor,z,pts,col)
 const mesh=(m,g,x,y,z,col,k=1,uv=0)=>member(m,g,x,floor+y,z,col,k,uv)
 const shadow=(x,y,z,w,d)=>contact(x,floor+y,z,w,d)
 const up=V(0,1,0)
 function rod(m,a,b,r,col,rt=r,n=8){
  const end=V(...b),start=V(...a)
  const centre=end.clone().lerp(start,.5),v=end.sub(start)
  const g=new T.CylinderGeometry(rt,r,v.length(),n)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v.normalize()))
  mesh(m,g,...centre.toArray(),col,1,m===oak?2:0)
 }
 function bend(m,pts,r,col,n=16){
  const path=new T.CatmullRomCurve3(pts.map(v=>V(...v)))
  mesh(m,new T.TubeGeometry(path,n,r,low?5:8),0,0,0,col)
 }
 function loop(m,x,y,z,r,d,col){
  mesh(m,new T.TorusGeometry(r,d,low?5:8,low?24:40).rotateX(PI/2),x,y,z,col)
 }
 const iron=0x302d29,steel=0xb7b5a9,bronze=0xd4af76,bone=0xf9f3e2,espresso=0x674f41
 // Recessed plinths, veneer faces with shadow gaps, and a tall rear
 // appliance wall framing the end of the stone worktop.
 b(graphite,-8.99,.065,-.01,.67,.13,4.95,iron)
 b(graphite,-8.958,.485,-.01,.77,.75,5.03,iron)
 const finish=0xe7d9c2
 for(let i=0;i<7;i++){
  const z=-2.165+i*.714
  for(const [y,h] of [[.302,.374],[.606,.218],[.8,.149]]){
   b(oak,-8.545,y,z,.054,h,.708,finish,.002)
  }
  b(graphite,-8.509,.715,z,.017,.014,.706,iron)
 }
 // Tile the worktop around the actual bowl opening.
 const work=(x0,x1,z0,z1)=>b(shell,(x0+x1)/2,.9,(z0+z1)/2,x1-x0,.048,z1-z0,bone)
 work(-9.371,-8.481,-2.562,.145)
 work(-9.371,-8.481,.799,2.527)
 work(-9.371,-9.027,.145,.799)
 work(-8.607,-8.481,.145,.799)
 b(shell,-9.153,1.278,-.018,.044,.71,5.09,0xefece4)
 // A narrow brass shelf breaks the long splashback above the prep area.
 b(graphite,-8.988,1.567,-.018,.312,.027,5.03,0x847258)
 b(lamp,-8.899,1.551,-.018,.022,.006,4.971)
 b(oak,-9.23,2.018,-.032,.349,.875,5.045,0x54473b)
 for(let i=0;i<8;i++){
  const z=-2.229+i*.628
  if(i===2||i===3||i===4)continue
  b(oak,-8.925,2.032,z,.402,.818,.621,finish,.004)
  b(graphite,-8.724,1.629,z,.009,.004,.589,iron)
 }
 b(oak,-8.96,1.963,-.346,.338,.031,1.878,0xffe8ce)
 b(lamp,-8.851,1.944,-.346,.018,.006,1.847)
 b(oak,-8.943,2.429,-.346,.374,.046,1.878,0xf4ddca)
 b(oak,-8.955,1.216,2.322,.914,2.427,.448,finish)
 b(oak,-8.968,1.224,2.558,.93,2.448,.026,finish)
 b(graphite,-8.97,2.442,.001,.861,.04,5.09,iron)
 b(graphite,-7.69,.05,-2.93,3.485,.103,.506,iron)
 b(graphite,-7.69,1.26,-2.895,3.49,2.334,.595,0x171716)
 const front=-2.548
 for(let i=0;i<6;i++){
   const x=-9.162+i*.584
   if(i===3){
    for(const [y,h] of [[.303,.389],[.619,.222],[2.152,.554]])b(oak,x,y,front,.576,h,.056,finish,.003)
   }else{
    b(oak,x,1.27,front,.576,2.318,.056,finish,.003)
   }
   if(i===4||i===5){
    const u=x+(i===4?.246:-.246)
    b(graphite,u,1.146,front+.083,.014,.872,.021,bronze,.005)
    for(const y of [.747,1.539])b(graphite,u,y,front+.049,.014,.016,.053,bronze)
   }
 }
 // Flush double oven with rebated black glazing, door seals,
 // brushed metal rails, concentric controls and minute display.
 const bank=-9.162+3*.584
 for(const y of [1.022,1.59]){
  const z=-2.501
  b(graphite,bank,y,z-.018,.58,.559,.052,0x222322,.005)
  b(smoke,bank,y-.051,z+.011,.562,.428,.017,0xffffff,.004)
  for(let i=0;i<3;i++)b(graphite,bank,y-.192+i*.042,z+.023,.422,.004,.004,0x594f41)
  for(const side of [-1,1])b(graphite,bank+side*.249,y-.052,z+.022,.027,.406,.003,0x292623)
  b(smoke,bank,y+.216,z+.009,.564,.101,.019)
  for(const side of [-1,1]){
   const x=bank+.211*side
   rod(graphite,[x,y+.218,z+.014],[x,y+.218,z+.047],.028,steel,.026,18)
   rod(graphite,[x,y+.218,z+.047],[x,y+.218,z+.049],.022,iron,.022,16)
   b(graphite,x,y+.151,z+.041,.021,.023,.064,steel)
   b(graphite,bank,y+side*.273,z+.019,.57,.009,.01,steel)
  }
  b(graphite,bank,y+.152,z+.082,.522,.022,.032,steel,.008)
  b(graphite,bank,y+.229,z+.022,.064,.004,.002,0xece7d7)
  for(const u of [-.026,-.013,.013,.026])b(graphite,bank+u,y+.212,z+.023,.007,.01,.002,0xfaf2e5)
 }
 // Half-round fluted walnut island, three open splayed counter seats.
 const ix=-7.009,iz=-.018
 function slab(m,y,w,h,d,r,col){
  const s=new T.Shape(),a=w/2,f=d/2
  s.moveTo(-a+r,-f);s.lineTo(a-r,-f);s.quadraticCurveTo(a,-f,a,-f+r)
  s.lineTo(a,f-r);s.quadraticCurveTo(a,f,a-r,f);s.lineTo(-a+r,f)
  s.quadraticCurveTo(-a,f,-a,f-r);s.lineTo(-a,-f+r);s.quadraticCurveTo(-a,-f,-a+r,-f)
  const g=new T.ExtrudeGeometry(s,{depth:h-.008,bevelThickness:.004,bevelSize:.004,bevelSegments:1,curveSegments:low?4:9})
  g.rotateX(-PI/2)
  mesh(m,g,ix,y+.004,iz,col,1,1)
 }
 slab(shell,.859,1.17,.057,3.246,.031,0xf7f5ed)
 // A folded concrete cheek, with a timber end to the island.
 const cheek=new T.BoxGeometry(.049,.793,1.97),pos=cheek.attributes.position
 for(let i=0;i<pos.count;i++){
   if(pos.getY(i)<0)pos.setX(i,pos.getX(i)-.24)
   if(pos.getZ(i)<0&&pos.getY(i)<0)pos.setZ(i,pos.getZ(i)+.52)
 }
 cheek.computeVertexNormals()
 mesh(shell,cheek,ix+.533,.456,.581,0xd1c8bc,1,1)
 b(oak,ix,.921,-1.002,1.171,.017,1.254,0xe8b580,.004)
 slab(graphite,.837,1.052,.022,3.139,.175,iron)
 b(oak,ix-.013,.456,iz,.634,.772,2.39,0x846f5b)
 b(graphite,ix-.013,.051,iz,.52,.102,2.76,iron)
 for(let j=0;j<52;j++){
  const z=iz-1.175+j*.046
  b(oak,ix+.308,.46,z,.037,.761,.038,j%3?0xc8b298:0xc9b89f)
 }
 for(const sign of [1,-1]){
  const z=iz+sign*1.194
  c(oak,ix-.013,.453,z,.317,.776,espresso,.317,low?20:32)
  for(let n=0;n<23;n++){
   const a=PI*n/22
   b(oak,ix-.013+.319*cos(a),.457,z+.319*sin(a),.027,.76,.038,0xdcc4ac,0,-a)
  }
 }
 for(let i=0;i<3;i++){
  const x=-6.293+.037*sin(2*i),z=-.982+i*.934
  const swivel=[-.109,.036,.172][i]
  const position=(u,y,v)=>[x+u*cos(swivel)+v*sin(swivel),y,z-u*sin(swivel)+v*cos(swivel)]
  for(const s of [-1,1])for(const t of [-1,1]){
   const foot=position(s*.177,.018,t*.167)
   rod(oak,foot,position(s*.115,.638,t*.124),.014,0xccaf90,.022)
   c(graphite,...foot,.015,.035,bronze)
  }
  for(const side of [-1,1]){
   rod(graphite,position(-.161,.215,side*.155),position(.161,.215,side*.155),.008,bronze)
   rod(oak,position(.136,.568,side*.124),position(.197,.86,side*.137),.017,0xc3a98b)
  }
  rod(graphite,position(-.16,.213,-.156),position(-.16,.213,.156),.011,bronze)
  spin(oak,x,.602,z,[[0,0],[.151,0],[.209,.032],[.217,.046],[.21,.052],[0,.053]],0xc4ac92)
  spin(fibre,x,.65,z,[[0,0],[.181,0],[.209,.016],[.21,.041],[.203,.054],[.162,.062],[0,.066]],0xa3a18b)
  loop(oak,x,.682,z,.211,.002,0x94795e)
  // Fanned cane tenoned into the seat and the underside of the
  // steam-bent oak crest. Keep both ends buried as the stool swivels.
  for(let j=-7;j<=7;j++){
   const a=j*.124
   if(Math.abs(j)===5)continue
   const lo=position(.207*cos(a),.641,.207*sin(a))
   const hi=position(.227*cos(a),.862+1.91*(.042*cos(a)-.022)-.022,.237*sin(a))
   rod(oak,lo,hi,.0053,j%2?0xffda99:0xe8bb82,.0041,low?4:6)
  }
  const profile=[]
  for(let j=0;j<=12;j++){
    const a=(j-6)*.197
    profile.push(V(...position(.227*cos(a),.84+.042*cos(a),.237*sin(a))))
  }
  const g=new T.TubeGeometry(new T.CatmullRomCurve3(profile),low?12:20,.023,low?8:12)
  g.translate(0,-.862,0);g.scale(1,1.91,1);g.translate(0,.862,0)
  mesh(oak,g,0,0,0,0xe3c4a4,1,3)
  for(const tip of [profile[0],profile[12]]){
   mesh(oak,new T.SphereGeometry(.023,8,6).scale(1,1.91,1),tip.x,(tip.y-.862)*1.91+.862,tip.z,0xe3c4a4,1,3)
  }
  shadow(x,0,z,.85,.899)
 }
 // Opal diffuser and spun bronze shade, suspended in line with the island.
 for(const sign of [-1,1]){
  const z=iz+sign*.742
  const soffit=sign>0?2.704:2.48
  c(graphite,ix,soffit-.012,z,.053,.026,iron)
  c(graphite,ix,(2.417+soffit)*.5,z,.004,soffit-2.417,iron)
  c(graphite,ix,2.142,z,.004,.589,iron)
  c(graphite,ix,1.978,z,.014,.041,iron)
  c(graphite,ix,1.905,z,.033,.118,bronze)
  spin(graphite,ix,1.753,z,[[.235,0],[.244,.008],[.202,.021],[.108,.072],[.069,.092],[.048,.11],[.011,.113]],0x81725d)
  spin(bronz,ix,1.75,z,[[0,.006],[.19,.011],[.24,.005],[.24,.009],[.206,.015],[0,.012]],0xbb915d)
  mesh(lamp,new T.SphereGeometry(.082,low?13:22,low?9:13).scale(1,.96,1),ix,1.741,z)
 }
 // A cut-through worktop with the sink beneath the stone lip.
 const sinkZ=.472
 b(graphite,-8.817,.882,sinkZ,.42,.009,.655,0x655b4c)
 for(const sign of [-1,1]){
  b(graphite,-8.817+sign*.21,.9,sinkZ,.009,.051,.657,0x837663)
  b(graphite,-8.817,.9,sinkZ+sign*.327,.42,.051,.008,0xa89d8e)
 }
 c(graphite,-8.945,.888,sinkZ,.04,.004,iron)
 c(graphite,-8.945,.89,sinkZ,.034,.004,steel)
 const tap=-9.074
 c(graphite,tap,.935,sinkZ,.036,.023,bronze)
 bend(graphite,[[tap,.937,sinkZ],[tap,1.129,sinkZ],[tap+.009,1.257,sinkZ],[tap+.055,1.302,sinkZ],
   [tap+.133,1.311,sinkZ],[tap+.194,1.276,sinkZ],[tap+.211,1.217,sinkZ],[tap+.211,1.184,sinkZ]],.012,bronze,23)
 c(graphite,tap+.211,1.172,sinkZ,.016,.048,bronze)
 c(graphite,tap,.983,sinkZ-.115,.018,.11,bronze)
 rod(graphite,[tap,1.023,sinkZ-.115],[tap+.092,1.023,sinkZ-.115],.007,bronze)
 // Flush induction surface and etched zones on the centreline.
 b(smoke,ix-.114,.923,iz,.557,.012,.801,0xffffff,.005)
 for(const [x,z,r] of [[-.121,-.216,.109],[-.121,.196,.124],[.112,-.158,.092],[.112,.148,.092]]){
  loop(graphite,ix-.114+x,.93,iz+z,r,.0017,0x8c867a)
 }
 for(let j=0;j<7;j++)c(graphite,ix-.114,.93,iz+(j-3)*.026,.0027,.002,steel)
 b(graphite,ix-.114,.93,iz-.135,.012,.002,.041,0xae6e36)
 // Ceramic vessels on open shelves. Rings, feet and interiors have real depth.
 function bottle(x,y,z,h,r,col,neck=.52){
  const shape=[[0,0],[.47,0],[.65,.013],[.66,.049],[.97,.21],[1,.42],[.941,.568],[.83,.678],[neck,.816],
   [neck,.976],[neck+.016,.985],[neck+.012,1],[neck-.083,1],[neck-.093,.979],[neck-.096,.82],[.72,.473],[0,.3]]
  spin(clay,x,y,z,shape.map(([a,b])=>[a*r,b*h]),col)
  shadow(x,y,z,r*4,r*3.4)
 }
 function bowls(x,y,z,n,r,col){
  for(let i=0;i<n;i++){
   spin(clay,x,y+i*r*.246,z,[[0,0],[.45,0],[.45,.054],[.758,.23],[.937,.44],[1,.647],[.945,.644],[.83,.422],[.673,.247],[.382,.102],[0,.095]].map(([a,b])=>[a*r,b*r]),col)
  }
  shadow(x,y,z,r*3.65,r*3.6)
 }
 bowls(-8.943,1.581,-.975,4,.102,bone)
 bowls(-8.923,1.581,-.67,3,.114,0xe0d2bf)
 bowls(-8.934,1.981,-.37,3,.082,0x7d6655)
 for(const [y,z,h,r,col] of [[1.58,-.06,.268,.066,0x706652],[1.58,.104,.201,.081,0xc3b398],
  [1.98,-1.0,.314,.091,0xd2c3aa],[1.98,-.788,.221,.069,0x936c56],[1.98,.452,.245,.088,bone]]){
  bottle(-8.951,y,z,h,r,col)
 }
 for(const [z,r,h,col] of [[1.594,.127,.24,bone],[1.849,.092,.196,0x565444],[-1.66,.105,.306,0x403c35]]){
  spin(clay,-8.854,.925,z,[[0,0],[r*.863,0],[r,.021],[r,h-.021],[r*.91,h],[0,h]],col)
  c(oak,-8.854,.932+h,z,r*.97,.018,0xeecc93)
  c(graphite,-8.854,.954+h,z,.016,.025,bronze)
  shadow(-8.854,.925,z,r*4,r*4)
 }
 // Serving board, salt cellar and two stoneware pinch bowls.
 b(oak,-8.884,.943,-.645,.446,.035,.634,0xfff5de,.016,-.154)
 b(oak,-8.83,.943,-.257,.103,.032,.199,0xfff1de,.015,-.154)
 bowls(-8.838,.962,-.748,1,.088,0x535441)
 bowls(-8.852,.962,-.523,1,.068,bone)
 bowlOfFruit()
 function bowlOfFruit(){
  const x=ix+.033,z=1.069,y=.918
  spin(clay,x,y,z,[[0,0],[.082,0],[.084,.018],[.17,.046],[.223,.085],[.244,.126],[.236,.128],[.19,.078],[.107,.049],[0,.035]],0x927445)
  shadow(x,y,z,.862,.889)
  for(let i=0;i<10;i++){
   const a=i*2.398,r=i<6?.14:i<9?.074:.012
   const u=x+cos(a)*r,v=z+sin(a)*r
   const h=y+(i<6?.114:i<9?.156:.222)+.009*cos(i)
   mesh(clay,new T.SphereGeometry(1,low?8:12,low?5:8).scale(.058,.052,.056).rotateX(a),u,h,v,[0xe19533,0xe1a337,0xc8731c,0xd09a26,0xe6c04d,0xf19b24][i%6])
   c(paint,u,h+.051,v,.004,.006,0x625128,.003,6)
   if(i%3===0)mesh(paint,new T.SphereGeometry(1,7,4).scale(.061,.005,.023).rotateZ(-.36).rotateY(a),
    u+.042*cos(a),h+.04,v-.042*sin(a),0x586033)
  }
 }
 // A loose branch cutting. The blade midribs are folded along their length.
 const pot=ix-.021,at=-1.122
 bottle(pot,.918,at,.316,.13,0xb9aa8b,.338)
 const leaves=new T.SphereGeometry(1,7,4)
 for(let j=0;j<6;j++){
  const a=j*2.399,r=.26+.113*sin(11*j+1),h=1.81+.208*sin(j*4+.21)
  const root=V(pot+.014*cos(a),1.177,at+.019*sin(a))
  const tip=V(pot+cos(a)*r,h,at+sin(a)*r)
  const mid=root.clone().lerp(tip,.61);mid.y+=.041
  const path=new T.CatmullRomCurve3([root,mid,tip])
  mesh(paint,new T.TubeGeometry(path,6,.0033,5),0,0,0,0x675336)
  for(let k=0;k<(low?7:12);k++){
   const t=.31+k*(low?.112:.061)
   const v=path.getPoint(t),s=a+k*2.379
   const length=.053+.021*cos(j+k*.12)
   const tilt=.46*sin(s+2.86*j+1)+.15
   const g=leaves.clone().scale(length,.004,.019).rotateZ(tilt).rotateY(-s)
   mesh(paint,g,v.x+cos(s)*length*.86,v.y+length*sin(tilt),v.z+sin(s)*length*.86,k%3===0?0x81905e:0x697647)
  }
 }
 leaves.dispose()
}
