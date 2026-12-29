// Puts /auckland/buses/ into one file: node tools/transit/build-buses.mjs (needs esbuild, three 0.188 and delaunator; NODE_PATH says where they are)
import {createRequire} from 'node:module';import {fileURLToPath} from 'node:url';import path from 'node:path'
const need=createRequire(process.env.NODE_PATH?path.join(process.env.NODE_PATH.split(':')[0],'x.js'):import.meta.url),{build}=need('esbuild'),root=fileURLToPath(new URL('../../',import.meta.url))
// the lab's own files are asked for with ?v=…, which only the browser needs
const plainNames={name:'plain-names',setup(b){b.onResolve({filter:/^\.{1,2}\/.*\?/},a=>({path:path.resolve(a.resolveDir,a.path.split('?')[0])}))}}
const one=(from,to,banner)=>build({entryPoints:[root+from],outfile:root+to,bundle:true,minify:true,format:'esm',target:'es2022',legalComments:'none',banner:{js:banner},nodePaths:(process.env.NODE_PATH||'').split(':').filter(Boolean),plugins:[plainNames],logLevel:'warning'})
await one('auckland/buses/scene.js','auckland/buses/scene.min.js','/* three.js 0.188.0, MIT. Ocean spectrum after Poseidon by owenyuwono, MIT. Licences: /tamaki-from-the-air/city/LICENSES.txt */')
if(process.argv.includes('city'))await one('tamaki-from-the-air/city/city.js','tamaki-from-the-air/city/city.min.js','/* three.js 0.188.0, MIT. Ocean spectrum after Poseidon by owenyuwono, MIT. Licences: ./LICENSES.txt */')
