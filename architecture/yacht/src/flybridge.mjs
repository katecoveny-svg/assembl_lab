import {settee} from './settee.mjs'
import {pedestal} from './pedestal.mjs'
import {furnish} from './upper-deck.mjs?v=qa1'
import * as T from 'three'

// Upper-deck datum 3.799 m. Keep the central passage aft open between settees.
export function flybridge(s,{root,add,rod,line,soft,hull,teak,trim,bright,ink,carbon,glass,cloth,detail,instrument,warmLine}){
  const cushion=detail?.linen??cloth,stone=detail?.top??trim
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
      if(detail)settee({x,side:d,cloth:cushion,welt:detail.linen,add,line,index:j})
      else{
        soft(x,4.137,1.057*d,.946,.203,.744,cushion,.099)
        soft(x,4.382,1.314*d,.95,.586,.193,cushion,.095).rotation.x=.156*d
      }
    }
    soft(-4.667,4.32,1.05*d,.196,.388,.67,cushion,.094)
    line([[-4.885,4.593,z],[-4.896,4.624,d*1.32],[-4.896,4.624,d*.682],[-4.903,4.558,d*.593],[-4.903,3.799,d*.593]],.022,bright)
    post(-4.903,d*.593,3.788,.049,.062,bright)
    // Reuse the lower bridge's curved seats and electronic display textures.
    const c=.543*d
    pedestal(T,{root,add,rod,chrome:bright,carbon},-.903,3.799,c,true)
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
  furnish(s,{root,add,line,soft,trim,ring,post,bright})
  soft(.416,4.182,0,.782,.755,2.84,hull,.087)
  soft(.016,4.238,0,.063,.589,2.638,trim,.027)
  // The padded undercut carries a metal edge and a recessed task light.
  soft(-.033,4.478,0,.115,.091,2.491,carbon,.044)
  soft(-.079,4.473,0,.027,.019,2.39,bright,.009)
  soft(-.061,4.444,0,.025,.008,2.335,warmLine,.004)
  soft(.336,4.599,0,.865,.187,2.738,carbon,.086)
  // A shallow grab rail and louvred return break up the helm fascia.
  line([[-.013,4.346,-.334],[-.108,4.346,-.381],[-.12,4.342,-.494],
    [-.12,4.342,-.91],[-.108,4.346,-1.013],[-.013,4.346,-1.06]],.018,bright)
  for(const a of [-.334,-1.06])rod([-.032,4.346,a],[.014,4.346,a],.039,bright)
  soft(-.02,4.186,-.686,.037,.165,.685,carbon,.017)
  for(let j=0;j<5;j++)soft(-.044,4.123+j*.03,-.686,.021,.011,.644,bright,.005).rotation.z=-.24
  // Two concentric bezels surround each dimmer. Each switch has its own
  // recessed housing, aperture and narrow illuminated status bar.
  for(const d of [-1,1]){
    const a=d*.841
    turned(4.601,a,[[-.116,0],[-.116,.051],[-.113,.055],[-.109,.055],[-.107,.053],[-.09,.053],[-.088,.057],[-.078,.057],[-.078,0]],bright)
    turned(4.601,a,[[-.139,0],[-.139,.044],[-.137,.048],[-.134,.049],[-.119,.049],[-.116,.046],[-.115,0]],ink)
    rod([-.14,4.62,a],[-.14,4.643,a],.0022,warmLine)
  }
  soft(-.096,4.608,-.326,.04,.103,.631,ink,.018)
  for(let j=0;j<6;j++){
    const a=-.579+j*.099
    soft(-.116,4.612,a,.029,.071,.079,carbon,.014).rotation.z=.135
    soft(-.13,4.63,a,.004,.006,.031,j===3?warmLine:bright,.002)
  }
  grouped(()=>{instrument(true,-.51);instrument(false,.51)},.215-2.52*.763,4.826-2.741*.763,0,.763)
  soft(.744,4.89,0,.039,.775,2.835,glass,.015).rotation.z=.34
  rod([.613,5.254,-1.413],[.613,5.254,1.413],.018,bright)
  // Lathe the boss and controls about the console axis. The bright
  // shoulder and dark centre meet at the gasket, just behind the spoke plane.
  function turned(y,z,points,m,segments=40){
    const profile=points.map(([x,r])=>new T.Vector2(r,x))
    const g=new T.LatheGeometry(profile,segments).rotateZ(-Math.PI/2)
    return add(g,m,0,y,z)
  }
  const w=[-.284,4.568,.525]
  const rim=add(new T.TorusGeometry(.202,.023,10,56),carbon,...w)
  rim.rotation.y=Math.PI/2
  const bead=add(new T.TorusGeometry(.201,.0038,6,56),bright,w[0]-.022,w[1],w[2])
  bead.rotation.y=Math.PI/2
  soft(w[0],w[1]+.201,w[2],.05,.054,.019,bright,.009)
  rod([-.117,w[1],w[2]],[-.066,w[1],w[2]],.098,bright)
  rod([-.153,w[1],w[2]],[-.116,w[1],w[2]],.085,carbon)
  rod(w,[.036,w[1],w[2]],.052,ink)
  for(let i=0;i<3;i++){
    const a=-Math.PI/2+i*Math.PI*2/3
    for(const d of [-1,1]){
      const spoke=(r,t)=>[w[0]+.027-r*.112,w[1]+r*Math.sin(t),w[2]+r*Math.cos(t)]
      rod(spoke(.034,a+.4*d),spoke(.201,a+.055*d),.008,bright)
    }
  }
  turned(w[1],w[2],[[-.337,0],[-.337,.044],[-.339,.047],[-.339,.054],[-.336,.058],[-.331,.059],[-.321,.059],[-.319,.057],[-.316,.057],[-.314,.060],[-.281,.064],[-.278,.061],[-.278,0]],bright,56)
  turned(w[1],w[2],[[-.344,0],[-.342,.035],[-.34,.041],[-.337,.043],[-.336,0]],carbon,48)
  soft(.24,4.702,.9,.278,.044,.221,bright,.021)
  soft(.24,4.726,.9,.261,.017,.202,carbon,.008)
  for(const z of [.861,.942]){
    // Cut the boot to the angle of the throttle shaft.
    const boot=new T.LatheGeometry([[0,0],[.03,0],[.031,.006],[.027,.011],
      [.028,.015],[.022,.019],[.023,.023],[.017,.029],[.016,.03]].map(v=>new T.Vector2(...v)),24)
    add(boot,ink,.218,4.729,z).rotation.z=.647
    rod([.258,4.673,z],[.134,4.837,z],.016,bright)
    soft(.13,4.846,z,.114,.062,.074,ink,.031)
    soft(.13,4.874,z,.083,.011,.051,bright,.005)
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
    const lamp=new T.PointLight(0xffd4a2,s.light==='Blue hour'?3.4:1.48,3.85,2)
    lamp.position.set(-2.52,5.39,0)
    root.add(lamp)
  }
}
