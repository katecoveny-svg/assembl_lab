// Every picture, film and script a tool's page names is really there: a missing one shows as a broken button.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,statSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'

const root=resolve(import.meta.dirname,'../..')
const {tools}=(()=>{const c=JSON.parse(readFileSync(join(root,'catalogue/tools.json'),'utf8'));return {tools:Array.isArray(c)?c:c.tools}})()
const pages=[...new Set(['index.html','catalogue/index.html',...tools.map(t=>(t.url||t.href||t.path||'').split(/[?#]/)[0]).filter(u=>u.startsWith('/')).map(u=>u.slice(1)+(u.endsWith('/')?'index.html':''))])].filter(p=>existsSync(join(root,p))&&statSync(join(root,p)).isFile())
const own=(from,name)=>{const n=name.split(/[?#]/)[0];if(!n||/^(https?:|data:|blob:|mailto:|tel:|\/\/|#|\/api\/)/.test(name)||/[${}<>]/.test(n))return null;return n.startsWith('/')?join(root,n):join(root,dirname(from),n)}
const FILE=/\.(webp|jpe?g|png|svg|avif|mp4|css|m?js|woff2)$/i

test('there are tool pages to look through',()=>assert.ok(pages.length>15,`${pages.length} pages`))
for(const p of pages)test(`${p}: everything it names is there`,()=>{
  const t=readFileSync(join(root,p),'utf8'),names=[...t.matchAll(/(?:src|href|poster|data-src|data-still|data-film)="([^"]+)"/g),...t.matchAll(/url\((?:&quot;|['"])?([^'")&]+)/g)].map(m=>m[1])
  const gone=[...new Set(names)].filter(n=>FILE.test(n.split(/[?#]/)[0])).filter(n=>{const f=own(p,n);return f&&!existsSync(f)})
  assert.deepEqual(gone,[])
})
test('the floor plan page has a picture for each place to stand',()=>{
  const d='plan-studio/twins/drop',t=readFileSync(join(root,d,'dock.mjs'),'utf8'),face=t.match(/const FACE=\{([^}]+)\}/)[1]
  const names=[...face.matchAll(/:'([a-z]+)'/g)].map(m=>m[1]);assert.equal(names.length,6)
  for(const n of names)assert.ok(existsSync(join(root,d,`media/stand-${n}.webp`)),n)
})
