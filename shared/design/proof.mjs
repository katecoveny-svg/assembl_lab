// Two client-side frames. Nothing leaves the browser except a requested JPEG.
export function frameSize(w,h,limit=1920){
  const k=Math.min(1,limit/Math.max(w,h))
  return [Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k))]
}
export function contained(w,h,width,height){
  const k=Math.min(width/w,height/h)
  return [(width-w*k)/2,(height-h*k)/2,w*k,h*k]
}
function surface(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}
function frame(source,caption){
  const image=surface(...frameSize(source.width,source.height))
  image.getContext('2d').drawImage(source,0,0,image.width,image.height)
  return {image,caption}
}
function board(name,frames){
  // Place the pair along their shorter dimension. Preserve both full camera crops.
  const wide=frames[0].image.width>=frames[0].image.height
  const w=wide?1800:910,h=Math.min(1570,Math.round(w*frames[0].image.height/frames[0].image.width))
  const sheet=surface(100+(wide?w:2*w+28),152+(wide?2:1)*(h+94))
  const ctx=sheet.getContext('2d')
  ctx.fillStyle='#f8f5ef';ctx.fillRect(0,0,sheet.width,sheet.height)
  ctx.fillStyle='#192e2c';ctx.font='bold 41px sans-serif';ctx.fillText('assembl',50,73)
  ctx.font='28px sans-serif';ctx.fillText(name,245,73)
  ctx.font='22px monospace';ctx.textAlign='right';ctx.fillText('DESIGN STUDY  /  CONCEPT',sheet.width-50,73)
  ctx.textAlign='left'
  frames.forEach(({image,caption},i)=>{
    const x=50+(wide?0:(w+28)*i),y=114+(wide?(h+94)*i:0)
    const [a,b,c,d]=contained(image.width,image.height,w,h)
    ctx.fillStyle='#172220';ctx.fillRect(x,y,w,h);ctx.drawImage(image,x+a,y+b,c,d)
    ctx.fillStyle='#20332e';ctx.font='29px sans-serif'
    ctx.fillText((i?'B':'A')+'    '+caption,x,y+h+51,w)
  })
  return sheet
}
export function proof({canvas,studio,describe,bar,beforePin,compactActions=false}){
  const host=document.createElement('div')
  if(bar)bar.append(host)
  else document.getElementById('views').before(host)
  const ui=host.attachShadow({mode:'open'})
  ui.innerHTML=`<style>
  :host{display:block;flex:none;min-width:0;grid-column:1/-1;font:500 14px/1.3 "Instrument Sans",sans-serif}
  :host([inline]){min-width:max-content}
  .row{background:#1c2c2b;color:#fff;display:flex;align-items:center;gap:8px;padding:7px 16px;overflow:auto;scrollbar-width:thin}
  :host([inline]) .row{padding:0;background:none;overflow:visible}
  button{border-radius:32px;font:inherit;cursor:pointer;color:inherit;border:1px solid #ffffff54;background:none;min-height:44px;white-space:nowrap;padding:0 15px}
  button:hover{border-color:currentColor}
  button:focus-visible,input:focus-visible{outline:3px solid #cf8655;outline-offset:-3px}
  #pin,.save{background:#f0d1ba;color:#172c2a;border-color:transparent}
  #pin[data-pinned]{background:#d5ece2}
  dialog{margin:auto;padding:0;max-width:min(96vw,1580px);max-height:95dvh;background:#f9f6f0;color:#192d2b;border:0;border-radius:16px;box-shadow:0 20px 100px #08191c77}
  dialog::backdrop{background:#0c1b1dc9}
  header,footer{display:flex;align-items:center;justify-content:space-between;padding:12px 18px;gap:10px;flex-wrap:wrap}
  header strong{font-size:19px;font-weight:500}
  dialog button{border-color:#1c2c2b38}
  .save{background:#1c332e;color:#fff;margin-left:auto}
  .stage{position:relative;background:#172220;width:100%;isolation:isolate;--pct:50%}
  .stage canvas{display:block;visibility:visible;width:100%;height:100%;object-fit:contain}
  .stage canvas+canvas{position:absolute;inset:0;clip-path:inset(0 0 0 var(--pct));background:#172220}
  .stage:after{content:"";position:absolute;top:0;bottom:0;left:var(--pct);width:2px;background:white;box-shadow:0 0 5px #0008;pointer-events:none}
  .stage:before{content:"↔";font-size:23px;text-align:center;line-height:42px;color:#172220;background:#fff;border-radius:50%;position:absolute;top:50%;left:var(--pct);transform:translate(-50%,-50%);z-index:2;width:42px;pointer-events:none}
  input[type=range]{position:absolute;inset:0;width:100%;height:100%;opacity:0;margin:0;cursor:ew-resize;z-index:3;touch-action:none}
  .stage:focus-within{outline:3px solid #d79568;outline-offset:-3px}
  .captions{display:grid;grid-template-columns:1fr 1fr;padding:16px 18px 0;gap:24px}
  .captions span:last-child{text-align:right}
  #tip{position:fixed;bottom:190px;left:50%;transform:translateX(-50%);pointer-events:none;z-index:4;max-width:85vw;width:max-content;color:#fff;background:#173430ed;padding:11px 20px;border-radius:15px;text-align:center}
  #tip:empty{display:none}
  @media(max-width:800px){.row{padding:5px 9px;gap:6px}button{padding:0 12px;font-size:13px}header,footer,.captions{padding:9px;font-size:13px}.captions{padding-bottom:0}header strong{font-size:16px}}
  @media(max-height:510px){.row{padding-block:2px}button{min-height:34px}header,footer{padding-block:5px}}
  </style>
  <div class="row"><button id="pin">Pin view</button></div><span id="tip" role="status"></span>
  <dialog aria-labelledby="compare-title"><header><strong id="compare-title">Compare views</strong><button class="close">Back to studio</button></header>
  <div class="stage"><input aria-label="Reveal first view" type="range" min="0" max="100" value="50"></div>
  <div class="captions"><span></span><span></span></div>
  <footer><button class="reset">Clear pin</button><button class="save">Save both · JPG</button></footer></dialog>`
  if(bar)host.setAttribute('inline','')
  const el=sel=>ui.querySelector(sel),pin=el('#pin'),dialog=el('dialog'),area=el('.stage'),range=el('input')
  // Keep the real actions for wide screens and mirror their current labels on phones.
  if(!bar && compactActions){
    const row=el('.row'), menu=document.createElement('select')
    menu.setAttribute('aria-label','Yacht actions')
    const prompt=new Option('More actions','')
    prompt.disabled=true
    menu.add(prompt)
    row.append(menu)
    const css=document.createElement('style')
    css.textContent=`
      select{display:none}
      @media(max-width:800px){
        .row{display:grid;grid-template-columns:auto auto minmax(0,1fr);gap:5px;padding:5px 8px}
        .row button{padding-inline:7px;min-height:44px}
        .row button:nth-of-type(n+3){display:none}
        select{display:block;order:1;width:100%;min-width:0;height:44px;font:inherit;font-size:16px;
          background:#1c2c2b;color:white;border:1px solid #ffffff60;border-radius:24px;padding-inline:8px}
      }
      @media(max-width:419px){
        .row{grid-template-columns:auto minmax(0,1fr)}
        .row button:nth-of-type(n+2){display:none}
      }`
    ui.append(css)
    let choices=[]
    const refresh=()=>{
      choices=[...row.querySelectorAll('button:not(#pin)')].filter(b=>!b.hidden && getComputedStyle(b).display==='none')
      menu.replaceChildren(prompt,...choices.map((b,i)=>new Option(b.textContent,String(i),false,false)))
      menu.selectedIndex=0
    }
    menu.onchange=()=>{
      const action=choices[menu.selectedIndex-1]
      menu.selectedIndex=0
      action?.click()
    }
    const observer=new MutationObserver(records=>{
      if(records.some(r=>!menu.contains(r.target)))refresh()
    })
    observer.observe(row,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']})
    new ResizeObserver(refresh).observe(row)
  }
  let a,b,timer
  function notify(msg){
    clearTimeout(timer);el('#tip').textContent=msg
    timer=setTimeout(()=>{el('#tip').textContent=''},3200)
  }
  range.oninput=()=>{area.style.setProperty('--pct',range.value+'%');range.setAttribute('aria-valuetext',range.value+'% of view A')}
  el('.close').onclick=()=>dialog.close()
  dialog.onclose=()=>{area.querySelectorAll('canvas').forEach(c=>c.remove());b=null}
  el('.reset').onclick=()=>{
    dialog.close();a=null;delete pin.dataset.pinned;pin.textContent='Pin view'
  }
  dialog.onkeydown=e=>e.stopPropagation()
  pin.onclick=()=>{
    beforePin?.()
    if(!a){
      a=frame(canvas,describe());pin.dataset.pinned='';pin.textContent='Compare views'
      notify('View A pinned. Change a finish or the light, then choose Compare views.')
      return
    }
    b=frame(canvas,describe())
    notify('')
    const aspect=a.image.width/a.image.height
    dialog.style.width='min(94vw, '+Math.max(300,Math.round(innerHeight*.66*aspect))+'px)'
    area.style.aspectRatio=String(aspect)
    area.append(a.image,b.image)
    el('.captions span').textContent='A  ·  '+a.caption
    el('.captions span:last-child').textContent='B  ·  '+b.caption
    range.value='50';range.oninput()
    dialog.showModal();range.focus()
  }
  el('.save').onclick=()=>{
    const save=el('.save')
    const failed=()=>{save.textContent='Couldn’t export · retry'}
    try{
      board(studio,[a,b]).toBlob(blob=>{
        if(!blob){failed();return}
        const link=document.createElement('a')
        link.download='assembl-'+studio.toLowerCase().replace(/[^a-z]+/g,'-')+'-comparison.jpg'
        link.href=URL.createObjectURL(blob);link.click()
        setTimeout(()=>URL.revokeObjectURL(link.href),30000)
        save.textContent='Save both · JPG'
      },'image/jpeg',.94)
    }catch{failed()}
  }
  return (text,action)=>{
    const button=document.createElement('button')
    button.textContent=text;button.onclick=action;el('.row').append(button)
    return button
  }
}
