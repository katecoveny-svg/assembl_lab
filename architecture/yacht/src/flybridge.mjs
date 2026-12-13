import * as T from 'three'

// Upper-deck datum 3.799 m. Keep the central passage aft open between settees.
export function flybridge(s,{root,add,rod,line,soft,hull,teak,trim,bright,ink,carbon,glass,cloth,detail,instrument,warmLine}){
  const cushion=detail?.linen??cloth,stone=detail?.top??trim
  const accent=new T.MeshStandardMaterial({color:s.fabric==='Marine'?0xc99468:0x234052,roughness:.84})
  const ring=(x,y,z,r,t,m)=>{const o=add(new T.TorusGeometry(r,t,8,40),m,x,y,z);o.rotation.x=Math.PI/2;return o}
  const post=(x,z,y,h,r,m)=>rod([x,y,z],[x,y+h,z],r,m)
  function grouped(fn,x,y,z,scale){
    const start=root.children.length
    fn()
    const group=new T.Group()
    group.add(...root.children.slice(start))
    group.scale.setScalar(scale)
    group.position.set(x,y,z)
    root.add(group)
  }
  // Fair the flat upper deck into the crown of the curved saloon roof.
  soft(-2.05,3.533,0,5.831,.223,3.027,hull,.109)
  soft(-2.05,3.617,0,5.887,.027,3.065,carbon,.013)
  soft(-2.05,3.68,0,5.9,.18,3.09,hull,.085)
  soft(-2.05,3.78,0,5.73,.038,2.94,teak)
  for(let j=-11;j<=11;j++)rod([-4.84,3.799,j*.116],[.77,3.799,j*.116],.0035,ink)
  for(const d of [-1,1]){
    const z=d*1.466
    soft(-2.05,4.02,z,5.76,.49,.092,hull)
    soft(-2.05,4.276,z,5.74,.047,.117,trim)
    line([[-4.903,4.267,z],[-4.887,4.616,z],[-4.73,4.732,z],[-1.04,4.73,z],[.278,4.771,z],[.562,4.936,z]],.022,bright)
    for(const x of [-4.52,-3.41,-2.28,-1.21,-.12])post(x,z,4.282,x>-.5?.48:.447,.015,bright)
    // Shadow gap, foot lighting, waterfall seat edges and piped back pads.
    soft(-3.36,3.933,1.075*d,2.89,.252,.643,trim,.104)
    soft(-3.36,3.862,.752*d,2.65,.017,.016,warmLine,.006)
    for(let j=0;j<3;j++){
      const x=-4.31+.955*j
      soft(x,4.137,1.057*d,.946,.203,.744,cushion,.099)
      soft(x,4.382,1.314*d,.95,.586,.193,cushion,.095).rotation.x=.156*d
      line([[x-.456,4.129,.772*d],[x-.375,4.132,.685*d],[x+.375,4.132,.685*d],[x+.456,4.129,.772*d]],.005,trim)
      line([[x-.409,4.638,1.26*d],[x,4.653,1.268*d],[x+.409,4.638,1.26*d]],.005,trim)
    }
    soft(-4.667,4.32,1.05*d,.196,.388,.67,cushion,.094)
    line([[-4.885,4.593,z],[-4.896,4.624,d*1.32],[-4.896,4.624,d*.682],[-4.903,4.558,d*.593],[-4.903,3.799,d*.593]],.022,bright)
    post(-4.903,d*.593,3.788,.049,.062,bright)
    const throwPad=soft(-4.351,4.409,1.015*d,.444,.419,.184,accent,.091)
    throwPad.rotation.set(.25*d,.36*d,.17)
    const welt=new T.Vector3()
    const loop=Array.from({length:49},(_,i)=>{
      const t=i*Math.PI/24,round=a=>Math.sign(a)*Math.abs(a)**.47
      return welt.set(.222*round(Math.cos(t)),.21*round(Math.sin(t)),0).applyEuler(throwPad.rotation).add(throwPad.position).toArray()
    })
    line(loop,.004,trim)
    // Reuse the lower bridge's curved seats and electronic display textures.
    const c=.543*d
    post(-.903,c,3.8,.038,.202,bright)
    post(-.903,c,3.838,.36,.073,bright)
    ring(-.903,3.976,c,.19,.014,bright)
    rod([-.903,3.976,c-.19],[-.903,3.976,c+.19],.01,bright)
    if(detail)grouped(()=>detail.chair(0),-.903-1.49*.86,4.189-2.153*.86,c,.86)
    else soft(-.903,4.24,c,.67,.19,.65,cloth,.09)
    const a=d*1.029
    post(.041,a,4.692,.025,.089,bright)
    post(.041,a,4.717,.003,.075,ink)
    ring(.041,4.721,a,.078,.005,bright)
  }
  // A cantilevered stone drinks table leaves a passage to starboard.
  for(const x of [-3.68,-3.02]){
    post(x,-.409,3.8,.036,.132,bright)
    post(x,-.409,3.836,.481,.047,bright)
  }
  soft(-3.35,4.329,-.409,1.313,.052,.499,trim,.026)
  soft(-3.35,4.365,-.409,1.331,.034,.504,stone,.017)
  for(const x of [-3.807,-2.893]){
    ring(x,4.386,-.402,.063,.005,bright)
    post(x,-.402,4.383,.003,.058,ink)
  }
  soft(.416,4.182,0,.782,.755,2.84,hull,.087)
  soft(.016,4.238,0,.063,.589,2.638,trim,.027)
  soft(-.068,4.506,0,.056,.017,2.368,warmLine)
  soft(.336,4.599,0,.865,.187,2.738,carbon,.086)
  grouped(()=>{instrument(true,-.51);instrument(false,.51)},.215-2.52*.763,4.826-2.741*.763,0,.763)
  soft(.744,4.89,0,.039,.775,2.835,glass,.015).rotation.z=.34
  rod([.613,5.254,-1.413],[.613,5.254,1.413],.018,bright)
  const w=[-.284,4.568,.525]
  const rim=add(new T.TorusGeometry(.202,.023,10,56),carbon,...w)
  rim.rotation.y=Math.PI/2
  rod(w,[.036,w[1],w[2]],.052,ink)
  for(let i=0;i<3;i++){
    const a=-Math.PI/2+i*Math.PI*2/3
    rod(w,[w[0],w[1]+.2*Math.sin(a),w[2]+.2*Math.cos(a)],.014,bright)
  }
  rod([-.334,w[1],w[2]],w,.059,bright)
  rod([-.34,w[1],w[2]],[-.334,w[1],w[2]],.043,carbon)
  for(const z of [.861,.942]){
    rod([.258,4.673,z],[.134,4.837,z],.016,bright)
    soft(.13,4.846,z,.114,.062,.074,ink,.031)
  }
  if(s.skyOpen)return
  for(const d of [-1,1]){
    for(const x of [-4.19,.345])rod([x,4.297,d*1.456],[x-.584,5.877,d*1.282],.043,bright)
    soft(-2.48,5.806,d*.967,5.588,.018,.022,warmLine)
  }
  soft(-2.48,5.89,0,5.98,.126,2.96,hull,.06)
  soft(-2.48,5.821,0,5.807,.023,2.718,carbon,.011)
  for(let j=-6;j<=6;j++)soft(-2.48,5.799,j*.131,5.54,.029,.12,trim,.012)
  for(const x of [-4.31,-2.74,-1.01])for(const z of [-.687,.687]){
    post(x,z,5.766,.02,.06,bright)
    post(x,z,5.76,.008,.047,warmLine)
  }
  if(s.light!=='Afternoon'&&s.mood!=='Off'){
    const lamp=new T.PointLight(0xffd4a2,s.light==='Blue hour'?4.6:1.8,3.5,2)
    lamp.position.set(-2.52,5.52,0)
    root.add(lamp)
  }
}
