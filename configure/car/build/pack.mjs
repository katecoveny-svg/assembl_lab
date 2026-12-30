// node pack.mjs in.glb out.glb  (npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer)
// 16-bit normals: 'high' stores them in 8 bits, which tears the edges of reflections on the glass
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, dedup, prune, reorder, quantize, meshopt } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const [,,a,b]=process.argv; const d=await io.read(a); let t=0; d.getRoot().listMeshes().forEach(m=>m.listPrimitives().forEach(p=>t+=(p.getIndices()?.getCount()||0)/3));
await d.transform(weld(),dedup(),prune(),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:16,quantizeNormal:16})); await io.write(b,d); console.log('triangles',t,d.getRoot().listNodes().map(n=>n.getName()).join(' '));
