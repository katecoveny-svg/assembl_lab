// The questions down the page are asked of the room at the top of it. Without this script each is an ordinary link to the same thing by itself.
const house=document.getElementById('house'),room=document.getElementById('room'),calm=matchMedia('(prefers-reduced-motion: reduce)');let want=null,timer=0
const send=()=>{if(want!==null)house.contentWindow?.postMessage({ask:want},location.origin)}
addEventListener('message',e=>{if(e.source===house.contentWindow&&e.origin===location.origin&&e.data?.asked===want){want=null;clearInterval(timer)}})
document.querySelector('.asks').addEventListener('click',e=>{
 const a=e.target.closest('a[data-ask]');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;e.preventDefault();want=null;clearInterval(timer)
 room.scrollIntoView({behavior:calm.matches?'auto':'smooth'});const t=performance.now()
 // asked once the room is in sight, and again until it says it has heard: it may still be opening
 const near=()=>{if(scrollY>innerHeight*.12&&performance.now()-t<1600){requestAnimationFrame(near);return}if(scrollY>innerHeight*.12)room.scrollIntoView({behavior:'instant'});want=a.dataset.ask;house.focus({preventScroll:true});send();timer=setInterval(send,400)};near()
})
