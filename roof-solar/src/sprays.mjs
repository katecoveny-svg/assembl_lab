// Curled boughs share the same alpha texture in the light and depth passes.
// Return plain arrays so continuity can be tested without a GPU.
export function sprays(detailed) {
  const pos=[], norm=[], uv=[], idx=[]
  const cols=detailed?4:2, rows=detailed?4:2
  for(let i=0;i<3;i++){
    const a=i*2.39996, c=Math.cos(a), s=Math.sin(a)
    const base=pos.length/3
    for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
      const u=k/cols,t=j/rows,x=(2*u-1)*(.82+.18*Math.sin(t*Math.PI))
      const arch=i===2?.99:.48
      const out=arch*t*t+.21*(1-x*x)*Math.sin(Math.PI*t)
      const y=-.27+2.19*t-arch*.64*t*t-.18*x*x
      pos.push(c*x+s*out,y,c*out-s*x)
      const nx=x*.71,nz=.65+.2*t,ny=.13+t*.84
      const l=Math.hypot(nx,ny,nz)
      norm.push((c*nx+s*nz)/l,ny/l,(c*nz-s*nx)/l)
      uv.push(i===1?1-u:u,t)
      if(j&&k){
        const b=base+j*(cols+1)+k
        idx.push(b-cols-2,b-cols-1,b,b-cols-2,b,b-1)
      }
    }
  }
  return {pos,norm,uv,idx}
}
