// Looking closer, by hand. Pinch, and the scene draws what is between your fingers larger and just as sharp; drag sideways, and you look
// round. The page itself is not enlarged, so nothing on it is ever cut off, and travelling on lets go of both. Used by the homepage and the
// lab's front page. Anyone who has enlarged the page further down can still make it small again here.
// journey: the part of the page the scene lies behind. hold: what the scene is drawn in. wake: asks for a frame.
export function closer(journey,hold,wake){
 const body=document.body,want={zoom:1,x:0,y:0,turn:0},look={...want};let pinch=null,drag=null
 const enlarged=()=>(window.visualViewport?.scale||1)>1.02,on=()=>body.classList.contains('roam')
 const between=t=>[(t[0].clientX+t[1].clientX)/2/innerWidth,(t[0].clientY+t[1].clientY)/2/hold.clientHeight],apart=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)
 // z times larger, with what was at (X,Y) of the plain view now at (x,y) of the screen. It never runs past the edge of the plain view.
 function to(z,[x,y],[X,Y]){z=Math.min(3.4,Math.max(1,z));want.zoom=z;want.x=Math.min(z-1,Math.max(0,X*z-x));want.y=Math.min(z-1,Math.max(0,Y*z-y));wake()}
 const under=([x,y])=>[(x+want.x)/want.zoom,(y+want.y)/want.zoom]
 function swing(d){want.turn=Math.min(.6,Math.max(-.6,want.turn+d/innerWidth*(innerWidth<innerHeight?.62:1.1)/want.zoom));wake()}
 journey.addEventListener('touchstart',e=>{
  const t=e.touches;drag=null;pinch=null;if(!on())return
  if(t.length===2)pinch={d:apart(t),z:want.zoom,at:under(between(t))};else if(t.length===1)drag={x:t[0].clientX,y:t[0].clientY,on:false}
 },{passive:true})
 journey.addEventListener('touchmove',e=>{
  const t=e.touches
  if(pinch&&t.length===2)to(pinch.z*apart(t)/Math.max(1,pinch.d),between(t),pinch.at)
  else if(drag&&t.length===1){
   const x=t[0].clientX,y=t[0].clientY;if(!drag.on&&Math.abs(x-drag.x)>7&&Math.abs(x-drag.x)>1.3*Math.abs(y-drag.y))drag={x,y,on:true}
   if(drag.on){swing(x-drag.x);drag.x=x}
  }
 },{passive:true})
 for(const n of['touchend','touchcancel'])journey.addEventListener(n,e=>{if(e.touches.length<2)pinch=null;if(!e.touches.length)drag=null;if(want.zoom<1.04)to(1,[0,0],[0,0])},{passive:true})
 for(const n of['gesturestart','gesturechange'])journey.addEventListener(n,e=>{if(on())e.preventDefault()},{passive:false})
 // A trackpad's pinch arrives as a wheel with Control held.
 journey.addEventListener('wheel',e=>{if(!e.ctrlKey||!on())return;e.preventDefault();const m=[e.clientX/innerWidth,e.clientY/hold.clientHeight];to(want.zoom*Math.exp(-e.deltaY*.012),m,under(m))},{passive:false})
 journey.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button===0&&on()&&!e.target.closest('a,button'))drag={mouse:true,x:e.clientX}})
 addEventListener('pointermove',e=>{if(!drag?.mouse)return;if(!e.buttons){drag=null;return}swing(e.clientX-drag.x);drag.x=e.clientX},{passive:true})
 addEventListener('pointerup',()=>{if(drag?.mouse)drag=null})
 let was=scrollY
 addEventListener('scroll',()=>{const step=Math.abs(scrollY-was);was=scrollY;if(pinch||!step)return;const k=Math.exp(-step/240);want.zoom=1+(want.zoom-1)*k;want.x*=k;want.y*=k;want.turn*=k},{passive:true})
 // Only while the scene is live: the still pictures behind it are left to the browser.
 function live(){body.classList.toggle('roam',hold.classList.contains('live')&&!enlarged())}
 window.visualViewport?.addEventListener('resize',live)
 // Where you are looking now, a moment later: handed to the scene's draw().
 return {live,step(dt,at_once){const k=at_once?1:1-Math.exp(-dt*15);for(const n in look)look[n]+=(want[n]-look[n])*k;return look}}
}
