// Preserve all camera, programme and shared tide links from the original film.
export function route(query){
  if(query.get('mode')==='reef')return 'reef'
  return query.get('mode')==='film'||['at','coast','gl','yaw','pitch','light','shoal','zoom','swell','tides'].some(k=>query.has(k))?'film':'reef'
}
export function fieldTest(order=[0,2,1]){
  let index=0,found=false
  return {
    get index(){return index},get target(){return order[index]},get found(){return found},
    get complete(){return index===order.length-1&&found},
    try(type){if(!found)found=type===order[index];return found},
    next(){if(found&&index<order.length-1){index++;found=false}}
  }
}
