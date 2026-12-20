// Public journey names, option vocabularies and scenario bounds are shared by
// the Lab and the agency. Recreate links from these constants. Never forward
// a source URL, site hash, upload identifier or a free-text field.
import {schema} from './decision.mjs'

const study=(id,title,topic,codec)=>({title,topic,codec,path:'/showrooms/studies/?scene='+id})
export const journeys={
  summer:{title:'Kiwi Summer',topic:'Opening a terrace roof and testing the weather',path:'/architecture/house/?house=coastal&study=summer&view=terrace',
    options:['Open roof','Close roof','Start shower','Stop shower','See dusk','See sun','Open grill','Close grill']},
  pool:{title:'Pool Studio',topic:'Comparing pool shapes and finishes',path:'/nz-planting-studio/garden-pool/?view=pool',
    options:['Cobalt','Porcelain','Basalt','Lagoon','Limestone','Midnight','Pale sand','Graphite']},
  yacht:{title:'Marine configurator',topic:'Fitting out a helm',path:'/architecture/yacht/?view=helm&time=sunset',
    options:['Panoramic','Classic','Twin','Standard','Helm','Saloon','Upper table','Exterior']},
  tent:{title:'Waiheke Tent House',topic:'Showing guests the space at different times of day',path:'/architecture/house/?house=tent&view=exterior',
    options:['See golden hour','See dusk','See day','See midday','Living','Fire deck','Kitchen','Outlook']},
  garden:{title:'Native garden',topic:'Choosing planting on a garden plan',path:'/nz-planting-studio/garden-pool/?view=plan',
    options:['Harakeke','Tī kōuka','Marlborough rock daisy','Hebe','Pōhutukawa','Carex testacea','Mix','Border']},
  roof:{title:'Roof and solar',topic:'Comparing the sun on an example pavilion roof',path:'/roof-solar/?study=pavilion&studyHour=14&tier=low',
    options:Array.from({length:13},(_,i)=>String(8+i).padStart(2,'0')+':00')},
  reef:{title:'Ocean Studio',topic:'Identifying New Zealand reef fish',path:'/ocean/?mode=reef&fish=maomao',
    options:['Blue maomao','Kahawai','Snapper']},
  flight:{title:'Auckland from the air',topic:'Exploring terrain and buildings in the LiDAR flight',path:'/tamaki-from-the-air/'},
  seasons:study('seasons','Backyard Seasons','Testing shade, louvres and pool finishes',schema('yr',{t:[0,100,17],clock:[24,80,54],open:[0,90,36],lining:[0,2,0]})),
  berth:study('berth','Berth to Bay','Discussing a refit, tender outline and return trip',schema('bay',{
    t:[0,100,0],refit:[0,2,0],ext:[0,60,0],length:[200,355,270],beam:[90,180,130],
    margin:[0,150,50],leg:[5,45,22],speed:[5,32,18],burn:[10,320,95]
  })),
  build:study('build','Before You Build','Checking the delivery opening and temporary access',schema('site',{t:[0,100,47],gate:[250,520,350],module:[240,360,300],corridor:[0,1,0],yard:[0,1,0]})),
  stay:study('stay','Stay the Weekend','Choosing a programme and arrival route',schema('stay',{t:[0,100,0],season:[0,3,0],weather:[0,2,0],path:[0,1,1],activity:[0,2,0],group:[1,8,2]}))
}

export function productPath(key){
  const j=Object.hasOwn(journeys,key)&&journeys[key]
  if(!j)return null
  const u=new URL(j.path,'https://lab.assembl.co.nz')
  u.searchParams.set('brief',key)
  return u
}
export function agencyPath(key,option='',token=''){
  if(!Object.hasOwn(journeys,key))return null
  const j=journeys[key]
  const search=new URLSearchParams({visit:key})
  if(j.options?.includes(option))search.set('option',String(j.options.indexOf(option)))
  if(j.codec?.unpack(token))search.set('decision',token)
  return 'https://www.assembl.co.nz/#'+search
}

const hour=q=>String(Math.floor(q/4)).padStart(2,'0')+':'+String(15*(q%4)).padStart(2,'0')
export function interest(params){
  const key=params.get('visit')
  if(!Object.hasOwn(journeys,key))return null
  const j=journeys[key],url=productPath(key)
  const token=params.get('decision'),i=params.get('option')
  const state=j.codec?.unpack(token)
  const option=i!=null&&/^(0|[1-9]\d?)$/.test(i)?j.options?.[Number(i)]:null
  const lines=[]
  if(state){
    url.hash='decision='+j.codec.pack(state)
    const s=state
    if(key==='build'){
      const spare=(s.gate-s.module)*10-300
      lines.push('Illustrative stage '+s.t+'% · '+(s.yard?'east':'west')+' bay · '+(s.corridor?'side route requested':'front path')+'.',
        'Opening '+s.gate*10+' mm · module '+s.module*10+' mm · '+Math.abs(spare)+' mm '+(spare<0?'short':'remaining')+' after 150 mm each side.')
    }else if(key==='seasons'){
      lines.push('Day '+(1+Math.round(s.t*3.64))+' of 2026 · '+hour(s.clock)+' in Auckland · '+s.open+'° louvres.',
        ['Lagoon','Limestone','Basalt'][s.lining]+' lining · example parcel.')
    }else if(key==='berth'){
      lines.push(['Cockpit galley','Flybridge lounge','Both'][s.refit]+' · '+s.ext+' cm platform extension.',
        'Tender '+s.length*10+' × '+s.beam*10+' mm · '+s.margin+' mm per side.',
        'Scenario only · '+s.leg*2+' nm at '+s.speed+' kn and '+s.burn+' L/h total.')
    }else if(key==='stay'){
      lines.push(['Summer','Autumn','Winter','Spring'][s.season]+' · '+['clear','rain','wind'][s.weather]+' · '+s.group+(s.group===1?' guest':' guests')+'.',
        ['Garden','Food','Sketching'][s.activity]+' · '+(s.path?'step-free request to check with a host':'steps')+'.')
    }
  }else if(option){
    lines.push('Last control tried · '+option)
    if(key==='reef')url.searchParams.set('fish',['maomao','kahawai','snapper'][j.options.indexOf(option)])
    if(key==='roof')url.searchParams.set('studyHour',String(parseInt(option,10)+Number(option.slice(3))/60))
  }
  const heading=j.title+' · '+j.topic
  const description=[heading,...lines,state?'Reopen the illustrative decision':'Open the example',url.href].join('\n')
  return {key,title:j.title,topic:j.topic,lines,description,url:url.href}
}
