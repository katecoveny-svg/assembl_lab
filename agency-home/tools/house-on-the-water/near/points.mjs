// Where light is kept on every form, for it to be traced there: node points.mjs forms.json points.bin points.json
// With a number on the end, the surfaces as finely as the page draws them, for a picture: node points.mjs forms.json fine.bin fine.json .00012
import fs from 'node:fs';import {grow} from '../../../showcase/moonrise/forms.js'
const [,,FROM,TO,LIST,OFF]=process.argv,forms=JSON.parse(fs.readFileSync(FROM)),P=[],N=[],C=[],I=[],about=[];let n=0
for(const [f,form] of forms.entries())for(const q of grow(form,OFF&&+OFF)){const k=q.P.length/3;P.push(q.P);N.push(q.N);C.push(q.C);I.push(Uint32Array.from(q.I,i=>i+n));about.push([f,n,k,q.nu,q.nv]);n+=k}
const all=a=>Buffer.concat(a.map(x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength)));const p=all(P),i=all(I);fs.writeFileSync(TO,Buffer.concat([p,all(N),all(C),i]));fs.writeFileSync(LIST,JSON.stringify({points:n,corners:i.length/4,about}));console.log(forms.length,'forms',about.length,'patches',n,'points',i.length/12,'triangles')
