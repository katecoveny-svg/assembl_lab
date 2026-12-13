// Against a server exposing the repo root, with Playwright available:
// node architecture/house/tests/summer-orbit.cjs http://127.0.0.1:8000
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
async function run(){
  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
  })
  try{
    const page=await browser.newPage({viewport:{width:1060,height:654},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    // Optional offline CI mirror of the same Three.js release as index.html.
    if(process.env.THREE_ROOT){
      await page.route('https://cdn.jsdelivr.net/npm/three@0.187.0/**',route=>{
        const rel=new URL(route.request().url()).pathname.split('three@0.187.0/')[1]
        return route.fulfill({path:path.join(process.env.THREE_ROOT,rel),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}})
      })
    }
    const url=new URL('/architecture/house/?house=coastal&study=summer&view=Citrus#check',process.argv[2])
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000})
    await page.waitForFunction(()=>/Drawn live/.test(document.querySelector('#loading').textContent),null,{timeout:120000})
    const resolved=new URL(page.url())
    assert.equal(resolved.searchParams.get('view'),'Terrace')
    assert.equal(resolved.hash,'#check')
    const active=page.locator('#views [aria-pressed=true]')
    assert.equal(await active.innerText(),'Terrace')
    assert.equal(await page.locator('#views').getByText('Citrus',{exact:true}).count(),0)
    // Exercise the studio's own keyboard listener, not just guardTerrace().
    // Read back rendered pixels: an unchanged frame is not a pass either.
    const result=await page.evaluate(async()=>{
      const canvas=document.querySelector('canvas'),probe=document.createElement('canvas')
      probe.width=64;probe.height=32
      const ctx=probe.getContext('2d',{willReadFrequently:true})
      const capture=async()=>{
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
        ctx.drawImage(canvas,0,0,64,32)
        const rgba=ctx.getImageData(0,0,64,32).data
        return Array.from({length:2048},(_,i)=>(rgba[4*i]+rgba[4*i+1]+rgba[4*i+2])/3)
      }
      const initial=await capture()
      for(const [key,n] of [['ArrowLeft',13],['ArrowDown',1],['-',6]])
        for(let i=0;i<n;i++)canvas.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
      const orbit=await capture()
      return {bright:orbit.filter(v=>v>52).length/2048,
        changed:orbit.filter((v,i)=>Math.abs(initial[i]-v)>22).length/2048,
        error:canvas.getContext('webgl2').getError()}
    })
    assert.equal(result.error,0)
    assert.ok(result.changed>.2,'Keyboard orbit did not materially change the view')
    assert.ok(result.bright>.2,'Dark near-canopy obstruction after Terrace orbit')
    assert.equal(await active.innerText(),'Terrace')
    assert.deepEqual(errors,[])
    console.log('Legacy Terrace and keyboard orbit passed',result)
  }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
