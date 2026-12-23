// The night over the Hauraki Gulf, looking east from Auckland at local sidereal time 13 h: real stars (HYG v4.4, to
// magnitude 6.5 and the fainter list to 9) in their true places, the Milky Way core rising. Output is in the page's
// frame: -z is the middle of the view, y up. night.bin: 8 bytes a star; band.f32 (then band.webp): the soft light of the Milky Way.
import fs from 'fs';import {milkyWay} from '../../../matariki-sky/milkyway.js'
const D=Math.PI/180,lat=-36.85,LST=196,mid=+(process.env.MID||101),root=new URL('../../../',import.meta.url).pathname
const rnd=(s=>()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296))(77)
function view(e){const L=Math.hypot(...e),ra=Math.atan2(e[1],e[0]),dec=Math.asin(e[2]/L),H=LST*D-ra,sl=Math.sin(lat*D),cl=Math.cos(lat*D)
 const alt=Math.asin(sl*Math.sin(dec)+cl*Math.cos(dec)*Math.cos(H)),az=Math.atan2(-Math.cos(dec)*Math.sin(H),Math.sin(dec)*cl-Math.cos(dec)*sl*Math.cos(H))-mid*D
 return[Math.sin(az)*Math.cos(alt),Math.sin(alt),-Math.cos(az)*Math.cos(alt)]}
const eq=(ra,dec)=>[Math.cos(dec*D)*Math.cos(ra*D),Math.cos(dec*D)*Math.sin(ra*D),Math.sin(dec*D)]
const list=[],keep=v=>v[1]>.004&&(v[2]<.25)
const s=JSON.parse(fs.readFileSync(root+'matariki-sky/data/stars.json')).sky
for(let i=0;i<s.ra.length;i++){const v=view(eq(s.ra[i],s.dec[i]));if(keep(v))list.push([...v,s.mag[i],s.ci[i]??.4])}
const real=list.length
const f=fs.readFileSync(root+'matariki-sky/data/faint.bin')
for(let i=0;i<f.length/6;i++){const m=6.5+f[i*6+4]/255*2.5;if(m>7.9)continue;const v=view(eq(f.readUInt16LE(i*6)/65536*360,f.readInt16LE(i*6+2)/32767*90));if(keep(v)&&v[2]<-.1)list.push([...v,m,f[i*6+5]/255*3-.5])}
list.sort((a,b)=>a[3]-b[3])
console.log('stars',list.length,'to 6.5:',real,'brightest',list.slice(0,6).map(x=>[Math.atan2(x[0],-x[2])/D|0,Math.asin(x[1])/D|0,x[3]].join('/')).join('  '))
const out=Buffer.alloc(list.length*8);list.forEach((v,i)=>{for(let k=0;k<3;k++)out.writeInt16LE(Math.round(v[k]*32767),i*8+k*2);out[i*8+6]=Math.max(0,Math.min(255,Math.round((v[3]+1.5)/10*255)));out[i*8+7]=Math.max(0,Math.min(255,Math.round((v[4]+.5)/3*255)))})
fs.writeFileSync(process.argv[2]+'/night.bin',out)
// the band: a histogram of the density model, 220 degrees wide, horizon to zenith
const W=1536,H=628,map=new Float32Array(W*H*3)
for(let k=0;k<10;k++){const m=milkyWay(900000,1000+k);while(!m.next(1e9));for(let i=0;i<m.n;i++){const v=view([m.pos[i*3],m.pos[i*3+1],m.pos[i*3+2]]);if(v[1]<0)continue;const az=Math.atan2(v[0],-v[2])/D;if(Math.abs(az)>=110)continue;const x=(az+110)/220*W|0,y=(1-Math.asin(v[1])/D/90)*H|0,b=m.aux[i*2]/Math.max(.08,Math.sqrt(1-v[1]*v[1]));for(let c=0;c<3;c++)map[(Math.min(H-1,y)*W+x)*3+c]+=m.col[i*3+c]*b}}
fs.writeFileSync('/tmp/band.f32',Buffer.from(map.buffer));console.log('band',Math.max(...map.subarray(0,W*300*3).filter((_,i)=>i%97===0)))

// the dust: single specks of the same band inside the view. They leave it to write the word, then draw the yacht.
const want=15000,dust=Buffer.alloc(want*6);let got=0;const m2=milkyWay(420000,77);while(!m2.next(1e9));
for(let i=0;i<m2.n&&got<want;i++){const v=view([m2.pos[i*3],m2.pos[i*3+1],m2.pos[i*3+2]]);if(v[1]<.03||v[1]>.86||v[2]>-.30)continue;for(let k=0;k<3;k++)dust.writeInt16LE(Math.round(v[k]*32767),got*6+k*2);got++}
fs.writeFileSync(process.argv[2]+'/dust.bin',dust.subarray(0,got*6));console.log('dust',got)
