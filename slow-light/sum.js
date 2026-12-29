/** One line for a place you touched: where most of its light came from last. */
export function sum(f){
 if(!f.all)return 'None of this lamp’s light gets here.'
 const best=f.parts.filter(p=>p.name!=='everything else').sort((a,b)=>b.share-a.share)[0],n=x=>Math.round(x*100)+'% of this light came '
 return !best||f.own>=best.share?n(f.own)+'straight from the lamp':n(best.share)+'off '+best.name
}
