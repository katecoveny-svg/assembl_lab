// These shelves are an illustration of a northern rocky reef. No surveyed
// seabed or geographic coordinates are implied. The same height field
// anchors benthic life and constrains animals and the camera.
const {sin,cos,abs,exp,hypot,max,min}=Math
const ridge=(x,z)=>max(0,1-x*x-z*z)
const arch=(x,z)=>{
  const a=ridge(x,z)
  return a*(1.95-a*.95)
}
const peaks=[
  // Front rim and channels. The clear slot through the middle allows the
  // school to move continuously from the near pool to open water.
  [-.91,-.73,.73,.69,1.02,.24],[.99,-.89,.81,.93,1.09,-.25],
  [-.42,-1.18,.72,.77,.76,-.29],[.18,-1.29,.81,.56,.82,-.34],
  [.49,-1.49,.57,.72,.37,.41],[-1.51,-.12,1.05,.66,.93,.12],
  [1.46,.02,.69,.47,.77,-.51],[-1.22,.8,.66,.53,.61,.33],
  [1.38,1.63,.88,.86,.68,-.51],[-1.13,2.12,1.08,1.08,.99,-.32],
  [-2.16,-1.38,1.2,1.12,1.19,.43],[2.07,-1.11,1.2,1.16,1.18,-.32],
  [-1.19,-3.19,1.88,1.2,1.28,.24],[.83,-3.76,1.56,1.51,1.36,-.61],
  [1.84,-2.46,1.03,1.43,.86,.35],[-2.69,1.48,1.24,2.11,1.06,-.19],
  [2.74,1.31,1.01,1.61,1.05,-.23],[.52,3.37,2.34,1.51,1.17,.14]
]
export function relief(x,z){
  let h=0
  for(const [a,b,r,s,v,k] of peaks){
    if(abs(z-b)>s)continue
    const t=(x-a-k*(z-b))/r
    if(abs(t)>1)continue
    const d=v*arch(t,(z-b)/s)
    h=max(h,d)+.095*min(h,d)
  }
  // The break in the rock face is less regular at the edge of each shelf.
  const t=x+z*.77
  const ripple=.066*cos(t*9+z)*sin(z*8.7)+.039*sin(23*z-x*13.2)+.022*cos(34*x+z*9)
  const base=-1.08+.052*cos(x*2+z)*sin(z*1.3)+.029*sin(4*z-x*1.5)
  const shelf=h*(.977+.088*cos(5*x-7*z)+.064*sin(13*t-x))
  return base+shelf+(.15+min(h,1)*.92)*ripple
}
// Physical mesh sampled at the same intersections for every detail mode,
// so attachments do not hover at the lower display quality.
export function groundField(){
  const n=166,side=n+1,xs=[],ys=new Float32Array(side**2)
  for(let i=0;i<=n;i++){
    const s=2*i/n-1
    xs.push(s*(2.39+1.15*s*s+7.6*s**6))
  }
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)ys[j*side+i]=relief(xs[i],xs[j])
  function index(x){
    let l=0,r=n
    while(r-l>1){const m=(l+r)>>1;if(xs[m]>x)r=m;else l=m}
    return l
  }
  function floor(x,z){
    const i=index(x),j=index(z),k=i+side*j
    const a=(x-xs[i])/(xs[i+1]-xs[i]),b=(z-xs[j])/(xs[j+1]-xs[j])
    const d=ys[k+side+1]-ys[k]
    return ys[k]+(a>b?b*d+(a-b)*(ys[k+1]-ys[k]):a*d+(b-a)*(ys[k+side]-ys[k]))
  }
  return {floor,n,at:(i,j)=>[xs[i],ys[i+side*j],xs[j]]}
}
export function clearance(x,z){
  const y=relief(x,z)
  return max(-.71,y+.13)
}
