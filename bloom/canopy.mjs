// Tāwhai. Root flares, the crooked scaffold and its lateral limbs share a
// swept cross-section. Each fine shoot carries two alternating ranks of
// individually folded blades. No textures or transparent foliage passes.
export function trees(T,scene,wind,compact,hour=0){
 const {sin,cos,PI}=Math
 let seed=518132
 const r=(a=0,b=1)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
 const up=V(0,1,0), forward=V(0,0,1)
 // Write straight into GPU-ready arrays. This avoids repeatedly growing
 // large JS arrays and then copying every blade during mobile start-up.
 const batch=(v,t)=>({v:0,t:0,pieces:[],p:new Float32Array(3*v),c:new Uint8Array(3*v),
   uv:new Float32Array(2*v),i:new Uint16Array(3*t)})
 const wood=batch(9000,13500),green=compact?batch(47000,35500):batch(59000,59000)
 function point(buf,p,c,u,v,shade=1){
   const j=buf.v++,k=j*3
   buf.p[k]=p.x;buf.p[k+1]=p.y;buf.p[k+2]=p.z
   buf.c[k]=c.r*shade*255+.5;buf.c[k+1]=c.g*shade*255+.5;buf.c[k+2]=c.b*shade*255+.5
   buf.uv[j*2]=u;buf.uv[j*2+1]=v
 }
 function tri(buf,i,j,k){
   buf.i[buf.t++]=i;buf.i[buf.t++]=j;buf.i[buf.t++]=k
 }
 const bark=new T.Color(0x584d43),silver=new T.Color(0xada38b),twig=new T.Color(0x5d4330)
 const emerald=new T.Color(0x1c452e),olive=new T.Color(0x81983e),lemon=new T.Color(0xc8a04c)
 // Project the previous ring's axis onto the tangent plane so even sharp
 // crooks stay joined. Small twigs run to a common bud at the apex.
 function stem(path,radii,n){
   let axis,arc=0
   const stride=n+1,rough=n>5
   const tone=rough?bark.clone().lerp(silver,r(.04,.39)):twig
   // The twist of the cambium follows the axis even where the branch
   // narrows. Fixed grain coordinates prevent a fan of stripes at forks.
   const girth=2*PI*(.67*radii[0]+.33*radii[radii.length>>1])
   for(let j=0;j<path.length;j++){
     const p=path[j],base=wood.v
     if(j)arc+=p.distanceTo(path[j-1])
     const radius=radii[j]
     if(!radius){
       point(wood,p,tone,.5,arc)
       for(let k=0;k<n;k++)tri(wood,base-stride+k,base-stride+k+1,base)
       break
     }
     const dir=(path[j+1]||p).clone().sub(path[j-1]||p).normalize()
     if(!axis)axis=V().crossVectors(dir,Math.abs(dir.y)>.88?forward:up).normalize()
     else axis.addScaledVector(dir,-axis.dot(dir)).normalize()
     const across=V().crossVectors(dir,axis)
     const v=V()
     for(let k=0;k<=n;k++){
       const a=k*2*PI/n
       const bulge=rough?1+.085*sin(4*a+arc*2.2)+.055*cos(3*a-arc*3.4):1
       v.copy(p).addScaledVector(axis,bulge*radius*cos(a)).addScaledVector(across,bulge*radius*sin(a))
       point(wood,v,tone,k/n*girth,arc,.48+.47*bulge+.08*sin(7*a+arc))
       if(j&&k<n){
         const l=base+k
         tri(wood,l-stride,l-stride+1,l);tri(wood,l,l-stride+1,l+1)
       }
     }
   }
 }
 function spray(start,dir,length,exposure){
   const side=V().crossVectors(dir,Math.abs(dir.y)>.95?forward:up).normalize()
   side.applyAxisAngle(dir,r(-1.45,1.45))
   const normal=V().crossVectors(side,dir)
   const bend=r(-.39,.24)
   const mid=start.clone().addScaledVector(dir,length*.53).addScaledVector(normal,bend*length*.18)
   const tip=start.clone().addScaledVector(dir,length).addScaledVector(normal,bend*length)
   stem([start,mid,tip],[.006,.003,0],3)
   const hue=emerald.clone().lerp(olive,r(.07,.62)+exposure*.22)
   if(r()<.105)hue.lerp(lemon,.68)
   const count=Math.round(15+length*6)
   const base=V(),blade=V(),cross=V(),fold=V(),v=V(),tone=new T.Color()
   const scale=r(.81,1.21),twist=r(-.91,.91)
   for(let k=0;k<count;k++){
     const f=(k+.6+r(-.26,.26))/count,s=k%2?1:-1
     if(f<.53)base.lerpVectors(start,mid,f/.53)
     else base.lerpVectors(mid,tip,(f-.53)/.47)
     const size=scale*r(.044,.099)*(1-.36*f**4)
     blade.copy(dir).multiplyScalar(r(.15,.96)+.72*f**4).addScaledVector(side,s)
       .addScaledVector(normal,r(-.38,.49)+twist*f*s).addScaledVector(up,.21*f-.14).normalize()
     cross.crossVectors(blade,normal).normalize().applyAxisAngle(blade,r(-.65,.65))
     fold.crossVectors(cross,blade)
     tone.copy(hue).lerp(olive,.36*f*f).multiplyScalar((.28+exposure*.58+f*.52)*r(.61,1.24))
     const w=r(.28,.386),curl=r(-.32,.19)
     // An oval leaf with two folded margins, a rolled tip and a keel.
     // Keep the same shoot, attachment point and terminal bud on mobile.
     const j=green.v
     function sample(t,u,width,light){
       const arch=curl*t*t+.18*t*(1-t)
       const turn=twist*(t-.36)*.64
       width*=1.+u*(.082*twist+.13*curl)*(1.-1.73*t)
       v.copy(base).addScaledVector(blade,size*(t+u*(.017+.12*curl)))
         .addScaledVector(cross,size*u*w*width)
         .addScaledVector(fold,size*(arch+w*width*(.245*Math.abs(u)+u*turn)))
       point(green,v,tone,u,t,light)
     }
     sample(0,0,0,.43)
     sample(.235,-1,.76,.76)
     sample(.235,1,.76,.84)
     sample(.53,-1,1,.93)
     sample(.53,1,1,1.07)
     sample(.798,-1,.80,1.01)
     sample(.833,1,.72,1.12)
     sample(1,0,0,1.17)
     if(!compact){
       sample(.31,0,.87,.86)
       sample(.69,0,.92,1.1)
     }
     for(const side of [1,2]){
       const a=j+side,b=a+2,c=b+2
       if(compact){
         tri(green,j,a,b);tri(green,j,b,c);tri(green,j,c,j+7)
       }else{
         tri(green,j,a,j+8);tri(green,j+8,a,b);tri(green,j+8,b,j+9)
         tri(green,j+9,b,c);tri(green,j+9,c,j+7)
       }
     }
   }
 }
 // Store an exact bound for each branch and attached spray. The two
 // main meshes share their material across the sun, pond and eye passes.
 function closePiece(buf){
   const last=buf.pieces.at(-1)
   const first=last?.v??0
   if(buf.v===first)return
   const attr=new T.BufferAttribute(buf.p.subarray(first*3,buf.v*3),3)
   const box=new T.Box3().setFromBufferAttribute(attr).expandByScalar(.036)
   buf.pieces.push({box,start:last?.end??0,end:buf.t,v:buf.v})
 }
 function fan(start,axis,reach,exposure){
   const perp=V().crossVectors(axis,up).normalize()
   const joint=start.clone().addScaledVector(axis,reach*.54).addScaledVector(perp,r(-.08,.08))
   const end=start.clone().addScaledVector(axis,reach)
   end.y+=r(-.19,.07)
   stem([start,joint,end],[.014,.009,.004],4)
   const tilt=r(-.62,.62)
   for(let i=0;i<5;i++){
     const f=.26+.18*i,sign=i%2?1:-1
     const bud=f<.54?start.clone().lerp(joint,f/.54):joint.clone().lerp(end,(f-.54)/.46)
     const dir=axis.clone().multiplyScalar(.38+.25*f)
       .addScaledVector(perp,sign*r(.65,1.05)).addScaledVector(up,tilt*sign+r(-.42,.42)).normalize()
     spray(bud,dir,r(.24,.44),exposure)
   }
   spray(end,axis,r(.24,.43),exposure+.12)
   closePiece(green)
 }
 // Limb coordinates are in garden metres. Alternate exposed ends with
 // shorter, darker sprays at the branch collars, leaving windows of sky.
 function limb(data,fans=0,span=.56){
   const path=data.map(([x,y,z])=>V(x,y,z))
   const radius=data.map(p=>p[3])
   const sides=radius[0]>.21?(compact?13:18):radius[0]>.076?10:6
   if(radius[0]>.04){
     // Round the bends through the original limb junctions, keeping all
     // secondary growth attached at the same wood coordinates.
     const curve=new T.CatmullRomCurve3(path)
     const rings=[],size=[]
     for(let i=0;i<path.length-1;i++){
       rings.push(path[i],curve.getPoint((i+.5)/(path.length-1)))
       size.push(radius[i],.5*(radius[i]+radius[i+1]))
     }
     stem([...rings,path.at(-1)],[...size,radius.at(-1)],sides)
   }else stem(path,radius,sides)
   closePiece(wood)
   for(let k=0;k<fans;k++){
     const f=k/(fans-1)
     const t=(.38+f*.62)*(path.length-1)
     const i=Math.min(Math.floor(t),path.length-2)
     const bud=path[i].clone().lerp(path[i+1],t-i)
     const dir=path[i+1].clone().sub(path[i]).normalize()
     const lateral=V().crossVectors(dir,up).normalize()
     dir.multiplyScalar(k===fans-1?1.4:r(.25,.93))
       .addScaledVector(lateral,(k%2?-1:1)*r(.56,1.2)).addScaledVector(up,r(-.91,.48)).normalize()
     fan(bud,dir,r(.74,1.23)*span,.35+f*.45)
     closePiece(wood)
   }
 }
 function roots(x,z,width){
   for(let k=0;k<6;k++){
     const a=k*PI/3+r(-.27,.27),dx=cos(a)*width,dz=sin(a)*width
     limb([[x+.13*dx,.45,z+.13*dz,.19*width],[x+.45*dx,.21,z+.45*dz,.145*width],
       [x+dx,.09,z+dz,.055*width],[x+dx*1.18,-.04,z+dz*1.18,0]])
   }
 }
 roots(-4.6,-1.7,.89)
 limb([[-4.6,-.21,-1.7,.45],[-4.6,.16,-1.7,.36],[-4.66,.56,-1.65,.272],
   [-4.6,.96,-1.66,.224],[-4.43,1.49,-1.81,.206],[-4.42,1.92,-1.77,.187],
   [-4.57,2.37,-1.72,.146],[-4.52,2.73,-1.61,.122],[-4.68,3.08,-1.57,.096],
   [-4.64,3.61,-1.56,.056],[-4.46,4.06,-1.63,.009]],4)
 limb([[-4.46,1.65,-1.8,.162],[-4.08,2.14,-1.93,.126],[-3.93,2.31,-2.07,.105],
   [-3.45,2.63,-2.15,.082],[-3.1,2.74,-2.19,.063],[-2.78,3.03,-2.2,.049],
   [-2.27,3.19,-2.33,.033],[-1.96,3.17,-2.43,.019],[-1.64,3.34,-2.55,.008]],6)
 limb([[-3.47,2.63,-2.15,.063],[-3.29,2.98,-2,.058],[-2.95,3.22,-1.67,.044],
   [-2.67,3.29,-1.44,.034],[-2.15,3.4,-1.51,.013]],5)
 limb([[-2.32,3.17,-2.31,.029],[-2.14,3.34,-2.63,.024],[-1.79,3.46,-2.8,.021],
   [-1.21,3.53,-2.92,.016],[-.83,3.43,-2.95,.006]],4,.42)
 limb([[-3.95,2.3,-2.05,.071],[-3.96,2.5,-2.43,.046],[-4.05,2.68,-2.77,.03],
   [-4.1,2.73,-2.93,.019],[-4.03,2.87,-3.18,.007]],4,.46)
 limb([[-4.46,1.87,-1.77,.115],[-4.67,2.1,-2.15,.092],[-4.78,2.28,-2.67,.07],
   [-4.89,2.68,-2.98,.052],[-4.82,2.86,-3.26,.04],[-4.51,3.19,-3.78,.008]],5,.68)
 limb([[-4.63,1.03,-1.67,.101],[-4.85,1.34,-2.06,.074],[-5.23,1.51,-2.31,.059],
   [-5.33,1.56,-2.71,.038],[-5.28,1.81,-3.02,.022],[-5.41,1.9,-3.47,.007]],5,.49)
 limb([[-4.5,2.28,-1.76,.102],[-4.22,2.44,-1.36,.073],[-3.96,2.51,-1.14,.036],
   [-3.72,2.66,-.88,.024],[-3.32,2.65,-.73,.008]],4,.46)
 roots(5.35,-2.65,.61)
 limb([[5.35,-.2,-2.65,.3],[5.35,.15,-2.65,.245],[5.24,.5,-2.64,.169],
   [5.29,1.16,-2.76,.134],[5.22,1.52,-2.91,.113],[5.34,2.18,-3.11,.078],
   [5.29,2.43,-3.14,.05],[5.49,2.89,-3.25,.029],[5.38,3.31,-3.47,.008]],5)
 limb([[5.28,1.1,-2.75,.104],[5.09,1.36,-2.9,.093],[4.84,1.85,-3.04,.067],
   [4.6,1.97,-3.13,.043],[4.37,2.41,-3.23,.023],[4.27,2.55,-3.46,.008]],5)
 limb([[4.83,1.85,-3.04,.048],[4.54,1.93,-2.92,.033],[4.29,1.95,-2.91,.023],
   [4.09,2.08,-2.87,.008]],4,.48)
 limb([[5.25,.55,-2.64,.073],[4.92,.84,-2.42,.055],[4.78,1.28,-2.27,.041],
   [4.53,1.44,-2.18,.027],[4.09,1.48,-2.21,.008]],4,.46)
 const sun={value:hour===1?V(-9,4.8,-5).normalize():V(7,8,-5).normalize()}
 const day={value:hour===1?V(1,.68,.42):hour===2?V(.14,.21,.36):V(1,1,1)}
 const vary='varying vec3 world,tone,N; varying vec2 st;\n'
 const vertexShader=vary+`
   uniform float clock;
   void main(){
     st=uv; tone=color; N=normal;
     world=(modelMatrix*vec4(position,1.)).xyz;
     float p=dot(world,vec3(1.94,.89,-1.21));
     float sway=sin(p+clock*1.24)+.31*sin(2.63*p-clock*1.9);
     world+=vec3(.011,.003,.005)*sway*smoothstep(.5,3.1,world.y);
     #ifdef LEAF
       float flutter=sin(5.7*p+clock*4.1);
       world+=vec3(.003,.006,.0015)*flutter*uv.y;
     #endif
     gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`
 const header=vary+'uniform vec3 sun,day;\n'
 const leaf=header+`
   void main(){
     vec3 n=normalize(cross(dFdx(world),dFdy(world)));
     vec3 eye=normalize(cameraPosition-world);
     float l=dot(n,sun);
     float through=max(0.,-l)*(.66+.78*pow(max(0.,-dot(eye,sun)),3.));
     float sheen=pow(max(0.,dot(n,normalize(sun+eye))),37.)*.083;
     float lens=smoothstep(.05,.51,fwidth(st.x));
     float angle=st.y-.21*abs(st.x)-.082*st.x*st.x;
     float veins=pow(max(0.,cos(38.*angle)),7.)*(1.-lens);
     float margin=smoothstep(.66,1.,abs(st.x));
     float shade=.82+.17*sin(world.x*8.46+world.z*5.7)+.083*cos(world.y*13.);
     float rib=1.-smoothstep(.02,.17,abs(st.x));
     vec3 light=vec3(.26,.34,.41)+.91*max(l,0.)+through*vec3(1.41,1.13,.49);
     vec3 col=tone*light*shade*(1.+.28*rib+.15*veins+.24*margin);
     col+=vec3(1.,.94,.78)*sheen*shade + vec3(.007,.009,.004)*margin;
     // Diffuse skylight along the thin upper margin of a backlit blade.
     col+=vec3(.028,.035,.012)*through*margin*st.y;
     gl_FragColor=vec4(col*day,1.);
     #include <colorspace_fragment>
   }`
 const timber=header+`
   float hash(vec2 p){
     vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
     a+=dot(a,a.yzx+33.33);
     return fract((a.x+a.y)*a.z);
   }
   float grain(vec2 p){
     vec2 i=floor(p),t=fract(p);
     t=t*t*(3.-2.*t);
     return mix(mix(hash(i),hash(i+vec2(1.,0.)),t.x),
                mix(hash(i+vec2(0.,1.)),hash(i+1.),t.x),t.y);
   }
   void main(){
     vec3 n=normalize(N);
     float l=dot(n,sun);
     // Follow the sweep of the branch for the checks, using bark-space
     // coordinates to anchor the smaller fissures and lichen.
     vec2 q=st*vec2(41.,6.7);
     float knot=grain(st*13.);
     float seam=grain(q+2.4*knot+.74*grain(q*.56));
     float fleck=grain(st*86.);
     float split=grain(q*vec2(3.13,1.76)+1.91*seam+.7*fleck);
     // Bump the illumination along bark furrows. The surface gradient
     // follows the tangent plane through bends and across the root flare.
     vec3 dx=dFdx(world),dy=dFdy(world);
     vec3 ax=cross(dy,n),ay=cross(n,dx);
     float relief=.0062*seam+.0027*split+.0014*fleck;
     float det=dot(dx,ax);
     vec3 gradient=ax*dFdx(relief)+ay*dFdy(relief);
     n=normalize(n-sign(det)*gradient/max(abs(det),.000016));
     l=dot(n,sun);
     float moss=smoothstep(.51,.9,grain(st*5.)+.29*(fleck-.5)+.25*n.y-.18*l);
     float crust=smoothstep(.69,.82,grain(st*24.)+.33*(split-.5)+.18*fleck);
     vec3 col=mix(tone,vec3(.054,.099,.024),moss);
     col=mix(col,vec3(.303,.332,.269),.47*crust);
     col*=(.26+.61*seam+.53*fleck)*(.51+.49*smoothstep(.18,.44,seam));
     col*=.46+.86*split;
     col*=vec3(.34,.38,.435)+.94*max(l,0.)+.14*n.y;
     gl_FragColor=vec4(col*day,1.);
     #include <colorspace_fragment>
   }`
 for(const [buf,foliage] of [[wood,false],[green,true]]){
   const g=new T.BufferGeometry()
   if(buf.v*3>buf.p.length||buf.t>buf.i.length)throw new Error('Canopy geometry exceeds reserved capacity')
   g.setAttribute('position',new T.BufferAttribute(buf.p.subarray(0,buf.v*3),3))
   g.setAttribute('color',new T.BufferAttribute(buf.c.subarray(0,buf.v*3),3,true))
   g.setAttribute('uv',new T.BufferAttribute(buf.uv.subarray(0,buf.v*2),2))
   g.setIndex(new T.BufferAttribute(buf.i.subarray(0,buf.t),1))
   if(!foliage)g.computeVertexNormals()
   const material=new T.ShaderMaterial({
     side:T.DoubleSide,vertexColors:true,uniforms:{clock:wind,sun,day},
     defines:foliage?{LEAF:1}:{},vertexShader,fragmentShader:foliage?leaf:timber
   })
   const mesh=new T.Mesh(g,material)
   mesh.name=foliage?'Tāwhai · leaves':'Tāwhai · limbs'
   const planes=new T.Frustum(),projection=new T.Matrix4()
   mesh.onBeforeRender=(_renderer,_scene,camera)=>{
     // Keep the full extent in the initial solar capture, including
     // branches behind the eye that cast dappled shadows on the path.
     if(camera.isOrthographicCamera){g.setDrawRange(0,buf.t);return}
     planes.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
     let first=buf.t,end=0
     for(const piece of buf.pieces)if(planes.intersectsBox(piece.box)){
       if(first===buf.t)first=piece.start
       end=piece.end
     }
     g.setDrawRange(first,Math.max(0,end-first))
   }
   scene.add(mesh)
 }
}
