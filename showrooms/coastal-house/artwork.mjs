import {products,lights,provenance,describe,selection} from '../shared/coastal.mjs'

// Render an offline review proof and its caption from the same frozen state.
// Leave the whole model frame intact, using paper for the extra space.
export async function artwork(room,s,url,crop,large){
  const index=s.selected,p=products[index],f=s['f'+index]
  const option=p.options[f],code=p.id+'-'+(f+1)
  const label=lights[s.light].toUpperCase()
  const scale=large?2:1
  const [w,h]=({wide:[1440,900],square:[1080,1080],tall:[1080,1350]})[crop]
  const top=93,bottom=crop==='wide'?141:202
  const aspect=w/(h-top-bottom)
  // Reframe the real model to the print window. A portrait export on a
  // desktop has the same width of field as one made on a narrow phone.
  const fit=[.87,.78,.93,.96,1,.79][index]
  const img=room.capture(large?2880:1440,aspect,{...s,zoom:s.zoom*fit})
  const canvas=document.createElement('canvas')
  canvas.width=w*scale;canvas.height=h*scale
  await document.fonts.ready
  const x=canvas.getContext('2d')
  x.scale(scale,scale)
  x.fillStyle='#fffdfb';x.fillRect(0,0,w,h)
  const k=Math.min(w/img.width,(h-top-bottom)/img.height)
  const rw=img.width*k,rh=img.height*k,dx=(w-rw)*.5,dy=top+(h-top-bottom-rh)*.5
  x.fillStyle='#f5f1f2';x.fillRect(0,top,w,h-top-bottom)
  x.drawImage(img,dx,dy,rw,rh)
  const labelAt=(text,left,y,size,weight=500,font='Instrument',align='left')=>{
    x.fillStyle='#10262e';x.textAlign=align;x.font=weight+' '+size+'px '+font+', Arial, sans-serif'
    x.fillText(text,left,y)
  }
  labelAt('assembl.',43,58,39)
  labelAt('COASTAL HOUSE   /   LIVING ROOM    ·    '+label,w-43,55,19,500,'Plex','right')
  const foot=h-bottom
  labelAt(p.name,43,foot+67,51)
  x.fillStyle=option[1];x.beginPath();x.arc(58,foot+109,15,0,2*Math.PI);x.fill()
  labelAt(option[0]+'   ·   '+code,87,foot+117,24)
  const caution='ILLUSTRATIVE   /   DESIGN STUDY'
  labelAt(caution,w-43,h-29,17,500,'Plex','right')
  if(crop!=='wide'){
    x.strokeStyle='#d8ccce';x.beginPath();x.moveTo(42,h-61);x.lineTo(w-42,h-61);x.stroke()
    labelAt('14 DEC 2026',42,h-29,17,500,'Plex')
  }
  const copy=[
    p.name+' in '+option[0]+' · Coastal House',
    'See the '+p.name.toLowerCase()+' in '+lights[s.light].toLowerCase()+' light. '+p.detail,
    'Explore this room  '+url,'',
    'Review notes',provenance,code+' · '+p.size,describe(s),
    ...selection(s).map(row=>row.qty+' × '+row.name+' · '+row.option+' · '+row.finish)
  ].join('\n')
  const name=['coastal',p.id,code.slice(-1),label.toLowerCase(),crop].join('-')
  return {name,canvas,img,copy}
}
