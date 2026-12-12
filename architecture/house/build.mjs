import {cp,mkdir} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
execFileSync(process.execPath,['--test','model.test.mjs'],{stdio:'inherit'})
const output='dist/architecture/house/'
await mkdir(output,{recursive:true})
for(const file of ['index.html','src'])await cp(file,output+file,{recursive:true})
for(const file of ['shared/design','shared/garden','nz-planting-studio/garden-pool/src/style.css','nz-planting-studio/garden-pool/THREE-LICENSE.txt'])
  await cp('../../'+file,'dist/'+file,{recursive:true})
await mkdir('dist/roof-solar/linz',{recursive:true})
await cp('../../roof-solar/linz/nztm.js','dist/roof-solar/linz/nztm.js')
