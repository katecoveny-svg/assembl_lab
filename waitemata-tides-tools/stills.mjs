// The page's own beach, drawn once more as still pictures: what a browser without 3D sees, the picture that goes with a shared link, and
// the one in the lab's catalogue. Run: node waitemata-tides-tools/stills.mjs [name …]   Needs Python with OpenCV and Pillow for the crops.
import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {open,ROOT} from './serve.mjs'
const DAY='2026-12-27T15:05+13:00',LATE='2026-12-31T19:40+13:00'
// a view: when, page width and height, dots per point, then what is cut from it: [left, top, width, height] or null, [saved width, file, quality] …
const LIST={
 wide:[DAY,1440,900,1.67,null,[2400,'waitemata-tides/media/still-wide.webp',84]],
 tall:[DAY,393,852,3,null,[1179,'waitemata-tides/media/still-tall.webp',84]],
 share:[LATE,1350,960,2,[150,180,2400,1260],[1200,'waitemata-tides/media/share.jpg',88]],
 card:[LATE,1620,1238,2,[180,150,2880,1800],[1200,'waitemata-tides/media/still-card.webp',84],[1440,'lab/ui/work/tides.webp',86],[1120,'lab/ui/small/tides.webp',84],...[480,1280,1920,2880].map(w=>[w,`catalogue/media/cheltenham-${w}.webp`,84]),[2880,'catalogue/media/cheltenham.webp',84]],
 upright:[LATE,640,900,2,[55,120,1170,1463],[1170,'catalogue/media/cheltenham-p1170.webp',84],[780,'catalogue/media/cheltenham-p780.webp',84]]
}
const names=process.argv.slice(2)
for(const [name,[at,width,height,dpr,crop,...outs]] of Object.entries(LIST)){
 if(names.length&&!names.includes(name))continue
 const {browser,page,errors}=await open({viewport:{width,height},dpr}),raw='/tmp/tides-'+name+'.png';page.setDefaultTimeout(900000)
 await page.goto('https://x.local/waitemata-tides/?webgl&clean&still&at='+encodeURIComponent(at));await page.waitForFunction(()=>window.tides,null,{timeout:300000})
 const url=await page.evaluate(async()=>{const b=tides.bay;b.ask.quality=4;b.resize();await new Promise(r=>setTimeout(r,2500));b.draw(8);b.draw(8);return b.renderer.domElement.toDataURL('image/png')})
 writeFileSync(raw,Buffer.from(url.split(',')[1],'base64'));if(errors.length)console.log(errors);await browser.close()
 for(const [to,file,q] of outs)execFileSync('python3',['-c',`
import sys
from PIL import Image
raw,crop,to,out,q=sys.argv[1:];im=Image.open(raw).convert('RGB')
if crop:
    x,y,w,h=map(int,crop.split(','));im=im.crop((x,y,x+w,y+h))
to=int(to);im=im.resize((to,round(im.height*to/im.width)),Image.LANCZOS) if to!=im.width else im
im.save(out,quality=int(q),**({'method':6} if out.endswith('webp') else {'optimize':True,'progressive':True}));print(out.split('/')[-1],im.size)`,raw,crop?crop.join():'',String(to),join(ROOT,file),String(q)],{stdio:'inherit'})
}
