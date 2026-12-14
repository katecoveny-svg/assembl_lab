// The extra action appears only when a customer entered via the agency.
// Nothing from a canvas, an uploaded file or a text field is read here.
const here=new URL(location.href)
const key=here.searchParams.get('brief')
if(key&&window.top===window){
  const {journeys,agencyPath,productPath}=await import('./journeys.mjs')
  const expected=productPath(key)
  if(expected?.pathname===here.pathname&&!journeys[key].codec)mount(journeys[key],agencyPath)
}
function mount(item,path){
  const header=document.querySelector('header')
  if(!header||document.getElementById('buyerBack'))return
  const flight=key==='flight',reef=key==='reef',roof=key==='roof'
  const link=flight?header.querySelector('.top__out'):document.createElement('a')
  if(!link)return
  link.id='buyerBack'
  link.textContent='Enquire ↗'
  link.href=path(key)
  link.title='Prepare an enquiry about this example'
  link.setAttribute('aria-label','Prepare an enquiry about '+item.title)
  if(!flight){
    header.dataset.buyer=key
    if(reef)header.insertBefore(link,header.querySelector('#switch'))
    else if(roof){link.className='pill glass';header.append(link)}
    else header.insertBefore(link,header.querySelector('#undo'))
    const style=document.createElement('style')
    style.textContent=[
      '#buyerBack{display:inline-flex;align-items:center;justify-content:center;font:500 14px/1.1 "Instrument Sans",Lab,Arial,sans-serif;letter-spacing:-.01em;text-decoration:none;border:1px solid #24302e38;border-radius:28px;padding:0 14px;min-height:42px;white-space:nowrap;flex:none;color:#fffdfb;background:#26352f}',
      '#buyerBack:hover,#buyerBack:focus-visible{background:#452834;color:#fff}',
      'header[data-buyer=roof] #buyerBack{background:#261029;margin-left:5px}',
      'header[data-buyer=roof] nav{margin-left:auto}',
      'header[data-buyer=reef] #buyerBack{border-color:#fff5;background:#103639c9;color:#fff}',
      '@media(max-width:730px){header[data-buyer=roof] nav{display:none}header[data-buyer=reef] h1{display:none}header[data-buyer] #buyerBack{font-size:13px;padding:0 10px;margin-left:auto}header[data-buyer=reef] a:first-child{margin-right:0}header[data-buyer=reef] #switch{margin-left:0}}',
      '@media(max-width:600px){header[data-buyer] :is(h1,#tour-link){display:none}header[data-buyer=reef]{gap:4px;padding-inline:7px}header[data-buyer=reef] #buyerBack{font-size:12.5px;padding:0 7px}header[data-buyer=reef] #switch{font-size:12px;padding:0 6px}}',
      '@media(max-width:400px){header[data-buyer=reef] a:first-child{font-size:17px}header[data-buyer=reef] #buyerBack{font-size:12px;padding:0 6px}header[data-buyer=reef] button{font-size:12px;padding-inline:7px}header[data-buyer=reef] #switch{font-size:11px;padding-inline:5px}}'
    ].join('\n')
    document.head.append(style)
  }
  function relevant(label){
    if(item.options?.includes(label))link.href=path(key,label)
  }
  document.addEventListener('change',e=>{
    if(e.target.tagName==='SELECT')relevant(e.target.selectedOptions[0]?.textContent?.trim())
  },true)
  document.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(b)relevant(b.textContent.trim())
  },true)
  if(roof)document.addEventListener('input',e=>{
    if(e.target.id!=='studySun')return
    const n=Math.round(Number(e.target.value)*60)
    relevant(String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'))
  },true)
}
