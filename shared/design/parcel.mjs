import {toNZTM} from '../../roof-solar/linz/nztm.js'

// Local coordinates in metres. Right is grid east, down is grid south.
export function rings(response,lat,lon){
  if(response?.crs!=='EPSG:2193'||!Number.isFinite(lat)||!Number.isFinite(lon))throw Error('Invalid reference')
  const p=response.parcel
  if(!p)return []
  const paths=p.type==='Polygon'?p.coordinates:p.type==='MultiPolygon'?p.coordinates.flat():null
  const {e,n}=toNZTM(lat,lon)
  if(!paths?.length)throw Error('Invalid geometry')
  let size=0
  return paths.map(path=>{
    if(!Array.isArray(path)||path.length<4||(size+=path.length)>60000)throw Error('Invalid ring')
    const points=path.map(([a,b])=>{
      if(!Number.isFinite(a)||!Number.isFinite(b)||a<800000||a>2900000||b<3500000||b>7000000)throw Error('Invalid point')
      return [a-e,n-b]
    })
    if(points[0].some((v,i)=>v!==points.at(-1)[i]))throw Error('Open ring')
    return points
  })
}
export function placement(paths,east,north,angle){
  const t=angle*Math.PI/180,c=Math.cos(t),s=Math.sin(t)
  return paths.map(path=>path.map(([x,z])=>[east+x*c-z*s,-north+x*s+z*c]))
}
export function footprints(width,length,deckWidth,deck,water=[]){
  const rect=(b,z,l)=>[[-b/2,z],[b/2,z],[b/2,z+l],[-b/2,z+l]]
  return [rect(width,-length/2,length),rect(deckWidth,length/2,deck),...(water.length?[water]:[])]
}
export function siteView({onParcel,point,angle=0,offset:initialOffset}={}){
  let preset=point,buildings=[],controller,boundary,checked,offset=[0,0,0],selected
  return function mount(shapes){
    const parent=document.getElementById('tools')
    const make=(tag,label='',box=parent)=>{
      const node=document.createElement(tag)
      node.textContent=label
      box.append(node)
      return node
    }
    const button=(name,fn,box)=>{
      const b=make('button',name,box)
      b.type='button'
      b.onclick=fn
      return b
    }
    if(location.protocol==='file:'||window.startChoice){
      make('p','Open the hosted studio for a LINZ parcel lookup.')
      return
    }
    make('p','Search sends the address to the Lab lookup service. Selecting a result requests its LINZ parcel. The map shows LINZ boundaries and indicative placement, not a surveyed site.')
    const input=make('input')
    input.type='search'
    input.maxLength=120
    input.autocomplete='off'
    input.placeholder='Street, suburb or town'
    input.setAttribute('aria-label','New Zealand address')
    input.style.width='100%'
    const status=make('p')
    status.setAttribute('role','status')
    const matches=make('div')
    async function request(payload,callback){
      controller?.abort()
      const task=controller=new AbortController()
      const timeout=setTimeout(()=>task.abort(),16000)
      matches.replaceChildren()
      status.textContent='Checking LINZ…'
      try{
        const response=await fetch('/api/garden-site',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(payload),signal:task.signal})
        if(!response.ok)throw Error('No data')
        const data=await response.json()
        if(controller===task&&parent.contains(status))callback(data)
      }catch{
        if(controller===task)status.textContent='Lookup unavailable. Try again.'+(boundary?' Previous parcel retained.':'')
      }finally{clearTimeout(timeout)}
    }
    function select({lat,lon,address},savedOffset){
      input.value=''
      request({lat,lon},data=>{
        const result=rings(data,lat,lon)
        if(!result.length){
          status.textContent='No primary parcel found.'+(boundary?' Previous parcel retained.':'')
          return
        }
        boundary=result
        buildings=[]
        for(const parcel of data.buildings||[]){
          try{buildings.push(...rings({crs:data.crs,parcel},lat,lon))}catch{}
        }
        selected={lat,lon,address,boundary,buildings}
        offset=savedOffset?.slice()||[0,0,angle]
        onParcel?.({...selected,offset:offset.slice()})
        checked=new Date().toLocaleDateString('en-NZ',{timeZone:'Pacific/Auckland'})
        mountAgain()
      })
    }
    function search(){
      const q=input.value.trim()
      if(q.length<4){status.textContent='Enter the street and town.';return}
      request({q},data=>{
        const rows=data.matches.filter(m=>m.address&&Number.isFinite(m.lat)&&Number.isFinite(m.lon)).slice(0,8)
        status.textContent=rows.length?'Choose an address.':'No matches. Try a street and town.'
        for(const m of rows)button(m.address,()=>select(m),matches).style.whiteSpace='normal'
      })
    }
    button('Search LINZ',search)
    input.oninput=()=>{controller?.abort();controller=null;matches.replaceChildren();status.textContent=''}
    input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search()}}
    function mountAgain(){controller?.abort();controller=null;parent.replaceChildren();mount(shapes)}
    if(preset){const loc=preset;preset=null;select(loc,initialOffset)}
    if(!boundary)return
    const area=boundary.reduce((a,path)=>a+path.slice(1).reduce((v,[x,y],i)=>v+path[i][0]*y-path[i][1]*x,0),0)
    make('p','LINZ parcel · '+Math.round(Math.abs(area)/2).toLocaleString('en-NZ')+' m² mapped area')
    let overlay=true
    button('Toggle proposed footprint',()=>{overlay=!overlay;draw()})
    const plan=make('canvas')
    plan.width=plan.height=600
    plan.style.cssText='width:100%;height:auto;margin-top:10px;visibility:visible;touch-action:auto'
    plan.setAttribute('aria-label','Parcel plan with proposed footprint, grid north up')
    const ctx=plan.getContext('2d')
    function draw(){
      const proposed=placement(shapes,...offset)
      let minX=0,maxX=0,minZ=0,maxZ=0
      for(const path of [...boundary,...proposed])for(const [x,z] of path){
        minX=Math.min(x,minX);maxX=Math.max(x,maxX);minZ=Math.min(z,minZ);maxZ=Math.max(z,maxZ)
      }
      const scale=506/Math.max(maxX-minX,maxZ-minZ,1)
      ctx.fillStyle='#f5f1f2'
      ctx.fillRect(0,0,600,600)
      ctx.save()
      ctx.translate(300-scale*(maxX+minX)/2,300-scale*(maxZ+minZ)/2)
      ctx.scale(scale,scale)
      ctx.lineWidth=3/scale
      function trace(paths,fill,stroke){
        ctx.beginPath()
        for(const path of paths){
          ctx.moveTo(...path[0])
          for(const p of path.slice(1))ctx.lineTo(...p)
          ctx.closePath()
        }
        ctx.fillStyle=fill;ctx.fill('evenodd')
        ctx.strokeStyle=stroke;ctx.stroke()
      }
      trace(boundary,'#fffdfb','#0c8790')
      if(buildings.length){
        ctx.save()
        ctx.clip('evenodd')
        trace(buildings,'#baced3','#698083')
        ctx.restore()
      }
      if(overlay)proposed.forEach((path,i)=>trace([path],['#20292c','#bfb5a5','#65aab8','#b07143'][i],'#20292c'))
      ctx.restore()
      ctx.fillStyle='#20292c'
      ctx.font='24px sans-serif'
      ctx.fillText('N ↑',522,36)
      const bar=10**Math.floor(Math.log10(180/scale))
      ctx.fillRect(24,569,bar*scale,4)
      ctx.fillText(bar+' m',33+bar*scale,578)
    }
    draw()
    make('p','Grid north up · blue-grey shows available mapped buildings within the parcel. Dark shapes show the proposed house, deck'+(shapes.length===3?' and pool':shapes.length===4?', walkway and raised fire deck':'')+'. Move the house centre from the selected point. This is an illustrative placement only.')
    for(const [i,name] of ['East · m','North · m','Clockwise · °'].entries()){
      const field=make('input','',make('label',name))
      field.type='number'
      field.step='any'
      field.min=i===2?-360:-100000
      field.max=-field.min
      field.value=offset[i]
      field.required=true
      field.oninput=()=>{if(field.validity.valid){offset[i]=field.valueAsNumber;draw();onParcel?.({...selected,offset:offset.slice()})}}
    }
    const link=make('a','LINZ NZ Primary Parcels · 50772')
    link.href='https://data.linz.govt.nz/layer/50772-nz-primary-parcels/'
    link.style.cssText='font-size:15px;letter-spacing:normal;text-decoration:underline'
    link.target='_blank';link.rel='noopener'
    make('p','Sourced from LINZ Data Service under CC BY 4.0 · retrieved '+checked+'. NZTM2000. Check boundaries with a surveyor. No setback checks.')
    button('Clear parcel',()=>{boundary=null;selected=null;onParcel?.(null);offset=[0,0,0];mountAgain()})
  }
}
