import {selections,schemeNames,selected,isAllowed,choose,entry,money} from '../../shared/specification.mjs'
import {terms,coverage,product,shop,spread,priceLifetime,requiredMl,references,current,supply,difference,packSheet} from '../../shared/paint-packs.mjs'
import {download} from '../../shared/decision.mjs'

const $=id=>document.getElementById(id)
const wall=selections[0]
const litres=ml=>Number((ml/1000).toFixed(3))+' L'
const nz=stamp=>new Date(stamp).toLocaleString('en-NZ',{timeZone:'Pacific/Auckland',day:'numeric',month:'short',year:'numeric',
  hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZoneName:'short'})
const ext=(url,text)=>'<a rel="noopener noreferrer" target="_blank" href="'+url.replaceAll('&','&amp;')+'">'+text+' ↗</a>'
const opts=(values,value,suffix='')=>values.map(v=>'<option value="'+v+'"'+(v===value?' selected':'')+'>'+v+suffix+'</option>').join('')

// A separate, temporary lens on the two selected finishes. It never sets
// a rate, changes the shared estimate or loads prices on opening a link.
export function priceTools({show,get,change,swatch,close,budget,choosePart,samples,toast}){
  let book,timer,move,coats=2,extra=10,display=false,signal
  const offer=j=>supply(book,wall.options[j].name,wall.q100,coats,extra)
  function badges(){
    if(!display||!current(book))return null
    return references.map((_,j)=>money(offer(j).cents))
  }
  const label=()=>current(book)?'Compare paint packs':'Check NZ paint prices'
  function clear(){
    clearTimeout(timer);book=null;display=false;samples()
  }
  function expire(){
    if(!book||current(book))return
    clear()
    if(signal&&!signal.aborted)unavailable('This check has expired.')
    else toast('Paint check expired · Schedule rates restored')
  }
  addEventListener('pageshow',expire)
  document.addEventListener('visibilitychange',expire)
  function open(){
    move=get().focus!==0
    signal=show('Paint for the wall',
      '<div class="paintCosts"><div id="packView"></div>'+
      '<p class="small">Independent cost references for the example gallery wall. Colours are approximate. Confirm physical samples, pack sizes and stock before specifying.</p>'+
      '<p class="small">'+ext(shop,product)+' · NZD incl GST · Supply only. Excludes preparation, primer, labour and delivery. Confirm the '+ext(terms,'27c/L PaintWise levy')+'. No separate levy added.</p>'+
      '<p class="small">The check lasts up to 15 minutes in this tab. It stays out of the schedule, saved link and enquiry.</p>'+
      '<button class="outline" id="packBudget">Back to schedule</button></div>',
      'Material Atelier · '+wall.id,true)
    $('packBudget').onclick=budget
    if(current(book))render()
    else check()
  }
  // These outbound links use fixed public pack identifiers only. A failed
  // lookup never sets a price or exposes a decision token or referrer.
  function manualPacks(){
    const s=get(),choices=new Set([selected(s,0,0),selected(s,0,1)])
    return '<p>Check the reference packs at Resene. Confirm the size and colour on the product page.</p>'+
      [...choices].map(j=>{
        const {finish,colour,packs}=references[j]
        return '<strong>'+finish+' · '+colour+' reference</strong><div class="actions">'+
          packs.map(v=>'<a class="button outline" target="_blank" rel="noopener noreferrer" href="'+
            v.url.replaceAll('&','&amp;')+'" aria-label="Resene '+colour+' '+v.size+'">'+v.size+' ↗</a>').join('')+'</div>'
      }).join('')
  }
  function unavailable(reason){
    $('packView').innerHTML='<p role="status"><strong>'+reason+'</strong> No pack price applied. You can keep painting with the schedule rates.</p>'+
      '<div class="actions"><button id="retryPack" class="ink">Check again</button><button id="backRoom">Back to room</button></div>'+manualPacks()
    $('retryPack').onclick=check
    $('backRoom').onclick=close
  }
  async function check(){
    const use=signal
    clear()
    const abort=new AbortController(),stop=()=>abort.abort(),timerId=setTimeout(stop,15000)
    use.addEventListener('abort',stop,{once:true})
    $('packView').innerHTML='<p role="status">Checking NZ pack prices for three colour references…</p>'
    try{
      const res=await fetch('/api/paint-prices',{method:'GET',mode:'same-origin',credentials:'omit',
        referrerPolicy:'no-referrer',cache:'no-store',signal:abort.signal})
      if(!res.ok||!/^application\/json\b/i.test(res.headers.get('content-type')||''))throw Error()
      const data=await res.json()
      if(use.aborted)return
      if(!current(data))return unavailable('No current listing confirmed.')
      book=data
      timer=setTimeout(expire,Math.max(1,data.asOf+priceLifetime-Date.now()+10))
      render()
    }catch{if(!use.aborted)unavailable('NZ price check unavailable.')}
    finally{clearTimeout(timerId);use.removeEventListener('abort',stop)}
  }
  function card(side,r){
    const s=get(),a=side?'B':'A',j=selected(s,0,side),p=entry(s,0,side)
    const options=wall.options.map((o,i)=>isAllowed(s,0,i)?'<option value="'+i+'"'+(j===i?' selected':'')+'>'+o.name+'</option>':'').join('')
    return '<section class="tin" id="tin'+a+'"><div class="row">'+swatch(0,j,'chip')+
      '<label class="stretch"><small>'+a+' · '+schemeNames[side]+'</small>'+
      '<select aria-label="Wall finish in scheme '+a+'" id="finish'+a+'">'+options+'</select></label></div>'+
      '<div class="packValue"><strong class="big">'+money(r.cents)+'</strong> <small>'+r.colour+' reference</small></div>'+
      (r.reason?'<p class="small">'+r.reason+'</p>':r.lines.map(l=>'<p class="small">'+l.count+' × '+litres(l.ml)+' at '+money(l.cents)+' each<br>'+
        ext(l.url,l.sku)+'</p>').join('')+'<small>'+litres(r.ml)+' total · '+litres(r.ml-r.need)+' spare'+(r.partial?' · Limited sizes':'')+'</small>')+
      '<div class="packBase"><small>'+p.code+' · '+p.status+'</small>'+
        '<small>Schedule · '+money(p.subtotal)+' · '+p.scope+'<br>'+p.basis+'</small></div></section>'
  }
  function update(){
    if(!current(book)){expire();return}
    const s=get(),rows=[0,1].map(k=>offer(selected(s,0,k)))
    const need=requiredMl(wall.q100,coats,extra),delta=difference(...rows)
    $('litres').textContent=litres(need)+' required'
    $('packDelta').textContent=delta==null?'Pack comparison unavailable':money(delta,true)+' · packs B − A'
    $('tinRows').innerHTML=rows.map((r,i)=>card(i,r)).join('')
    $('exportPacks').disabled=rows.every(r=>!r.lines.length)
    $('paintPacks').disabled=$('exportPacks').disabled
    for(const [i,id] of ['finishA','finishB'].entries()){
      $(id).onchange=()=>{
        if(!current(book)){expire();return}
        const j=+$(id).value
        if(!isAllowed(get(),0,j))return
        change(choose(get(),0,j,i))
        update()
        $(id)?.focus({preventScroll:true})
      }
    }
    if(display)samples()
  }
  function render(){
    $('packView').innerHTML='<p class="small" role="status">Retail prices · NZD incl GST · '+nz(book.asOf)+'</p>'+
      '<div class="packControls"><label>Coats<select id="coats">'+opts([2,3],coats)+'</select></label>'+
      '<label>Extra<select id="extra">'+opts([0,10,15],extra,'%')+'</select></label>'+
      '<p><strong id="litres"></strong><small>'+(wall.q100/100).toFixed(2)+' m² · '+ext(coverage,spread+' m²/L per coat')+'</small></p></div>'+
      '<p class="packSummary" aria-live="polite"><strong id="packDelta"></strong><small>Supply only · Separate from schedule</small></p>'+
      '<div class="tinRows" id="tinRows"></div>'+
      '<div class="actions"><button id="paintPacks" class="ink">Paint with pack prices</button>'+
      '<button id="exportPacks" class="outline">Pack CSV</button>'+
      (display?'<button id="packOff">Show schedule rates</button>':'')+'<button id="recheckPack">Check again</button></div>'+
      '<p class="small">Lowest total among the listed whole packs for each reference. Changing a finish also changes that scheme in the room. You can undo it.</p>'
    $('coats').onchange=()=>{coats=+$('coats').value;update()}
    $('extra').onchange=()=>{extra=+$('extra').value;update()}
    $('recheckPack').onclick=check
    $('exportPacks').onclick=()=>{
      if(!current(book)){expire();return}
      const data=packSheet(book,[0,1].map(i=>{
        const {code,status,finish}=entry(get(),0,i)
        return {code,status,finish}
      }),wall.q100,coats,extra)
      download(new Blob([data],{type:'text/csv;charset=utf-8'}),'Coastal-House-Paint-Packs.csv')
      $('notice').textContent='Separate supply record prepared. No project rates included.'
    }
    $('paintPacks').onclick=()=>{
      if(!current(book)){expire();return}
      display=true;close();choosePart(0,move)
      toast('Pack prices · '+coats+' coats · '+extra+'% extra · Supply only, NZD incl GST')
    }
    if($('packOff'))$('packOff').onclick=()=>{display=false;samples();close();toast('Schedule rates restored')}
    update()
  }
  return {open,badges,clear,label}
}
