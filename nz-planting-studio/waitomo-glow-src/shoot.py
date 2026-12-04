import sys, asyncio, subprocess, os
from playwright.async_api import async_playwright
base = sys.argv[1]; tag = sys.argv[2] if len(sys.argv)>2 else ''
pos = [float(x) for x in os.environ.get('POS','0,0.18,0.4,0.6,0.78,1').split(',')]
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=None, args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for vw,vh,name,extra in [v for v in [(1000,640,'d',''),(390,844,'m','&quality=low')] if v[2] in os.environ.get('DEV','dm')]:
      pg = await b.new_page(viewport={'width':vw,'height':vh}, device_scale_factor=1)
      logs=[]; pg.on('console', lambda m: logs.append(m.text)); pg.on('pageerror', lambda e: logs.append('ERR '+str(e)))
      for t in pos:
        await pg.goto(f'{base}?still={t}{extra}{tag}')
        try: await pg.wait_for_function('window.__ready===true', timeout=120000)
        except Exception as e: print('timeout', name, t, logs[-5:])
        await pg.screenshot(path=f'/home/claude/shots-glow/{name}_{int(t*100):03d}.png')
      print(name, logs[:6])
    await b.close()
asyncio.run(main())
