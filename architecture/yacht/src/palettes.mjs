// Only the standalone studio opts into the detailed interior.
export const schemes={
  'Bay linen':{fabric:'Oyster',trim:'Walnut',top:'Matching timber',glass:'Smoke'},
  'Soundings':{fabric:'Marine',trim:'Oak',top:'Carrara',glass:'Azure'},
  'Cognac':{fabric:'Saddle',trim:'Walnut',top:'Pietra grey',glass:'Smoke'},
  'Pōhutukawa bay':{fabric:'Sage',trim:'Oak',top:'Travertine',glass:'Azure'}
}
export const tops=['Travertine','Carrara','Pietra grey','Matching timber']
export const moods=['Auto','Off','Lantern','Reading']
export function lighting({light,mood}){
  if(mood==='Off')return 0
  if(mood==='Reading')return 1
  if(mood==='Lantern')return .38
  return light==='Blue hour'?.74:light==='Afternoon'?.08:.51
}
export function presentation(query){
  const key=query.get('palette')
  const look=Object.entries(schemes).find(([name])=>name.toLowerCase().replaceAll(' ','-')===key)
  const light={day:'Afternoon',sunset:'Sunset',dusk:'Blue hour'}[query.get('time')]
  return {...(look??Object.entries(schemes)[0])[1],mood:'Auto',...(typeof light==='string'?{light}:{})}
}
