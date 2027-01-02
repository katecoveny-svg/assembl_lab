// What wood, cloth, leather and concrete look like close up. Everything here is drawn only as fine as the screen can show at that
// distance, so it never shimmers from far off and never smears from near.
import {Texture,ImageLoader,SRGBColorSpace,NoColorSpace,RepeatWrapping,LinearMipmapLinearFilter} from 'three/webgpu'
import {vec2,vec3,float,texture,uniform,abs,max,mix,pow,step,length,dFdx,dFdy,cross,dot,sign,normalize,smoothstep} from 'three/tsl'

// p: where a point is, in metres. n: which way its face looks. Both as the thing was made, before anything is turned.
export function close(map,p,n){
 const N=abs(n),lies=step(max(N.x,N.z),N.y),at=mix(mix(p.xy,p.zy,step(N.z,N.x)),p.xz,lies).toVar(),span=max(length(dFdx(p)),length(dFdy(p))).toVar()
 // Only the fine part of the noise, so no pattern can be seen repeating. most: how tightly the picture is wound; coarse: the largest
 // grain that is kept, as a power of two.
 const fine=(u,most,coarse)=>{const l=span.mul(512*.30*most).max(1).log2();return texture(map,u).level(l).r.sub(texture(map,u).level(l.max(coarse)).r)}
 return {at,span,fine,broad:u=>texture(map,u).r.sub(.5)}
}
// Real surfaces, photographed flat and evened out (tools/house-on-the-water/scans.py): oak, leather, concrete, and three kinds of cloth. They arrive with what lies
// about in the rooms, and until then a thing is only its own colour, which is all of it that can be seen from the water. MEAN is how light each
// picture is on average, as scans.py found it.
const MEAN={oak:[.3651,.2132,.0996],pile:[.3001],hide:[.3307],cast:[.3406],boucle:[.6314],slub:[.4512]}
// Bouclé and linen are not photographs: they are yarn, laid down in code curl by curl and thread by thread, and kept as how far each point stands
// up (tools/house-on-the-water/near/yarn.py). HIGH: from the deepest point to the highest, in metres.
const HEIGHTS=['boucle','slub'],HIGH={boucle:.0034,slub:.00036,pile:.0026,hide:.0005,cast:.0016}
const FACE={linen:['slub',.090,.62],wool:['slub',.090,.55],boucle:['boucle',.215,.62],loop:['pile',.60,1],hide:['hide',.25,1],cast:['cast',2,.95]}
export async function photographed(base,low,issue=''){
 const get=n=>new ImageLoader().loadAsync(base+n+'.webp'+issue),names=Object.keys(MEAN),all=await Promise.all(names.map(n=>get(n==='oak'&&low?'oak-s':n)))
 return Object.fromEntries(names.map((n,i)=>[n,all[i]]))
}
// Which of the three ways a surface faces most, and its two measures lying in that.
const flat_=(p,n)=>{const N=abs(n);return mix(mix(p.xy,p.zy,step(N.z,N.x)),p.xz,step(max(N.x,N.z),N.y))}
// Relief. A surface leans by as much as its height changes from one point of the screen to the next (after Mikkelsen). p: where, n: which way it faces.
export const raised=(p,n,high)=>{const x=dFdx(p),y=dFdy(p),a=cross(y,n),b=cross(n,x),d=dot(x,a);return normalize(n.mul(abs(d).max(1e-12)).sub(sign(d).mul(a.mul(dFdx(high)).add(b.mul(dFdy(high))))))}
// Travertine, honed: beds of colour laid down one on another, hair-thin ones between them, and the small holes that springs left in it. p, n: as above.
// Gives its colour against its own average, how much of a hole there is here, and how evenly it is polished.
export function travertine(map,p,n){
 // One block of stone, whichever way it is cut: t runs across its beds, which lie nearly level and dip towards the back, and s along them.
 const {span}=close(map,p,n),lie=smoothstep(.3,.8,abs(n.y)),at=(u,k)=>texture(map,u).level(span.mul(512*k).max(1).log2()),s=p.x.mul(.94).sub(p.z.mul(.33)).add(p.y.mul(.06)),t=p.x.mul(.16).add(p.y.mul(.60)).add(p.z.mul(.78)).add(at(vec2(s.mul(.9),p.z.mul(.7)),.9).r.sub(.5).mul(.06)),far=vec2(s,t)
 const l1=at(vec2(t.mul(1.9),s.mul(.23)),1.9).r.sub(.5),l2=at(vec2(t.mul(6.1),s.mul(.61)),6.1).g.sub(.5),l3=at(vec2(t.mul(23),s.mul(1.7)),23).b.sub(.5),hole=at(vec2(t.mul(7.7).add(.3),s.mul(2.9)),7.7).b,pit=smoothstep(.70,.80,hole.add(l2.mul(.22))).mul(smoothstep(.0045,.0012,span)).mul(smoothstep(.75,.97,lie)),grit=at(far.mul(37),37).r.sub(.5)
 return {pit,tone:l1.mul(.34).add(l2.mul(.26)).mul(lie.mul(.5).add(.5)).add(l3.mul(.16)).add(grit.mul(.10)).add(1).mul(mix(vec3(1),vec3(1.05,.95,.83),smoothstep(-.12,.16,l1.add(l2.mul(.5))))).mul(mix(vec3(1),vec3(.66,.58,.50),pit)),sheen:mix(float(1),float(.15),pit).mul(l2.mul(.5).add(1))}
}
export function scans(){
 const here=uniform(0),maps={};for(const n of Object.keys(MEAN)){const t=maps[n]=new Texture();t.colorSpace=HEIGHTS.includes(n)?NoColorSpace:SRGBColorSpace;t.wrapS=t.wrapT=RepeatWrapping;t.flipY=false;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=LinearMipmapLinearFilter}
 const of=(n,u,k)=>{const x=texture(maps[n],u).rgb,m=MEAN[n];if(HEIGHTS.includes(n))return pow(x.r.mul(.86).add(.14).div(m[0]*.86+.14),k);return m[2]?pow(x.div(vec3(...m)),vec3(k)):pow(x.r.div(m[0]),k)}
 return {maps,here,show(images){for(const n in images){maps[n].image=images[n];maps[n].needsUpdate=true}here.value=1},dispose(){for(const n in maps)maps[n].dispose()},
  // Oak, along and across its grain, in metres. sharp: how strongly it is marked.
  oak:(across,along,sharp)=>mix(vec3(1),of('oak',vec2(across,along).div(1.83),sharp),here),
  // Concrete and stone by their own measure, in metres.
  wall:(u,sharp)=>mix(float(1),of('cast',u.div(2),sharp),here),
  // How much lighter or darker a thing is at a point than its own colour: 1 is the colour itself.
  face(kind,p,n){const[map,size,k]=FACE[kind];return mix(float(1),of(map,flat_(p,n).div(size),k),here)},
  // Which way it faces there once its threads, curls or grain are counted. The slope is read across a little more than one point of the screen, so that
  // what is too fine to see makes no noise.
  lean(kind,p,n){
   const[map,size]=FACE[kind],N=abs(n),lies=step(max(N.x,N.z),N.y),front=step(N.z,N.x),u=flat_(p,n),e=max(length(dFdx(p)),length(dFdy(p))).mul(.9).add(.00035).toVar(),t=v=>texture(maps[map],v.div(size)).r,h=t(u),a=t(u.add(vec2(e,0))).sub(h).div(e),b=t(u.add(vec2(0,e))).sub(h).div(e),k=here.mul(HIGH[map])
   const U=mix(mix(vec3(1,0,0),vec3(0,0,1),front),vec3(1,0,0),lies),V=mix(vec3(0,1,0),vec3(0,0,1),lies),g=U.mul(a).add(V.mul(b)).mul(k);return normalize(n.sub(g.sub(n.mul(dot(n,g)))))
  }}
}
