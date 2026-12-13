import {footprints} from '../../../shared/design/parcel.mjs'
import {geometry,tent} from './model.mjs'
import {platform} from './platform.mjs'
export function readSite(hash=location.hash){
  const params=new URLSearchParams(hash.slice(1))
  const [lat,lon,...extra]=(params.get('point')||'').split(',').map(Number)
  if(extra.length||!(lat>=-47.6&&lat<=-33.8&&lon>=166&&lon<180))return {}
  const parts=(params.get('placement')||'').split(',')
  const offset=parts.map(Number)
  const valid=parts.length===3&&parts.every(v=>v.trim())&&offset.every(Number.isFinite)&&
    Math.abs(offset[0])<=100000&&Math.abs(offset[1])<=100000&&Math.abs(offset[2])<=360
  return {point:{lat,lon},offset:valid?offset:undefined}
}
export function siteHash(site){
  if(!site)return ''
  const {lat,lon,offset}=site
  const params=new URLSearchParams({point:[lat,lon].join(',')})
  if(offset)params.set('placement',offset.join(','))
  return '#'+params
}
export function siteShapes(s){
  const width=geometry(s).deckWidth
  const shapes=footprints(s.width,s.length,width,s.deck)
  if(tent(s))shapes[1]=platform(width,s.deck).map(([x,z])=>[x,z+s.length/2])
  return shapes
}
