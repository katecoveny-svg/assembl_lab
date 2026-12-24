// What cloth, wool, leather and concrete look like close up. Everything here is drawn only as fine as the screen can show at that
// distance, so it never shimmers from far off and never smears from near.
import {vec2,float,texture,abs,max,mix,step,sin,smoothstep,length,dFdx,dFdy} from 'three/tsl'

// p: where a point is, in metres. n: which way its face looks. Both as the thing was made, before anything is turned.
export function close(map,p,n){
 const N=abs(n),lies=step(max(N.x,N.z),N.y),at=mix(mix(p.xy,p.zy,step(N.z,N.x)),p.xz,lies).toVar(),span=max(length(dFdx(p)),length(dFdy(p))).toVar()
 // Only the fine part of the noise, so no pattern can be seen repeating. most: how tightly the picture is wound; coarse: the largest
 // grain that is kept, as a power of two.
 const fine=(u,most,coarse)=>{const l=span.mul(512*.30*most).max(1).log2();return texture(map,u).level(l).r.sub(texture(map,u).level(l.max(coarse)).r)}
 return {at,span,fine,broad:u=>texture(map,u).r.sub(.5)}
}
const MADE={
 // Linen: threads of uneven thickness both ways, and up close the weave itself.
 linen({at,span,fine,broad}){
  const a=at.x,q=at.y,k=float(Math.PI*2/.0056),near=smoothstep(.62,.22,span.div(.0028)),threads=sin(a.mul(k).add(sin(q.mul(31)).mul(.6))).mul(sin(q.mul(k).add(sin(a.mul(27)).mul(.6)))).mul(near).mul(.10)
  return fine(vec2(a.mul(1.3).add(q.mul(.21)),q.mul(23.7)),23.7,4.6).add(fine(vec2(a.mul(22.9),q.mul(1.2).sub(a.mul(.17))),22.9,4.6)).mul(1.25).add(threads).add(broad(at.mul(2.3)).mul(.12))
 },
 // Wool: a soft nap, brushed one way.
 wool({at,fine,broad}){const a=at.x,q=at.y;return fine(vec2(a.mul(9.1).add(q.mul(1.3)),q.mul(8.7).sub(a.mul(1.1))),9.1,4.7).mul(1.7).add(fine(vec2(a.mul(2.1),q.mul(17)),17,4.6).mul(1.0)).add(broad(at.mul(1.9)).mul(.16))},
 // Bouclé: small curls, dark between them.
 boucle({at,fine,broad}){const a=at.x,q=at.y,c=fine(vec2(a.mul(5.1).add(q.mul(.9)),q.mul(4.7).sub(a.mul(.8))),5.1,4.4),d=fine(vec2(a.mul(11.3).sub(q.mul(1.7)),q.mul(10.9).add(a.mul(1.3))),11.3,4.4);return c.mul(1.25).add(d.mul(.8)).sub(abs(c).mul(.35)).add(broad(at.mul(1.7)).mul(.09))},
 // A rug: looped pile, laid in rows.
 loop({at,fine,broad}){const a=at.x,q=at.y;return fine(vec2(a.mul(5.3).add(q.mul(.7)),q.mul(4.9).sub(a.mul(.6))),5.3,5.2).mul(1.5).add(broad(at.mul(1.7)).mul(.20))}
}
// How much lighter or darker the cloth is at a point than its own colour: 1 is the colour itself.
export const weave=(kind,map,p,n)=>MADE[kind](close(map,p,n)).add(1)
