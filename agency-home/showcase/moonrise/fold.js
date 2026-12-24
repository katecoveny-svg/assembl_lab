// The scene files keep the step from each number to the next, a byte at a time, because that packs far smaller. This puts the
// numbers back where they belong. Each entry: where the list starts, how many rows, how many columns, bytes in each number.
export function unfold(buffer,lists=[]){
 const all=new Uint8Array(buffer)
 for(const [at,n,c,w] of lists){
  const from=all.slice(at,at+n*c*w),to=w===1?all.subarray(at,at+n*c):w===2?new Uint16Array(buffer,at,n*c):new Uint32Array(buffer,at,n*c)
  for(let k=0,q=0;k<c;k++,q+=n*w)for(let i=0,j=k,v=0;i<n;i++,j+=c){
   let z=from[q+i];if(w>1)z|=from[q+n+i]<<8;if(w>2)z|=from[q+2*n+i]<<16|from[q+3*n+i]<<24
   v=v+((z>>>1)^-(z&1))|0;to[j]=v
  }
 }
 return buffer
}
