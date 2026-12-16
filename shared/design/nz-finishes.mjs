// NZ supplier references, checked 16 December 2026. These are published
// nominal specifications, not scans or laboratory measurements by Assembl.
// Dimensions in millimetres. Stock and cut tolerances need supplier approval.
export const finishes = {
  timber:{
    name:'Abodo Vulcan Screening',
    source:'https://www.abodo.co.nz/uploads/resource/Technical-Data-Sheet-Vulcan-Screening-Abodo-Wood-New-Zealand.pdf?products=24003#page=1',
    species:'Thermally modified radiata pine',batten:[65,42],fin:[180,42]
  },
  Travertine:{
    name:'Material Space · Travertine Titanium',
    source:'https://materialspace.co.nz/natural-stone-slab-travertine-titanium',
    finish:'Filled and honed',length:[3060,3060],width:[1820,1820],thickness:20
  },
  Marble:{
    name:'Material Space · Nouvella marble',
    source:'https://materialspace.co.nz/natural-stone-slab-nouvella',
    finish:'Honed',length:[3100,3140],width:[1800,1880],thickness:20
  },
  roof:{
    name:'COLORSTEEL FlaxPod',
    source:'https://www.colorsteel.co.nz/colours',
    lrv:.07
  },
  linen:{
    name:'The Foxes Den · Box pleat curtains',
    source:'https://www.thefoxesden.co.nz/products/sheer-linen-curtains-box-pleat',
    fibre:'100% linen',gsm:337,pitch:[100,140],fullness:1.5
  },
  glass:{
    name:'Metroglass Xcel Low E',
    source:'https://assets.metroglass.co.nz/files/products/windows_and-doors/double-glazing-technical-brochure_m005aug2024.pdf#page=2',
    build:[4,14,4],transmission:.80,exteriorReflection:.12
  }
}

// Use LRV as a brightness reference in linear sRGB. Hue, gloss and the
// diffuse/specular split are artistic approximations of a painted coating.
export function coatedRoof(material){
  const {r,g,b}=material.color
  material.color.multiplyScalar(finishes.roof.lrv/(.2126*r+.7152*g+.0722*b))
  material.metalness=0
  return material
}

// One planar reflection, no additional render target. Split the missing
// transmission between absorption and reflection at normal incidence. The
// grazing falloff is estimated. This is a visual model, not an energy study.
export function frontPane(glazing,reflectionProgram,width,height){
  const pane=glazing(width,height)
  const {transmission,exteriorReflection}=finishes.glass
  reflectionProgram(pane.material,`
    void main(){
      vec3 col=texture2DProj(tDiffuse,vUv).rgb;
      float edge=pow(clamp(1.-abs(normalize(cameraPosition-world).z),0.,1.),5.);
      float blocked=1.-${transmission}*(1.-edge);
      float reflected=mix(${exteriorReflection},1.,edge);
      vec4 base=vec4(col*reflected/blocked,blocked);
  `)
  return pane
}

// Scale the cut to the smallest recorded face. Stock dimensions are
// approximate and UVs describe placement on a proxy texture only.
export function stoneCut(key){
  const sheet=finishes[key]
  if(!sheet?.thickness)return null
  return {length:sheet.length[0]/1000,width:sheet.width[0]/1000,thickness:sheet.thickness/1000}
}

// Choose a whole number of pleats within the published spacing range.
// The rendered pitch is adjusted to the actual opening after resizing.
export function pleatPlan(width){
  const {pitch:[min,max],fullness}=finishes.linen
  const count=Math.max(1,Math.round(width*2000/(min+max)))
  const pitch=width/count
  // Fit a cosine wave with arc length equal to the flat width of the cloth.
  let low=0,high=1
  for(let i=0;i<12;i++){
    const ratio=(high+low)/2
    let arc=0
    for(let j=0;j<32;j++)arc+=Math.hypot(1,ratio*2*Math.PI*Math.sin(j*Math.PI/16))/32
    if(arc<fullness)low=ratio
    else high=ratio
  }
  return {count,pitch,amplitude:pitch*(high+low)/2}
}

// A compact, source-linked legend in the existing Finishes tab. Keep
// concept finishes and product references distinct as the user changes tabs.
export function finishNotes(s,container){
  const details=document.createElement('details')
  const summary=document.createElement('summary')
  summary.textContent='NZ finish references'
  summary.style.cssText='cursor:pointer;min-height:44px;padding:11px 0;font-weight:500'
  details.append(summary)
  const note=text=>{
    const p=document.createElement('p')
    p.textContent=text
    p.style.cssText='font-size:14px;margin:0 0 9px;line-height:1.45'
    details.append(p)
  }
  const item=(data,text)=>{
    const link=document.createElement('a')
    link.href=data.source
    link.target='_blank'
    link.rel='noopener noreferrer'
    link.textContent=data.name+' ↗'
    link.style.cssText='display:flex;align-items:center;min-height:44px;font-size:15px;letter-spacing:normal;line-height:1.3;border-top:1px solid var(--rule);text-decoration:underline;text-underline-offset:3px'
    details.append(link)
    note(text)
  }
  const {timber,roof,glass,linen}=finishes
  const coastal=s.type==='Coastal house'
  note('NZ suppliers publish these reference values. Colours, textures and lighting are visual estimates. Confirm samples, fit and availability before specifying.')
  if(s.type!=='Waiheke Tent House'){
    item(timber,'Side battens '+timber.batten.join(' × ')+' mm and fins '+timber.fin.join(' × ')+' mm. Section sizes only. Cladding colour is independent.')
  }
  if(!s.cut){
    if(s.roof==='FlaxPod')item(roof,'Light reflectance value '+Math.round(roof.lrv*100)+'%.')
    item(glass,glass.build.join('–')+' mm glazing reference. Visible light transmission '+glass.transmission*100+'%, exterior reflection '+glass.exteriorReflection*100+'%.')
  }
  if(coastal){
    const slab=finishes[s.stone]
    if(slab?.thickness){
      const dim=range=>range[0]===range[1]?range[0]:range.join('–')
      item(slab,slab.finish+' stone, about '+dim(slab.length)+' × '+dim(slab.width)+' × '+slab.thickness+' mm. Confirm usable slab size and edge allowance with the fabricator.')
    }else note('Basalt uses a visual sample. Slab size is unverified.')
    if(s.summer)item(linen,'Bedroom drapes in '+linen.fibre+', '+linen.gsm+' g/m². Pleat spacing '+linen.pitch.join('–')+' mm, '+linen.fullness+'× fullness. Custom drop.')
  }
  details.addEventListener('toggle',()=>{
    if(details.open)summary.scrollIntoView({block:'nearest'})
  })
  container.append(details)
}
