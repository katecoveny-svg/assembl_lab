import {footprints} from '../../../shared/design/parcel.mjs'
import {geometry,tent} from './model.mjs'
import {platform} from './platform.mjs'
export function readPoint(){
  const [lat,lon]=(new URLSearchParams(location.hash.slice(1)).get('point')||'').split(',').map(Number)
  if(lat>=-47.6&&lat<=-33.8&&lon>=166&&lon<180)return {lat,lon}
}
export function siteShapes(s){
  const width=geometry(s).deckWidth
  const shapes=footprints(s.width,s.length,width,s.deck)
  if(tent(s))shapes[1]=platform(width,s.deck).map(([x,z])=>[x,z+s.length/2])
  return shapes
}
