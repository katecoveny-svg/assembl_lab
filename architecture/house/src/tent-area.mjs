// Only the packed Tent House aliases the r187 addon to this adapter.
// Initialise synchronously inside the original fixture builders once the
// selector has loaded the tables. Both scenes use the same Three instance.
let library,request,attempt=0
export const RectAreaLightUniformsLib={
  prepare(){
    if(library)return
    if(!request){
      const url=new URL(AREA_MODULE,import.meta.url)
      if(attempt)url.searchParams.set('retry',attempt)
      request=import(url.href).then(module=>{
        library=module.RectAreaLightUniformsLib
      },error=>{
        request=null
        attempt++
        throw error
      })
    }
    return request
  },
  init(){
    library.init()
  }
}
