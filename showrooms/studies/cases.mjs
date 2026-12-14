import {garden,seasons,tiles,stone,stamp} from './seasons.mjs'
import {date,berth,passage,refits,building,assembly,sites,paths,stay,weekend,seasons as months,weather,access,pastimes} from './models.mjs'
import {horizon} from './horizon.mjs'
const choice=(key,title,labels,colours)=>({key,title,labels,colours})
const adjust=(key,title,unit,step=1,hint='')=>({key,title,format:typeof unit==='string'?x=>x+unit:unit,step,hint})
const group=(title,...fields)=>({title,fields})
const cm=x=>(x/100).toFixed(2)+' m'

export const studies={
  seasons:{
    title:'Backyard Seasons',id:'02',buyer:'Outdoor suppliers',codec:seasons,read:garden,
    question:'Where will the shade fall?',intro:'Open the canopy over lunch. Move from January to June and see how far the sun reaches across the deck.',
    timeline:'Day of year',ticks:['Jan','Apr','Jul','Oct','Dec'],duration:12500,
    moment:'Winter lunch',preset:{t:47,clock:50,open:70},
    alternative:'Summer lunch',compare:{t:2,clock:54,open:0},
    fields:[adjust('open','Louvre angle','°',1,'0° closes the canopy. 90° turns the blades upright.'),
      adjust('clock','Local time',stamp),choice('lining','Pool lining',tiles,stone)],
    caution:'Illustrative Auckland parcel. Clear-sky geometry only. Ask for a measured site check before specifying.',
    method:[
      ['Site and sky','The example is 12 × 10 metres, north up in plan. The sun is calculated for 2026 at 36.8485° S, 174.7633° E using the Roof Solar ephemeris and Auckland clock changes. The weather is assumed clear.'],
      ['Light and shade','A grid of 621 rays per area tests the house, fences and 14 rotating canopy blades. Posts, people, plants, neighbouring buildings and diffuse light are excluded. Each figure is a sample of the selected instant. The diagram shows the sample grid.'],
      ['Roof trade-off','The angle factor compares direct sunlight on a 22° north-facing plane with a plane perpendicular to the sun. It varies with sun position. Turning the louvres changes shade under the canopy only. This is not a generation or financial estimate.'],
      ['Regional terrain','An overview of the LINZ terrain model supplies bare-earth elevation over 0.5–9.5 km in 5° sectors from grid north. Terrain is scaled back to its actual height. The model excludes local obstructions and makes no correction for grid convergence. Dataset prepared '+horizon.built.slice(0,10)+'.'],
      ['Attribution',horizon.terrain+'. Water mask from '+horizon.waterMask+'. The terrain overview has been reduced to skyline angles.']
    ],
    sources:[[horizon.source,'LINZ elevation source'],['https://creativecommons.org/licenses/by/4.0/','CC BY 4.0'],['https://www.openstreetmap.org/copyright','OpenStreetMap contributors'],['https://gml.noaa.gov/grad/solcalc/solareqns.PDF','Solar geometry reference'],['./horizon.mjs','Derived horizon and sample counts']],
    further:['/roof-solar/?study=pavilion&studyHour=14&tier=low','Study a pavilion roof']
  },
  berth:{
    title:'Berth to Bay',id:'03',buyer:'Boatbuilders and yards',codec:berth,read:passage,
    question:'Can the tender come too?',intro:'Try the refit at the berth. Allow room around the tender, then play a return trip towards Man O’ War.',
    timeline:'Return journey',ticks:['Berth','Outbound','Bay','Return','Berth'],duration:14000,
    moment:'At the bay',preset:{t:56},alternative:'See the refit',compare:{t:0},
    fields:[choice('refit','Refit',refits),adjust('ext','Platform extension',' cm',1,'At the original size and clearance, 14 cm uses all the space.'),
      group('Tender and clearance',adjust('length','Length across platform',cm),adjust('beam','Beam fore and aft',cm),adjust('margin','Allowance per side',' mm',5)),
      group('Distance, speed and fuel',adjust('leg','Distance each way',' nm'),adjust('speed','Average speed',' kn'),adjust('burn','Total burn rate',' L/h'))],
    caution:'A schematic scenario. No chart, fuel advice, load rating, engineering approval or navigation guidance.',
    method:[
      ['A refit conversation','The hull uses the studio’s 20.4 × 5.5 m concept stations. The aft rectangle between the stair edges is 2.874 m wide and 1.26 m deep before extension. The tender lies athwartships. The shown allowance is deducted from both sides on each axis.'],
      ['What is excluded','The drawing uses bounding dimensions. A yard needs to check curves, weights, trim, deck structure, doors, supports, equipment and safe handling. The refit changes the seating and galley, independently of the platform.'],
      ['Passage assumptions','The island scene is schematic and carries no geographic positions. The destination is a story prompt. The base case on '+date+' assumes two 22 nm legs, a constant 18 knots and 95 litres per hour in total. These are editable example inputs, with no measured vessel benchmark or real route implied.'],
      ['Arithmetic','Underway time is twice the leg distance divided by speed. Fuel is time multiplied by the total hourly rate. Both exclude reserve, weather, tides, manoeuvring and stops. The animation is compressed in time.']
    ],
    sources:[['../../architecture/yacht/src/model.mjs','Hull stations'],['../../architecture/yacht/src/equipment.mjs','Studio platform calculation']],
    further:['/architecture/yacht/?view=helm&time=sunset','Compare the helm in Yacht Studio']
  },
  build:{
    title:'Before You Build',id:'04',buyer:'Builders and modular suppliers',codec:building,read:assembly,
    question:'Who can get through?',intro:'Follow two modules from the street to the foundations. Compare openings and flag the pedestrian change before agreeing a delivery window.',
    timeline:'Construction phase',ticks:['Set out','Base','Delivery','Roof','Handover'],duration:14000,
    moment:'Delivery day',preset:{t:47},alternative:'See handback',compare:{t:100},
    fields:[choice('yard','Set-down area',sites),adjust('gate','Gate opening',cm,5),adjust('module','Module width',cm,5),choice('corridor','Pedestrian option',paths)],
    caution:'Fictional site. No surveyed dimensions or consent, traffic plan, lift plan or compliance assessment.',
    method:[
      ['Example site','The 13 × 12 m model and its module dimensions are illustrative. The opening, module and set-down positions are test values. No drawings, property records or consent documents were used.'],
      ['Decision rule','Subtract module width and 150 mm on either side from the gate opening. A negative remainder holds the example delivery at the gate. Later phases illustrate a resolved design. A non-negative result checks only one width.'],
      ['The walking route','The model closes the front path for delivery and placement. A dotted alternative can be requested for review. Both the working zone and pedestrian line are illustrative. Access must be agreed by the responsible parties before work.'],
      ['Sequence','The time control moves through six relative phases. It is not a critical-path programme. No equipment, capacity, structural or operational recommendation is made.']
    ],
    further:['/plan-studio/twins/drop/?example=1&tier=low','Open an example plan in 3D']
  },
  stay:{
    title:'Stay the Weekend',id:'05',buyer:'Lodges and venues',codec:stay,read:weekend,
    question:'What if it rains?',intro:'Arrive on Friday and leave at midday Sunday. Set the weather, choose an interest and see which parts of the weekend move under cover.',
    timeline:'Weekend clock',ticks:['Fri 4 pm','Sat 6 am','Sat 9 pm','Sun noon'],duration:15500,
    moment:'A rainy lunch',preset:{t:50,weather:1},alternative:'Clear afternoon',compare:{t:50,weather:0},
    fields:[choice('season','Season',months),choice('weather','Weather',weather),choice('path','Arrival',access),choice('activity','Afternoon',pastimes),adjust('group','Guests','')],
    caution:'Fictional lodge and programme. No availability, forecast, tide or verified access information. Confirm details with the host.',
    method:[
      ['The stay','The buildings, gardens and facilities are original examples. This is not a listing. No owner, live availability, safety or access claim is implied.'],
      ['Light and weather','The clock covers 44 hours from Friday at 16:00. It uses representative seasonal solar positions for Auckland in 2026. Weather is your scenario selection. Rain and wind move the outdoor afternoon activity inside.'],
      ['Access','The step-free request selects the illustrated veranda route and garden terrace. It records a preference for the host to confirm. Slopes, doors, toilets, surfaces and emergency access have not been assessed.'],
      ['Programme','The itinerary is an example to discuss. Group size is carried into the brief, without checking capacity or making a booking.']
    ],
    further:['/showrooms/coastal-house/','Explore a room before arrival']
  }
}
export function selection(id){
  return Object.hasOwn(studies,id)?studies[id]:studies.seasons
}
export function brief(study,s,d,url){
  return [study.title+' · '+study.buyer,'Illustrative decision · '+date,d.headline,'',
    ...d.metrics.map(([value,key])=>key+' — '+value),'',...d.notes,'',d.ask,'',study.caution,'',url].join('\n')
}
