// Auckland's timetable, opened, and where everything is at a moment. No page code and no graphics in here, so it can be checked by itself.
// data/day.bin is made by tools/transit/bake_day.py. Contains Auckland Transport data, CC BY 4.0.
// x runs east and z south in metres, from the middle of the city block in tamaki-from-the-air. A day's times count from its own midnight and run on
// past 24 hours, as the timetable's do.
const zig=b=>{const n=b.length/2,o=new Int32Array(n);for(let i=0;i<n;i++){const c=b[i]|b[n+i]<<8;o[i]=c>>>1^-(c&1)}return o}
const whole=b=>{const o=new Int32Array(b.length/4);for(let i=0;i<o.length;i++)o[i]=b[i*4]|b[i*4+1]<<8|b[i*4+2]<<16|b[i*4+3]<<24;return o}
const starts=n=>{const o=new Int32Array(n.length+1);for(let i=0;i<n.length;i++)o[i+1]=o[i]+n[i];return o}
export const KIND={2:'train',3:'bus',4:'ferry'}

export async function unzip(r){const b=new Uint8Array(await r.arrayBuffer());if(b[0]!==31||b[1]!==139)return b;return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}

export function open(raw){
 const n=raw[0]|raw[1]<<8|raw[2]<<16|raw[3]<<24,text=new TextDecoder(),head=JSON.parse(text.decode(raw.subarray(4,4+n))),P={};let at=4+n;for(const[k,l]of head.parts){P[k]=raw.subarray(at,at+l);at+=l}
 // the lines on the ground, and how far along each corner is
 const sn=zig(P.sn),so=starts(sn),total=so[sn.length],read=(first,rest,k)=>{const a=whole(P[first]),d=zig(P[rest]),o=new Float32Array(total);for(let s=0,j=0;s<sn.length;s++){let v=a[s];o[so[s]]=v/k;for(let i=1;i<sn[s];i++){v+=d[j++];o[so[s]+i]=v/k}}return o}
 const x=read('sx0','sx',2),z=read('sz0','sz',2),y=read('sy0','sy',2),along=new Float32Array(total);for(let s=0;s<sn.length;s++)for(let i=so[s]+1;i<so[s+1];i++)along[i]=along[i-1]+Math.hypot(x[i]-x[i-1],z[i]-z[i-1])
 // a line: one shape with its stops, its number and where it says it is going
 const ls=zig(P.ls),lr=zig(P.lr),lh=zig(P.lh),ln=zig(P.ln),lo=starts(ln),stop=zig(P.lst),dist=Float32Array.from(zig(P.lsd),v=>v*2);for(let l=0;l<ln.length;l++)for(let i=lo[l]+1;i<lo[l+1];i++)dist[i]+=dist[i-1]
 // a pattern: a line with its times, in seconds from when it sets off
 const pd=zig(P.pd),pr=zig(P.pr),pi=zig(P.pi);for(let i=1;i<pi.length;i++)pi[i]+=pi[i-1]
 const po=starts(Array.from(pi,l=>ln[l])),reach=new Int32Array(po[pi.length]),leave=new Int32Array(po[pi.length]);{let j=0,was=-1,run=null;for(let p=0;p<pi.length;p++){const l=pi[p],m=ln[l]-1;run=was===l?run:new Int32Array(m).fill(60);was=l;let t=0,k=po[p];for(let i=0;i<m;i++,j++){run[i]+=pr[j];t+=run[i];reach[k+i+1]=t;t+=pd[j];leave[k+i+1]=t}}}
 const tn=zig(P.tn),tb=zig(P.tb),serve=zig(P.ts),pat=new Int32Array(tb.length),begin=new Int32Array(tb.length);{let j=0;for(let p=0;p<tn.length;p++){let m=0;for(let i=0;i<tn[p];i++,j++){m+=tb[j];pat[j]=p;begin[j]=m*60}}}
 const routes=text.decode(P.routes).split('\n').map(r=>{const[no,type,long]=r.split('\t');return{no,kind:KIND[type]??'bus',long}})
 return{from:head.from_,days:head.days,wide:head.wide,feed:head.feed,licence:head.licence,bits:P.days,shapes:sn.length,so,x,y,z,along,ls,lr,lh,lo,stop,dist,pi,po,reach,leave,pat,begin,serve,names:text.decode(P.names).split('\n'),heads:text.decode(P.heads).split('\n'),routes}
}

const DAY=864e5,dayNo=d=>Math.round(Date.parse(d+'T00:00:00Z')/DAY)
/** Is there a timetable for this date? */
export const covers=(t,date)=>{const d=dayNo(date)-dayNo(t.from);return d>=0&&d<t.days}
/** Every trip on a date, as numbers into the timetable, in the order they set off. */
export function day(t,date){
 const d=dayNo(date)-dayNo(t.from);if(!(d>=0&&d<t.days))return new Int32Array(0)
 const row=t.bits.subarray(d*t.wide,(d+1)*t.wide),out=[];for(let i=0;i<t.pat.length;i++){const s=t.serve[i];if(row[s>>3]>>(s&7)&1)out.push(i)}
 return Int32Array.from(out.sort((a,b)=>t.begin[a]-t.begin[b]))
}
export const ends=(t,i)=>{const p=t.pat[i];return t.begin[i]+t.reach[t.po[p+1]-1]}
export const lineOf=(t,i)=>t.pi[t.pat[i]]
export const routeOf=(t,i)=>t.routes[t.lr[lineOf(t,i)]]
export const headOf=(t,i)=>t.heads[t.lh[lineOf(t,i)]]

// pulls away, runs, and slows for the next stop
const ease=(f,span)=>{const a=Math.min(.32,9/span);return f<a?f*f/(2*a*(1-a)):f>1-a?1-(1-f)*(1-f)/(2*a*(1-a)):(f-a/2)/(1-a)}
/** How far along its line a trip is at `s` seconds into its day: {m, next (the stop it is coming to), at (true while it stands at one)}, or null when it isn't running. */
export function progress(t,i,s,out={}){
 const p=t.pat[i],k=t.po[p],n=t.po[p+1]-k,u=s-t.begin[i];if(u<0||u>t.reach[k+n-1])return null
 let a=0,b=n-1;while(b-a>1){const c=a+b>>1;if(t.reach[k+c]<=u)a=c;else b=c}
 const l=t.lo[t.pi[p]],from=t.leave[k+a],to=t.reach[k+b],A=t.dist[l+a],B=t.dist[l+b];out.next=b;out.at=u<=from&&a>0
 out.m=u<=from?A:A+(B-A)*(to>from?ease(Math.min(1,(u-from)/(to-from)),to-from):1);return out
}
/** The corner before a distance along a shape. */
export function corner(t,shape,m){let a=t.so[shape],b=t.so[shape+1]-1;while(b-a>1){const c=a+b>>1;if(t.along[c]<=m)a=c;else b=c}return a}
/** The spot itself, and which way it faces (dx, dz). `side` puts it that many metres to the left of its line, the side New Zealand drives on. */
export function spot(t,shape,m,side=0,out={}){
 const i=corner(t,shape,m),L=t.along[i+1]-t.along[i]||1,f=Math.min(1,Math.max(0,(m-t.along[i])/L)),dx=(t.x[i+1]-t.x[i])/L,dz=(t.z[i+1]-t.z[i])/L
 out.i=i;out.dx=dx;out.dz=dz;out.x=t.x[i]+(t.x[i+1]-t.x[i])*f+dz*side;out.z=t.z[i]+(t.z[i+1]-t.z[i])*f-dx*side;out.y=t.y[i]+(t.y[i+1]-t.y[i])*f;return out
}
/** Where a train line runs under the city, as [from, to] along its shape, or null. The City Rail Link is in tunnel from a little east of
 *  Waitematā to just short of Maungawhau, so the ends are measured off the stations either side: 430 m past one, 860 m past Karanga-a-Hape. */
export function under(t,shape){
 const l=t.ls.indexOf(shape),at={};if(l<0||t.routes[t.lr[l]].kind!=='train')return null
 for(let k=t.lo[l];k<t.lo[l+1];k++){const n=/^(Waitemat|Te Waihorotiu|Karanga)/.exec(t.names[t.stop[k]]);if(n)at[n[1][0]]=t.dist[k]}
 const long=t.along[t.so[shape+1]-1];if(at.W===undefined)return null;if(at.K===undefined)return at.W>long/2?[at.W-430,long]:[0,at.W+430]
 return at.K>at.W?[at.W-430,at.K+860]:[at.K-860,at.W+430]
}
/** How far below the street it is there: down a slope from each end. */
export const depth=(u,m)=>u?Math.max(0,Math.min(20,Math.min(m-u[0],u[1]-m)*.06)):0
/** How many are out at each moment of a day, for the line along the bottom: one count every `step` seconds from `a` to `b`. */
export function busy(t,list,a,b,step=300,keep=()=>true){
 const n=Math.floor((b-a)/step)+1,d=new Int32Array(n+1);for(const i of list){if(!keep(i))continue;const p=Math.max(0,Math.ceil((t.begin[i]-a)/step)),q=Math.floor((ends(t,i)-a)/step);if(q<p||p>=n)continue;d[p]++;d[Math.min(n,q+1)]--}
 const o=new Int32Array(n);let c=0;for(let i=0;i<n;i++)o[i]=c+=d[i];return o
}
