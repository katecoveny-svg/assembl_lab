import {execFileSync} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
execFileSync(process.execPath,['--test','src/evidence.test.mjs','src/finishes.test.mjs'],{stdio:'inherit'})
execFileSync(process.execPath,['--check','src/review.mjs'])
const html=await readFile('index.html','utf8')
for(const path of ['src/review.css','src/review.mjs'])if(!html.includes(path))throw Error('Missing '+path)
