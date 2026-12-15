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
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://127.0.0.1').pathname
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
 assert.match(play,/^PASSED /)
}finally{
 server.close()
 await rm(profile,{recursive:true,force:true,maxRetries:3})
}

// Release-only audit of the two public customer entry points. No mutations,
// analytics, e-mail handler, form submissions, or private request headers.
const releaseHome=await readFile(resolve(root,'index.html'),'utf8')
const required=['/cinema/house.css?v=5','/cinema/house.js?v=5','/showcase/walkthrough.js?v=20261215r86','/showcase/world/brief.js?v=20261214r80','/showrooms/shared/specification.mjs','/showcase/architecture.webp','/showcase/walkthrough.mp4','/work/','/privacy/']
const sameSite=new Set(['assembl.co.nz','www.assembl.co.nz','lab.assembl.co.nz'])
const faults=[]
async function check(input,expected){
 try{await verify(input,expected)}
 catch(e){faults.push(input);console.log('Release warning',input,e.message.slice(0,130))}
}
async function verify(input,expected){
 let address=input
 const chain=[]
 for(let count=0;count<7;count++){
  const u=new URL(address)
  assert(sameSite.has(u.hostname)&&u.protocol==='https:')
  const response=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(20000)})
  chain.push(response.status+' '+u.href)
  if(response.status>=300&&response.status<400&&response.headers.has('location')){
   address=new URL(response.headers.get('location'),address).href;continue
  }
  assert.equal(response.status,200)
  const bytes=Buffer.from(await response.arrayBuffer())
  if(expected&&typeof expected!=='string')assert(bytes.equals(expected),'release mismatch '+input)
  else if(expected)assert(bytes.toString()===expected,'homepage differs on '+input)
  else assert.match(bytes.toString(),/<title[ >]/i)
  console.log('Published check OK',chain.join(' -> '),bytes.length,'bytes')
  return
 }
 throw Error('Too many redirects '+input)
}
for(const host of ['https://assembl.co.nz','https://www.assembl.co.nz']){
 await check(host+'/',releaseHome)
 for(const item of required){
   const key=item.slice(1).split('?')[0]
   await check(host+item,await readFile(resolve(root,key+(key.endsWith('/')?'index.html':''))))
 }
}
const links=new Set([...releaseHome.matchAll(/href="(https:\/\/lab\.assembl\.co\.nz\/[^"]*)"/g)].map(x=>x[1].replaceAll('&amp;','&')))
for(const link of links)await check(link)
await check('https://lab.assembl.co.nz/architecture/house/src/summer-linen.mjs',await readFile(resolve('architecture/house/src/summer-linen.mjs')))

assert.equal(faults.length,0,'Public delivery check: '+faults.join(' '))
