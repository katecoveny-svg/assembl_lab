"""Render the six Coastal House sample sheets locally from the actual room.

Each row is one lighting setup and each column a finish. Only the selected
piece changes. The other furnishings keep their original finishes.
"""
from pathlib import Path
import argparse
import base64
import json
from playwright.sync_api import sync_playwright
from export import INDEX, origin

HTML = INDEX + """<style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style>
<body><canvas></canvas></body>"""
SETUP = """async () => {
  const {createRoom} = await import('/showrooms/coastal-house/render.mjs')
  const {coastal, products, lights} = await import('/showrooms/shared/coastal.mjs')
  window.state = coastal.make()
  window.frames = 0
  window.room = await createRoom({canvas:document.querySelector('canvas'),get:()=>state,
    onFrame:()=>{window.frames++},onError:err=>{window.error=String(err)}})
  window.prepare = ([selected,light,finish])=>{
    window.state=Object.assign(coastal.make(),{selected,view:selected+1,light,['f'+selected]:finish})
    room.request()
    return frames
  }
  window.sheet=document.createElement('canvas')
  sheet.width=3*720
  sheet.height=3*504
  if(lights.length!==3 || products.some(p=>p.options.length!==3))throw Error('Sample sheet must be 3 by 3.')
  return products.map(p=>p.id)
}"""
RENDER = """([row,col])=>{
  const tile=room.capture(720,720/504)
  if(tile.width!==720 || tile.height!==504)throw Error('Unexpected output size')
  sheet.getContext('2d').drawImage(tile,720*col,504*row)
}"""


def render(options):
    flags = ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] if options.software else []
    with origin() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=options.chromium, args=flags)
        try:
            page = browser.new_page(viewport={'width': 720, 'height': 504})
            page.set_default_timeout(120000)
            errors = []
            page.on('response', lambda r: errors.append([r.status,r.url]) if r.status >= 400 else None)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda e: errors.append(e.text) if e.type == 'error' else None)
            page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base+'/') else r.abort())
            page.route(base+'/__samples/', lambda r: r.fulfill(content_type='text/html', body=HTML))
            page.goto(base+'/__samples/')
            products = page.evaluate(SETUP)
            page.wait_for_function("window.error || (window.frames && performance.getEntriesByName('coastal-irradiance').length)")
            # Load all three stone maps in advance. Each starts loading on first use.
            for option in range(3):
                frame = page.evaluate('prepare', [3, 0, option])
                page.wait_for_function("n=>window.error || frames>n", arg=frame)
            page.wait_for_load_state('networkidle')
            for i, product in enumerate(products):
                for row in range(3):
                    for col in range(3):
                        frame = page.evaluate('prepare', [i, row, col])
                        page.wait_for_function("n=>window.error || frames>n", arg=frame)
                        page.evaluate(RENDER, [row, col])
                error = page.evaluate('window.error')
                if errors or error:
                    raise ValueError((error, errors))
                href = page.evaluate("sheet.toDataURL('image/webp',.89)")
                if not href.startswith('data:image/webp;base64,'):
                    raise ValueError('WebP export unavailable')
                output = options.destination/('finish-%d.webp' % (i+1))
                output.write_bytes(base64.b64decode(href.split(',')[1]))
                print(json.dumps({'product':product,'file':str(output),'bytes':output.stat().st_size}),flush=True)
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('destination', type=Path)
    parser.add_argument('--chromium')
    parser.add_argument('--software', action='store_true', help='Use SwiftShader on an isolated build machine')
    render(parser.parse_args())
