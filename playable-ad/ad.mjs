// ad.mjs  Writes the ad itself: one small page with a photo for each colour, a name, a line and a button. The preview, the download and the tests all use this.
// Google's rules for uploaded HTML5 ads (support.google.com/google-ads/answer/1722096, read 2 Jan 2027): a zip of at most 600 KB and 40 files, one HTML
// page with an ad.size tag, pictures inside the zip, and nothing fetched from anywhere else.
export const LIMIT = 600 * 1024
export const SIZES = { half: { w: 300, h: 600, name: 'Half page', foot: 192 }, box: { w: 300, h: 250, name: 'Box', foot: 92 }, phone: { w: 320, h: 480, name: 'Phone', foot: 138 }, page: { w: 0, h: 0, name: 'Whole screen', foot: 190 } }
/** how big each photo has to be for a size: twice over, for sharp screens */
export const photoSize = key => { const s = SIZES[key]; return s.w ? [s.w * 2, (s.h - s.foot) * 2] : [1080, 1350] }
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const hex = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#888888'
/** only web addresses may go behind the button */
export const address = s => { s = String(s ?? '').trim(); if (!s) return ''; try { const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'https://' + s); return /^https?:$/.test(u.protocol) && /\./.test(u.hostname) ? u.href : '' } catch { return '' } }
/** shades: [{ name, colour, src, y }]; y is how far down the photo to look, 0 to 100 */
export function ad ({ size = 'half', headline = '', button = '', link = '', shades = [] }) {
  const s = SIZES[size], full = !s.w, small = size === 'box', url = address(link), dot = small ? (shades.length > 4 ? 20 : 26) : full ? 44 : 32, list = shades.map(x => [String(x.name ?? '').slice(0, 30)])
  return `<!DOCTYPE html>
<html lang="en-NZ">
<head>
<meta charset="utf-8">
${full ? '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' : `<meta name="ad.size" content="width=${s.w},height=${s.h}">`}
<title>${esc(headline) || 'Ad'}</title>
<script>var clickTag = ${JSON.stringify(url).replace(/</g, '\\u003c')};</script>
<style>
*{box-sizing:border-box;margin:0;-webkit-tap-highlight-color:transparent}
html,body{height:100%;overflow:hidden}
body{position:relative;${full ? 'width:100%;height:100vh;height:100dvh' : `width:${s.w}px;height:${s.h}px`};background:#f9f6f2;color:#33212f;font:400 ${small ? 13 : 15}px/1.3 "Helvetica Neue",Arial,sans-serif;-webkit-user-select:none;user-select:none}
#p{position:absolute;left:0;right:0;top:0;bottom:${s.foot}px;overflow:hidden;background:#d8ccc8;cursor:pointer;touch-action:pan-y}
#p img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
#f{position:absolute;left:0;right:0;bottom:0;height:${s.foot}px;padding:${small ? '9px 14px' : full ? '20px 22px 26px' : size === 'half' ? '20px 20px 20px' : '14px 18px'};display:${small ? 'grid' : 'flex'};${small ? 'grid-template-columns:1fr auto;align-content:center;gap:7px 10px;align-items:center' : 'flex-direction:column;justify-content:space-between'}}
h1{font-size:${small ? 17 : full ? 34 : size === 'half' ? 27 : 24}px;font-weight:400;line-height:1.05;letter-spacing:-.04em;${small ? 'grid-column:1/3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' : ''}}
#r{display:flex;align-items:center;gap:${small ? (shades.length > 4 ? 6 : 8) : 9}px;min-width:0}
#r button{flex:none;width:${dot}px;height:${dot}px;padding:0;border:0;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px rgba(33,18,31,.22);cursor:pointer;transition:box-shadow .2s}
#r button[aria-pressed=true]{box-shadow:inset 0 0 0 2px #f9f6f2,0 0 0 2px #21121f}
#n{margin-left:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${small || shades.length > (full ? 5 : 4) ? 'display:none' : ''}}
#g{border:0;border-radius:30px;padding:${small ? '0 14px' : '0 20px'};height:${small ? 30 : full ? 52 : 40}px;background:#21121f;color:#fff;font:500 ${small ? 13 : 15}px "Helvetica Neue",Arial,sans-serif;cursor:pointer;${small ? 'max-width:132px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' : 'align-self:flex-start'}}
button:focus-visible{outline:2px solid #21121f;outline-offset:3px}
</style>
</head>
<body>
<div id="p">${shades.map((x, i) => `<img src="${esc(x.src)}" alt="${esc(x.name)}" style="object-position:50% ${Math.round(Math.min(100, Math.max(0, x.y ?? 50)))}%;z-index:${i ? 0 : 1}">`).join('')}</div>
<div id="f"><h1>${esc(headline)}</h1><div id="r" role="group" aria-label="Choose a colour">${shades.map((x, i) => `<button type="button" aria-label="${esc(x.name)}" aria-pressed="${i === 0}" style="--c:${hex(x.colour)}"></button>`).join('')}<span id="n">${esc(shades[0]?.name)}</span></div>${button ? `<button type="button" id="g">${esc(button)}</button>` : ''}</div>
<script>
(function(){
var names=${JSON.stringify(list.map(x => x[0])).replace(/</g, '\\u003c')},box=document.getElementById('p'),pics=box.children,dots=document.getElementById('r').querySelectorAll('button'),label=document.getElementById('n'),at=0,z=2,held=null,touched=false,calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function mark(i){for(var k=0;k<dots.length;k++)dots[k].setAttribute('aria-pressed',String(k===i));label.textContent=names[i]}
function over(el,shape,ms){el.style.transition=ms?'clip-path '+ms+'ms cubic-bezier(.5,0,.2,1)':'none';el.style.clipPath=shape}
function show(i,x,y){if(i===at||!pics[i])return;var el=pics[i],w=box.clientWidth,h=box.clientHeight,r=Math.ceil(Math.sqrt(w*w+h*h));at=i;mark(i);el.style.zIndex=++z;if(calm)return over(el,'none',0);over(el,'circle(0px at '+x+'px '+y+'px)',0);el.getBoundingClientRect();over(el,'circle('+r+'px at '+x+'px '+y+'px)',750)}
for(var k=0;k<dots.length;k++)(function(i){dots[i].onclick=function(){touched=true;var b=dots[i].getBoundingClientRect();show(i,b.left+b.width/2,box.clientHeight)}})(k);
/* drag across the picture to wipe to the next colour and back */
box.addEventListener('pointerdown',function(e){touched=true;held={x:e.clientX,far:0,next:(at+1)%pics.length,was:at};try{box.setPointerCapture(e.pointerId)}catch(_){}});
box.addEventListener('pointermove',function(e){if(!held||pics.length<2)return;var d=e.clientX-held.x;held.far=Math.max(held.far,Math.abs(d));if(held.far<6)return;var b=box.getBoundingClientRect(),el=pics[held.next],x=Math.max(0,Math.min(b.width,e.clientX-b.left));if(!held.on){held.on=1;held.left=d>0;el.style.zIndex=++z}held.f=held.left?x/b.width:1-x/b.width;over(el,held.left?'inset(0 '+(b.width-x)+'px 0 0)':'inset(0 0 0 '+x+'px)',0)});
function drop(e){var h=held;held=null;if(!h)return;if(h.on){var el=pics[h.next],yes=h.f>.5;over(el,yes?'inset(0 0 0 0)':h.left?'inset(0 100% 0 0)':'inset(0 0 0 100%)',320);at=yes?h.next:h.was;mark(at);return}if(e.type==='pointerup'){var b=box.getBoundingClientRect();show((at+1)%pics.length,e.clientX-b.left,e.clientY-b.top)}}
box.addEventListener('pointerup',drop);box.addEventListener('pointercancel',drop);
var go=document.getElementById('g');if(go)go.onclick=function(){if(clickTag)window.open(clickTag,'_blank')};
/* three changes by itself, then it waits to be touched */
if(!calm&&pics.length>1){var n=0,t=setInterval(function(){if(touched||++n>3)return clearInterval(t);show((at+1)%pics.length,box.clientWidth*(.3+.2*n),box.clientHeight*.5)},2400)}
})();
</script>
</body>
</html>
`
}

// ---- a zip with nothing squeezed: the photos already are
const TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; t[n] = c >>> 0 } return t })()
export const crc = b => { let c = ~0; for (const x of b) c = TABLE[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0 }
/** files: [[name, Uint8Array]] */
export function zip (files) {
  const parts = [], list = []; let at = 0
  for (const [name, data] of files) {
    if (!/^[\w.-]+$/.test(name)) throw new Error('Name: ' + name)
    const n = new TextEncoder().encode(name), sum = crc(data), head = (sig, more) => { const b = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let o = 0; const u16 = v => { b.setUint16(o, v, true); o += 2 }, u32 = v => { b.setUint32(o, v, true); o += 4 }; u32(sig); if (more) u16(20); u16(20); u16(0); u16(0); u16(0); u16(0x5A22); u32(sum); u32(data.length); u32(data.length); u16(n.length); u16(0); if (more) { u16(0); u16(0); u16(0); u32(0); u32(at) } return new Uint8Array(b.buffer) }
    list.push(head(0x02014b50, true), n); const h = head(0x04034b50); parts.push(h, n, data); at += h.length + n.length + data.length
  }
  const size = list.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true)
  const all = [...parts, ...list, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of all) { out.set(x, o); o += x.length } return out
}
