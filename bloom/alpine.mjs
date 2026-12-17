// Perspective renderer for the fixed garden viewpoint. Positions, depth, eye
// and lens are shared with the mesh study, including old links and the planner.
// Cache the stationary colour pass. Project moving animals every display frame.
import {angle,eye,stand,half,habitat} from './habitat.mjs'
import {rng} from './meadow.mjs'
import {makeFlight} from './flight.mjs'
import {spray,glints,fallPoint} from './flow.mjs'
const {sin,cos,min,max,abs,PI}=Math
const clamp=t=>min(1,max(0,t))
const layer=()=>document.createElement('canvas')
const tex=async url=>{
 const image=new Image()
 image.src=url
 await image.decode()
 return image
}
// Atlas bounds in design pixels, plus the stem axis as a fraction of width.
const regions=[
 [4,0,365,330,.507],[387,2,378,328,.46],[777,0,364,331,.475],[1145,0,391,333,.465],
 [0,334,363,335,.54],[368,335,397,333,.51],[769,335,381,335,.46],[1158,335,378,335,.446],
 [0,674,360,350,.48],[367,677,372,347,.51],[741,708,402,302,.5],[1148,702,388,316,.5]
]
const species={daisy:0,hebe:1,poppy:2,flax:3,lupin:4,fern:5,grass:6,chatham:7}
const ratios=[.75,.7,.76,.72,.59,1.13,1.04,.95,.91,.97,1.36,1.18]
const sizes=[.89,.87,1,.97,1,.89,.9,.88,.93,.88,1,1]
function collection(image){
 // Tint once per light change. Shadowed plants share the same texture page.
 const normal=layer(),shade=layer()
 normal.width=shade.width=image.width;normal.height=shade.height=image.height
 const c=normal.getContext('2d',{willReadFrequently:true})
 // Balance the nursery textures to the diffuse morning light. Reduce
 // shininess in the understorey and let the brightest petals keep detail.
 c.filter='saturate(65%) brightness(93%)'
 c.drawImage(image,0,0)
 c.filter='none'
 // Rebuild foliage coverage before mip reduction. Very faint edge
 // pixels should not accumulate into a haze in massed planting.
 const coverage=c.getImageData(0,0,normal.width,normal.height)
 const rgba=coverage.data
 for(let i=3;i<rgba.length;i+=4){
   const a=clamp((rgba[i]-35)/182)
   rgba[i]=255*a*a*(3-2*a)
 }
 c.putImageData(coverage,0,0)
 // Build the alpha mask once, then reuse the same filtered swatches
 // when the hour changes. Daylight and sunset share a shade treatment.
 function levels(image){
   const mips=[image]
   while(image.width>200){
     const mip=layer()
     mip.width=image.width/2;mip.height=image.height/2
     mip.getContext('2d',{willReadFrequently:true}).drawImage(image,0,0,mip.width,mip.height)
     mips.push(mip);image=mip
   }
   return mips
 }
 const day=levels(normal)
 const shadow=levels(shade)
 let blue
 return hour=>{
   const night=hour===2
   if(night!==blue){
     for(let i=0;i<day.length;i++){
       const page=shadow[i],s=page.getContext('2d',{willReadFrequently:true})
       s.globalCompositeOperation='copy'
       s.drawImage(day[i],0,0)
       s.globalCompositeOperation='source-atop'
       s.fillStyle=night?'#13253557':'#0c1d244a'
       s.fillRect(0,0,page.width,page.height)
     }
     blue=night
   }
   return [day,shadow]
 }
}
function poolGeometry(model){
 // Intersect the height field with the water plane. March in world space
 // so even a narrow channel can be painted through an older pond.
 const rows=[],shore=[],random=rng(481)
 if(!model.pools.some(p=>!p.dry))return {rows,shore}
 const wet=model.pools.filter(p=>!p.dry)
 const x0=max(-9,min(...wet.map(p=>p.x-p.rx))-.32)
 const x1=min(9,max(...wet.map(p=>p.x+p.rx))+.32)
 const z0=max(-5,min(...wet.map(p=>p.z-p.rz))-.32)
 const z1=min(3.6,max(...wet.map(p=>p.z+p.rz))+.32)
 const step=max(.036,Math.sqrt((x1-x0)*(z1-z0)/23000))
 const line=new Float32Array(Math.ceil((x1-x0)/step)+1).fill(.1)
 const at=(a,b)=>clamp(a/(a-b))
 for(let z=z0;z<=z1;z+=step){
   let left=.2,start=x0
   for(let i=0,x=x0;x<=x1;i++,x+=step){
     const y=model.height(x,z)
     const cross=(left<0)!==(y<0),across=(line[i]<0)!==(y<0)
     const hit=x-step+step*at(left,y)
     if(cross){
       if(y<0)start=hit
       else rows.push([start,hit,z,step])
     }
     if((cross||across)&&random()<.65){
       const edge=cross?hit:x,b=cross?z:z-step+step*at(line[i],y)
       const seed=Math.floor(random()*1e6)
       // Stones are concentrated along the exposed shoulders of the pool.
       const ledge=.5+.26*sin(edge*3.8+b*2.35)+.24*sin(7*b-2.4*edge)
       const h=.03+(.1+.55*ledge**2)*random()**2
       shore.push({x:edge,z:b,y:-.014,seed,h,tile:seed%6?10:11})
       if(random()<.39)shore.push({x:edge+.035,z:b,y:-.004,seed:seed+1,h:.06+random()**1.6*(.23+.24*ledge),tile:[9,9,8,6,5,9,8][seed%7]})
     }
     line[i]=left=y
   }
   if(left<0)rows.push([start,x1,z,step])
 }
 return {rows,shore}
}
function bed(model,shore,empty){
 const list=shore.slice()
 if(!empty){
   const r=rng(612)
   // Fine groundcover protects the bare transition to the distant grass.
   for(let i=0;i<110;i++){
     const x=(r()-.5)*12,z=-1.45-r()*2.9,y=model.height(x,z)
     if(y>.05)list.push({x,y:y-.03,z,h:.11+.26*r(),tile:[5,9,8,9,6,5,9][i%7],seed:i*713})
   }
 }
 // Fine companions at the feet of established clumps grow from the
 // same soil and disappear with their host on clearing or erasure.
 for(const plant of model.planted){
   if(!plant.painted&&plant.z>0&&plant.seed%5<3){
     const {x,z,h,seed,born}=plant
     const u=x+.11*cos(seed),v=z+.11*sin(seed),y=model.height(u,v)
     if(y>.026)list.push({x:u,y:y-.035,z:v,h:h*(.4+.39*abs(sin(seed*4.21))),tile:[8,9,9,6,9,9,5][seed%7],seed:seed*617,born})
   }
   const tile=plant.kind==='daisy'?[8,9,0,8,9][plant.seed%5]:species[plant.kind]
   list.push({...plant,tile})
 }
 list.sort((a,b)=>a.z-b.z||a.h-b.h)
 return list
}
function soft(){
 const l=layer();l.width=l.height=64
 const c=l.getContext('2d',{willReadFrequently:true}),rad=c.createRadialGradient(32,32,2,32,32,32)
 rad.addColorStop(0,'#071407ba');rad.addColorStop(.48,'#06171166');rad.addColorStop(1,'#04130300')
 c.fillStyle=rad;c.fillRect(0,0,64,64)
 return l
}
export async function createAlpine(canvas){
 const [back,flora,water,falls,fly]=await Promise.all([
   tex(new URL('./clearing.webp',import.meta.url).href),
   tex(new URL('./flora.webp',import.meta.url).href),
   tex(new URL('./shallows.webp',import.meta.url).href),
   tex(new URL('./falls.webp',import.meta.url).href), makeFlight()
 ])
 const base=layer(),shade=soft(),mirror=layer(),swatches=collection(flora)
 const reflection=mirror.getContext('2d',{willReadFrequently:true})

 const c=canvas.getContext('2d',{willReadFrequently:true,alpha:false}),b=base.getContext('2d',{alpha:false,willReadFrequently:true})
 let w,h,d,aspect,focal,model,hour,atlas,items,bank,bankKey,fall,dirty=true
 let pitch=angle,yaw=0,C=cos(pitch),S=sin(pitch),px=0,py=eye,pz=stand
 let start=null,until=-1,last=-1,cached=-1,active,stamp
 const project=(x,y,z)=>{
   const u=x-px,v=py-y,depth=pz-z
   const side=u*cos(yaw)-depth*sin(yaw),forward=depth*cos(yaw)+u*sin(yaw)
   const s=focal/max(.18,forward*C+v*S)
   return {x:w*.5+side*s,y:h*.5+(v*C-forward*S)*s,s}
 }
 function resize(width,height,scale){
   w=width;h=height;d=scale
   aspect=w/h;focal=h/(2*half(aspect))
   project.narrow=aspect*stand*half(aspect)<1.65
   base.width=Math.round(w*d);base.height=Math.round(h*d)
   mirror.width=Math.ceil(w*.6);mirror.height=Math.ceil(h*.6)
   canvas.width=base.width;canvas.height=base.height
   b.setTransform(d,0,0,d,0,0);c.setTransform(d,0,0,d,0,0)

   dirty=true
 }
 function fill(state,replay){
   model=habitat(state,replay)
   const k=JSON.stringify(model.pools)
   if(k!==bankKey){bank=poolGeometry(model);bankKey=k}
   if(hour!==state.hour){hour=state.hour;atlas=swatches(hour)}
   items=bed(model,bank.shore,state.empty)
   fall=model.spring&&model.height(-.85,-.72)<-.045&&model.height(-.43,-.72)<-.045
   until=items.reduce((t,p)=>max(t,(p.born??-5)+.64),-1)
   const signature=JSON.stringify([hour,state.seed,state.empty,k,
     model.planted.filter(p=>p.born==null||p.born<0)])
   // During a drag the growing tips are a separate dynamic pass. For an
   // additive stroke the seed bed need only be redrawn when the buds settle.
   dirty=dirty||stamp!==signature||replay!=null||until<=last||
     !model.planted.some(p=>p.born>=last&&p.born>=0)
   stamp=signature
   return model
 }
 function lake(t){
   if(!bank.rows.length)return
   b.save();b.beginPath()
   for(const [x,r,z,t] of bank.rows){
     const l=project(x,.025,z),end=project(r,.025,z)
     if(end.x<0||l.x>w)continue
     const f=project(x,.025,z+t)
     b.rect(l.x,l.y-.65,end.x-l.x+.6,f.y-l.y+1.4)
   }
   b.clip()
   // Sample the spring pool from the same light and lens as Explore.
   // Clip it to the user's bathymetry. The water outside the original
   // pond is still editable all the way to the near edge of the view.
   const span=max(w,h*1.03),top=.558*h,depth=.33*h
   b.drawImage(water,(w-span)/2,top,span,depth)
   b.drawImage(water,0,0,water.width,16,(w-span)/2,0,span,top+1)
   b.drawImage(water,0,water.height*.72,water.width,water.height*.28,(w-span)/2,top+depth-1,span,h-top-depth+1)
   const gradient=b.createLinearGradient(0,.57*h,0,.9*h)
   gradient.addColorStop(0,'#0a1f24a6');gradient.addColorStop(.46,'#0b273226');gradient.addColorStop(1,'#3032211b')
   b.fillStyle=gradient;b.fillRect(0,0,w,h)
   // Contact shadows remain fixed to the bank even when ponds are joined.
   for(const p of bank.shore){
     const q=project(p.x,.021,p.z),r=q.s*(.094+p.h*.9)
     if(q.x+r<0||q.x-r>w)continue
     b.globalAlpha=.44
     b.drawImage(shade,q.x-r,q.y-r*.4,r*2,r*.8)
   }
   b.globalAlpha=1
   // Reflect the actual far bank and cascade. Project each plant from
   // its base. Break the reflection into short irregular wave facets.
   reflection.setTransform(.6,0,0,.6,0,0)
   reflection.clearRect(0,0,w,h)
   for(const p of items){
     if(p.z>-.45||p.afloat||p.born>=0&&p.born+.64>t)continue
     const q=project(p.x,.025,p.z)
     if(q.x<-200||q.x>w+200)continue
     reflection.save()
     reflection.translate(0,2*q.y);reflection.scale(1,-1)
     plant(reflection,p,t)
     reflection.restore()
   }
   if(fall){
     const p=fallPoint(project)
     reflection.save()
     reflection.translate(0,p.y*2);reflection.scale(1,-1)
     cascade(reflection)
     reflection.restore()
   }
   const near=project(0,0,2).y
   for(let y=Math.floor(h*.53);y<min(near,h);y+=2){
     const fade=clamp((near-y)/(.24*h))
     const dx=(.75*sin(y*4.2)+.25*cos(y*.75)+sin(y*.36))*(2+10*(1-fade))
     b.globalAlpha=.11+.31*fade
     b.drawImage(mirror,0,.6*y,mirror.width,1.5,dx,y,w,2)
   }
   b.restore()
 }
 function plant(b,p,t){
   const q=project(p.x,p.y,p.z),i=p.tile,r=p.seed
   const bud=clamp((t-(p.born??-5))/.63)
   if(!bud)return
   const rise=bud*bud*(3-2*bud)
   const form=p.painted?1:i>=10?.74:[.59,.75,.81,.84,.8,1,.84,.66,.77,1.12][i]
   const height=q.s*p.h*sizes[i]*rise*form
   const width=height*ratios[i]*(.9+.21*sin(r*.83))
   if(q.x+width<0||q.x-width>w||q.y-height>h||q.y+width<0||height<1)return
   const [sx,sy,sw,sh,axis]=regions[i]
   const light=.65*sin(p.x*3+p.z*2)+.7*cos(3.5*p.z-2*p.x)+.25*sin(r)+p.x*.13-(i>=10?.9:.2)
   const mip=min(3,max(0,Math.floor(Math.log2(256/(d*max(height,width))))))
   const page=atlas[light<-.31?1:0][mip]
   const scale=page.width/1536
   b.drawImage(shade,q.x-width*.64,q.y-height*.092,width*1.22,height*.19)
   if(p.afloat){
     // A planted pocket of mossy schist at the waterline gives a newly
     // painted clump visible roots, without raising the pond bed or fish.
     const [x,y,w,h]=regions[10],r=min(q.s*.34,width*.64)
     b.drawImage(page,x*scale,y*scale,w*scale,h*scale,q.x-r,q.y-r*.48,2*r,r*.58)
     b.fillStyle='#1c372b5c';b.beginPath()
     b.ellipse(q.x,q.y+r*.04,r*.82,r*.073,.01,0,PI*2);b.fill()
   }
   b.save();b.translate(q.x,q.y-(p.afloat?min(q.s*.06,width*.12):0))
   b.rotate((i>=10?.089:i===3?.25:.155)*sin(r*17.11))
   if(r%2)b.scale(-1,1)
   b.drawImage(page,sx*scale,sy*scale,sw*scale,sh*scale,-width*axis,-height*.969,width,height)
   b.restore()
 }
 function cascade(b){
   const p=fallPoint(project),k=2.12*p.s,a=k*falls.height/falls.width
   b.save()
   b.drawImage(shade,p.x-k*.68,p.y-a*.51,k*1.33,a*.76)
   b.drawImage(falls,p.x-k/2,p.y-a*.833,k,a)
   b.restore()
 }
 function light(){
   if(hour){
     b.save()
     const grad=b.createLinearGradient(0,0,0,h)
     if(hour===2){
       grad.addColorStop(0,'#496bba');grad.addColorStop(.55,'#5a779e');grad.addColorStop(1,'#4b5884')
     }else{
       grad.addColorStop(0,'#faab8b');grad.addColorStop(.4,'#ffca86');grad.addColorStop(1,'#ca8174')
     }
     b.globalCompositeOperation='multiply';b.fillStyle=grad;b.fillRect(0,0,w,h)
     b.globalCompositeOperation='screen'
     const r=b.createRadialGradient(.59*w,.29*h,0,.59*w,.29*h,.7*h)
     r.addColorStop(0,hour===1?'#ff9f5289':'#99bafa2f')
     r.addColorStop(1,hour===1?'#f2792300':'#194aac00')
     b.fillStyle=r;b.fillRect(0,0,w,h)
     b.restore()
   }
   const v=b.createRadialGradient(w*.51,h*.46,min(w,h)*.23,w*.5,h*.5,Math.hypot(w,h)*.58)
   v.addColorStop(0,'#11180b00');v.addColorStop(1,'#0a181a4b');b.fillStyle=v;b.fillRect(0,0,w,h)
 }
 function settle(t,view){
   const width=max(w,h*back.width/back.height),height=width*back.height/back.width
   b.drawImage(back,(w-width)/2,(h-height)/2,width,height)
   lake(t)
   let done=!fall
   for(const p of items){
     if(!done&&p.z>-.72){cascade(b);done=true}
     if(fall&&!p.painted&&p.z>-.72&&p.z<-.14&&abs(p.x-(project.narrow?-.43:-.85))<.9)continue
     if(view||(p.born??-5)+.64<=t)plant(b,p,t)
   }
   if(!done)cascade(b)
   light()
   // Restrict writes to the moving part of the garden. Old extents must
   // be cleared once on every edit before changing the active rectangle.
   const extents=[.41*h,.93*h]
   if(model.pools.some(p=>p.z+p.rz>2))extents.push(h)
   for(const f of model.fauna){
     const a=project(f.x,f.y,f.z),margin=(f.h*1.35+.2)*a.s
     extents.push(a.y-margin,a.y+margin)
   }
   active=[min(...extents),max(...extents)]
   dirty=false;cached=t
 }
 function draw(t,view){
   if(view||start!==null){
     if(start===null)start=t
     const a=view?(t-start)*.55:0
     px=.24*sin(a);pz=stand-.33*sin(a*.73)**2;py=eye-.1*sin(a*.73)**2
     yaw=-.046*sin(a);pitch=angle+.017*sin(a*.73)**2;C=cos(pitch);S=sin(pitch)
     if(!view)start=null
     dirty=true
   }
   const redraw=dirty||last<until&&t>=until
   if(redraw)settle(t,view)
   last=t
   if(redraw||t<until||view)c.drawImage(base,0,0,w,h)
   else {
     const lo=Math.floor(max(0,active[0])*d),span=min(canvas.height-lo,Math.ceil(active[1]*d)-lo)
     c.drawImage(base,0,lo,base.width,span,0,lo/d,base.width/d,span/d)
   }
   fly(c,model,project,t,true,hour)
   glints(c,t,project,hour,model,items)
   if(fall)spray(c,t,project,hour)
   if(!view&&t<until){
     for(const p of items)if((p.born??-5)+.64>cached)plant(c,p,t)
   }
   fly(c,model,project,t,false,hour)
 }
 function anchor(x,y,saved){
   const a=saved/1000
   return {x:.5+(x-.5)*half(aspect)*aspect/(half(a)*a),y:.5+(y-.5)*half(aspect)/half(a)}
 }
 function icon(context,kind){
   const tile=species[kind]
   if(tile===undefined)return false
   const [x,y,w,h]=regions[tile],q=flora.width/1536
   context.drawImage(flora,x*q,y*q,w*q,h*q,1,1,94,94)
   return true
 }
 return {draw,resize,fill,anchor,icon}
}
