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
  // The old garden and pool studio and the landscape planner are one tool now, painted straight on to the lawn. Their pages open it instead; the
  // files other pages borrow from them stay where they are, and so does a page framed inside another. ?legacy=1 still opens the old one.
  if((request.method==='GET'||request.method==='HEAD')&&!url.searchParams.has('legacy')&&request.headers.get('sec-fetch-dest')!=='iframe'&&
    (/^\/nz-planting-studio\/garden-pool\/?(index\.html)?$/.test(path)||
     /^\/nz-planting-studio\/paint-studio(\.html)?$/.test(path)&&url.searchParams.get('studio')==='landscape')){
    return Response.redirect(new URL('/garden/',url),302)
  }
  return next()
}
