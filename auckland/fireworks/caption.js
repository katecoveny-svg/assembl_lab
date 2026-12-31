// Composite the scene, captions and wordmark at the video resolution.
// Player controls stay out of the file.
// Same variable Instrument Sans face as the page and the Auckland spark lettering.
const face = 'Instrument, system-ui, sans-serif'
const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, {granularity:'grapheme'}) : null
const split = text => graphemes ? Array.from(graphemes.segment(text), it => it.segment) : Array.from(text)
const fade = (t, a, b, ease) => {
  const x = Math.min(1, Math.max(0, (t-a)/ease), Math.max(0, (b-t)/ease))
  return x*x*(3-2*x)
}
function lines(ctx, text, width) {
  if (!text) return []
  const size = s => ctx.measureText(s).width
  const words = text.trim().split(/\s+/u).flatMap(word => {
    if (size(word) <= width) return [word]
    const bits = []
    let s = ''
    for (const piece of split(word)) {
      if (s && size(s+piece)>width) { bits.push(s); s='' }
      s+=piece
    }
    if (s) bits.push(s)
    return bits
  })
  function fill(max) {
    const rows = []
    let line = ''
    for (const word of words) {
      const trial = line ? line+' '+word : word
      if (line && size(trial) > max) { rows.push(line); line=word }
      else line=trial
    }
    if (line) rows.push(line)
    return rows
  }
  let low = width*.48, high = width, best = fill(width)
  // Keep the minimum line count while avoiding a short, isolated last line.
  if (best.length > 1) for (let j=0;j<7;j++) {
    const mid = (low+high)/2, candidate=fill(mid)
    if (candidate.length>best.length) low=mid
    else { best=candidate; high=mid }
  }
  return best
}
const cached = new WeakMap()
function layout(ctx, w, h, card) {
  const old = cached.get(card)
  if (old && old.w===w && old.h===h) return old
  const long=split(card.text).length>54, maxWidth=w*(w>h?.76:.805)
  let px = Math.min(w*(long?.059:.068), h*(long?.058:.066))
  let rows,height
  for (let i=0;i<16;i++) {
    rows=[];height=0
    const block=(str,font,leading,color,spacing,gap)=>{
      if(!str)return
      ctx.font=font
      if('letterSpacing' in ctx)ctx.letterSpacing=spacing+'px'
      if (height)height+=gap
      for(const line of lines(ctx,str,maxWidth)) {
        rows.push({line,font,color,spacing,y:height+leading/2})
        height+=leading
      }
    }
    block(card.tag?.toUpperCase(),'500 '+(px*.425)+'px '+face,px*.69,'#ffe0ab',px*.056,0)
    block(card.text,'400 '+px+'px '+face,px*1.21,'#fffaf1',-px*.026,px*.43)
    block(card.sign,'500 '+px*.74+'px '+face,px*1.04,'#ffe1ad',-px*.012,px*.43)
    if(height<=.49*h)break
    px*=.91
  }
  const result={rows,height,w,h,maxWidth}
  cached.set(card,result)
  return result
}

export function paint(ctx,src,state,story,t,flat) {
  const {width:w,height:h}=ctx.canvas, unit=Math.min(w,h)
  ctx.save()
  try {
    ctx.resetTransform()
    ctx.globalAlpha=1
    ctx.globalCompositeOperation='source-over'
    ctx.drawImage(src,0,0,w,h)
    captions(ctx,story,t,flat,w,h,unit)
    // Match the page wordmark. Draw last so fades never dim it. Portrait
    // reserves the top 14% for social app controls and the left 6% for trim.
    const px=Math.round(.043*unit)
    const left=Math.round(.06*w), baseline=Math.round((h>w?.161:.089)*h)
    ctx.font='500 '+px+'px '+face
    if('letterSpacing' in ctx)ctx.letterSpacing=(-.055*px)+'px'
    ctx.direction='ltr';ctx.textAlign='left';ctx.textBaseline='alphabetic'
    ctx.fillStyle='#fff'
    ctx.shadowColor='rgba(3,9,26,.82)';ctx.shadowBlur=.005*unit
    ctx.shadowOffsetX=0;ctx.shadowOffsetY=.001*unit
    ctx.fillText('assembl.',left,baseline)
    const urlPx=Math.round(.025*unit)
    ctx.font='500 '+urlPx+'px '+face
    if('letterSpacing' in ctx)ctx.letterSpacing=(-.015*urlPx)+'px'
    ctx.fillText('assembl.co.nz',left,baseline+Math.round(.027*unit))
  } finally {ctx.restore()}
}

function captions(ctx,story,t,flat,w,h,unit) {
  const x=w/2
  ctx.save()
  try {
    const card=story.frames.find(c=>t>=c.start && t<c.end)
    const countdown=t>=.04 && t<5.04
    const greeting=flat && t>=11.3 && t<15.9 && story.letters
    const year=flat && t>=35.64 && t<40.6
    if (!card && !countdown && !greeting && !year)return
    ctx.textAlign='center';ctx.textBaseline='middle'
    if('letterSpacing' in ctx)ctx.letterSpacing='0px'
    if (card) {
      const {rows,height,maxWidth}=layout(ctx,w,h,card)
      const y=Math.max((h>w?.196:.14)*h+height/2,(w>h?.37:.289)*h)
      ctx.globalAlpha=fade(t,card.start,card.end,.42)
      const shade=ctx.createLinearGradient(0,0,0,y+height/2+.19*h)
      shade.addColorStop(0,'rgba(4,9,26,.18)')
      shade.addColorStop(.45,'rgba(3,8,22,.68)')
      shade.addColorStop(.76,'rgba(3,8,22,.54)')
      shade.addColorStop(1,'rgba(4,8,22,0)')
      ctx.fillStyle=shade;ctx.fillRect(0,0,w,y+height/2+.19*h)
      ctx.shadowColor='rgba(0,3,12,.92)';ctx.shadowBlur=.015*unit;ctx.shadowOffsetY=.002*unit
      for(const row of rows) {
        ctx.font=row.font;ctx.fillStyle=row.color
        if('letterSpacing' in ctx)ctx.letterSpacing=row.spacing+'px'
        ctx.direction=/^[^\p{L}]*[\u0590-\u08ff]/u.test(row.line)?'rtl':'ltr'
        ctx.fillText(row.line,x,y-height/2+row.y,maxWidth)
      }
      return
    }
    const digit=Math.ceil(5.04-t)
    const str=countdown?String(digit):year?'2027':story.letters
    const y=h*(countdown?(w>h?.29:.236):year?.178:.255)
    const px=countdown?Math.min(.25*w,.195*h):year?.202*unit:.104*unit
    ctx.font=px+'px '+face
    if('letterSpacing' in ctx)ctx.letterSpacing=(-.047*px)+'px'
    const opacity=countdown?fade(t,5.04-digit,6.04-digit,.13):year?fade(t,35.64,40.6,.68):fade(t,11.3,15.9,.55)
    ctx.globalAlpha=opacity
    const glow=ctx.createLinearGradient(0,y-px*.4,0,y+px*.5)
    glow.addColorStop(0,'#fffdf5')
    glow.addColorStop(.48,year?'#ffe5ad':'#fff6df')
    glow.addColorStop(1,year?'#f4ad51':'#ffddaa')
    ctx.fillStyle=glow;ctx.shadowBlur=.035*unit;ctx.shadowColor=year?'#f5973f':'#030416'
    ctx.fillText(str,x,y,w*.805)
  } finally {ctx.restore()}
}
