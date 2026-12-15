import QRCode from '../../../ar/vendor/qrcode/qrcode.module.js'
import {download} from '../../shared/decision.mjs'
import {viewLabel,ledger,money,roomFor,entry,lightNames,schemeNames} from '../../shared/specification.mjs'

// Full matched viewpoints, including portrait. Only the deliberately shared
// version of the rates and statuses is drawn or encoded.
export async function board(engine,s,url,signal){
  if(!engine)throw Error('No 3D view')
  const frame=document.getElementById('frame'),ar=frame.clientWidth/frame.clientHeight
  const w=Math.round(Math.min(1280,Math.max(668,ar*1570))),h=Math.round(w/ar)
  const edge=Math.max(w,h),pad=58,gap=22,width=2*(w+pad)+gap
  const code=QRCode(0,'Q')
  code.addData(url,'Byte');code.make()
  const n=code.getModuleCount(),unit=Math.max(3,Math.ceil(274/(n+8))),square=(n+8)*unit
  const info=204+h,footer=info+Math.max(square+32,344)
  const sheet=document.createElement('canvas')
  sheet.width=width;sheet.height=footer+85
  if(sheet.width*sheet.height>14500000)throw RangeError('Viewport too tall')
  const c=sheet.getContext('2d')
  const paper='#fbfaf7',plum='#291726',stone='#6b5962'
  c.fillStyle=paper;c.fillRect(0,0,sheet.width,sheet.height)
  const l=ledger(s)
  const images=await engine.matched([roomFor(s,0),roomFor(s,1)],signal,ar,edge)
  await document.fonts.ready
  signal.throwIfAborted()
  function label(text,x,y,size,max=width-2*pad,colour=plum,mono=false,align='left'){
    c.fillStyle=colour;c.textAlign=align
    c.font='500 '+size+'px '+(mono?'Plex,monospace':'Instrument,sans-serif')
    c.fillText(text,x,y,max)
  }
  function line(y){c.fillStyle='#cfc5c8';c.fillRect(pad,y,width-pad*2,2)}
  label('assembl.',pad,78,53)
  label('Specification Studio',pad+239,78,33)
  label('COASTAL HOUSE    /    DESIGN REVIEW',width-pad,73,22,w,plum,true,'right')
  line(110)
  for(const i of [0,1]){
    const x=pad+i*(w+gap)
    label((i?'B':'A')+'    '+schemeNames[i],x,161,33,w*.57)
    label(money(i?l.b:l.a),x+w,161,33,w*.4,plum,false,'right')
    c.drawImage(images[i],x,183,w,h)
    const p=entry(s,s.focus,i)
    label(p.id+'    '+p.name+'    /    '+p.finish+'   ·   '+p.status,x,info+22,25,w-16,stone)
  }
  const textWidth=width-2*pad-square-35
  const qrX=width-pad-square,qrY=info+45
  c.fillStyle=plum
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(code.isDark(y,x))c.fillRect(qrX+(4+x)*unit,qrY+(4+y)*unit,unit,unit)
  label('B − A    '+money(l.delta,true),pad,info+112,58,textWidth)
  label('NZD including GST    /    '+l.count+' of '+l.rows.length+' comparable items',pad,info+159,29,textWidth)
  label(l.missing.length?'Excluded on both sides · '+l.missing.join(', '):'The two schemes have matching cost scopes.',pad,info+204,24,textWidth,stone)
  label('Illustrative budget. Review sources, scope and dated rates in the selections schedule.',pad,info+240,24,textWidth,stone)
  label(lightNames[s.light].toUpperCase()+'    /    '+viewLabel(s).toUpperCase()+'    /    SAME CAMERA AND EXPOSURE',pad,info+301,21,textWidth,stone,true)
  line(footer+7)
  label('Example interior    /    Confirm selections and prices before ordering.',pad,footer+58,25,width-2*pad-378)
  label('Scan for this decision',width-pad,footer+58,25,330,plum,false,'right')
  const data=await new Promise(resolve=>sheet.toBlob(resolve,'image/jpeg',.95))
  signal.throwIfAborted()
  download(data,'Coastal-House-Comparison.jpg')
}
