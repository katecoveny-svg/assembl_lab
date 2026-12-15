// Exercise the built HTML with the runner's Chrome. Only local assets are used.
// No visits to customer sites, no external frames or mail client launches.
import {createServer} from 'node:http'
import {readFile, mkdtemp, rm} from 'node:fs/promises'
import {resolve, extname, sep} from 'node:path'
import {tmpdir} from 'node:os'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import assert from 'node:assert/strict'
const root=resolve(process.argv[2])
const types={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2','.mp4':'video/mp4','.png':'image/png'}
const sample=async()=>{
 const put=s=>document.querySelector('output').textContent=s
 const sleep=ms=>new Promise(r=>setTimeout(r,ms))
 const check=(ok,msg)=>{if(!ok)throw Error(msg)}
 try{
  if(location.search==='?motion'){
   const frame=document.createElement('iframe')
   frame.width=734;frame.height=861
   const loaded=new Promise(r=>frame.onload=r)
   frame.src='/'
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
   frame.src='/'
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
   check(rect('.brand').right<=rect('#head nav').left,report('logo overlap'))
   check(rect('#title').bottom<rect('.actions').top,report('title overlap'))
   check(rect('.actions').bottom<=rect('.desk').top,report('desk overlap'))
   check(rect('#walk-focus').right<=rect('#trace').left+1,report('controls overlap'))
   check(rect('#head .solid').right<=width,report('project action'))
   check(rect('.intro').top>=rect('#head').bottom-2,report('header overlap'))
   q('trace').click()
   check(!q('paper').hidden,report('linework missing'))
   q('trace').click()
   q('swatches').firstElementChild.click()
   check(q('estimate').textContent.includes('7,900'),report('oak allowance'))
   q('swatches').lastElementChild.click()
   check(q('estimate').textContent.includes('9,700'),report('ebonised allowance'))
   check(q('compare').hash.startsWith('#spec='),report('studio token'))
   q('prompt').open=true
   fits()
   q('examples').click()
   check(q('buyer').open,report('examples dialog'))
   q('buyer').querySelector('.close').click()
   for(const link of q('tabs').children){
    link.click();await sleep(40)
    const chapter=q(link.hash.slice(1))
    check(!chapter.hidden,report('hidden '+link.hash))
    check(chapter.querySelector('.full').href===chapter.querySelector('a.solid').href,report('link mismatch'))
    fits()
   }
   d.querySelector('.chapter:not([hidden]) .embed').click()
   check(q('viewer').childElementCount===1,report('missing demo'))
   check(q('outside').href===q('viewer').firstElementChild.src,report('full-screen URL'))
   q('demo').close();await sleep(80)
   check(q('viewer').childElementCount===0,report('stale frame'))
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
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://127.0.0.1').pathname
  if(/^\/proof\/(phone|tablet|desktop|timber|marine|bedroom)$/.test(path)){
   const input=await readFile(resolve(profile,path.slice(7)+'.png'))
   res.setHeader('Content-Type','text/html; charset=utf-8')
   return res.end('<output></output><script>const im=new Image();im.onload=()=>{const c=document.createElement("canvas"),r=Math.min(1,960/im.width,900/im.height);c.width=im.width*r;c.height=im.height*r;c.getContext("2d").drawImage(im,0,0,c.width,c.height);document.querySelector("output").textContent=c.toDataURL("image/jpeg",.8)};im.src="data:image/png;base64,'+input.toString('base64')+'"</script>')
  }
  if(path==='/review'){
   const section=new URL(req.url,'http://127.0.0.1').searchParams.get('chapter')
   if(!['what','marine','linework','contact','cave','finish'].includes(section)){res.end();return}
   res.setHeader('Content-Type','text/html; charset=utf-8')
   return res.end(`<!doctype html><style>body{margin:0}iframe{width:100vw;height:100vh;border:0;display:block}</style><iframe src="/" onload="const d=this.contentDocument;const s='${section}';if(s==='linework'){d.getElementById('trace').click()}else{this.contentWindow.location.hash=s;}"></iframe>`)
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
 const {stdout}=await promisify(execFile)('google-chrome',['--headless','--disable-gpu','--force-prefers-reduced-motion','--disable-background-networking','--no-first-run','--user-data-dir='+profile,'--virtual-time-budget=22000','--dump-dom','http://127.0.0.1:'+server.address().port+'/test'],{timeout:60000,maxBuffer:1e7})
 const report=stdout.match(/<output>([^<]+)/)?.[1]||'Missing test output'
 console.log('Cinema browser test',report)
 assert.match(report,/^PASSED /)
 const {stdout:motion}=await promisify(execFile)('google-chrome',['--headless','--disable-gpu','--disable-background-networking','--no-first-run','--user-data-dir='+profile,'--virtual-time-budget=6000','--dump-dom','http://127.0.0.1:'+server.address().port+'/test?motion'],{timeout:30000,maxBuffer:1e7})
 const play=motion.match(/<output>([^<]+)/)?.[1]||'Missing playback report'
 console.log('Cinema browser test',play)
// Bounded review proofs of the public pages, using a fresh anonymous profile.
 const local='http://127.0.0.1:'+server.address().port+'/'
 const shots=[
   ['phone',390,844,local],['tablet',734,861,local+'review?chapter=linework'],['desktop',1440,900,local],
   ['timber',980,790,local+'review?chapter=what'],['marine',390,844,local+'review?chapter=marine'],
   ['bedroom',1380,900,'https://7d8c230e.assembl-lab.pages.dev/architecture/house/?house=coastal&study=summer&view=inside']
 ]
 for(const [name,width,height,url] of shots){
   const path=resolve(profile,name+'.png')
   try{
     await promisify(execFile)('google-chrome',['--headless','--no-first-run','--disable-background-networking','--force-prefers-reduced-motion',
       '--window-size='+width+','+height,'--user-data-dir='+profile,'--run-all-compositor-stages-before-draw','--hide-scrollbars','--timeout=30000','--virtual-time-budget='+(name==='bedroom'?2200:1200),
       '--screenshot='+path,url],{timeout:72000,maxBuffer:15e6})
     const {stdout:html}=await promisify(execFile)('google-chrome',['--headless','--no-first-run','--disable-background-networking','--user-data-dir='+resolve(profile,'thumb'),'--virtual-time-budget=3500','--dump-dom',local+'proof/'+name],{timeout:12000,maxBuffer:15e6})
     const proof=html.match(/<output>data:image\/jpeg;base64,([^<]+)</)?.[1]
     const lines=proof.match(/.{1,4096}/g)
     console.log('Rendered '+name+' '+lines.length+' parts')
     for(const l of lines)console.log('Proof/'+name+' '+l)
   }catch(e){console.warn('Preview unavailable '+name+': '+e.message.slice(0,130))}
 }
 assert.match(play,/^PASSED /)
}finally{
 server.close()
 await rm(profile,{recursive:true,force:true,maxRetries:3})
}
