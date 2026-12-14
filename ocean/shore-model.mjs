// Compare a user-selected example elevation with predictions for Auckland
// Standard Port 070. Height and daylight are sampled in one-minute intervals.
import {heightAt,dayRange,sunPosition,dateOf,clockOf,zoneName} from '../waitemata-tides/tide.js'

export function calendar(events,date){
  if(events.length<2||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null
  const [start,end]=dayRange(date)
  if(!Number.isFinite(start)||dateOf(start)!==date||start<events[0]?.t||end>events.at(-1)?.t)return null
  const samples=[]
  for(let t=start;t<end;t+=60){
    const state=heightAt(events,t)
    if(!state)return null
    const {alt,az}=sunPosition(t)
    samples.push({t,height:state.h,exact:state.exact,rising:state.rising,alt,az})
  }
  const turns=events.filter(e=>e.t>=start&&e.t<end).map(e=>({...e,minute:(e.t-start)/60}))
  const first=samples.findIndex(s=>s.alt>0)
  const last=samples.findLastIndex(s=>s.alt>0)
  const lit=turns.filter(e=>e.kind==='Low'&&samples[e.minute].alt>0)
  const best=lit.sort((a,b)=>a.h-b.h)[0]?.minute??Math.round((first+last)/2)
  return {samples,turns,start,end,first,last,best}
}
export function exposure(day,shelf){
  const periods=[]
  let duration=0
  for(const [minute,s] of day.samples.entries()){
    if(s.height>=shelf||s.alt<=0)continue
    duration++
    if(periods.at(-1)?.end===minute)periods.at(-1).end++
    else periods.push({start:minute,end:minute+1})
  }
  return {periods,duration}
}
export const hm=duration=>Math.floor(duration/60)+'h '+String(duration%60).padStart(2,'0')+'m'
export const local=t=>clockOf(t)+' '+zoneName(t)
export function section(height,shelf){
  const left=height-shelf
  const value=Math.abs(left).toFixed(2)
  if(value==='0.00')return 'At the waterline'
  return value+' m '+(left>0?'under water':'above water')
}
