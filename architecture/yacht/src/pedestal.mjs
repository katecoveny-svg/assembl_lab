// Profile in metres, mounted from the deck surface up to the slide plate.
// Bolt heads are instanced, with separate polished lips and recessed sockets.
export function pedestal(T,{root,add,rod,chrome,carbon},x,y,z,upper=false){
  const scale=upper?.846:1,height=upper?.353:.549,step=upper?.174:.288
  const lathe=(profile,material)=>add(new T.LatheGeometry(
    profile.map(([r,h])=>new T.Vector2(r*scale,h)),48),material,x,y,z)
  lathe([[0,0],[.247,0],[.25,.004],[.25,.011],[.246,.017],[.214,.017],[.214,.014],[0,.014]],carbon)
  lathe([[.245,.015],[.245,.019],[.242,.022],[.235,.024],[.23,.026],
    [.225,.029],[.158,.029],[.144,.033],[.127,.043],[.118,.057],[.113,.075],
    [.111,.079],[.105,.081],[.096,.081]],chrome)
  lathe([[.105,.078],[.105,.086],[.102,.09],[.097,.094],
    [.097,step+.049],[.1,step+.053],[.1,step+.06],[.096,step+.065],[.068,step+.065]],carbon)
  lathe([[.069,step+.059],[.069,height-.044],[.078,height-.03],
    [.127,height-.016],[.148,height-.014],[.153,height-.01],[.153,height]],chrome)
  lathe([[0,height-.009],[.16,height-.009],[.172,height-.006],[.175,height],
    [.176,height+.013],[.17,height+.019],[0,height+.019]],carbon)
  lathe([[.096,step-.032],[.103,step-.03],[.107,step-.025],[.107,step+.024],
    [.103,step+.029],[.096,step+.03]],chrome)
  const ring=(radius,tube,h,mat)=>{add(new T.TorusGeometry(radius*scale,tube,8,52),mat,x,y+h,z).rotation.x=Math.PI/2}
  ring(.224,.016,step,chrome)
  ring(.224,.011,step+.009,carbon)
  ring(.097,.003,step+.048,chrome)
  for(const d of [-1,1]){
    rod([x,y+step,z+d*.094*scale],[x,y+step,z+d*.224*scale],.013,chrome)
  }
  const a=[x-.103*scale,y+step,z],b=[x-.152*scale,y+step,z]
  rod(a,b,.009,chrome)
  rod([b[0],b[1],b[2]-.027],[b[0],b[1],b[2]+.027],.011,carbon)
  for(const [mat,r,h,seg] of [[chrome,.013,.029,20],[carbon,.006,.031,6]]){
    const bolts=new T.InstancedMesh(new T.CylinderGeometry(r*scale,r*scale,.004,seg),mat,8)
    for(let i=0;i<8;i++){
      const t=i*Math.PI/4+.196
      bolts.setMatrixAt(i,new T.Matrix4().makeTranslation(x+.19*scale*Math.cos(t),y+h,z+.19*scale*Math.sin(t)))
    }
    bolts.receiveShadow=true
    root.add(bolts)
  }
}
