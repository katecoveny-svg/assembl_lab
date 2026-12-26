// Pictures of the places the scene visits, for as long as there is no live scene to look at. They lie one over another behind the page, and as
// it moves each one melts into the next, so there is always one clear view and never a jump. Used by the homepage and the lab home.
// hold: what they lie in, under its canvas. list: {u: where on the journey, from: the <picture> to copy,
// melt: [start, end] of its arrival, rest: how far either side of its place it holds still}.
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x))
export function views(hold,list,ready){
 const poster=hold.querySelector('.poster'),all=[{u:0,el:poster,here:true},...list.map(v=>({melt:[v.u-.64,v.u-.40],...v}))]
 // A picture is fetched when the one before it is reached, and shown only when it is whole.
 function bring(v){
  const copy=v.from.cloneNode(true),img=copy.querySelector('img');copy.className='layer';copy.setAttribute('aria-hidden','true');copy.style.opacity=0
  img.alt='';img.loading='eager';hold.insertBefore(copy,hold.querySelector('canvas'));v.el=copy
  const done=()=>{v.here=true;ready()};img.decode?img.decode().then(done,()=>{if(img.complete&&img.naturalWidth)done();else img.addEventListener('load',done,{once:true})}):img.addEventListener('load',done,{once:true})
 }
 return {show(u){
  // The last one that is fully in hides everything under it.
  let floor=0;const seen=all.map((v,i)=>{if(!v.el&&u>all[i-1].u-.35)bring(v);const a=i?v.here?ease((u-v.melt[0])/(v.melt[1]-v.melt[0])):0:1;if(a>=1)floor=i;return a})
  for(const[i,v]of all.entries()){if(!v.el)continue
   const a=i<floor?0:seen[i];v.el.style.visibility=a>0?'visible':'hidden';v.el.style.opacity=a
   // Still when you have arrived, and drawing slowly nearer as you come and go.
   v.el.style.scale=1+.06*clamp((Math.abs(u-v.u)-(v.rest??.12))/.62)
  }
 },
 // Once the scene is running they are only weight. They are fetched again (from the browser's own store) if it ever has to stop.
 clear(){for(const v of all.slice(1)){v.el?.remove();v.el=null;v.here=false}poster.style.visibility='visible';poster.style.opacity=1;poster.style.scale=1}}
}
