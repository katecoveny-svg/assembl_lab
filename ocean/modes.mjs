// Retired programme bookmarks open the interactive coast. Reef parameters
// are no longer mistaken for a request to start the old film.
export function route(query){
  if(query.get('mode')==='reef')return 'reef'
  return ['shore','film'].includes(query.get('mode'))||query.has('at')?'shore':'reef'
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
