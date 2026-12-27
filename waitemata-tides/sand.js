// What a height means on the sand: how far out the sea is, and when it reaches a place. Heights come from the same survey the picture is
// drawn from, times from the published highs and lows with our curve between them. No page or scene code, so it can be checked in Node.
import {heightAt,indexAt} from './tide.js'

/** Metres of sand standing dry in front of you, straight out from the top of the beach, with the water at `level`. */
export function dryAhead(at,level,x=0,from=-8,to=462){let n=0;for(let f=from;f<to;f+=1)if(at(x,f)>level)n++;return n}
/** How far out the edge of the sea is: the last place before it that is still dry. */
export function edgeAt(at,level,x=0,from=-8,to=462){let f=to;while(f>from&&at(x,f)<=level)f-=1;return f}

/** The moment the tide passes `level` between two published turns (the curve is a half cosine, so this is its inverse). */
const pass=(a,b,level)=>a.t+(b.t-a.t)*Math.acos(Math.min(1,Math.max(-1,1-2*(level-a.h)/(b.h-a.h))))/Math.PI
/**
 * What happens at one height on the beach after time t.
 * { under, until, then } — under: covered now; until: when that changes (null if not within `days`); then: when it changes back.
 */
export function spell(events,t,level,days=8){
 const now=heightAt(events,t);if(!now)return null
 const under=now.h>level,out=[];let i=indexAt(events,t);const end=t+days*86400
 for(;i>=0&&i<events.length-1&&events[i].t<end&&out.length<2;i++){
  const a=events[i],b=events[i+1],lo=Math.min(a.h,b.h),hi=Math.max(a.h,b.h);if(level<=lo||level>=hi)continue
  const m=pass(a,b,level);if(m>t+1)out.push(m)
 }
 return {under,until:out[0]??null,then:out[1]??null}
}
/** To the nearest five minutes, the way you would say it. */
export const near=(t,step=300)=>Math.round(t/step)*step
