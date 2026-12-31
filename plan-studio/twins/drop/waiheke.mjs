// Scoped to the furnished Waiheke example. World coordinates in metres, Y up.
export const opening = {
  wide: [[-3.1,3.1,17.25],[3.82,1.16,6.75]],
  tall: [[-5.4,3.1,16.4],[1.82,1.09,7.55]]
}
export const rooms = [
  ['Outside', ...opening.wide, ...opening.tall],
  ['The way up',[-13.6,-3.9,14.6],[1.8,.5,5.4]],
  ['On the deck',[-.67,1.57,10.92],[3.55,1.18,6.68]],
  ['The view',[1.6,1.62,10.3],[-20,-2.2,7.2]],
  ['Living room',[4.49,1.52,7.02],[1.14,1.18,3.91]],
  ['Kitchen',[4.54,1.56,3.7],[1.78,1.13,1.12],[4.2,1.6,4.85],[2.42,1.04,1.02]],
  ['Bedroom',[8.24,1.53,4.88],[10.38,.97,6.02],[8.26,1.54,4.86],[10.07,.95,6.25]],
  ['Bathroom',[5.3,1.6,.38],[6.95,1.02,1.9]],
  ['The setting',[-58,33,50],[2,-1,4]]
]
// Enter at the end of the dining table, then pass through the two open
// doors at (5.1,3.835) and (7.75,4.46). Ease the turn before the slider.
const keys=[
 [-2.86,2.8,14.98,3.3,1.13,6.4],[-1.9,2.28,12.78,2.9,1.18,6.5],
 [-.28,1.89,11.29,2.65,1.18,5.97],[.52,1.68,9.8,2.33,1.22,5.12],
 [1.31,1.57,8.46,2.03,1.25,4.2],[1.66,1.56,7.62,2.12,1.2,3.45],
 [2.04,1.56,6.45,2.49,1.15,2.7],[2.93,1.56,5.47,2.82,1.07,1.51],
 [3.57,1.56,4.72,3.63,1.11,1.14],[4.09,1.56,4.12,6.45,1.31,3.47],
 [4.62,1.56,3.86,7.73,1.36,3.84],[5.23,1.56,3.83,8.09,1.32,3.87],
 [6.42,1.56,3.84,8.27,1.3,4.13],[7.2,1.56,3.88,8.76,1.16,5.6],
 [7.67,1.56,4.18,9.29,1.08,5.97],[7.79,1.56,4.57,9.95,1.04,6.3],
 [8.3,1.54,5.12,10.21,.96,6.19],[8.64,1.56,5.84,10.21,1,7.11],
 [8.75,1.58,6.64,8.9,1.24,9.6],[8.8,1.63,7.7,6.8,1.32,10.5],
 [8.42,1.83,8.93,4.62,1.24,10.03],[7.01,2.3,11.12,2.6,1.17,8.92],
 [5.3,2.64,13.12,2.31,1.09,7.05],[2.33,2.96,14.77,2.59,1.15,6.79],
 [-1.41,3.09,16.67,3.28,1.12,6.17]
]
export function journey(tall=false){
 const end=(tall?opening.tall:opening.wide).flat(), path=[end,...keys,end], n=path.length-1
 function pose(t){
  const i=Math.min(n-1,Math.floor(t)),u=t-i
  return end.map((_,k)=>{
   const a=path[Math.max(0,i-1)][k],b=path[i][k],c=path[i+1][k],d=path[Math.min(n,i+2)][k]
   return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))
  })
 }
 // Charge for rotation as well as distance, so the camera doesn't whip
 // around in the hall. The viewer eases the first and last 5 percent.
 const steps=1000, times=[0], heading=p=>Math.atan2(p[3]-p[0],p[5]-p[2])
 let prev=pose(0)
 for(let i=1;i<=steps;i++){
  const p=pose(n*i/steps),h=heading(p)-heading(prev)
  const metres=Math.hypot(p[0]-prev[0],p[1]-prev[1],p[2]-prev[2])
  const speed=1.06+Math.max(0,Math.min(1,(p[2]-8)/4))*.73
  times.push(times[i-1]+Math.hypot(metres/speed,Math.atan2(Math.sin(h),Math.cos(h))/.75))
  prev=p
 }
 const duration=times[steps]
 return {dur:duration*1000,sample(e){
  const at=Math.max(0,Math.min(1,e))*duration
  let lo=0,hi=steps
  while(hi-lo>1){const mid=(lo+hi)>>1;if(times[mid]<at)lo=mid;else hi=mid}
  return pose(n*(lo+(at-times[lo])/(times[hi]-times[lo]))/steps)
 }}
}

// The trunks remain at their surveyed locations. Shorten an exterior
// camera boom before its line of sight passes through one of them.
export function guardOrbit(app,bush){
 if(!bush)return
 const trunks=[],temp=app.camera.matrix.clone()
 bush.traverse(o=>{
  if(!o.isMesh||!/_specimen_wood$|_wood_[123]$|^ponga_trunks$/.test(o.name))return
  for(let i=0;i<(o.count??1);i++){
   if(o.isInstancedMesh)o.getMatrixAt(i,temp);else temp.copy(o.matrix)
   const e=temp.elements,x=e[12],y=e[13],z=e[14]
   if(Math.hypot(x-5,z-4)>42)continue
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
   trunks.push([x,y,z,y+o.geometry.boundingBox.max.y*e[5],o.name.includes('specimen')?.82:.48])
  }
 })
 const {camera,controls}=app,ground=app.built.traced.groundAt
 function clear(){
  if(app.walk.on||app.playing||!bush.visible)return
  const p=camera.position,c=controls.target,dx=p.x-c.x,dz=p.z-c.z,d=Math.hypot(dx,dz)
  if(d<5||d>45||Math.hypot(c.x-5.7,c.z-4)>9)return
  let radius=d
  for(const [x,y,z,h,r] of trunks){
   const t=((x-c.x)*dx+(z-c.z)*dz)/d
   if(t<5||t>d+1.55)continue
   const gap=Math.abs((x-c.x)*dz-(z-c.z)*dx)/d
   if(gap>r+.42)continue
   const level=c.y+(p.y-c.y)*Math.min(1,t/d)
   if(level<y-.2||level>h+.4)continue
   radius=Math.min(radius,t-.9-Math.sqrt(Math.max(0,(r+.42)**2-gap*gap)))
  }
  if(radius<d)p.lerp(c,1-radius/d)
  if(p.x<-.1||p.x>11.52||p.z<-.1||p.z>7.8)p.y=Math.max(p.y,ground(p.x,p.z)+1.34)
  camera.lookAt(c)
 }
 controls.addEventListener('change',clear)
 return clear
}

// Illustrative understorey. Reuse the viewer's double-sided leaf material and
// instancing class. No texture downloads, per-frame geometry or survey edits.
export function plant(T,bush,terrain,small=false){
 const donor=bush?.children.find(o=>o.isInstancedMesh&&o.name.startsWith('kanuka_foliage_'))
 if(!donor||!T?.BufferGeometry||!terrain?.built||!terrain.groundAt||bush.getObjectByName('waiheke_sedge'))return
 let seed=324811
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 function tuft(kind){
  const P=[],C=[],I=[]
  function pt(x,y,z,k){
   P.push(x,y,z);C.push((kind===0?.126:.074)*k,.169*k,.043*k)
   return P.length/3-1
  }
  // Curled straps and leafy sprays. A darker base anchors each clump.
  const count=[22,11,8][kind]
  for(let i=0;i<count;i++){
   const a=i*2.39996+random()*.31,dx=Math.sin(a),dz=Math.cos(a)
   const h=.53+.65*random(),radius=.2+.51*random(),shade=.58+random()*.61
   if(kind===0){
    let j=0
    for(let k=0;k<=4;k++){
     const t=k/4,r=.042+radius*t*t,y=h*t*(1.48-t*(.58+radius*.58)),w=.023*(1-t*t)
     const l=pt(dx*r-dz*w,y,dz*r+dx*w,shade*(.16+t)),b=pt(dx*r+dz*w,y,dz*r-dx*w,shade*(.23+t))
     if(k){I.push(j,j+1,l);if(k<4)I.push(l,j+1,b)}
     j=l
    }
   }else{
    const ex=dx*radius,ez=dz*radius,steps=kind===1?8:5
    const base=pt(0,0,0,.15)
    pt(.028*dz,0,-.028*dx,.19);pt(ex,h,ez,.38);I.push(base,base+1,base+2)
    for(let k=0;k<steps;k++){
     const t=.19+.81*(k+1)/steps,x=t*ex,z=t*ez,y=t*h
     const b=a+(k%2?1:-1)*(.54+.92*random()),u=Math.sin(b),v=Math.cos(b)
     const l=(kind===1?.21:.4)*(.72+random()*.54),m=l*.48,w=l*.29,g=shade*t
     const s=pt(x,y,z,g*.46)
     pt(x+m*u-w*v,y+.36*l,z+m*v+w*u,g*.7)
     pt(x+l*u,y+l*(random()-.25),z+l*v,g*1.3)
     pt(x+m*u+w*v,y+.23*l,z+m*v-w*u,g)
     I.push(s,s+1,s+2,s,s+2,s+3)
    }
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(P,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(C,3))
  geo.setIndex(I);geo.computeVertexNormals();return geo
 }
 const groups=[[],[],[]], limits=small?[175,180,660]:[425,480,1750]
 // The rectangular grading pad also spans the garden inside the L
 // of the two decks. The actual return ends at x=5.06 and z=9,
 // the retaining wall begins at x=11.7. Keep plants below the handrail.
 for(let i=0;i<(small?46:118);i++){
  const x=5.85+4.87*random(),z=9.8+2.5*random(),y=terrain.groundAt(x,z)
  if(!Number.isFinite(y))continue
  const s=.53+.68*random()
  groups[i%2].push([x,y-.06,z,s,Math.min(.86-y,s*.91),random()*6.28,.58+random()*.55])
 }
 // Concentrate a band of fine foliage along the outer edge of the cut.
 // Check the actual exclusion mask, including retaining walls and stairs.
 for(let i=0;i<(small?80:190);i++){
  const x=-4+18*random(),z=12.79+random()*1.83
  if(terrain.built(x,z)||terrain.built(x,z-.53))continue
  const s=.57+.58*random()
  const y=terrain.groundAt(x,z)
  if(!Number.isFinite(y))continue
  const h=i%2?Math.min(2.26,Math.max(.6,.45-y))*(.63+.43*random()):.42+.52*random()
  groups[i%2].push([x,y-.06,z,s,h,random()*6.28,.62+random()*.44])
 }
 for(let i=0;i<2500;i++){
  const a=random()*Math.PI*2,d=6+35*random(),cx=5+Math.sin(a)*d,cz=4+Math.cos(a)*d
  const kind=d>17?2:random()<.44?0:1
  const g=groups[kind]
  for(let k=0;k<9&&g.length<limits[kind];k++){
   const x=cx+random()*4-2,z=cz+random()*4-2
   const w=kind===2?1.15:.57
   if((x>-1.9&&x<12.1&&z>-3&&z<12.2)||terrain.built(x,z)||terrain.built(x+w,z)||terrain.built(x-w,z)||terrain.built(x,z-w)||terrain.built(x,z+w))continue
   const y=terrain.groundAt(x,z)
   if(!Number.isFinite(y))continue
   const size=(.68+.75*random())*[.75,1.06,1.92][kind]
   const height=size*(.65+random()*.65),low=x>-9&&x<11&&z>9&&z<19
   g.push([x,y-.08,z,size,low?Math.min(.78,height):height,random()*6.28,.61+random()*.59])
  }
  if(groups.every((g,j)=>g.length>=limits[j]))break
 }
 groups.forEach((plants,k)=>{
  if(!plants.length)return
  const im=new donor.constructor(tuft(k),donor.material,plants.length)
  im.name=['waiheke_sedge','waiheke_shrubs','waiheke_lower_canopy'][k]
  im.userData={kind:'planting',source:'proposed',name:'Understorey',note:'Illustrative planting beneath the canopy. Not surveyed.'}
  const m=donor.matrix.clone(),scale=donor.position.clone(),colour=donor.material.color.clone()
  plants.forEach(([x,y,z,s,h,a,t],i)=>{
   im.setMatrixAt(i,m.makeRotationY(a).scale(scale.set(s,h,s)).setPosition(x,y,z))
   im.setColorAt(i,colour.setRGB(t,t,.77+.24*t))
  })
  im.receiveShadow=true;im.castShadow=!small&&k===1;im.raycast=()=>{}
  bush.add(im)
 })
}
