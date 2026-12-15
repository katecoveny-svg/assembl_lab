// 50 mm walk cells surveyed from the furnished room and deck. The map includes
// 200 mm clearance from opaque furniture, walls and window jambs. Rows are
// compressed as [repeat, [open cell, end exclusive, ...]] from south to north.
// The map is local so that neither movement nor following a view needs a service.
const bands=[[8,[]],[1,[7,43,45,68]],[6,[7,68]],[2,[7,69]],[1,[7,70,186,225]],[1,[7,72,184,225]],[1,[7,83,84,95,96,160,170,172,173,225]],[1,[7,225]],[1,[18,225]],[1,[20,225]],[2,[21,225]],[1,[22,225]],[2,[22,226]],[1,[22,227]],[1,[22,228]],[1,[22,230]],[8,[22,272]],[1,[23,95,152,272]],[1,[25,93,154,272]],[1,[27,92,155,272]],[1,[28,92,155,272]],[1,[28,91,156,272]],[2,[29,91,156,272]],[1,[30,91,156,272]],[1,[30,91,156,239,243,272]],[1,[30,91,156,237,245,272]],[1,[30,91,156,236,247,271]],[1,[30,91,156,235,248,272]],[1,[29,91,156,234,249,272]],[1,[29,91,156,233,250,272]],[1,[28,91,156,233,250,272]],[1,[27,91,156,232,251,272]],[1,[25,91,156,232,251,272]],[1,[23,91,156,231,251,272]],[1,[22,91,156,231,251,272]],[1,[22,91,156,232,251,267]],[1,[22,91,156,232,251,265]],[1,[22,91,156,232,250,264]],[1,[22,91,156,233,250,264]],[1,[22,91,156,233,249,263]],[1,[22,91,156,234,249,263]],[1,[22,91,156,235,248,263]],[1,[22,91,156,237,246,263]],[1,[22,92,155,235,244,263]],[1,[22,92,155,230,242,263]],[1,[22,93,154,226,243,263]],[1,[22,95,152,221,244,263]],[1,[22,99,149,219,244,263]],[1,[21,99,149,218,245,263]],[1,[21,100,148,217,245,263]],[1,[21,100,148,180,182,217,245,263]],[1,[21,101,115,116,131,133,147,178,184,216,245,263]],[1,[21,102,114,116,131,134,145,177,186,216,246,263]],[1,[21,104,112,117,130,136,143,177,188,217,246,263]],[1,[21,107,109,119,128,138,141,176,190,217,246,263]],[1,[21,121,126,175,192,217,246,263]],[1,[21,175,193,217,247,263]],[1,[21,174,195,217,247,263]],[1,[21,173,196,218,247,263]],[1,[21,173,197,218,247,263]],[1,[21,172,198,218,247,263]],[1,[21,171,198,218,248,263]],[1,[21,171,199,219,248,263]],[1,[21,170,199,219,248,263]],[1,[21,170,198,219,248,263]],[1,[21,170,198,219,249,263]],[1,[21,169,197,219,249,263]],[1,[21,169,197,220,249,263]],[1,[21,168,196,220,249,263]],[1,[21,169,196,220,249,263]],[1,[21,169,195,220,250,263]],[1,[21,170,195,220,250,263]],[1,[21,171,194,221,250,263]],[1,[21,173,193,221,250,263]],[1,[21,174,193,207,212,221,251,263]],[1,[21,175,192,204,215,221,251,263]],[1,[21,176,191,202,217,222,251,263]],[1,[21,178,191,200,219,222,251,263]],[1,[21,179,190,199,220,222,251,263]],[1,[21,181,189,198,221,222,252,263]],[1,[21,183,187,197,252,263]],[1,[21,197,252,263]],[1,[21,196,252,263]],[1,[21,196,253,263]],[2,[21,195,253,263]],[1,[21,194,253,263]],[1,[21,192,253,263]],[1,[21,190,253,263]],[1,[21,189,254,263]],[1,[21,188,254,263]],[1,[21,187,254,263]],[2,[21,186,255,263]],[2,[21,185,224,226,255,263]],[1,[21,185,223,226,255,263]],[1,[21,185,223,226,256,263]],[1,[21,185,222,226,256,263]],[1,[21,185,221,227,256,263]],[1,[21,185,220,227,256,263]],[1,[21,186,219,227,257,263]],[1,[21,186,218,227,257,263]],[1,[21,187,216,227,257,263]],[1,[21,188,204,205,214,226,257,263]],[1,[21,189,203,226,257,263]],[1,[21,190,201,227,258,263]],[1,[21,192,199,227,258,261,262,263]],[1,[21,227]],[4,[21,228]],[5,[21,229]],[2,[20,230]],[1,[19,231,242,244]],[1,[17,233,236,244]],[1,[7,243]],[2,[7,244]],[1,[7,245]],[1,[7,17,18,136,137,247]],[1,[8,9,20,117,123,124,125,126,139,248]],[1,[21,115,141,248]],[1,[21,114,142,249]],[1,[22,114,143,216,218,250]],[1,[22,76,78,113,145,214,220,250]],[1,[146,213]],[2,[147,212]],[4,[148,211]],[2,[147,212]],[2,[146,213]],[1,[7,139,145,214,220,272]],[1,[7,141,143,216,218,272]],[49,[7,272]],[9,[]]]
const w=280,h=226,ox=140,oz=160
const cells=new Uint8Array(w*h)
let row=0
for(const [repeat,runs] of bands)for(let i=0;i<repeat;i++,row++){
 for(let j=0;j<runs.length;j+=2)cells.fill(1,row*w+runs[j],row*w+runs[j+1])
}
// Fixed glazing is transparent in the scene. Only the open slider can be
// crossed. Keep the same body clearance at each side of the threshold.
for(let j=oz-4;j<=oz+4;j++)for(let i=0;i<w;i++){
 const x=(i-ox+.5)*.05
 if(x<.36||x>3.60)cells[j*w+i]=0
}
export const rad=Math.PI/18000
export const wrap=v=>((Math.round(v)%36000+54000)%36000)-18000
export const tilt=v=>Math.max(-7800,Math.min(7600,Math.round(v)))
const cell=({x,z})=>{
 const a=Math.floor(x/50)+ox,b=Math.floor(z/50)+oz
 return a<0||b<0||a>=w||b>=h?-1:b*w+a
}
const point=n=>({x:(n%w-ox)*50+25,z:(Math.floor(n/w)-oz)*50+25})
const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
export const free=p=>cells[cell(p)]===1

// A view contains only five bounded integers, in millimetres and hundredths of
// a degree. In particular, no prices or arbitrary text go into this fragment.
export function readEye(v){
 if(typeof v!=='string'||!(/^-?\d{1,5}(,-?\d{1,5}){4}$/).test(v))return null
 const [x,y,z,yaw,pitch]=v.split(',').map(Number)
 const pose={x,y,z,yaw,pitch}
 return y>=1150&&y<=1770&&yaw===wrap(yaw)&&pitch===tilt(pitch)&&free(pose)?pose:null
}
export function code(eye){
 if(!eye)return ''
 const v=[eye.x,eye.y,eye.z,eye.yaw,eye.pitch].join(',')
 return readEye(v)?v:''
}
export function suffix(eye){
 const value=code(eye)
 return value?'&eye='+value:''
}
export function nearest(p,limit=450){
 if(free(p))return p
 const a=Math.floor(p.x/50)+ox,b=Math.floor(p.z/50)+oz,r=Math.ceil(limit/50)
 let best=null
 for(let j=Math.max(0,b-r);j<=Math.min(h-1,b+r);j++)
 for(let i=Math.max(0,a-r);i<=Math.min(w-1,a+r);i++){
   const n=j*w+i
   if(!cells[n])continue
   const q=point(n),d=dist(p,q)
   if(d>limit)continue
   best={...p,...q};limit=d
 }
 return best
}
export function turn(p,dx,dy){
 return {...p,yaw:wrap(p.yaw+dx),pitch:tilt(p.pitch+dy)}
}
// Subdivide large wheel deltas. Check both edges at diagonal cell crossings
// to prevent squeezing through the corner of an island or a mullion.
export function clear(p,q){
 const n=cell(p),m=cell(q)
 return !!cells[m]&&(m===n||m%w===n%w||Math.floor(m/w)===Math.floor(n/w)||
   !!(cells[n-n%w+m%w]&&cells[m-m%w+n%w]))
}
export function step(p,forward,right=0){
 const a=p.yaw*rad,dx=forward*Math.sin(a)-right*Math.cos(a),dz=forward*Math.cos(a)+right*Math.sin(a)
 const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/20))
 let q={...p}
 for(let i=1;i<=count;i++){
   const x=q.x+Math.round(i*dx/count)-Math.round((i-1)*dx/count)
   const z=q.z+Math.round(i*dz/count)-Math.round((i-1)*dz/count)
   if(clear(q,{x,z})){q.x=x;q.z=z}
   else if(free({x,z:q.z}))q.x=x
   else if(free({x:q.x,z}))q.z=z
   else break
 }
 return q
}
export function sight(a,b){
 if(!free(a)||!free(b))return false
 const count=Math.max(1,Math.ceil(dist(a,b)/16))
 let prev=a
 for(let i=1;i<=count;i++){
   const q={x:Math.round(a.x+(b.x-a.x)*i/count),z:Math.round(a.z+(b.z-a.z)*i/count)}
   if(!clear(prev,q))return false
   prev=q
 }
 return true
}
export function path(a,b){
 if(!free(a)||!free(b))return []
 if(sight(a,b))return [b]
 // A* with octile distance and a minimum heap. The path is computed only
 // on an intentional floor click. Pointer movement never allocates a search.
 const start=cell(a),end=cell(b),goal=point(end)
 const prev=new Int32Array(cells.length).fill(-1),visited=new Uint8Array(cells.length)
 const cost=new Float64Array(cells.length).fill(Infinity),heap=[]
 function push(k){
   const dx=Math.abs(k%w-end%w),dz=Math.abs(Math.floor(k/w)-Math.floor(end/w))
   const score=cost[k]+Math.max(dx,dz)+(Math.SQRT2-1)*Math.min(dx,dz)
   let i=heap.length
   while(i>0){
     const j=(i-1)>>1
     if(heap[j].score<=score)break
     heap[i]=heap[j];i=j
   }
   heap[i]={k,score}
 }
 function pop(){
   const key=heap[0].k,next=heap.pop()
   let i=0
   while(2*i+1<heap.length){
     let j=2*i+1
     if(j+1<heap.length&&heap[j+1].score<heap[j].score)j++
     if(heap[j].score>=next.score)break
     heap[i]=heap[j];i=j
   }
   if(heap.length)heap[i]=next
   return key
 }
 cost[start]=0;push(start)
 while(heap.length){
   const n=pop()
   if(n===end)break
   if(visited[n])continue
   visited[n]=1
   for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
     const m=n+x+y*w
     if(!cells[m]||visited[m]||!cells[n+x]||!cells[n+y*w])continue
     const d=cost[n]+(x&&y?Math.SQRT2:1)
     if(d>=cost[m])continue
     cost[m]=d;prev[m]=n;push(m)
   }
 }
 if(prev[end]<0)return []
 const route=[b,goal]
 for(let k=prev[end];k!==start;k=prev[k])route.push(point(k))
 route.push(point(start),a);route.reverse()
 const smooth=[]
 let from=0
 while(from<route.length-1){
   let to=route.length-1
   while(to>from+1&&!sight(route[from],route[to]))to--
   smooth.push(route[to])
   from=to
 }
 return smooth
}
