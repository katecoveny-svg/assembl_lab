// Only the static, single-material surfaces in the authored room qualify.
// Keep transforms and the actual triangle tests in Three. The scene's draw
// ranges, buffers and materials are never changed by the temporary mesh.
import * as T from 'three'
// Each consecutive run keeps the original face indices and triangle order.
const stride=3*64
const pad=1e-6

function spans(g){
  const p=g.attributes.position,index=g.index
  const n=(index||p).count,bounds=new Float64Array(6*Math.ceil(n/stride))
  const xyz=p.array,ids=index?.array
  for(let start=0,i=0;start<n;start+=stride,i+=6){
    const end=Math.min(n,start+stride)
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    for(let j=start;j<end;j++){
      const k=3*(ids?ids[j]:j),x=xyz[k],y=xyz[k+1],z=xyz[k+2]
      x0=Math.min(x0,x);y0=Math.min(y0,y);z0=Math.min(z0,z)
      x1=Math.max(x1,x);y1=Math.max(y1,y);z1=Math.max(z1,z)
    }
    bounds[i]=x0-pad;bounds[i+1]=y0-pad;bounds[i+2]=z0-pad
    bounds[i+3]=x1+pad;bounds[i+4]=y1+pad;bounds[i+5]=z1+pad
  }
  return {p,index,pv:p.version,iv:index?.version,bounds}
}

export function roomPicker(objects){
  const cache=new WeakMap(),probe=new T.Mesh(),hits=[]
  const view=probe.geometry
  const local=new T.Ray(),inverse=new T.Matrix4(),box=new T.Box3(),sphere=new T.Sphere()
  return function closest(ray){
    hits.length=0
    objects:for(const o of objects){
      if(!o.layers.test(ray.layers))continue
      for(let n=o;n;n=n.parent)if(!n.visible)continue objects
      const g=o.geometry,p=g.attributes.position,index=g.index
      if(o.raycast!==T.Mesh.prototype.raycast||o.getVertexPosition!==T.Mesh.prototype.getVertexPosition||
         !p||p.itemSize!==3||!(p.array instanceof Float32Array)||p.isInterleavedBufferAttribute||
         p.normalized||index?.normalized||index?.isInterleavedBufferAttribute||g.morphAttributes.position||
         Array.isArray(o.material)||g.drawRange.start!==0||g.drawRange.count!==Infinity||
         (index||p).count<=stride*3){
        o.raycast(ray,hits)
        continue
      }
      // The renderer usually populated this sphere already. Do not prepare
      // any local boxes for geometry the pointer has never approached.
      if(!g.boundingSphere)g.computeBoundingSphere()
      sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld)
      sphere.radius+=pad
      if(!ray.ray.intersectsSphere(sphere))continue
      let a=cache.get(g)
      if(!a||a.p!==p||a.index!==index||a.pv!==p.version||a.iv!==index?.version){
        a=spans(g)
        cache.set(g,a)
      }
      local.copy(ray.ray).applyMatrix4(inverse.copy(o.matrixWorld).invert())
      const offset=hits.length,{bounds}=a
      // Borrow the active attributes, including current UVs. Only the private
      // mesh sees a clipped draw range. No attribute or index is cloned.
      view.attributes=g.attributes
      view.index=index
      view.boundingBox=g.boundingBox
      view.boundingSphere=g.boundingSphere
      probe.material=o.material
      probe.matrixWorld.copy(o.matrixWorld)
      for(let i=0;i<bounds.length;i+=6){
        box.min.fromArray(bounds,i)
        box.max.fromArray(bounds,i+3)
        if(!local.intersectsBox(box))continue
        view.setDrawRange(i/6*stride,stride)
        probe.raycast(ray,hits)
      }
      for(let i=offset;i<hits.length;i++)hits[i].object=o
    }
    // Original traversal and triangle order break ties at coincident faces.
    let first=null
    for(const h of hits)if(!first||h.distance<first.distance)first=h
    return first
  }
}
