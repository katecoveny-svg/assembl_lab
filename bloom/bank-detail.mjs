// Garden-scale rather than aerial detail. One repeating, mip-filtered field of
// thatch under actual blades. The edge of the water follows the brush contours.
import {rng} from './meadow.mjs?v=bed1'
const {sin,cos,abs,max,min}=Math

export function undergrowth(T){
 const canvas=document.createElement('canvas'),r=rng(654)
 canvas.width=canvas.height=320
 const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
 ctx.fillStyle='#4d5130';ctx.fillRect(0,0,320,320)
 const range=['#454928','#4e5525','#687638','#7a7d3f','#5f7127','#90904a','#344423','#9d914f','#526839','#59753e','#38472a']
 for(let i=0;i<11000;i++){
   const x=r()*320,y=r()*320,t=r()*6.28
   const h=4+14*r(),dx=h*cos(t),dy=h*sin(t),w=.045+.085*r()
   ctx.fillStyle=range[Math.floor(r()*range.length)]
   ctx.globalAlpha=.55+r()*.41
   // Wrap both coordinates. Mipmapped edges remain seamless at grazing angles.
   const wrapX=x<19?320:x>301?-320:0,wrapY=y<19?320:y>301?-320:0
   for(let j=0;j<=(wrapX?1:0);j++)for(let k=0;k<=(wrapY?1:0);k++){
     const a=x+j*wrapX,b=y+k*wrapY
     ctx.beginPath();ctx.moveTo(a-w*dy,b+w*dx);ctx.lineTo(a+w*dy,b-w*dx)
     ctx.quadraticCurveTo(a+.48*dx+dy*.11,b+.48*dy-dx*.11,a+dx,b+dy);ctx.fill()
   }
 }
 const t=new T.CanvasTexture(canvas)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace
 return t
}

export function verge(T,scene,mobile,rockMap){
 // Folded grass strips and shingle share the same root heights as the brush.
 // No per-frame scattering or shadow-map redraw for a moving camera.
 const empty=new T.Object3D(),color=new T.Color()
 const g=new T.BufferGeometry()
 const pos=[],vcol=[]
 const r=rng(3473)
 for(let i=0;i<6;i++){
   const angle=r()*6.28,H=.45+.63*r(),x=(r()-.5)*.56,z=(r()-.5)*.56
   const w=.028+.046*r(),dx=w*sin(angle),dz=-w*cos(angle),k=.23+r()*.56
   const a=k*cos(angle),b=k*sin(angle),f=.68+r()*.62
   pos.push(x-dx,-.13,z-dz,x+dx,-.13,z+dz,x+a+.22,H,z+b)
   vcol.push(.27*f,.31*f,.19*f,.55*f,.68*f,.46*f,1.25*f,1.24*f,.85*f)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(vcol,3))
 const flat=new Float32Array(pos.length)
 for(let i=0;i<flat.length;i+=3)flat[i+1]=1
 g.setAttribute('normal',new T.BufferAttribute(flat,3))
 const gm=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 gm.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')}
 const maxTufts=mobile?4400:9300
 const grass=new T.InstancedMesh(g,gm,maxTufts)
 grass.receiveShadow=true
 scene.add(grass)
 const stones=[]
 for(let k=0;k<3;k++){
   const b=new T.IcosahedronGeometry(1,k===0?0:2)
   const a=b.attributes.position
   for(let i=0;i<a.count;i++){
     let x=a.getX(i),y=a.getY(i),z=a.getZ(i)
     const f=1+.12*sin(3.2*x+1.71*y+2*k)+.083*sin(2.9*y-5*z+k)+.045*cos(3*x-5*z+k)
     a.setXYZ(i,x*f+.17*y,y*f*(1-.22*abs(y))+.11*x,z*f-.09*x)
   }
   // Blend the deformed facets with radial normals across the UV seams.
   b.computeVertexNormals()
   const normals=b.attributes.normal
   const round=new T.Vector3(),normal=new T.Vector3()
   for(let i=0;i<a.count;i++){
     round.fromBufferAttribute(a,i).normalize()
     normal.fromBufferAttribute(normals,i).lerp(round,k?.89:.51).normalize()
     normals.setXYZ(i,normal.x,normal.y,normal.z)
   }
   const m=new T.MeshLambertMaterial({map:rockMap})
   m.onBeforeCompile=s=>{
     s.vertexShader='varying vec3 stonePos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstonePos=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;')
     s.fragmentShader='varying vec3 stonePos;\n'+s.fragmentShader.replace('#include <map_fragment>',`
       vec3 n=normalize(cross(dFdx(stonePos),dFdy(stonePos)));
       vec3 w=n*n;w*=w;w/=dot(w,vec3(1.));
       vec3 c=texture2D(map,stonePos.yz*1.5).rgb*w.x+texture2D(map,stonePos.zx*1.5).rgb*w.y+texture2D(map,stonePos.xy*1.5).rgb*w.z;
       float grain=dot(c,vec3(.24,.68,.08));
       vec3 seam=texture2D(map,(stonePos.xz+stonePos.y*vec2(.51,.8))*5.7).rgb;
       diffuseColor.rgb*=(.31+grain*3.1+seam.g*1.22)*vec3(.94,1.,1.06);
       float wet=1.-smoothstep(.003,.052,stonePos.y);
       diffuseColor.rgb*=mix(vec3(1.),vec3(.39,.58,.61),wet);
       diffuseColor.rgb+=vec3(.001,.025,.03)*clamp(-stonePos.y*8.,0.,1.);
     `)
   }
   const batch=new T.InstancedMesh(b,m,k?450:2200)
   batch.castShadow=k!==0;batch.receiveShadow=true;stones.push(batch);scene.add(batch)
 }
 function place(batch,x,y,z,sx,sy,sz,tone,angle,pitch,roll){
   if(batch.count>=batch.instanceMatrix.count)return
   empty.position.set(x,y,z);empty.scale.set(sx,sy,sz);empty.rotation.set(pitch,angle,roll,'YXZ');empty.updateMatrix()
   batch.setMatrixAt(batch.count,empty.matrix);batch.setColorAt(batch.count++,tone)
 }
 const contact=[]
 function rebuild(model){
   contact.length=0
   const random=rng(702),f=model.height
   for(const b of [grass,...stones])b.count=0
   for(let i=0;i<maxTufts;i++){
     const x=(random()-.5)*9.3,z=(random()-.55)*6.3,y=f(x,z)
     const a=random(),b=random(),c=random(),d=random()
     if(y<.051)continue
     const patch=.5+.23*sin(8*x-3*z+sin(6*z))+.19*cos(9*z+x*5)+.13*sin(23*x-7*z)
     if(patch<.12)continue
     const h=.018+.044*a+patch*.046+max(0,.109-y)*1.05
     color.setHex(b<.12?0xaf9f69:b<.34?0x788744:0x638047).multiplyScalar(.59+.56*c+.34*patch)
     place(grass,x,y-.006,z,h*.95,h,h*.95,color,d*6.28,0,0)
   }
   if(model.pools.some(p=>!p.dry)){
     // Stable world-space candidates. Water edits only affect nearby stones.
     const r=rng(405),hues=[0x898780,0x70716c,0x606461,0x848177,0x5b615b,0x898781]
     for(let i=0;i<10400;i++){
       const x=r()*11-5.5,z=r()*6.3-3.6,y=f(x,z),a=r(),b=r(),c=r(),d=r(),e=r()
       if(y<-.21||y>.084)continue
       if(y>-.005&&min(f(x-.24,z),f(x+.24,z),f(x,z-.24),f(x,z+.24))>-.008)continue
       const drift=.43+.20*sin(4*x+6*z)+.25*sin(7*x-3*z)+.14*cos(15*x+8*z)
       let big=drift>.27&&b>.782&&y>-.08
       if(!big&&e>drift+.31)continue
       const radius=(.044+.164*a*a)*(1.+d*.58)
       if(big&&contact.some(([cx,cz,r])=>(cx-x)**2+(cz-z)**2<(.86*(r+radius))**2))big=false
       const h=big?.044+.164*a*a:.012+.046*a*a
       if(big)contact.push([x,z,radius])
       color.setHex(hues[Math.floor(c*6)]).multiplyScalar(.72+.54*d)
       place(stones[big?(c>.5?1:2):0],x,y-.065*h,z,h*(1.+d*.58),h*(.58+c*.36),h*(.52+e*.66),color,b*32,d*.38-.19,e*.48-.24)
     }
   }
   for(const b of [grass,...stones]){
     b.visible=b.count>0;b.instanceMatrix.needsUpdate=true
     if(b.instanceColor)b.instanceColor.needsUpdate=true
     b.computeBoundingSphere()
   }
 }
 rebuild.contact=contact
 return rebuild
}
