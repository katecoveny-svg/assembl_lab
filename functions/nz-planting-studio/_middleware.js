// Upgrade only the plain Architecture-mode bookmark. Older project links,
// embeds and ?studio=architecture&legacy=1 keep the original engine.
export function onRequest({request,next}){
  const url=new URL(request.url)
  const path=url.pathname
  if((request.method==='GET'||request.method==='HEAD')&&
    (path==='/nz-planting-studio/paint-studio'||path==='/nz-planting-studio/paint-studio.html')&&
    url.searchParams.size===1&&url.searchParams.get('studio')==='architecture'){
    return Response.redirect(new URL('/architecture/house/?house=coastal',url),302)
  }
  return next()
}
