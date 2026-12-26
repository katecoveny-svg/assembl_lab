// What wood, cloth, leather and concrete look like close up. Everything here is drawn only as fine as the screen can show at that
// distance, so it never shimmers from far off and never smears from near.
import {Texture,ImageLoader,SRGBColorSpace,RepeatWrapping,LinearMipmapLinearFilter} from 'three/webgpu'
import {vec2,vec3,float,texture,uniform,abs,max,mix,pow,step,length,dFdx,dFdy} from 'three/tsl'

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
const MEAN={oak:[.3651,.2132,.0996],pile:[.3001],curl:[.3605],linen:[.3408],hide:[.3307],cast:[.3406]}
const FACE={linen:['linen',.27,1.5],wool:['linen',.40,1.2],boucle:['curl',.34,1.1],loop:['pile',.60,1],hide:['hide',.25,1],cast:['cast',2,.95]}
export async function photographed(base,low,issue=''){
 const get=n=>new ImageLoader().loadAsync(base+n+'.webp'+issue),names=Object.keys(MEAN),all=await Promise.all(names.map(n=>get(n==='oak'&&low?'oak-s':n)))
 return Object.fromEntries(names.map((n,i)=>[n,all[i]]))
}
export function scans(){
 const here=uniform(0),maps={};for(const n of Object.keys(MEAN)){const t=maps[n]=new Texture();t.colorSpace=SRGBColorSpace;t.wrapS=t.wrapT=RepeatWrapping;t.flipY=false;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=LinearMipmapLinearFilter}
 const of=(n,u,k)=>{const x=texture(maps[n],u).rgb,m=MEAN[n];return m[2]?pow(x.div(vec3(...m)),vec3(k)):pow(x.r.div(m[0]),k)}
 return {maps,here,show(images){for(const n in images){maps[n].image=images[n];maps[n].needsUpdate=true}here.value=1},dispose(){for(const n in maps)maps[n].dispose()},
  // Oak, along and across its grain, in metres. sharp: how strongly it is marked.
  oak:(across,along,sharp)=>mix(vec3(1),of('oak',vec2(across,along).div(1.83),sharp),here),
  // Concrete and stone by their own measure, in metres.
  wall:(u,sharp)=>mix(float(1),of('cast',u.div(2),sharp),here),
  // How much lighter or darker a thing is at a point than its own colour: 1 is the colour itself.
  face(kind,p,n){const[map,size,k]=FACE[kind],N=abs(n),at=mix(mix(p.xy,p.zy,step(N.z,N.x)),p.xz,step(max(N.x,N.z),N.y));return mix(float(1),of(map,at.div(size),k),here)}}
}
