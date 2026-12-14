// A portable image of the selected decision. The QR encoder runs locally.
// Only a bounded decision token and the study name go into the code.
import qrcode from '../../ar/vendor/qrcode/qrcode.module.js'
import {download} from './decision.mjs'

const plum='#240b21',chalk='#fffdfb',fine='#755a5e'
const width=1200,height=1500,imageHeight=672
function qr(ctx,url){
  const code=qrcode(0,'Q')
  code.addData(url,'Byte')
  code.make()
  const n=code.getModuleCount(),side=Math.floor(280/(n+8))
  if(side<3)throw Error('Link too long')
  const offset=Math.round(n*side/2),left=995-offset,top=1324-offset
  ctx.fillStyle=chalk;ctx.fillRect(854,1183,282,282)
  ctx.fillStyle=plum
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    if(code.isDark(j,i))ctx.fillRect(left+i*side,top+j*side,side,side)
  }
}
export async function fromPlan(svg){
  // A controlled drawing made by the study, with no external resources.
  const label=svg.replace('<svg ','<svg width="1200" height="672" ')
  const u=URL.createObjectURL(new Blob([label],{type:'image/svg+xml;charset=utf-8'}))
  try{
    const image=new Image()
    image.src=u
    await image.decode()
    return image
  }finally{URL.revokeObjectURL(u)}
}
export async function card({title,subtitle,section,url,metrics,caution,image,filename,bg='#f2efe9'}){
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d')
  if(!ctx||!image.width||!image.height)throw Error('This view is unavailable.')
  const href=new URL(url)
  if(href.origin!==location.origin||!/^#decision=v1\.[a-z]+\.[.a-z0-9-]+$/.test(href.hash)){
    throw Error('The decision link is invalid.')
  }
  await Promise.allSettled([document.fonts.load('500 32px Instrument'),document.fonts.load('500 20px Plex')])
  function box(x,y,w,h,col){ctx.fillStyle=col;ctx.fillRect(x,y,w,h)}
  function type(size,mono=false,weight=500){
    ctx.font=weight+' '+size+'px '+(mono?'Plex,monospace':'Instrument,Arial,sans-serif')
    ctx.letterSpacing=(mono?size*.025:-(size>=65?.052:.021)*size)+'px'
    ctx.fontKerning='normal'
  }
  function line(text,x,y,size,max,col=plum,mono=false,align='left',weight=500){
    type(size,mono,weight)
    while(ctx.measureText(text).width>max&&size>18)type(--size,mono,weight)
    ctx.fillStyle=col;ctx.textAlign=align
    ctx.fillText(text,x,y,max)
  }
  function paragraph(text,x,y,max){
    type(27,false,400)
    let row=''
    for(const word of text.split(' ')){
      if(row&&ctx.measureText(row+' '+word).width>max){
        line(row,x,y,27,max,'#f6e4e4',false,'left',400)
        row='';y+=35
      }
      row+=(row?' ':'')+word
    }
    if(y>1413)throw Error('The caption is too long.')
    line(row,x,y,27,max,'#f6e4e4',false,'left',400)
  }
  box(0,0,width,height,chalk)
  line('assembl.',62,83,54,285)
  line(section,1136,75,24,745,fine,true,'right')
  box(64,113,1072,2,'#deced4')
  line(title,59,216,97,1080)
  line(subtitle,65,275,39,1072,fine,false,'left',400)
  box(0,321,width,imageHeight,bg)
  const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height
  const scale=Math.min(width/iw,imageHeight/ih)
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(image,(width-iw*scale)/2,321+(imageHeight-ih*scale)/2,iw*scale,ih*scale)
  metrics.forEach(([value,label],i)=>{
    const x=64+i*366
    line(value,x,1066,51,335)
    line(label,x,1112,29,335,fine,false,'left',400)
  })
  box(0,1158,width,height-1158,plum)
  line('Reopen this example',62,1245,47,726,chalk)
  paragraph(caution,65,1305,733)
  line('SCAN TO CHANGE THE SETTINGS  ↗',65,1444,21,734,'#e2c6cb',true)
  qr(ctx,href.href)
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  if(!blob)throw Error('No PNG encoder.')
  download(blob,'assembl-'+filename+'-decision.png')
}
