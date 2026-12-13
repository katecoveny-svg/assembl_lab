import {cp,mkdir} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
execFileSync(process.execPath,['--test','model.test.mjs'],{stdio:'inherit'})
const output='dist/nz-planting-studio/garden-pool/'
await mkdir(output,{recursive:true})
for(const file of ['index.html','review.html','views','src','THREE-LICENSE.txt'])await cp(file,output+file,{recursive:true})
await cp('../../shared/garden','dist/shared/garden',{recursive:true})
await mkdir('dist/shared/design',{recursive:true})
await cp('../../shared/design/clip.mjs','dist/shared/design/clip.mjs')
await cp('../../shared/design/comparison.mjs','dist/shared/design/comparison.mjs')
await cp('../../shared/design/parcel.mjs','dist/shared/design/parcel.mjs')
await mkdir('dist/roof-solar/linz',{recursive:true})
await cp('../../roof-solar/linz/nztm.js','dist/roof-solar/linz/nztm.js')
