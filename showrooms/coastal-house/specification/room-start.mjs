// The wall, joinery, sofa and inlet share this room in the embedded walk
// and Specification Studio. Start the measured long dependency chains and
// base maps together. No second renderer, no alternate set of textures.
const modules=[
  '/assets/vendor/three/three.module.min.js',
  '/assets/vendor/three/addons/utils/BufferGeometryUtils.js',
  '/assets/vendor/three/addons/geometries/RoundedBoxGeometry.js',
  '/architecture/house/src/interior.mjs',
  '/architecture/house/src/loft.mjs?v=tailor1',
  '/architecture/house/src/living-bay.mjs?v=bay1',
  '/architecture/house/src/bentwood.mjs',
  '../room.mjs?v=depth6','../lighting.mjs?v=depth6','../joinery.mjs','../kitchen-seat.mjs','../workshop.mjs','/shared/close-up/cloth.mjs?v=1',
  '../coast.mjs?v=grove3','../inlet-bush.mjs?v=grove3','../inlet-bank.mjs?v=grove3','../inlet-sprays.mjs?v=grove3'
]
function hint(rel,path,as){
  const link=document.createElement('link')
  link.rel=rel
  link.href=new URL(path,import.meta.url).href
  if(as){
    link.as=as
    // Match Three.ImageLoader's anonymous requests. A credential-mode
    // mismatch downloads a second copy when the material is applied.
    link.crossOrigin='anonymous'
    link.fetchPriority='low'
  }
  document.head.append(link)
}
export function loadRoom(){
  // Only invoked for a requested live room. Fallback, schedule and saved
  // links continue to work without preloads or a graphics context.
  if(!navigator.connection?.saveData){
    for(const path of modules)hint('modulepreload',path)
    // The room shell always uses these two scans, regardless of scheme.
    // Alternative finishes are still fetched only when selected.
    for(const name of ['oak_veneer_01','Travertine009']){
      for(const kind of ['diff','nor','rough'])hint('preload','/architecture/house/materials/'+name+'-'+kind+'.webp','image')
    }
    for(const name of ['shale','estuary','tidal'])hint('preload','../interior/'+name+'.webp','image')
    hint('preload','/shared/design/finishes.webp','image')
    if(globalThis.DecompressionStream)hint('preload','../daylight.bin','fetch')
  }
  return Promise.all([import('../render.mjs?v=sharp1'),import('./installation.mjs?v=depth6')])
}
