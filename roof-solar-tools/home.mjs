// home.mjs  the example the page opens on, read once with the page's own reader: node home.mjs lat lon radius
import {loadSite} from '/home/claude/wt/thirty/roof-solar/site.mjs';import {readRelief} from '/home/claude/wt/thirty/roof-solar/photo.mjs';import fs from 'fs'
const lat=+process.argv[2],lon=+process.argv[3],r=+process.argv[4]||122,s=await loadSite(lat,lon,{radius:r}),rel=null
const enc=(a,k)=>{let v=0;const o=[];for(const x of a){if(!Number.isFinite(x)){o.push(null);continue}const q=Math.round(x*k);o.push(q-v);v=q}return o},g=x=>({n:x.n,originE:x.originE,originN:x.originN,d:enc(x.data,100)})
const near=s.buildings.filter(b=>{const c=b.rings[0];let x=0,y=0;for(const p of c){x+=p[0]/c.length;y+=p[1]/c.length}return Math.max(Math.abs(x-s.point.e),Math.abs(y-s.point.n))<r+14||b===s.chosen}).map(b=>({id:b.id,name:null,areaM2:b.areaM2,rings:b.rings.map(q=>q.map(p=>[+p[0].toFixed(2),+p[1].toFixed(2)]))}))
const at=s.buildings.filter(b=>near.some(q=>q.id===b.id)).indexOf(s.chosen)
fs.writeFileSync('/home/claude/wt/thirty/roof-solar/light/home.json',JSON.stringify({point:s.point,dsm:g(s.dsm),dem:g(s.dem),buildings:near,chosen:at,climate:s.climate,survey:s.surface.values.survey,outlinesAsOf:s.outlinesAsOf}))
fs.writeFileSync('point.json',JSON.stringify(s.point));console.log(s.point,s.dsm.n,near.length,at,s.chosen.areaM2)
