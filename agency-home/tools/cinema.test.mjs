// Exercise the built HTML with the runner's Chrome. Only local assets are used.
// No visits to customer sites, no external frames or mail client launches.
import {resolveDestinations} from './destinations.mjs'
import {createServer} from 'node:http'
import {readFile, mkdtemp, rm} from 'node:fs/promises'
import {resolve, extname, sep} from 'node:path'
import {tmpdir} from 'node:os'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import assert from 'node:assert/strict'
const root=resolve(process.argv[2])
// Confirm the delivered agency assets are the actual viewpoints from
// the released 3D walk, even if an unrelated poster has identical dimensions.
for (const [shape,source] of [['wide','walk-open'],['tall','walk-phone'],['falls','walk-falls'],['water','walk-water'],['meadow','walk-meadow']]) {
 const copy=await readFile(resolve(root,'showcase/stills/bloom-'+shape+'.webp'))
 const walk=await readFile(new URL('../../bloom/'+source+'.webp',import.meta.url))
 assert.ok(copy.equals(walk),'Garden Bloom '+shape+' capture differs from the 3D walk')
}
const types={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.jpg':'image/jpeg','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2','.mp4':'video/mp4','.png':'image/png'}
const browser=process.env.CHROME_BIN||'google-chrome'
// Exercise the actual root through its low-power route. Keep the preceding
// film entry as a local-only rollback fixture to retain its regression tests.
const journey=async()=>{
 const put=s=>document.querySelector('output').textContent=s
 const check=(ok,msg)=>{if(!ok)throw Error(msg)}
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const records=[]
 try{
  for(const [width,height] of [[320,658],[360,800],[390,844],[430,932],[734,861],[768,1024],[844,390],[1024,768],[1366,768],[1440,900],[1920,1080]]){
   const frame=document.createElement('iframe')
   frame.width=width;frame.height=height;frame.style.border=0
   const loaded=new Promise(resolve=>frame.onload=resolve)
   // Verify both the new root and the original showcase at every viewport.
   frame.src='/'
   document.body.append(frame)
   await loaded
   const home=frame.contentDocument
   await home.fonts.ready
   check(home.documentElement.scrollWidth<=width+1,width+' sales journey overflow')
   check(home.querySelectorAll('section[data-view]').length===4,'four tool stops')
   check(!/Butterfly House|Palm Springs/i.test(home.body.innerText),'unexpected house title')
   for(const link of home.querySelectorAll('section .actions a')){
    check(link.offsetHeight>=44&&link.hostname==='lab.assembl.co.nz','tool link '+link.href)
   }
   const boat=new URL(home.querySelector('#aboard').href)
   check(boat.pathname==='/architecture/yacht/' && boat.searchParams.get('view')==='exterior' && !boat.searchParams.has('tour'),'configure from the exterior')
   check(!/\bYacht studio\b/i.test(home.body.textContent),'marine naming')
   const finishes=home.querySelector('#inside a[href="https://lab.assembl.co.nz/showrooms/coastal-house/specification/"]')
   check(finishes?.offsetHeight>=44 && finishes.offsetWidth>=44,'showroom finishes link '+width)
   check(home.querySelector('#inside #fabric[data-fabric="0"] span')?.textContent==='Linen','showroom fabric default')
   home.querySelector('#examples').click()
   check(home.querySelector('#buyer').open,'root work dialog')
   check(home.querySelectorAll('#buyer a.scene img').length===4,'four direct visual links')
   check(!/\b(?:Ridge House|(?:Marine|Yacht|Product) configurators?)\b/i.test(home.body.textContent),'plain names in homepage and Work')
   home.querySelector('#buyer .close').click()
   const inbox='assemblnz@outlook.com',mail='mailto:'+inbox
   for(const selector of ['#direct-contact a','footer a[href^="mailto:"]','#mail-link']){
    check(home.querySelector(selector)?.getAttribute('href')===mail,'root recipient '+selector)
   }
   check(home.querySelector('footer a[href^="mailto:"]').textContent.trim()===inbox,'root visible inbox')
   home.querySelector('#ask-text').value='Pricing in Tāmaki Makaurau'
   home.querySelector('#ask').requestSubmit()
   check(home.querySelector('#draft').open&&home.querySelector('#copy-body').value.includes('Tāmaki Makaurau'),'root enquiry preview')
   const verifyMail=()=>{
    const target=new URL(home.querySelector('#mail-link').href)
    check(target.protocol==='mailto:'&&target.pathname===inbox,'root enquiry recipient')
    check(target.searchParams.get('subject')==='Project enquiry · assembl','root enquiry subject')
    check(target.searchParams.get('body')===home.querySelector('#copy-body').value,'root enquiry body')
    check([...target.searchParams.keys()].join(',')==='subject,body','root enquiry fields')
   }
   verifyMail()
   home.querySelector('#copy-body').value+=' &bcc=test@example.invalid #2'
   home.querySelector('#copy-body').dispatchEvent(new frame.contentWindow.Event('input'))
   verifyMail()
   const legacy=new Promise(resolve=>frame.onload=resolve)
   frame.src=width===390?'/showcase/index.html#what':'/showcase/index.html'
   await legacy
   const win=frame.contentWindow,d=frame.contentDocument,q=s=>d.querySelector(s)
   const test=(ok,msg)=>check(ok,width+' '+msg)
   await d.fonts.ready
   const cover=q('#architecture-opening img')
   await cover.decode()
   const shape=width/height
   const variant=shape<=29/30?'tall':'wide'
   test(cover.currentSrc.endsWith('/showcase/stills/pavilion-day-'+variant+'.webp'),'opening image')
   test(cover.complete&&cover.naturalWidth>=(variant==='tall'?1080:2160),'missing full opening image')
   test(q('.hero h1').textContent.trim()==='assembl what’s possible.','brand missing')
   test(q('.discipline').textContent.includes('marketing & advertising agency') && q('.hero .sub').textContent.includes('AI agents'),'agency positioning')
   q('#services').click()
   test(q('#buyer').open && q('#buyer [data-service="AI agents"]'),'agency services')
   q('#buyer .close').click()
   test(!q('video,.chapter-glance'),'film or enlarged thumbnail on the root')
   test(q('#scene').options.length>=9,'scene selector')
   test(q('#walk-panel').hidden,'no-GL control shown')
   test(!q('#room-frame').hasAttribute('src'),'unsupported renderer started')
   const rect=s=>q(s).getBoundingClientRect()
   const fits=()=>test(d.documentElement.scrollWidth<=width+1,'horizontal overflow')
   const studio=q('[data-primary][data-studio]')
   test(studio.pathname==='/showrooms/coastal-house/specification/','Studio route')
   test(['lab.assembl.co.nz','flagship-lab-dec14.assembl-lab.pages.dev'].includes(studio.hostname),'Studio origin')
   await wait(150)
   fits()
   for(const selector of ['.brand','#scene','.nav-cta','[data-primary]']){
    const r=rect(selector),hit=d.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
    test(r.height>10&&hit?.closest(selector),'unusable '+selector)
   }
   const gardens={bloom:'/bloom/',nativegarden:'/landscape/?stage=garden',gardenpaint:'/nz-planting-studio/paint-studio.html?studio=landscape'}
   test(q('[data-destination=bloom]').href===studio.origin+'/bloom/','garden landing')
   if(rect('#examples').height>0){
    q('#examples').click()
    test(q('#buyer').open,'work dialog')
    test(q('#buyer [data-destination=bloom] img')?.getAttribute('src')==='/showcase/stills/bloom-wide.webp?v=walk13','Work garden capture')
    test(q('#buyer').scrollWidth<=q('#buyer').clientWidth+1,'work overflow')
    test(!q('#buyer').innerText.includes('Matariki'),'unreviewed work')
    for(const [key,url] of Object.entries(gardens)){
     const link=q('#buyer [data-destination='+key+']')
     test(link?.href===studio.origin+url && link.offsetHeight>=44,'work garden '+key)
    }
    q('#buyer .close').click()
   }
   const menu=q('#scene')
   // Check what customers actually see when the full WebGL journey is
   // unavailable. The scene identifier alone does not verify the displayed frame.
   const cut=width/height<.85?'tall':'wide'
   for(const [key,asset,destination] of [
    ['daylight','swell-'+cut+'.jpg','yacht'],
    ['garden','bloom-'+cut+'.webp?v=walk13','bloom'],
    ['arch','coast-day-'+cut+'.webp','studio'],
    ['inside','inside-'+cut+'.webp?v=agency6','studio'],
    ['detail','gulf.webp','ocean']
   ]){
    menu.value=key;menu.dispatchEvent(new win.Event('change'))
    const imageSelector=key==='arch'?'#coast-study img.on':'#stills img.on'
    const loaded=()=>q(imageSelector)?.currentSrc.endsWith('/showcase/stills/'+asset)&&q(imageSelector).naturalWidth>0
    for(let i=0;i<120&&!loaded();i++)await wait(20)
    test(win.scrollY>0,'chapter movement')
    const frameImage=q(imageSelector)
    test(loaded(),'missing frame for '+key+' '+frameImage?.currentSrc)
    // Native phone and desktop captures from the Garden Bloom 3D walk.
    const framed=key==='garden' ? (cut==='tall'
      ? frameImage.naturalWidth===630 && frameImage.naturalHeight===1260
      : frameImage.naturalWidth===1440 && frameImage.naturalHeight===810)
      : key==='arch' ? (cut==='tall'
        ? frameImage.naturalWidth===941 && frameImage.naturalHeight===1672
        : frameImage.naturalWidth===1672 && frameImage.naturalHeight===941)
      : key==='inside' && cut==='tall' ? frameImage.naturalWidth>=780 && frameImage.naturalHeight>=1600
      : frameImage.naturalWidth>=900
    test(framed,'wrong frame for '+key+' '+frameImage.currentSrc)
    if(key==='arch'){
      const layer=q('#coast-study')
      test(layer.offsetHeight>0&&frameImage.offsetWidth>0&&d.querySelectorAll(imageSelector).length===1,'architecture not visible')
      test(!win.performance.getEntriesByType('resource').some(e=>e.name.includes('/showcase/stills/coast-dusk-')),'premature dusk download')
      if(width===390||width===1440){
        const light=q('#coast-light'),eye=q('#unframe'),top=win.scrollY
        eye.click()
        test(!q('#panels').offsetHeight && eye.getAttribute('aria-pressed')==='true','architecture scene mode')
        for(const tone of ['dusk','day']){
          const r=light.getBoundingClientRect()
          test(r.height>=44&&r.width>=44&&r.left>=0&&r.right<=width&&d.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('#coast-light')===light,'architecture light target')
          light.click()
          const atTone=()=>q(imageSelector)?.currentSrc.endsWith('/showcase/stills/coast-'+tone+'-'+cut+'.webp')&&q(imageSelector).naturalWidth>0
          for(let i=0;i<120&&!atTone();i++)await wait(20)
          test(atTone()&&d.querySelectorAll(imageSelector).length===1,'architecture light '+tone)
        }
        win.dispatchEvent(new win.KeyboardEvent('keydown',{key:'Escape'}))
        test(q('#panels').offsetHeight&&top===win.scrollY&&loaded()&&eye.getAttribute('aria-pressed')==='false','restore architecture')
      }
    }
    if(key==='garden'){
      const eye=q('#unframe'),top=win.scrollY
      test(eye.offsetHeight>=44,'scene view button missing')
      eye.click()
      test(!q('#panels').offsetHeight && eye.getAttribute('aria-pressed')==='true','scene mode')
      const stops=q('#garden-views')
      test(stops.children.length===4,'missing garden stops')
      for(const button of stops.children){
        const r=button.getBoundingClientRect()
        test(r.height>=44 && r.width>=44 && r.x>=0 && r.right<=width && d.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===button,'garden viewpoint target')
      }
      if(width===390||width===1440){
        for(const stop of ['falls','water','meadow']){
          const button=stops.querySelector('[data-stop="'+stop+'"]')
          button.click()
          const atStop=()=>q('#stills img.on')?.currentSrc.endsWith('/bloom-'+stop+'.webp')
          for(let i=0;i<120&&!atStop();i++)await wait(20)
          test(atStop() && button.getAttribute('aria-pressed')==='true','missing viewpoint '+stop)
        }
      }
      win.dispatchEvent(new win.KeyboardEvent('keydown',{key:'Escape'}))
      for(let i=0;i<120&&!loaded();i++)await wait(20)
      test(!stops.offsetHeight && loaded(),'garden overview not restored')
      test(q('#panels').offsetHeight && top===win.scrollY && eye.getAttribute('aria-pressed')==='false','restore scene')
    }
    const link=key==='arch'?q('[data-beat="arch"] a[data-pavilion]'):q('[data-beat="'+key+'"] a[data-destination="'+destination+'"]')
    if(key==='arch')test(link.href.startsWith('https://lab.assembl.co.nz/showrooms/coastal-pavilion/'),'matching pavilion')
    const r=link.getBoundingClientRect()
    test(r.height>=44&&r.bottom<=height+1&&d.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('a')===link,'action '+key)
    fits()
   }
   test([...menu.options].map(o=>o.value).slice(-3).join(',')==='summer,sky,ask','summer and finale chapters')
   menu.value='ask';menu.dispatchEvent(new win.Event('change'))
   await wait(90)
   test(q('#finale-panel').offsetHeight>0&&q('#ask').inert,'finale visible without the form')
   q('.nav-cta').click()
   await wait(100)
   test(win.location.hash==='#ask','enquiry navigation')
   q('#ask .chip-btn:nth-child(2)').click()
   q('#ask-text').value='Test only · Tāmaki Makaurau & 3D'
   q('#ask').requestSubmit()
   const body=q('#copy-body').value
   test(new URL(q('#mail-link').href).pathname==='assemblnz@outlook.com','legacy enquiry recipient')
   test(q('#draft').open&&body.includes('an architectural walkthrough'),'project intent')
   test(body.includes('Tāmaki Makaurau & 3D'),'NZ email accents')
   test(new URL(q('#mail-link').href).searchParams.get('body')===body,'draft encoding')
   fits()
   const galleryLoaded=new Promise(resolve=>frame.onload=resolve)
   frame.src='/folio-fixture'
   await galleryLoaded
   const lab=frame.contentDocument
   // The curated Lab uses a short selection and links to the full catalogue.
   // Exercise the real destinations, including the precise Ridge camera.
   const labLink=(parent,url)=>{
    const link=lab.querySelector(parent+' a[href="'+url+'"]')
    test(link && link.offsetHeight>=44 && link.offsetWidth>=44,'Lab target '+url)
    return link
   }
   test(lab.documentElement.scrollWidth<=width+1,'Lab overflow')
   labLink('#services','/catalogue/')
   labLink('#services','https://www.assembl.co.nz/#ask')
   test(!/\b(?:Ridge House|(?:Marine|Yacht) configurator)\b/i.test(lab.querySelector('main').textContent),'plain Lab names')
   labLink('#yacht','/architecture/yacht/?hero=1')
   const cameras=lab.querySelectorAll('#yacht a[data-camera]')
   test(cameras.length===4,'yacht viewpoints')
   for(const [i,name] of ['Exterior','Helm','Saloon','Upper table'].entries()){
    const camera=cameras[i],url=new URL(camera.href)
    test(camera.dataset.camera===name && url.pathname==='/architecture/yacht/' && url.searchParams.get('view')===name.toLowerCase(),'yacht view '+name)
    test(url.searchParams.get('time')==='sunset' && (!i||url.searchParams.get('palette')==='bay-linen'),'yacht finish '+name)
   }
   for(const [url,image] of [['/showrooms/ridge/?view=1&open=1&dusk=0','/lab/ui/studios/ridge-living.webp'],['/nz-planting-studio/waitomo-glowworm-caves','/catalogue/media/waitomo-1280.webp']]){
    const feature=labLink('#studios',url)
    test(feature.querySelector('strong')?.offsetHeight>0 && feature.querySelector('img')?.getAttribute('src')===image,'featured studio '+url)
   }
   test(lab.querySelectorAll('#preview-bloom').length===1 && !lab.querySelector('.highlights [data-preview=bloom]'),'one garden')
   test(lab.querySelector('#preview-bloom img')?.getAttribute('src')==='/bloom/walk-meadow.webp','garden alternate view')
   labLink('#meadow','/bloom/')
   const open=lab.querySelector('#meadow .garden-open')
   test(open.offsetHeight>=44 && open.offsetWidth>=44,'garden walk target')
   open.click()
   const dialog=lab.querySelector('.garden-live')
   const stops=dialog.querySelector('.garden-stops')
   for(let n=0;n<80&&stops.hidden;n++)await wait(25)
   test(dialog.open && !dialog.querySelector('canvas') && stops.offsetHeight>=44,'no-GL garden controls')
   for(const stop of ['falls','water','meadow']){
    const control=stops.querySelector('[data-stop="'+stop+'"]')
    control.click()
    test(control.getAttribute('aria-pressed')==='true' && dialog.querySelector('img')?.getAttribute('src')==='/bloom/walk-'+stop+'.webp','garden camera '+stop)
   }
   dialog.querySelector('.garden-close').click()
   test(!dialog.open,'close garden')
   for(const stop of ['100','0']){
    const control=lab.querySelector('#auckland [data-stop="'+stop+'"]')
    control.click()
    test(control.getAttribute('aria-pressed')==='true' && lab.querySelector('#auckland input[type=range]').value===stop,'survey stop '+stop)
   }
   test(lab.documentElement.scrollWidth<=width+1,'Lab interaction overflow')
   if([320,390,844,1440].includes(width)){
    const bloomReady=new Promise(resolve=>frame.onload=resolve)
    frame.src='/bloom/index.html#b1.bp.0.1.'
    await bloomReady
    // WebGL is disabled for this journey. A saved garden should still be
    // editable, keep its original light and support undo and redo.
    const editor=frame.contentDocument
    const readyToPaint=()=>!editor.body.classList.contains('loading')&&editor.querySelector('#brushes button')
    for(let attempt=0;attempt<200&&!readyToPaint();attempt++)await wait(25)
    test(readyToPaint()&&editor.querySelector('#study').hidden,'paint did not start without WebGL')
    test(editor.querySelector('#time span').textContent==='Sunset','old link lighting')
    test(frame.contentWindow.location.hash==='#b1.bp.0.1.','old link changed on open')
    const garden=editor.querySelector('#garden')
    garden.focus()
    garden.dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown',{key:' ',bubbles:true}))
    const planted=frame.contentWindow.location.hash
    test(planted!=='#b1.bp.0.1.'&&planted.startsWith('#b1.'),'keyboard planting')
    for(let attempt=0;attempt<100&&editor.querySelector('#undo').disabled;attempt++)await wait(20)
    editor.querySelector('#undo').click()
    test(frame.contentWindow.location.hash==='#b1.bp.0.1.','undo planting')
    editor.querySelector('#redo').click()
    test(frame.contentWindow.location.hash===planted,'redo planting')
    // Exercise the original three lighting previews independently by
    // withholding one essential texture on a second local fixture path.
    const fallbackReady=new Promise(resolve=>frame.onload=resolve)
    frame.src='/bloom-offline/index.html#b1.bp.0.1.'
    await fallbackReady
    const bloom=frame.contentDocument
    const lighting=bloom.querySelectorAll('.hours button')
    for(const i of [1,2,0]){
     const src='/bloom-offline/meadow'+(width/height<=.8?'-phone':'')+i+'.webp'
     const ready=()=>!bloom.querySelector('#study').hidden&&bloom.querySelector('img.plate')?.naturalWidth>0&&bloom.querySelector('img.plate').currentSrc.endsWith(src)&&lighting[i]?.getAttribute('aria-pressed')==='true'
     if(i!==1)lighting[i].click()
     for(let attempt=0;attempt<160&&!ready();attempt++)await wait(25)
     test(ready()&&!bloom.querySelector('#study').hidden,'preview missing '+src+' '+bloom.querySelector('img.plate')?.currentSrc+' '+bloom.body.innerText.slice(0,150))
     test(frame.contentWindow.location.hash==='#b1.bp.0.1.','changed painted link')
     test(bloom.documentElement.scrollWidth<=width+1,'garden overflow')
     for(const button of [...lighting,bloom.querySelector('#retry'),bloom.querySelector('.return a')]){
      const b=button.getBoundingClientRect()
      test(b.height>=44&&bloom.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===button,'garden button blocked')
     }
    }
   }
   records.push(width+'x'+height)
   frame.remove()
  }
  put('PASSED '+records.join(', '))
 }catch(e){put('FAILED '+e.message+' '+e.stack.slice(0,140))}
}
const sample=async()=>{
 const put=s=>document.querySelector('output').textContent=s
 const sleep=ms=>new Promise(r=>setTimeout(r,ms))
 const check=(ok,msg)=>{if(!ok)throw Error(msg)}
 try{
  if(location.search==='?motion'){
   const frame=document.createElement('iframe')
   frame.width=734;frame.height=861
   const loaded=new Promise(r=>frame.onload=r)
   frame.src='/cinema-fixture'
   document.body.append(frame)
   await loaded
   const d=frame.contentDocument,q=id=>d.getElementById(id)
   const film=q('walkthrough')
   check(film.muted&&film.playsInline,'phone playback attributes')
   check(!film.paused||film.autoplay,'automatic playback')
   await sleep(550)
   check(film.readyState>=2,'media not decoded: '+film.readyState)
   q('walk-play').click()
   check(film.paused,'failed to pause')
   q('walk-play').click()
   check(!film.paused,'failed to resume')
   q('trace').click()
   check(film.paused&&!q('paper').hidden,'drawing did not freeze current frame')
   q('trace').click()
   check(!film.paused,'did not return from linework')
   q('walk-focus').click()
   check(d.documentElement.classList.contains('walk-focus'),'focus')
   q('walk-focus').click()
   q('walk-time').value=600
   q('walk-time').dispatchEvent(new Event('input'))
   check(d.querySelector('[data-studio]').hash.startsWith('#spec='),'pose lost')
   check(q('walk-time').getAttribute('aria-valuetext').includes('Kitchen'),'wrong position')
   put('PASSED + motion, user playback, linework, focus and camera links')
   return
  }
  const sizes=[[320,658],[390,844],[430,932],[734,861],[844,390],[1024,768],[1440,900]]
  const records=[]
  for(const [width,height] of sizes){
   const frame=document.createElement('iframe')
   frame.width=width;frame.height=height;frame.style.border=0
   const loaded=new Promise(r=>frame.onload=r)
   frame.src='/cinema-fixture'
   document.body.append(frame)
   await loaded
   const d=frame.contentDocument,q=id=>d.getElementById(id)
   await d.fonts.ready;await sleep(90)
   const report=m=>width+' '+m
   const fits=()=>check(d.documentElement.scrollWidth<=width+1,report('horizontal overflow '+d.documentElement.scrollWidth))
   fits()
   check(q('walk-panel').hidden===false,report('missing walkthrough'))
   check(q('choices').hidden===false,report('finish sample did not initialise'))
   const rect=s=>d.querySelector(s).getBoundingClientRect()
   check(rect('.opening').height<=height+1,report('hero height'))
   check(rect('.brand').right<=rect('#head nav').left,report('logo overlap'))
   check(rect('#title').bottom<rect('.actions').top,report('title overlap'))
   check(rect('.actions').bottom<=rect('.desk').top,report('desk overlap'))
   check(rect('#walk-focus').right<=rect('#trace').left+1,report('controls overlap'))
   check(rect('#head .solid').right<=width,report('project action'))
   check(rect('.intro').top>=rect('#head').bottom-2,report('header overlap'))
   for(const selector of ['#examples','[data-studio]','#head .solid','#walk-play','#walk-focus','#trace']){
    const r=rect(selector)
    const hit=d.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
    check(hit&&hit.closest(selector),report('control covered '+selector))
   }
   q('trace').click()
   check(!q('paper').hidden,report('linework missing'))
   check(q('trace').getAttribute('aria-pressed')==='true',report('linework state'))
   q('trace').click()
   q('swatches').firstElementChild.click()
   check(q('estimate').textContent.includes('7,900'),report('oak allowance'))
   q('swatches').lastElementChild.click()
   check(q('estimate').textContent.includes('9,700'),report('ebonised allowance'))
   check(q('compare').hash.startsWith('#spec='),report('studio token'))
   check(q('instructions').value.includes('Ebonised oak')&&q('instructions').value.includes('9,700'),report('prompt'))
   q('prompt').open=true
   fits()
   q('examples').click()
   check(q('buyer').open,report('examples dialog'))
   q('buyer').querySelector('.close').click()
   for(const link of q('tabs').children){
    const changed=new Promise(resolve=>frame.contentWindow.addEventListener('hashchange',resolve,{once:true}))
    link.click();await changed
    const chapter=q(link.hash.slice(1))
    check(!chapter.hidden,report('hidden '+link.hash))
    check(chapter.querySelector('.full').href===chapter.querySelector('a.solid').href,report('link mismatch'))
    fits()
   }
   d.querySelector('.chapter:not([hidden]) .embed').click()
   check(q('viewer').childElementCount===1,report('missing demo'))
   check(q('outside').href===q('viewer').firstElementChild.src,report('full-screen URL'))
   q('demo').close();await Promise.resolve()
   check(q('viewer').childElementCount===0,report('stale frame'))
   q('head').querySelector('a[href="#ask"]').click()
   await sleep(60)
   check(frame.contentWindow.location.hash==='#ask',report('enquiry navigation'))
   q('ask').querySelector('.chip-btn').click()
   q('ask-text').value='Test only · Tāmaki Makaurau & 3D'
   q('ask').requestSubmit()
   check(q('draft').open&&q('copy-body').value.includes('interactive 3D showroom'),report('project type'))
   check(new URL(q('mail-link').href).searchParams.get('body')===q('copy-body').value,report('email encoding'))
   check(q('copy-body').value.includes('Tāmaki Makaurau & 3D'),report('body text'))
   records.push(width+'x'+height+' hero '+Math.round(rect('.opening').height))
   frame.remove()
  }
  put('PASSED '+records.join(', '))
 }catch(error){put('FAILED '+error.message+' '+error.stack.slice(0,180))}
}
// Chrome's virtual clock can expire while the image decoder still runs.
// Hold this local test page's load event until all real frame checks finish.
let releasePage
const checked=new Promise(done=>{releasePage=done})
const server=createServer(async(req,res)=>{
 if(req.url==='/wait-for-checks'){await checked;res.writeHead(204);return res.end()}
 if(req.url==='/checks-done'){releasePage();res.writeHead(204);return res.end()}
 try{
  const url=new URL(req.url,'http://127.0.0.1').pathname
  if(url==='/bloom-offline/clearing.webp'){res.writeHead(404);return res.end()}
  const path=url.replace(/^\/bloom-offline\//,'/bloom/')
  if(/^\/bloom\/[a-z0-9.-]+$/.test(path)||['/shared/design/frame-study.mjs','/lab/v3/r187/three.mjs','/lab/v3/instrument.woff'].includes(path)){
   const data=await readFile(new URL('../..'+path,import.meta.url))
   res.writeHead(200,{'Content-Type':types[extname(path)],'Content-Security-Policy':"default-src 'self'; object-src 'none'; form-action 'none'; style-src 'self' 'unsafe-inline'"})
   return res.end(data)
  }
  // Use the generated Lab and its actual controls without starting remote scenes.
  if(['/folio-fixture','/lab/ui/home.js','/lab/ui/home.css','/lab/ui/assembl-lab.css','/lab/ui/library.css'].includes(path)){
   const file=path==='/folio-fixture'?'index.html':path.slice(1)
   const data=await readFile(new URL('../../'+file,import.meta.url))
   res.writeHead(200,{'Content-Type':types[extname(file)],'Content-Security-Policy':"default-src 'self'; img-src 'none'; frame-src 'none'; connect-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'"})
   return res.end(data)
  }
  if(path==='/cinema-fixture'){
   // Never publish a duplicate root. Resolve the rollback HTML only inside this test server.
   const source=await readFile(new URL('../cinema/index.html',import.meta.url),'utf8')
   res.setHeader('Content-Type','text/html; charset=utf-8')
   res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-src 'none'; form-action 'none'")
   return res.end(resolveDestinations(source))
  }
  if(path==='/journey-test'){
   res.setHeader('Content-Type','text/html; charset=utf-8')
   return res.end('<!doctype html><output>waiting</output><img hidden src="/wait-for-checks"><script>('+journey.toString()+')().finally(()=>fetch("/checks-done"))</script>')
  }
  if(path==='/test'){
   res.setHeader('Content-Type','text/html; charset=utf-8')
   return res.end('<!doctype html><output>waiting</output><script>('+sample.toString()+')()</script>')
  }
  const file=resolve(root,'.'+(path==='/'?'/index.html':path))
  if(!file.startsWith(root+sep))throw Error('Path')
  const body=await readFile(file)
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-src 'none'; form-action 'none'"})
  res.end(body)
 }catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const profile=await mkdtemp(resolve(tmpdir(),'assembl-chrome-'))
try{
 const {stdout:home}=await promisify(execFile)(browser,['--headless','--disable-gpu','--disable-webgl','--force-prefers-reduced-motion','--disable-background-networking','--no-first-run','--user-data-dir='+profile,'--dump-dom','http://127.0.0.1:'+server.address().port+'/journey-test'],{timeout:90000,maxBuffer:1e7})
 const result=home.match(/<output>([^<]+)/)?.[1]||'Missing homepage test'
 console.log('Interactive journey',result)
 assert.match(result,/^PASSED /)
 const {stdout}=await promisify(execFile)(browser,['--headless','--disable-gpu','--force-prefers-reduced-motion','--disable-background-networking','--no-first-run','--user-data-dir='+profile,'--virtual-time-budget=22000','--dump-dom','http://127.0.0.1:'+server.address().port+'/test'],{timeout:90000,maxBuffer:1e7})
 const report=stdout.match(/<output>([^<]+)/)?.[1]||'Missing test output'
 console.log('Cinema browser test',report)
 assert.match(report,/^PASSED /)
 const {stdout:motion}=await promisify(execFile)(browser,['--headless','--disable-gpu','--disable-background-networking','--no-first-run','--user-data-dir='+profile,'--virtual-time-budget=6000','--dump-dom','http://127.0.0.1:'+server.address().port+'/test?motion'],{timeout:30000,maxBuffer:1e7})
 const play=motion.match(/<output>([^<]+)/)?.[1]||'Missing playback report'
 console.log('Cinema browser test',play)
 assert.match(play,/^PASSED /)
}finally{
 server.close()
 await rm(profile,{recursive:true,force:true,maxRetries:3})
}
