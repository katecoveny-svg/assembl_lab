import {selections,schemeNames,selected,isAllowed,choose,entry,money} from '../../shared/specification.mjs'
import {terms,coverage,dataSheet,entered,readAmount,usable,product,shop,spread,priceLifetime,requiredMl,references,current,supply,difference,packSheet} from '../../shared/paint-packs.mjs?v=nz2'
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
  let book,timer,move,coats=2,extra=10,rate=spread,display=false,signal,pending
  const notes=new Map()
  const custom=()=>book?.state==='entered'
  const offer=j=>supply(book,wall.options[j].name,wall.q100,coats,extra,Date.now(),rate)
  const label=()=>custom()&&notes.size?'Your paint prices':'Compare paint packs'
  function badges(){
    if(!display||!usable(book))return null
    return references.map((_,j)=>money(offer(j).cents))
  }
  function clear(){
    pending?.abort();pending=null
    clearTimeout(timer)
    notes.clear()
    book=null;display=false;samples()
  }
  function start(next){
    clearTimeout(timer)
    book=next
    if(custom()&&!notes.size&&!$('tinRows')?.querySelector('[aria-invalid="true"]'))return
    timer=setTimeout(expire,Math.max(1,book.asOf+priceLifetime-Date.now()+10))
  }
  function expire(){
    if(!book||usable(book))return
    const hadPrices=!custom()||notes.size>0
    clear()
    if(signal&&!signal.aborted){
      start(entered(notes))
      render(hadPrices?'Prices expired after 15 minutes. Check the pack prices again.':'')
    }else if(hadPrices)toast('Paint prices expired · Schedule rates restored')
  }
  addEventListener('pageshow',expire)
  document.addEventListener('visibilitychange',expire)
  function open(){
    move=get().focus!==0
    signal=show('Paint by the pack',
      '<div class="paintCosts"><div id="packView"></div>'+
      '<p class="small">Approximate colours for this gallery wall. Confirm the finish, coverage and stock with the supplier. '+ext(shop,product)+'</p>'+
      '<p class="small">NZD incl GST · Supply only. Excludes preparation, primer, labour and delivery. Check any '+ext(terms,'PaintWise levy')+' separately.</p>'+
      '<p class="small">Pack prices expire in this tab after 15 minutes. Only the separate Pack CSV includes them.</p>'+
      '<button class="outline" id="packBudget">Back to schedule</button></div>',
      'Material Atelier · '+wall.id,true)
    $('packBudget').onclick=budget
    if(!usable(book)){clear();start(entered(notes))}
    render()
  }
  // Only a deliberate retailer check makes a request. No prices, role,
  // project state, cookies or referrer go to the fixed lookup route.
  async function check(){
    if(pending||notes.size||invalidInput())return
    const use=signal,abort=pending=new AbortController()
    const stop=()=>{abort.abort();if(use.aborted&&pending===abort)pending=null},timerId=setTimeout(stop,15000)
    use.addEventListener('abort',stop,{once:true})
    $('checkRetail').disabled=true
    $('packStatus').textContent='Checking NZ pack prices…'
    try{
      const res=await fetch('/api/paint-prices',{method:'GET',mode:'same-origin',credentials:'omit',
        referrerPolicy:'no-referrer',cache:'no-store',signal:abort.signal})
      if(!res.ok||!/^application\/json\b/i.test(res.headers.get('content-type')||''))throw Error()
      const data=await res.json()
      if(use.aborted||pending!==abort||notes.size)return
      if(abort.signal.aborted)throw Error()
      if(!current(data)||data.state!=='checked'||!data.entries.some(e=>e.status==='priced'))throw Error()
      pending=null
      start(data)
      render()
    }catch{
      if(!use.aborted&&pending===abort&&!notes.size){
        clear();start(entered(notes))
        render('Retail prices unavailable. Enter a price from a pack page below.')
      }
    }finally{
      clearTimeout(timerId);use.removeEventListener('abort',stop)
      if(pending===abort)pending=null
    }
  }
  function heading(side,j){
    const s=get(),a=side?'B':'A'
    const options=wall.options.map((o,i)=>isAllowed(s,0,i)?'<option value="'+i+'"'+(j===i?' selected':'')+'>'+o.name+'</option>':'').join('')
    return '<div class="row">'+swatch(0,j,'chip')+
      '<label class="stretch"><small>'+a+' · '+schemeNames[side]+'</small>'+
      '<select aria-label="Wall finish in scheme '+a+'" id="finish'+a+'">'+options+'</select></label></div>'
  }
  function inputs(j){
    const {colour,packs}=references[j]
    return '<fieldset class="shelf"><legend>'+colour+' · $ per pack</legend>'+packs.map(v=>
      '<div class="packLine">'+ext(v.url,v.size)+'<input data-sku="'+v.sku+'" aria-label="'+colour+' '+v.size+' price in NZD including GST" '+
      'placeholder="Unpriced" inputmode="decimal" autocomplete="off" spellcheck="false"></div>').join('')+'</fieldset>'
  }
  function receipt(side,r){
    const p=entry(get(),0,side)
    return (r.reason?'<p class="small">'+r.reason+'</p>':r.lines.map(l=>'<p class="small">'+l.count+' × '+litres(l.ml)+' at '+money(l.cents)+' each<br>'+
        ext(l.url,l.sku)+'</p>').join('')+'<small>'+litres(r.ml)+' total · '+litres(r.ml-r.need)+' spare'+(!custom()&&r.partial?' · Limited sizes':'')+'</small>')+
      '<div class="packBase"><small>'+p.code+' · '+p.status+'</small>'+
      '<small>Schedule · '+money(p.subtotal)+' · '+p.scope+'<br>'+p.basis+'</small></div>'
  }
  const invalidInput=()=>$('tinRows').querySelector('[aria-invalid="true"]')
  function update(){
    if(!usable(book)){expire();return}
    const s=get(),invalid=invalidInput()
    const rows=[0,1].map(k=>{
      const j=selected(s,0,k),r=offer(j)
      if(invalid&&references[j].packs.some(v=>$('tinRows').querySelector('[data-sku="'+v.sku+'"][aria-invalid="true"]'))){
        return {...r,cents:null,lines:[],reason:'Check the highlighted price'}
      }
      return r
    })
    const need=requiredMl(wall.q100,coats,extra,rate),delta=difference(...rows)
    $('litres').textContent=litres(need)+' required'
    $('coverageBasis').innerHTML=(rate===11?ext(dataSheet,'D311')+' · Theoretical':ext(coverage,'Label')+' · Typical estimate')
    $('packDelta').textContent=delta==null?'No pack comparison yet':money(delta,true)+' · B − A'
    $('packBasis').textContent=custom()?(notes.size?'Your prices · '+nz(book.asOf):'Enter a price for each finish or check retail prices.'):'Retail check · '+nz(book.asOf)
    for(const [i,a] of ['A','B'].entries()){
      $('total'+a).textContent=money(rows[i].cents)
      $('receipt'+a).innerHTML=receipt(i,rows[i])
    }
    const blocked=rows.every(r=>!r.lines.length)||!!invalid
    $('exportPacks').disabled=blocked
    $('paintPacks').disabled=blocked
    $('checkRetail').disabled=!!pending||notes.size>0||!!invalid
    $('resetPacks').hidden=custom()&&!notes.size&&!invalid
    if(display)samples()
  }
  function edit(e){
    const input=e.target
    if(!input.dataset.sku||!custom())return
    if(!usable(book)&&notes.size){expire();return}
    const sku=input.dataset.sku,stamp=notes.size?book.asOf:Date.now()
    pending?.abort();pending=null
    let cents
    try{cents=readAmount(input.value);input.removeAttribute('aria-invalid')}
    catch{input.setAttribute('aria-invalid','true')}
    if(cents==null)notes.delete(sku)
    else notes.set(sku,input.value)
    const invalid=invalidInput()
    $('packStatus').textContent=invalid?'Use NZ$0.01 to NZ$1,000 with up to two decimal places.':''
    start(entered(notes,stamp))
    if(invalid||!notes.size){display=false;samples()}
    update()
  }
  function render(reason=''){
    const a=selected(get(),0,0),b=selected(get(),0,1)
    $('packView').innerHTML='<div class="checkLine"><span>Supply only · NZD incl GST</span>'+
      '<button id="checkRetail" class="outline">'+(custom()?'Check retail prices':'Check again')+'</button></div>'+
      '<p id="packStatus" class="small" role="status"></p>'+
      '<div class="packControls"><label>Coats<select id="coats">'+opts([2,3],coats)+'</select></label>'+
      '<label>Extra<select id="extra">'+opts([0,10,15],extra,'%')+'</select></label>'+
      '<label>Coverage<select id="spread">'+opts([15,11],rate,' m²/L')+'</select></label>'+
      '<p><strong id="litres"></strong><small>'+(wall.q100/100).toFixed(2)+' m² · <span id="coverageBasis"></span></small></p></div>'+
      '<p class="packSummary" aria-live="polite"><strong id="packDelta"></strong><small id="packBasis"></small></p>'+
      '<div class="tinRows" id="tinRows">'+[a,b].map((j,i)=>{
        const letter=i?'B':'A'
        const fields=!custom()?'':i&&j===a?'<p class="small">Same colour and prices as A.</p>':inputs(j)
        return '<section class="tin" id="tin'+letter+'">'+heading(i,j)+
          '<div class="packValue"><strong class="big" id="total'+letter+'"></strong><small>'+references[j].colour+' reference</small></div>'+
          fields+'<div id="receipt'+letter+'"></div></section>'
      }).join('')+'</div>'+
      '<div class="actions"><button id="paintPacks" class="ink">Paint with pack prices</button>'+
      '<button id="exportPacks" class="outline">Pack CSV</button>'+
      '<button id="resetPacks">'+(custom()?'Clear entries':'Use my prices')+'</button>'+
      (display?'<button id="packOff">Show schedule rates</button>':'')+'</div>'+
      '<p class="small">'+(custom()?'Lowest whole-pack cost using only the prices you enter. Follow a size link to check a pack. Clear entries before a retail check.':'Lowest total among the listed whole packs.')+' Changing a finish also changes that scheme in the room. You can undo it.</p>'
    $('packStatus').textContent=pending?'Checking NZ pack prices…':reason
    for(const input of $('tinRows').querySelectorAll('input'))input.value=notes.get(input.dataset.sku)??''
    $('tinRows').oninput=edit
    for(const [i,id] of ['finishA','finishB'].entries()){
      $(id).onchange=()=>{
        if(!usable(book)){expire();return}
        if(invalidInput()){$(id).value=selected(get(),0,i);invalidInput().focus();return}
        const j=+$(id).value
        if(!isAllowed(get(),0,j))return
        change(choose(get(),0,j,i))
        render()
        $(id)?.focus({preventScroll:true})
      }
    }
    $('coats').onchange=()=>{coats=+$('coats').value;update()}
    $('extra').onchange=()=>{extra=+$('extra').value;update()}
    $('spread').onchange=()=>{rate=+$('spread').value;update()}
    $('checkRetail').onclick=check
    $('resetPacks').onclick=()=>{clear();start(entered(notes));render('Entries cleared. The schedule is unchanged.')}
    $('exportPacks').onclick=()=>{
      if(!usable(book)){expire();return}
      const data=packSheet(book,[0,1].map(i=>{
        const {code,status,finish}=entry(get(),0,i)
        return {code,status,finish}
      }),wall.q100,coats,extra,Date.now(),rate)
      download(new Blob([data],{type:'text/csv;charset=utf-8'}),'Coastal-House-Paint-Packs.csv')
      $('notice').textContent='Separate supply record prepared. No project rates included.'
    }
    $('paintPacks').onclick=()=>{
      if(!usable(book)){expire();return}
      display=true;close();choosePart(0,move)
      toast((custom()?'Your prices':'Retail prices')+' · '+coats+' coats · '+extra+'% extra · Supply only, NZD incl GST')
    }
    if($('packOff'))$('packOff').onclick=()=>{display=false;samples();close();toast('Schedule rates restored')}
    update()
  }
  return {open,badges,clear,label,custom}
}
