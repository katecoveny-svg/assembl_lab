// Slow light: the house on the water, its lamps one at a time. The scene itself is the homepage's (agency-home/showcase/moonrise).
import {opening} from '../../agency-home/showcase/moonrise/moonrise.js'
import {fetched,lamplight} from './lamps.js'
import {linger} from './linger.js'
let files=null
// The lamps, what the room is made of, and the rest of what the page needs to know about it.
export const meta=async()=>(await files).meta
export async function open(canvas,low,{webgl=false,at=()=>2,issue=''}={}){
 const base=new URL('./',import.meta.url).href;files=fetched(base,issue);files.catch(()=>{})
 return opening(canvas,low,{webgl,at,front:'slow',root:new URL('/agency-home/showcase/moonrise/',import.meta.url).href,way:linger,acts:['house','ground','surfaces','rooms','garden'],boat:()=>null,lamps:{load:()=>files,build:lamplight}})
}
