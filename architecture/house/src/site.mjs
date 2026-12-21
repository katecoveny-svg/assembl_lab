import {footprints} from '../../../shared/design/parcel.mjs'
import {geometry,tent,drift} from './model.mjs?v=fold1'
import {platform,taper,pathLength} from './platform.mjs'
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
  if(tent(s))for(const p of shapes[0].slice(0,2))p[0]=drift(s)+p[0]*taper(-s.length,s.length)
  if(tent(s))shapes[1]=platform(width,s.deck).map(([x,z])=>[x,z+s.length/2])
  if(tent(s)){
    const x=-width/2-pathLength+.57,z=s.length/2
    const rect=(r,a,b)=>[[x-r,z+a],[x+r,z+a],[x+r,z+b],[x-r,z+b]]
    shapes.push(rect(.555,-4.68,0),rect(1.93,-8.4,-4.68))
  }
  return shapes
}
