// The tank's stones: worked out in code, so what matters about them can be checked without drawing anything.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const read=p=>fs.readFileSync(new URL('../../aquarium/'+p,import.meta.url),'utf8')

test('every file of the tank is asked for by the same name everywhere, and is there',()=>{
 const page=read('index.html'),app=read('app.js'),tank=read('tank.js'),key=(s,f)=>[...s.matchAll(new RegExp(f.replace('.','\\.')+'(\\?v=[\\w-]+)','g'))].map(m=>m[1])
 assert.deepEqual([...new Set([...key(page,'tank.js'),...key(app,'tank.js')])].length,1);assert.equal([...new Set([...key(page,'stone.js'),...key(tank,'stone.js')])].length,1)
 for(const f of page.matchAll(/(?:href|src|srcset)="\/aquarium\/([^"?]+)/g))assert.ok(fs.existsSync(new URL('../../aquarium/'+f[1],import.meta.url)),f[1])
})
test('the stones keep their places, stand in the soil and stay under water, with no point gone astray',async()=>{
 // stone.js draws with three.js; its shapes need only a few plain parts of it, which stand in here
 class V{constructor(x=0,y=0,z=0){this.set(x,y,z)}set(x,y,z){this.x=x;this.y=y;this.z=z;return this}add(o){this.x+=o.x;this.y+=o.y;this.z+=o.z;return this}applyMatrix4(m){const{x,y,z}=this,e=m.e;return this.set(e[0]*x+e[1]*y+e[2]*z,e[3]*x+e[4]*y+e[5]*z,e[6]*x+e[7]*y+e[8]*z)}}
 class M{e=[1,0,0,0,1,0,0,0,1];r(e){this.e=e;return this}makeRotationFromEuler(){return this}makeRotationX(a){const c=Math.cos(a),s=Math.sin(a);return this.r([1,0,0,0,c,-s,0,s,c])}makeRotationY(a){const c=Math.cos(a),s=Math.sin(a);return this.r([c,0,s,0,1,0,-s,0,c])}makeRotationZ(a){const c=Math.cos(a),s=Math.sin(a);return this.r([c,-s,0,s,c,0,0,0,1])}multiply(o){const a=this.e,b=o.e,r=[];for(let i=0;i<3;i++)for(let j=0;j<3;j++)r.push(a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j]);return this.r(r)}}
 class G{attributes={};setAttribute(n,a){this.attributes[n]=a}setIndex(i){this.index=i}computeVertexNormals(){const p=this.attributes.position.array,n=new Float32Array(p.length),t=this.index.array;for(let i=0;i<t.length;i+=3){const[a,b,c]=[t[i]*3,t[i+1]*3,t[i+2]*3],u=[0,1,2].map(k=>p[b+k]-p[a+k]),v=[0,1,2].map(k=>p[c+k]-p[a+k]),w=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(const q of[a,b,c])for(let k=0;k<3;k++)n[q+k]+=w[k]}for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2])||1;for(let k=0;k<3;k++)n[i+k]/=l}this.attributes.normal={array:n}}}
 const THREE={Vector3:V,Matrix4:M,Euler:class{},BufferGeometry:G,BufferAttribute:class{constructor(array,size){this.array=array;this.itemSize=size;this.count=array.length/size}}}
 const src=read('stone.js').replace(/import[\s\S]*?from '[^']+';/g,''),cut=src.slice(0,src.indexOf('// A surface that is rough')).replace(/export /g,''),{ball,boulder}=new Function('THREE',cut+';return{ball,boulder}')(THREE)
 const unit=ball(24);for(let i=0;i<unit.at.length;i+=3)assert.ok(Math.abs(Math.hypot(unit.at[i],unit.at[i+1],unit.at[i+2])-1)<1e-5)
 const soil=()=>.08,stones=[[[.138,.275,.115],2.4,[-.14,.21,-.02],[.05,.30,-.18]],[[.120,.195,.098],6.1,[-.43,.15,.03],[.06,.72,.15]],[[.082,.092,.068],17.2,[.28,.10,.09],[.06,-.58,-.15]]]
 for(const[size,seed,at,turn]of stones){
  const g=boulder(unit,size,seed,new V(...at),{x:turn[0],y:turn[1],z:turn[2]},soil,.444),p=g.attributes.position.array;let top=0,low=9,wide=0
  for(let i=0;i<p.length;i+=3){for(let k=0;k<3;k++)assert.ok(Number.isFinite(p[i+k]));top=Math.max(top,p[i+1]);low=Math.min(low,p[i+1]);wide=Math.max(wide,Math.hypot(p[i]-at[0],p[i+2]-at[2]))}
  assert.ok(top<=.4441&&top>at[1],'top '+top);assert.ok(low>=.0079&&low<.08,'foot '+low);assert.ok(wide<Math.max(size[0],size[2])*1.75,'spread '+wide)
  for(const v of g.attributes.worn.array)assert.ok(v>=0&&v<=1);assert.ok(g.index.array.length>1000)
 }
})
