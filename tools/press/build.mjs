// Puts /buttons/ into one file: node tools/press/build.mjs (needs esbuild and three 0.188; NODE_PATH says where they are)
import {createRequire} from 'node:module';import {fileURLToPath} from 'node:url';import path from 'node:path'
const need=createRequire(process.env.NODE_PATH?path.join(process.env.NODE_PATH.split(':')[0],'x.js'):import.meta.url),{build}=need('esbuild'),root=fileURLToPath(new URL('../../',import.meta.url))
await build({entryPoints:[root+'buttons/scene/scene.js'],outfile:root+'buttons/scene.min.js',bundle:true,minify:!process.argv.includes('plain'),format:'esm',target:'es2022',legalComments:'none',banner:{js:'/* three.js 0.188.0, MIT. Licence: /tamaki-from-the-air/city/LICENSES.txt */'},nodePaths:(process.env.NODE_PATH||'').split(':').filter(Boolean),logLevel:'warning'})
