// NZ mainland stations with a nearby LINZ standard port. No pressure zero
// has been transformed to a chart datum. Only compare like sensors over time.
export const stations = Object.freeze({
  AUCT: { name: 'Auckland',      port: '070', lat: -36.8314, lon: 174.7865 },
  TAUT: { name: 'Tauranga',     port: '073', lat: -37.6411, lon: 176.1812 },
  GIST: { name: 'Gisborne',     port: '078', lat: -38.6754, lon: 178.0229 },
  NAPT: { name: 'Napier',       port: '097', lat: -39.4757, lon: 176.9201 },
  WLGT: { name: 'Wellington',   port: '071', lat: -41.2845, lon: 174.7799 },
  OTAT: { name: 'Port Chalmers',port: '030', lat: -45.8143, lon: 170.6294, gauge: 'Dunedin' }
})
export const expires = 300
export const validCode = key => Object.hasOwn(stations,key)
export function source(code){
  if(!validCode(code)) throw Error('Unknown gauge')
  return 'https://tilde.geonet.org.nz/v4/data/coastal/'+code+'/water-height/-/15s/nil/latest/6h'
}
const median = arr => {
  arr.sort((a,b)=>a-b)
  return (arr[Math.floor((arr.length-1)/2)] + arr[Math.floor(arr.length/2)])/2
}

// QC is blank on provisional Tilde records. Reject unknown flags rather
// than interpreting them. Guard against swapped locations, units, and
// de-tided products. Keep the time from the instrument, not the HTTP clock.
function sensor(series,code,now){
  const {series:id,latitude,longitude,valueUnit,data}=series||{}
  if(!id||id.domain!=='coastal'||id.station!==code||id.name!=='water-height'||
    !['40','41'].includes(id.sensorCode)||id.method!=='15s'||id.aspect!=='nil'||
    valueUnit!=='m'||!Number.isFinite(latitude)||!Number.isFinite(longitude)||
    Math.abs(latitude-stations[code].lat)>.001||Math.abs(longitude-stations[code].lon)>.001||
    !Array.isArray(data)||data.length>3200) return null
  // A six-hour response may contain overlapping publications (including
  // a full repeated block). A repeated timestamp is only one observation.
  // Quarantine the whole two-minute window when its versions disagree,
  // without losing valid observations from a different part of the day.
  const points = new Map(),ambiguous = new Set()
  for(const r of data){
    if(!r||r.qc!==''||!Number.isFinite(r.val)||r.val<=0||r.val>30||
      typeof r.ts!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(r.ts))continue
    const t=Date.parse(r.ts)/1000
    if(!Number.isFinite(t)||t%15||t>now||now-t>7*3600)continue
    if(points.has(t)&&points.get(t)!==r.val)ambiguous.add(t)
    points.set(t,r.val)
  }
  if(!points.size)return null
  const latest=Math.max(...points.keys())
  const windowAt=end=>{
    const rows=[]
    for(let i=0;i<8;i++){
      const time=end-i*15
      if(ambiguous.has(time))return null
      const sample=points.get(time)
      if(sample!==undefined)rows.push(sample)
    }
    if(rows.length<6)return null
    const value=median(rows)
    // A burst of spikes or a long gap is not evidence of a reliable trend.
    if(rows.filter(y=>Math.abs(y-value)<.25).length<6)return null
    return value
  }
  const a=windowAt(latest-1800),b=windowAt(latest)
  if(a===null||b===null||Math.abs(b-a)>1.5)return null
  // Preserve real gaps in the trace. The public series is relative to the
  // most recent window and cannot be mistaken for an absolute mCD reading.
  const trace=[]
  for(let i=90;i>=0;i--){
    const v=windowAt(latest-120*i)
    trace.push(v===null?null:Math.round((v-b)*100))
  }
  return {sensor:id.sensorCode,t:latest,delta:b-a,trace}
}
export function observation(payload,code,now=Math.floor(Date.now()/1000)){
  const missing={code,status:'unavailable'}
  if(!validCode(code)||!Number.isFinite(now)||!Array.isArray(payload)||payload.length>2)return missing
  const streams=payload.map(r=>sensor(r,code,now)).filter(Boolean).sort((a,b)=>b.t-a.t||a.sensor.localeCompare(b.sensor))
  const freshest=streams[0]
  if(!freshest)return missing
  if(now-freshest.t>expires)return {code,status:'stale',t:freshest.t}
  const pair=streams.filter(r=>now-r.t<=expires&&freshest.t-r.t<=90)
  if(pair.length===2&&(pair[0].sensor===pair[1].sensor||Math.abs(pair[0].delta-pair[1].delta)>.08))
    return {code,status:'disagree',t:freshest.t}
  const cm=Math.round(freshest.delta*100)
  return {code,status:'observed',sensor:freshest.sensor,t:freshest.t,count:pair.length,
    cm:cm||0,trace:freshest.trace}
}
export function current(obs,now){
  if(!obs||!validCode(obs.code)||!Number.isFinite(now)||obs.t>now)return {status:'unavailable'}
  return obs.status==='observed'&&now-obs.t>expires?{code:obs.code,t:obs.t,status:'stale'}:obs
}
