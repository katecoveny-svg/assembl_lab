// Metres. Clearance is across the central rectangle between the stair edges.
export const defaults={cargo:'Clear',extension:0,margin:50,customLength:2.7,customBeam:1.3,drive:'Standard',sounder:'Engines',windlass:'None',anchor:'None',holders:'None',audio:'Standard',accessory:'None'}
export const craft={
  'Highfield UL260':[2.6,1.54,'https://www.highfieldboats.com/wp-content/uploads/2015/05/UL260-GA-2025V1.pdf'],
  'Sea-Doo Spark 2 · 2026':[2.83,1.17,'https://sea-doo.brp.com/content/dam/global/en/sea-doo/my26/documents/brochures/SEA-MY26-SpecBook-EN-LR.pdf#page=6']
}
const shop='https://www.marine-deals.co.nz/'
export const gear={
  windlass:['Maxwell RC12-12 · 24 V',6839,shop+'windlass-electric-winches/maxwell-rc12-12-windlass-24v-1200w-90tdc/p/87151/c/1393'],
  anchor:['Rocna Original 33 kg',2049,shop+'rocna-original-anchor/p/236515'],
  holders:['Flush stainless rod holder',52.99,shop+'mounted-rod-holders/stainless-flush-mount-rod-holder/p/108517/c/1288']
}
export function space(s){
  const [length,beam]=craft[s.cargo]||[s.customLength,s.customBeam]
  const across=2*(s.width*.334-.40),depth=1.26+s.extension
  const spare=(a,b)=>Math.round((a-b)*1000-2*s.margin)
  const side=spare(across,length),end=spare(depth,beam)
  return {length,beam,across,depth,side,end,ok:side>=0&&end>=0}
}
export function items(s){
  const rows=[]
  if(s.cargo&&s.cargo!=='Clear'){
    const f=space(s)
    rows.push(['cargo',s.cargo+' '+f.length+' × '+f.beam+' m · '+(f.ok?'within rectangle':'overhang')+' · spare mm '+f.side+' / '+f.end,'each',1])
  }
  if(s.extension)rows.push(['extension','Platform extension '+s.extension+' m','each',1])
  if(s.drive==='Panoramic')rows.push(['panoramic','Panoramic helm upgrade','set',1])
  if(s.sounder&&s.sounder!=='Engines')rows.push(['display'+s.sounder,s.sounder+' integration','set',1])
  if(s.audio==='Premium')rows.push(['audio','Saloon audio package','set',1])
  if(s.accessory&&s.accessory!=='None')rows.push(['module'+s.accessory,s.accessory+' module','each',1])
  for(const [key,[name]] of Object.entries(gear))if(s[key]&&s[key]!=='None')rows.push([key,name,'each',key==='holders'?Number(s.holders):1])
  return rows
}
export function equipment(s,{field,action,note,update,view}){
  const link=(title,href)=>{
    const a=document.createElement('a')
    a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.textContent=title+' ↗'
    a.style.cssText='display:block;font:inherit;text-decoration:underline;padding-block:6px'
    document.getElementById('tools').append(a)
  }
  const select=(key,label,options,pose)=>field(key,label,options,v=>{
    const rates={...s.rates}
    if(gear[key]&&v!=='None'&&rates[key]===undefined)rates[key]=Math.round(gear[key][1]*100/1.15)/100
    update({[key]:v,rates});view(pose)
  })
  const f=space(s)
  const clearance=n=>Math.abs(n)+' mm '+(n<0?'short':'spare')
  note(s.cargo==='Clear'?'01   /   Swim platform':'Across '+clearance(f.side)+' · Depth '+clearance(f.end)+' after buffers')
  select('cargo','Load',['Clear',...Object.keys(craft),'Custom envelope'],'Platform')
  if(s.cargo==='Custom envelope'){
    field('customLength','Overall length · m',[1,5,.01])
    field('customBeam','Overall beam · m',[.5,2.5,.01])
  }
  field('extension','Add platform depth · m',[0,.9,.01])
  field('margin','Buffer per edge · mm',[0,250,5])
  note('Central rectangle '+f.across.toFixed(3)+' × '+f.depth.toFixed(2)+' m between steps and transom.')
  if(s.cargo!=='Clear'){
    note((f.ok?'Within rectangle':'Overhang or buffer conflict')+' · '+f.length+' × '+f.beam+' m')
    if(craft[s.cargo])link('Manufacturer dimensions',craft[s.cargo][2])
    action('Look straight down',()=>view('Platform'))
  }
  note('Illustrative footprints only. Confirm engine overhang, cradle, load, access, lift and stability with the builder.')
  note('02   /   Connected helm')
  select('drive','Display bank',['Standard','Panoramic'],'Helm')
  select('sounder','Screen demo',['Engines','Sonar','Energy','Radar'],'Helm')
  select('audio','Saloon audio',['Standard','Premium'],'Saloon')
  select('accessory','Cockpit module',['None','Bait station','Cooler'],'Stern')
  note('Simulated data. Equipment drawings are indicative. Compatibility requires dealer review.')
  note('03   /   Deck hardware')
  for(const [key,[name,price,url]] of Object.entries(gear)){
    select(key,{windlass:'Anchor winch',anchor:'Bow anchor',holders:'Rod holders'}[key],key==='holders'?['None','2','4']:['None',name],key==='holders'?'Stern':'Foredeck')
    if(s[key]!=='None')link(name+' · NZ$'+price.toLocaleString('en-NZ')+' each',url)
  }
  note('Marine Deals NZ · listed retail treated as GST inclusive · 13 Dec 2026. Costs uses editable ex-GST rates. Confirm prices, anchor sizing and installation. Unpriced selections need quotes.')
}
