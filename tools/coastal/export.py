"""Extract fixed room triangles for the offline light bake.

Run with Python 3 + playwright and Chromium installed. No renderer, account or
external assets are needed. The model is assembled exactly as it is for the page.
The temporary triangle file is only an input to daylight.cpp.
"""
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from functools import partial
import argparse
import base64
import json
import threading
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
INDEX = """<!doctype html><meta charset=utf-8>
<script type=importmap>{"imports":{"three":"/assets/vendor/three/three.module.min.js",
"three/addons/":"/assets/vendor/three/addons/"}}</script>"""
EXTRACT = """async () => {
  const T = await import('three')
  const {buildRoom} = await import('/showrooms/coastal-house/room.mjs')
  const {coastal} = await import('/showrooms/shared/coastal.mjs')
  const room = buildRoom(()=>{})
  room.update(coastal.make())
  const scene = room.scene
  scene.updateMatrixWorld(true)
  let n = 0
  function visit(run) {
    scene.traverseVisible(o=>{
      const m=o.material
      // Omit the sky, water and coastline, shadow cards, emitters and the
      // optional rug. The latter changes the floor level by just 15 mm.
      if(!o.isMesh || !m?.isMeshStandardMaterial || m.transparent || m.opacity<.95 || m.emissive?.getHex() || o.parent===room.pieces.rug)return
      const {index,attributes:{position}}=o.geometry
      run(o,position,index,(index??position).count)
    })
  }
  visit((o,v,idx,count)=>n+=count/3)
  const data=new Float32Array(n*10)
  let q=0
  const p=new T.Vector3()
  visit((o,v,idx,count)=>{
    const m=o.material
    const rho=T.MathUtils.clamp(m.color.r*.24+m.color.g*.68+m.color.b*.08,.07,.83)
      * (m.map && !m.sheen ? .63:1)
    for(let i=0;i<count;i+=3){
      for(let j=0;j<3;j++){
        p.fromBufferAttribute(v,idx?idx.getX(i+j):i+j).applyMatrix4(o.matrixWorld)
        data[q++]=p.x;data[q++]=p.y;data[q++]=p.z
      }
      data[q++]=rho
    }
  })
  window.triangles=new Uint8Array(data.buffer)
  return {count:n,bytes:triangles.byteLength}
}"""
READ = """start=>{
  const bytes=triangles.subarray(start,start+393216)
  let s=''
  for(let j=0;j<bytes.length;j+=8192)s+=String.fromCharCode(...bytes.subarray(j,j+8192))
  return btoa(s)
}"""


class Assets(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript'}

    def log_message(self, *args):
        pass


@contextmanager
def origin():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Assets, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield 'http://127.0.0.1:%d' % server.server_port
    finally:
        server.shutdown()
        server.server_close()


def export(options):
    if sys.byteorder != 'little':
        raise ValueError('The temporary bake format needs a little-endian computer.')
    with origin() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=options.chromium, args=['--disable-webgl'])
        try:
            page = browser.new_page()
            page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base+'/') else r.abort())
            page.route(base+'/__bake/', lambda r: r.fulfill(content_type='text/html', body=INDEX))
            page.goto(base+'/__bake/')
            meta = page.evaluate(EXTRACT)
            print(json.dumps(meta), flush=True)
            if meta['count'] < 10000 or meta['bytes'] != meta['count']*40:
                raise ValueError('Unexpected geometry')
            with options.destination.open('wb') as f:
                for start in range(0, meta['bytes'], 393216):
                    f.write(base64.b64decode(page.evaluate(READ, start)))
                if f.tell() != meta['bytes']:
                    raise ValueError('Incomplete triangle stream')
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('destination', type=Path)
    parser.add_argument('--chromium')
    export(parser.parse_args())
