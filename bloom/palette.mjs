// Paint uses the existing brush buttons, click handlers and project state at every size.
const brushes=document.getElementById('brushes')
const narrow=matchMedia('(max-width:1119px)')

// Original line studies. textContent and tooltips remain the names supplied by Paint.
const marks={
 mix:'M12 22V8m0 11Q9 12 3 11q0 6 9 8m0-3q1-7 9-9-1 7-9 9M7 5l3 1 2 3 1-3 3-1-3-1-1-3-2 3z',
 daisy:'M10 7C6 0 18 0 14 7c3-8 10-1 4 3 8-3 8 7 0 4 7 4-1 11-4 3 4 7-8 7-4 0-3 8-10 1-4-3-8 3-8-7 0-4-6-4 1-11 4-3ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 flax:'M9 22 3 7Q9 12 11 21L12 8l1 13q2-9 9-15l-7 16M12 10l-4-4-1-3m5 5V2m0 6 4-4 1-2',
 fern:'M3 22Q9 9 20 3M5 18Q3 17 4 10m2 6 7 1m-5-4q-2-2-1-7m2 6 6 1m-4-4V4m2 4 6 1m-4-4 1-3m2 3 3 1',
 hebe:'M11 22Q14 14 13 7M12 18Q7 12 3 13q3 7 9 5m1-3q6 1 8-5-5 0-8 5M9 10 7 8m11-2-2 3M9 4l1 1m3-3v2m3-1 1-1',
 grass:'M8 22Q9 15 2 10m9 12Q13 11 8 4m4 18q0-11 5-17m-2 17q0-6 7-10M8 8 5 6m5 2V4m5 6V5m1 3 4-3',
 chatham:'M10 8c-5-7 1-8 4-4l.5 4C21 3 25 13 17 13c8 8-4 12-5 3-4 9-12 2-5-3C-2 13 3 3 10 8Zm4.5 4a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0',
 poppy:'M11 22q2-6 0-9M3 6q1 10 9 7 7 2 9-8l-5 1q-3-6-7-1L7 7ZM7 7q1 5 5 6 5-3 4-7m-4 14q5-6 8-4-4 6-8 4',
 lupin:'M11 22V3m0 13c6-5 8-2 6-6m-6 6q-6-1-6-5l6 1m0-2c-5-1-5-4-1-3m1 5 4-5m-3-1q3-3 0-5m0 20 7-5m-9 5-5-4',
 pond:'M5 8c-6 3-3 9 5 10s17-4 10-10M8 6q4-2 8 0M7 11c-1 5 11 5 10 0m-7-1q2 1 4 0',
 erase:'M10 20H7l-5-5L14 3l8 7-10 10Zm-4-9 8 7m-2 2h9',
 bee:'M10 9Q7-1 3 6q-2 5 5 6M14 9q4-10 7-2 1 5-5 5M12 21q-9-7 0-14 9 7 0 14ZM9 13h6m-6 4h6M12 7 10 3m2 4 2-4',
 fantail:'M3 14l3-1q1-6 6-2l3 4q-2 6-8 3l-1-3ZM13 12l1-10q8 1 8 10l-8 2m0-2 4-7m-4 8 7-5M9 13v.1M9 19l-1 2',
 tui:'M2 8q1-3 5-2 5-6 9 4l6 10-7-4q-5 2-7-3L6 8M10 6v.1M6 11q-4 3 2 4m4-6 5 6m-5 2v4',
 fish:'M15 12Q8 3 2 12q6 9 13 0l6-5q-2 5 0 10zM6 11v.1M9 9q-2 3 0 6'
}
function install(){
 if(!document.body.classList.contains('bed')||!brushes.querySelector('[data-kind]'))return
 waiting.disconnect()
 for(const b of brushes.children){
  const line=marks[b.dataset.kind],icon=b.querySelector('i')
  if(!icon||!line)continue
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 24 24')
  icon.setAttribute('aria-hidden','true')
  const path=document.createElementNS(svg.namespaceURI,'path')
  path.setAttribute('d',line)
  svg.append(path);icon.append(svg)
 }
 const picker=document.createElement('button')
 picker.type='button'
 picker.id='brushPicker'
 picker.setAttribute('aria-controls','brushes')
 picker.setAttribute('aria-expanded','false')
 picker.hidden=true
 brushes.before(picker)
 const selected=()=>brushes.querySelector('[aria-pressed=true]')||brushes.firstElementChild
 function sync(){
  const active=selected()
  picker.replaceChildren(...[...active.childNodes].map(node=>node.cloneNode(true)))
  picker.setAttribute('aria-label',active.textContent+' · Choose brush')
 }
 function toggle(open,focus=false){
  picker.setAttribute('aria-expanded',String(open))
  if(focus)(open?selected():picker).focus({preventScroll:true})
 }
 const open=()=>picker.getAttribute('aria-expanded')==='true'
 picker.onclick=()=>toggle(!open(),true)
 brushes.addEventListener('click',e=>{
  if(open()&&e.target.closest('button'))toggle(false,true)
 })
 document.addEventListener('pointerdown',e=>{
  if(!open()||picker.contains(e.target)||brushes.contains(e.target))return
  toggle(false)
  // Dismissing the chooser by tapping the meadow must not plant a flower.
  if(e.target.closest('#garden'))e.stopPropagation()
 },true)
 document.addEventListener('focusin',e=>{
  if(open()&&!brushes.contains(e.target)&&e.target!==picker)toggle(false)
 })
 document.addEventListener('keydown',e=>{
  if(open()&&e.key==='Escape'){e.preventDefault();toggle(false,true)}
 })
 narrow.addEventListener('change',()=>toggle(false))
 new MutationObserver(sync).observe(brushes,{subtree:true,attributes:true,attributeFilter:['aria-pressed']})
 sync()
 picker.hidden=false
 document.getElementById('deck').classList.add('botanical')
}
const waiting=new MutationObserver(install)
waiting.observe(brushes,{childList:true})
install()
