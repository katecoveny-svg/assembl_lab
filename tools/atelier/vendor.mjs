// Rebuild the MIT modules from pinned three@0.187.0, esbuild and the
// checked-in Manu source. No CDN, remote textures or other runtime imports.
import {createRequire} from 'node:module'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
const require=createRequire(resolve(process.argv[2]||root,'package.json'))
const {build}=require('esbuild')
const path=resolve(dirname(require.resolve('three')),'..')
if(JSON.parse(readFileSync(path+'/package.json')).version!=='0.187.0')throw Error('Expected Three r187')
const garden=root+'/nz-planting-studio/garden-pool/'
const license=file=>'/*!\n'+readFileSync(file,'utf8').trim()+'\n*/'
const emit=(entry,outfile,body,external=['three'])=>build({
  entryPoints:[entry],outfile,bundle:true,platform:'browser',format:'esm',target:'es2022',
  plugins:[{name:'omit-viewer-debug',setup(builder){
    builder.onLoad({filter:/engine[\\/]bird[\\/]index\.ts$/},({path})=>{
      const source=readFileSync(path,'utf8')
      const edit=source.replace('const debugCleanup = installDebug(handle);','const debugCleanup = undefined;')
      if(source===edit)throw Error('Check Manu debug entry')
      return {contents:edit,loader:'ts'}
    })
  }}],
  // Keep GLSL indentation and newlines escaped inside the emitted JS.
  supported:{'template-literal':false},external,treeShaking:true,minify:true,legalComments:'inline',banner:{js:body}
})
const three=license(garden+'THREE-LICENSE.txt')
const vendor=root+'/lab/v3/r187/'
await emit(path+'/build/three.module.js',vendor+'three.mjs',three,[])
for(const mod of ['controls/OrbitControls','objects/Reflector','utils/BufferGeometryUtils','geometries/RoundedBoxGeometry'])
  await emit(path+'/examples/jsm/'+mod+'.js',vendor+mod+'.js',three)
await emit(root+'/tools/atelier/manu.ts',garden+'src/manu.mjs',license(root+'/manu/src/LICENSE-manu'))
