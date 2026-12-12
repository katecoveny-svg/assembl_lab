import * as T from 'three'
import { sample, hours, budget } from './site-study.mjs'
import { ASSUME } from '../pv.mjs'

export function siteStudy(host,year){
  let site, sc, count, active, date
  const rows=[]
  const price=document.createElement('input')
  price.type='number'
  price.min=0
  price.step='any'
  price.inputMode='decimal'
  price.placeholder='Your rate'
  const total=document.createElement('output')
  function costs(){
    const n=budget(count,price.valueAsNumber)
    total.textContent=n===null?'Enter your own price per panel.':count+' panels · '+n.toLocaleString('en-NZ',{style:'currency',currency:'NZD'})+' NZD indicative'
  }
  price.oninput=costs
  function arm(next){
    active=next
    for(const r of rows){
      r.btn.setAttribute('aria-pressed',String(active===r))
      r.btn.textContent=active===r?'Tap scene or cancel':'Place '+r.name
    }
  }
  function report(r){
    const [east,north,height]=r.inputs.map(i=>i.valueAsNumber)
    const p=sample(site,{east,north,height,base:r.base.value})
    r.pin.visible=!!p
    sc.needs=true
    if(!p){r.out.textContent='Enter valid offsets within the measured area and a non-negative height.';return}
    r.pin.position.copy(sc.toScene(p.e,p.n,Math.max(p.z,p.surface)+0.58))
    const h=hours(site,p,year,date.month,date.day)
    if(h===null){r.out.textContent='Below the measured surface. Choose an open spot or raise the point.';return}
    const season=m=>hours(site,p,year,m,21).toFixed(1)
    r.out.textContent=h.toFixed(1)+' h on '+date.day+'/'+date.month+' · 21 Jun '+season(6)+' h · 21 Dec '+season(12)+' h'
  }
  for(const name of ['A','B']){
    const row=document.createElement('fieldset')
    row.innerHTML='<legend>Point '+name+'</legend><button type="button" class="rs-chipbtn"></button><label>Measure from<select><option value="surface">Surface</option><option value="ground">Ground</option></select></label><div class="offsets">'+
      ['East','North','Height'].map((axis,i)=>'<label>'+axis+' (m)<input type="number" step="any" '+(i===2?'min="0" value="0"':'')+'></label>').join('')+'</div><output>Tap a spot or enter offsets from the selected site.</output>'
    const r={name,row,inputs:[...row.querySelectorAll('input')],btn:row.querySelector('button'),base:row.querySelector('select'),out:row.querySelector('output')}
    r.btn.onclick=()=>arm(active===r?null:r)
    row.oninput=()=>{arm(null);r.used=true;report(r)}
    rows.push(r)
    host.append(row)
  }
  const note=document.createElement('p')
  note.textContent='Markers stay visible through roofs. Estimated direct sun at 10-minute intervals. The surface includes roofs and treetops. Gaps and obstacles beyond '+ASSUME.reach+' m or outside the grid can overstate sunshine. Clouds are excluded.'
  const label=document.createElement('label')
  label.textContent='Indicative panel cost (NZD each)'
  label.append(price)
  host.append(note,label,total)
  function clear(){
    arm(null)
    host.hidden=true
    for(const r of rows){
      if(r.pin){r.pin.removeFromParent();r.pin.geometry.dispose();r.pin.material.dispose();r.pin=null}
      r.used=false
      r.inputs.forEach((el,i)=>el.value=i===2?'0':'')
      r.out.textContent='Tap a spot or enter offsets from the selected site.'
    }
    if(sc)sc.needs=true
    site=sc=null
  }
  return {
    clear,
    load(data,plan,scene){
      const same=data===site
      if(!same)clear()
      site=data
      sc=scene
      count=plan.panels.length
      host.hidden=false
      arm(null)
      for(const r of rows){
        if(!r.pin){
          r.pin=new T.Mesh(new T.ConeGeometry(.45,1.16,32),new T.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,color:r.name==='A'?0xe96a38:0x1766bf}))
          r.pin.renderOrder=999
          r.pin.rotation.z=Math.PI
          r.pin.visible=false
          sc.scene.add(r.pin)
        }
        if(r.used)report(r)
      }
      costs()
    },
    date(d){
      if(d.month===date?.month&&d.day===date.day)return
      date=d
      if(site)for(const r of rows)if(r.used)report(r)
    },
    place(hit){
      if(!active||!site)return false
      active.inputs[0].value=(hit.e-site.point.e).toFixed(2)
      active.inputs[1].value=(hit.n-site.point.n).toFixed(2)
      active.used=true
      report(active)
      arm(null)
      return true
    }
  }
}
