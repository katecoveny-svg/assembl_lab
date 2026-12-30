// node boatdump.mjs out.json  the boat's shell as plain triangles for Blender (x forward, y up, z starboard, metres): hull, deck, glass and roof, nothing inside
import fs from 'fs';import {sheets} from '../../showcase/boat.js'
const looks=[],known=new Map(),parts=[],five=v=>+v.toFixed(4)
for(const s of sheets(1,true)){
 if(!known.has(s.look)){known.set(s.look,looks.length);looks.push(s.look)}
 for(const side of s.twin?[1,-1]:[1]){const p=[];for(let i=0;i<s.P.length;i+=3)p.push(five(s.P[i]),five(s.P[i+1]),five(s.P[i+2]*side));parts.push({p,i:side>0?s.I:s.I.map((_,k)=>s.I[k-k%3+[0,2,1][k%3]]),f:known.get(s.look),groups:null,finish:[known.get(s.look)]})}
}
fs.writeFileSync(process.argv[2],JSON.stringify({parts,finishes:looks.map(l=>({kind:l.glow?'basic':'standard',color:l.col,roughness:l.r,metalness:l.m,transparent:l.kind==='glass',opacity:l.kind==='glass'?.5:1,hull:l.kind==='paint',emissive:null,map:false}))}))
console.log(parts.length,'parts',looks.length,'finishes',(fs.statSync(process.argv[2]).size/1e6).toFixed(1)+' MB')
