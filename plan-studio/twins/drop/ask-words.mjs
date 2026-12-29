// Ask the house: what somebody meant, and how the answer is put. Nothing in here draws, measures or guesses a figure: `meant` turns a question into what
// to do about it, and the rest turn what was worked out (src/twin/light/asked.ts) into a sentence. A question it cannot place comes back as one it cannot answer.

// ---- the words it knows
const ROOMS=[[/living|lounge|sitting|family|dining/,['living','lounge','sitting','family','dining','loungeroom']],[/kitchen/,['kitchen','scullery','pantry']],[/study|office/,['study','office']],[/ensuite/,['ensuite']],[/bath/,['bathroom','bath','toilet','loo','wc','shower']],[/hall|entry/,['hall','hallway','entry','entrance','corridor']],[/laundry/,['laundry']],[/garage/,['garage']],[/wardrobe|robe/,['wardrobe','robe','closet']]]
const BED=['bedroom','bedrooms','bed','master','main','guest','spare','kids']
/** what can be painted: the words for it, and the name it has in the model (parts.ts) */
const THINGS=[['floor',['floor','floors','floorboards','boards','flooring','timber floor']],['walls',['wall','walls','paint','painted','room']],['ceiling',['ceiling','ceilings','roof lining']],['the sofa',['sofa','couch','settee','lounge suite']],['the rug',['rug','carpet','mat']],['the kitchen units',['cupboards','cabinets','cabinetry','kitchen units','joinery','kitchen']],['the island',['island']],['the benchtop',['benchtop','bench','countertop','counter','worktop']],['the bedding',['bedding','duvet','sheets','bed']],['the cushions',['cushions','pillows']],['the coffee table',['coffee table']],['the throw',['throw','blanket']],['the door',['door','doors']],['the deck',['deck','decking']],['the wardrobe',['wardrobe doors','wardrobes']],['the window frame',['window frames','window frame','frames']]]
/** colours by the names people use, as the screen has them */
const COLOUR={white:'#f1eee7',cream:'#ece3cf',ivory:'#eee8da',linen:'#e2d8c6',beige:'#d3c3a6',sand:'#d2bd98',stone:'#b9b0a2',grey:'#8f8f8e',gray:'#8f8f8e',charcoal:'#3a3a3c',black:'#1d1c1d',ink:'#1f2230',green:'#4d6b4a',sage:'#93a487',olive:'#6c6b3f',forest:'#27432f',emerald:'#1f6b4c',mint:'#b4d1bd',teal:'#2a6466',blue:'#48698c',navy:'#1f2c47',sky:'#a3c0d6',duck:'#8fb5b3',turquoise:'#3f9a9c',red:'#9e2f28',brick:'#8e4031',rust:'#9c4a2b',terracotta:'#b5603f',clay:'#b07a5c',burgundy:'#5a1f2a',maroon:'#5a1f2a',pink:'#dfa9ad',blush:'#e3c3c1',rose:'#b98089',salmon:'#dd8f7d',peach:'#ecb592',plum:'#4a2740',purple:'#5e4477',lilac:'#b7a5c9',lavender:'#b9b0d0',mauve:'#9f8595',yellow:'#e2bf4a',mustard:'#c1932f',ochre:'#b98232',gold:'#b8923f',orange:'#cf7434',brown:'#62432f',chocolate:'#3f2a20',tan:'#b28d64',caramel:'#a8713f',walnut:'#5b4030',oak:'#b58f63',rimu:'#7d4a2c',kauri:'#a9723f',pine:'#d0ac78',timber:'#a57d55',wood:'#a57d55',wooden:'#a57d55',concrete:'#9b9891',marble:'#e6e3dd'}
/** a colour that only says how light or how dark: it depends on what is being painted */
const TONE={dark:['#3b2a20','#34363a'],darker:['#3b2a20','#34363a'],deep:['#3b2a20','#34363a'],light:['#d9c7a8','#efeae0'],lighter:['#d9c7a8','#efeae0'],pale:['#d9c7a8','#efeae0'],paler:['#d9c7a8','#efeae0'],bright:['#e6dcc8','#f3f0ea'],brighter:['#e6dcc8','#f3f0ea']}
/** things that might go in, at the sizes they usually come in: along, across, how tall, how much room is wanted at their sides and at their ends; and whether a longer one can be had */
export const PUT={table:{word:'table',w:2.4,d:.95,h:.76,sides:.75,ends:.45,long:[1.4,4]},sofa:{word:'sofa',w:2.4,d:1,h:.8,sides:.5,ends:0,long:[1.6,3.6],wall:true},bed:{word:'queen bed',w:1.53,d:2.03,h:1,sides:.6,ends:.6,wall:true},desk:{word:'desk',tag:'Desk',w:1.4,d:.7,h:.75,sides:.8,ends:0,long:[1,2.4],wall:true},piano:{word:'piano',tag:'Piano',w:1.5,d:.62,h:1.25,sides:.9,ends:0,wall:true},grand:{word:'baby grand',tag:'Baby grand',w:1.5,d:1.6,h:1,sides:.8,ends:.3},bookcase:{word:'bookcase',tag:'Bookcase',w:1,d:.35,h:2,sides:.7,ends:0,long:[.6,4],wall:true},cot:{word:'cot',tag:'Cot',w:1.35,d:.75,h:.95,sides:.6,ends:0,wall:true},pingpong:{word:'table tennis table',tag:'Table tennis',w:2.74,d:1.53,h:.76,sides:.9,ends:1.5},pool:{word:'pool table',tag:'Pool table',w:2.6,d:1.45,h:.8,sides:1.5,ends:1.5},armchair:{word:'armchair',tag:'Armchair',w:.85,d:.85,h:.8,sides:.4,ends:.1},treadmill:{word:'treadmill',tag:'Treadmill',w:1.9,d:.85,h:1.4,sides:.5,ends:.6},tree:{word:'Christmas tree',tag:'Tree',w:1.3,d:1.3,h:2.1,sides:.2,ends:.2,tall:true}}
const PUTS=[['pingpong',['table tennis','ping pong','pingpong']],['pool',['pool table','billiard','snooker']],['grand',['grand piano','baby grand','grand']],['tree',['christmas tree','xmas tree','tree']],['piano',['piano']],['bed',['bed','king','queen','double','single']],['sofa',['sofa','couch','settee']],['desk',['desk']],['bookcase',['bookcase','bookshelf','bookshelves','shelves']],['cot',['cot','crib']],['armchair',['armchair','chair']],['treadmill',['treadmill']],['table',['table','dining table']]]
/** mattress sizes sold here */
const BEDS={'super king':[1.83,2.03],'california king':[2.03,2.03],'cal king':[2.03,2.03],'king single':[1.07,2.03],king:[1.67,2.03],queen:[1.53,2.03],double:[1.37,1.88],single:[.92,1.88]}
const SEASON={summer:'12-21',midsummer:'12-21',winter:'06-21',midwinter:'06-21',autumn:'03-20',fall:'03-20',spring:'09-22',january:'01-15',february:'02-15',march:'03-15',april:'04-15',may:'05-15',june:'06-21',july:'07-15',august:'08-15',september:'09-15',october:'10-15',november:'11-15',december:'12-21',christmas:'12-25',xmas:'12-25',easter:'04-05',anzac:'04-25'}
const NUMBER={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,half:.5,quarter:.25}
const PLAIN='what where when which how much many does do did is are was were be if the a an of in on at to for from and or it its my our we i you me this that there here have has had get gets got come comes go goes put make made paint change would could should will can big large long wide tall high deep size area dimensions measure metres metre meters meter square sun sunny sunlight sunshine sunniest shade shady light lights lamp lamps bright brightest dark night evening morning afternoon noon midday dusk sunset sunrise dawn rise rises set sets most least lose loses losing leave leaves land lands fall falls hit hits reach reaches far fit fits fitting room rooms space deck balcony verandah veranda patio outside back show take see look walk up down out away with without real record drawn guess guessed invented view cost price warm cold heat hour hours day days all time year today now tomorrow instead different colour color colours black about still than more less take fill enough stay long after before until through into colder warmer undo reset original again longest shortest smallest biggest any much long gloomy dim roof trim colour'.split(' ')
const VOCAB=new Set([...PLAIN,...BED,...Object.keys(COLOUR),...Object.keys(TONE),...Object.keys(SEASON),...Object.keys(NUMBER),...ROOMS.flatMap(r=>r[1]),...THINGS.flatMap(t=>t[1].flatMap(w=>w.split(' '))),...PUTS.flatMap(t=>t[1].flatMap(w=>w.split(' '))),'super','california'])
/** how many slips of the finger apart two words are: a letter wrong, missing, extra, or two the wrong way round */
export function apart(a,b){const n=a.length,m=b.length;if(Math.abs(n-m)>2)return 9;let p2=[],p=Array.from({length:m+1},(_,j)=>j);for(let i=1;i<=n;i++){const r=[i];for(let j=1;j<=m;j++){let v=Math.min(p[j]+1,r[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,p2[j-2]+1);r.push(v)}p2=p;p=r}return p[m]}
const near=new Map()
function mend(w){
 if(VOCAB.has(w)||w.length<4||/\d/.test(w))return w;if(near.has(w))return near.get(w);let best=w,least=w.length>=7?2.5:w.length>=5?1.9:1.2
 for(const v of VOCAB){if(Math.abs(v.length-w.length)>2||v.length<4)continue;let d=apart(w,v);if(d>2)continue;if(v[0]!==w[0])d+=.6;d+=Math.abs(v.length-w.length)*.1+(v.length<w.length?.35:0);if(d<least){least=d;best=v}}near.set(w,best);return best
}
/** plain lower case, one space between words, slips mended */
export function tidyUp(s){return String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,'').replace(/(\d)\s*(?:m²|m2|sqm)\b/g,'$1 square metres').replace(/(\d)[,](\d)/g,'$1.$2').replace(/[^a-z0-9.:\s]/g,' ').replace(/\.(?!\d)/g,' ').replace(/(\d)([a-z])/g,'$1 $2').replace(/\bcolou?rs?\b/g,'colour').split(/\s+/).filter(Boolean).map(mend).join(' ')}

const has=(s,list)=>list.some(w=>new RegExp(`\\b${w}\\b`).test(s))
/** which of the rooms was meant: its number in `rooms` (names), 'deck', or null */
export function whichRoom(s,rooms){
 if(/\b(deck|balcony|verandah?|patio|outside|outdoors)\b/.test(s))return'deck'
 const low=rooms.map(r=>r.toLowerCase());for(let i=0;i<low.length;i++)if(low[i].length>4&&/\d/.test(low[i])&&s.includes(low[i]))return i
 // (a study with a bed in it is still the study)
 for(const[re,words]of ROOMS)if(has(s,words)&&!(re.source.startsWith('bath')&&/\bbed/.test(s))){const i=low.findIndex(n=>re.test(n));if(i>=0)return i}
 if(has(s,BED.filter(w=>w!=='bed'))||/\bin (the )?bed\b/.test(s)){
  const beds=low.map((n,i)=>[n,i]).filter(([n])=>/bed/.test(n));if(!beds.length)return null;const nth=/\b(second|two|2|guest|spare|kids|other)\b/.test(s)?1:/\b(third|three|3)\b/.test(s)?2:0;const main=beds.find(([n])=>/main|master/.test(n));if(!nth&&main)return main[1];return(beds[nth]??beds[0])[1]
 }
 return null
}
/** a length in metres, out of whatever it was written in; null if there is none */
export function lengthIn(s){
 const w=Object.keys(NUMBER).join('|');let m
 if((m=s.match(/(\d+(?:\.\d+)?)\s*(mm|millimetres?|cm|centimetres?|metres?|meters?|m|foot|feet|ft|seater)\b/))){const n=+m[1],u=m[2];return u.startsWith('mm')||u.startsWith('milli')?n/1000:u.startsWith('c')?n/100:/^f/.test(u)?n*.3048:u==='seater'?null:n}
 if((m=s.match(new RegExp(`\\b(${w})(?: and a (half|quarter))? (metres?|meters?|foot|feet|ft)\\b`)))){const n=NUMBER[m[1]]+(m[2]?NUMBER[m[2]]:0);return/^f/.test(m[3])?n*.3048:n}
 if((m=s.match(/\b(\d+(?:\.\d+)?)\b(?!\s*(am|pm|:|oclock|seater|square))/))&&/\b(table|long|wide|metres?|sofa|desk)\b/.test(s)&&+m[1]>=.5&&+m[1]<=6)return+m[1]
 return null
}
/** two lengths: 1.8 by 0.9 */
const twoIn=s=>{const m=s.match(/(\d+(?:\.\d+)?)\s*(?:m|metres?|meters?)?\s*(?:x|by)\s*(\d+(?:\.\d+)?)/);return m?[+m[1],+m[2]].map(v=>v>20?v/1000:v):null}
/** the hour, 0 to 24, or null; and roughly when in the day, if only that was said */
export function hourIn(s){
 let m;if((m=s.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/))){let h=+m[1]%12;if(m[3]==='pm')h+=12;return h+(+(m[2]??0))/60}
 if(/\b(noon|midday)\b/.test(s))return 12;if((m=s.match(/\bat (\d{1,2})(?::(\d{2}))?\b(?!\s*(metres?|m|by|x)\b)/))||(m=s.match(/\b(\d{1,2}):(\d{2})\b/))||(m=s.match(/\b(\d{1,2}) ?oclock\b/))){let h=+m[1];if(h>24)return null;if(h>=1&&h<=5)h+=12;if(/\b(evening|night|afternoon)\b/.test(s)&&h<12)h+=12;return h+(+(m[2]??0))/60}
 if((m=s.match(new RegExp(`\\bat (${Object.keys(NUMBER).slice(0,12).join('|')})\\b`)))){let h=NUMBER[m[1]];if(h<=5)h+=12;if(/\b(evening|night)\b/.test(s)&&h<12)h+=12;return h}
 return null
}
export const partOf=s=>/\bmorning|dawn|sunrise|breakfast\b/.test(s)?'morning':/\bafternoon\b/.test(s)?'afternoon':/\b(evening|sunset|dinner)\b/.test(s)?'evening':null
export function seasonIn(s){for(const[k,v]of Object.entries(SEASON))if(new RegExp(`\\b${k}\\b`).test(s)&&!(k==='christmas'&&/\btree\b/.test(s))&&!(k==='xmas'&&/\btree\b/.test(s))&&!(k==='may'&&!/\b(in|during|this) may\b/.test(s)))return v;if(/\bshortest day\b/.test(s))return'06-21';if(/\blongest day\b/.test(s))return'12-21';return null}
/** a colour: {hex, word}, or null. `on`: what it is for, since dark boards are brown and dark walls are not */
export function colourIn(s,on){
 const words=s.split(' '),i=words.findIndex(w=>COLOUR[w]);if(i>=0){const w=words[i],t=words[i-1],hex=COLOUR[w];return{hex:/^(dark|deep|darker)$/.test(t)?shade(hex,.5):/^(light|pale|lighter|paler|soft)$/.test(t)?shade(hex,1.55):hex,word:(/^(dark|deep|light|pale|soft)$/.test(t)?t+' ':'')+w}}
 const t=words.find(w=>TONE[w]);return t?{hex:TONE[t][/floor|island|table|door/.test(on??'')?0:1],word:/^(dark|deep)/.test(t)?'dark':/^bright/.test(t)?'bright':'pale'}:null
}
const lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,gam=v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055
/** a colour off the screen as light: red, green and blue, 0 to 1 */
export const linear=hex=>[1,3,5].map(i=>lin(parseInt(hex.slice(i,i+2),16)/255))
/** darker or paler by as much, staying the same colour */
export function shade(hex,k){const c=linear(hex),y=c[0]*.27+c[1]*.6+c[2]*.13;let o=c.map(v=>v*k);if(k>1){const t=Math.min(.86,y*k+.12);o=c.map(v=>v/y*t*.55+t*.45)}return'#'+o.map(v=>Math.round(255*gam(Math.max(0,Math.min(1,v)))).toString(16).padStart(2,'0')).join('')}
const thingIn=(s,coloured=false)=>{for(const[k,words]of THINGS)if(k!=='walls'&&k!=='the kitchen units'&&has(s,words))return k;if(/\b(cupboards|cabinets|cabinetry|kitchen units|joinery)\b/.test(s)||/\bkitchen\b/.test(s)&&!/\b(wall|walls|floor|ceiling|in the kitchen)\b/.test(s))return'the kitchen units';return has(s,['wall','walls'])?'walls':null}
const putIn=s=>{for(const[k,words]of PUTS)if(has(s,words))return k;return null}

/**
 * What somebody meant. `about`: {rooms: names, here: the room they are in, last: what was meant the time before}. Gives {kind, …}:
 *   sun {room, md, h, part, far, shade}   ends {md}   most {md}   paint {thing, hex, word}   back   size {room}   fit {put, w, d, h, room}   night {md, h}   go {room}   made
 *   no {why: 'cost' | 'heat' | 'view' | 'rules' | 'what'}
 */
export function meant(text,about={}){
 const rooms=about.rooms??[],last=about.last??null,s=tidyUp(text),room=whichRoom(s,rooms),md=seasonIn(s),h=hourIn(s),part=partOf(s),out=(kind,o={})=>({kind,said:s,...o})
 if(!s)return out('no',{why:'what'})
 const more=/^(and|what about|how about|or|now|then|in|at|with|same|also|ok|okay|but|a|the|make it|try)\b/.test(s)||s.split(' ').length<=3,sunny=/\b(sun|sunny|sunlight|sunshine|sunniest|shade|shady|daylight)\b/.test(s),fits=/\b(fit|fits|fitting|room for|space for|squeeze|enough (room|space))\b/.test(s)||/\b(put|get|have)\b.*\b(in|here|there)\b/.test(s)&&putIn(s)&&!sunny
 if(/\b(cost|price|dollars?|expensive|cheap|budget|worth|afford|mortgage|rates)\b/.test(s))return out('no',{why:'cost'})
 if(/\b(put|change|go|turn|set)\b.*\bback\b|\bas (it|they) (is|was|were|are)\b|\b(undo|reset|original)\b/.test(s))return out('back')
 if(/\b(made up|make up|makes up|making up|invented|invent|on record|who says|accurate|guess|guessed|guesses|trust|really real)\b/.test(s)||/\b(what|is|are|any|how much)\b.*\b(real|drawn)\b/.test(s))return out('made')
 if(/\b(view|sea|ocean|beach|harbour|water|neighbours?|overlooked)\b/.test(s)&&!sunny)return out('no',{why:'view'})
 if(/\b(warm|warmer|cold|colder|heat|heating|heated|insulation|insulated|energy|power|damp|noise|noisy|quiet)\b/.test(s)&&!sunny)return out('no',{why:'heat'})
 if(/\b(consent|council|legal|allowed|permit|code|boundary|rules?)\b/.test(s))return out('no',{why:'rules'})
 // will it go in
 const put=putIn(s),two=twoIn(s),len=lengthIn(s);if(fits||last?.kind==='fit'&&!sunny&&(put||len&&more||two)&&!/\bhow\b/.test(s)){
  const k=put??(last?.kind==='fit'&&!two?last.put:null),P=k?PUT[k]:null;if(P||two){const o={put:P?k:'block',w:P?.w??1,d:P?.d??1,h:P?.h??1,room:room==='deck'?null:room??(last?.kind==='fit'?last.room:null)};if(k==='bed')for(const[n,b]of Object.entries(BEDS))if(s.includes(n)){[o.w,o.d]=b;o.word=n+' bed';break}if(two&&!(P&&P.long&&two[0]>6))[o.w,o.d]=[Math.max(...two),Math.min(...two)];else if(len&&P?.long)o.w=Math.max(P.long[0]*.6,Math.min(6,len));else if(len&&P?.tall)o.h=len;else if(!len&&last?.kind==='fit'&&last.put===k&&!two&&!o.word)o.w=last.w;return out('fit',o)}
  if(fits)return out('fit',{put:null,room})
 }
 // how big it is
 if(/\bhow (big|large|long|wide|tall|high|deep)\b|\b(size|dimensions?|square|area|measurements?|floor area)\b|\bceiling (height|high)\b|\bhow high\b/.test(s)&&!sunny)return out('size',{room:room??null,high:/\b(ceiling|tall|high|height)\b/.test(s)})
 // in another colour
 const thing=thingIn(s,!!colourIn(s)),c=colourIn(s,thing??(last?.kind==='paint'?last.thing:null)),asIf=/\b(if|paint|painted|make|made|change|were|was|be|with|in|instead|had|try|want|like)\b/.test(s)
 // (is the kitchen dark? is about its light, and make the kitchen dark is about its colour)
 const wonders=room!==null&&/^(is|are|isnt|does|do|will|wont|how|why|whens?|would)\b/.test(s)&&!/\b(if|paint|painted|make|made|were|was|colour|with)\b/.test(s)&&!s.split(' ').some(w=>COLOUR[w])
 if(c&&thing&&!wonders&&(asIf||!sunny)&&!(room!==null&&/\bnight\b/.test(s)))return out('paint',{thing,...c});if(c&&last?.kind==='paint'&&!sunny&&!/\bnight\b/.test(s))return out('paint',{thing:last.thing,...c});if(c&&/\b(paint|painted|colour)\b/.test(s))return out('paint',{thing:'walls',...c});if(thing&&/\b(colour|different|change)\b/.test(s)&&!sunny)return out('paint',{thing,hex:null,word:null})
 if(thing&&last?.kind==='paint'&&last.hex&&more&&!sunny)return out('paint',{thing,hex:last.hex,word:last.word})
 // when it comes up and goes down
 if(/\b(sunset|sunrise)\b/.test(s)&&/\b(when|what|time)\b/.test(s)||/\b(when|what time)\b.*\bsun\b.*\b(set|sets|rise|rises|go down|goes down|come up|comes up)\b/.test(s))return out('ends',{md})
 // the sun
 if(/\b(which|what)\b.*\b(room|rooms)\b.*\b(sun|sunny|sunniest|light|bright|brightest|shade|dark|darkest)\b|\bmost sun\b|\bsunniest\b|\bbrightest\b|\bwhere.*most (sun|light)\b/.test(s)&&room===null)return out('most',{md})
 if(sunny||/\b(light)\b/.test(s)&&/\b(land|lands|fall|falls|come|comes|get|gets|reach|reaches|morning|afternoon|when|where|much)\b/.test(s))return out('sun',{room:room??(last?.kind==='sun'&&more?last.room:null),md:md??(last?.kind==='sun'&&more?last.md:null),h,part,far:/\b(how far|how deep)\b/.test(s),shade:/\b(shade|shady|lose|loses|losing|leave|leaves|last)\b/.test(s)})
 if(room!==null&&/\b(dark|gloomy|bright|light|dim)\b/.test(s)&&!/\bnight\b|\bafter dark\b/.test(s))return out('sun',{room,md,h,part,shade:false})
 // after dark
 if(/\b(night|nighttime|after dark|lamps?|lights on|dusk)\b/.test(s)||part==='evening'&&last?.kind!=='sun')return out('night',{md,h,room:room==='deck'?null:room})
 // only a time, or only a place: the same question again, there or then
 if((md||h!==null||part)&&(last?.kind==='sun'||last?.kind==='most'))return last.kind==='most'&&h===null&&!part?out('most',{md}):out('sun',{room:room??last.room??null,md:md??last.md??null,h,part});if(md||h!==null||part)return out('sun',{room,md,h,part})
 if(room!==null&&more&&last&&/^(sun|size|fit|night)$/.test(last.kind)&&!/\b(show|take|go|walk)\b/.test(s))return out(last.kind,{...last,said:s,room});if(room!==null&&(more||/\b(show|take|go|see|look|walk|visit)\b/.test(s)))return out('go',{room})
 return out('no',{why:'what'})
}

// ---- how it is put
export const cap=t=>t?t[0].toUpperCase()+t.slice(1):t
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December']
/** an hour as a clock says it, to the nearest quarter: 6:15 am, noon. `bare`: without am or pm, where the other end of a stretch has it */
export function clock(h,bare=false,to=15){const m=Math.round(h*60/to)*to,H=Math.floor(m/60)%24,M=m%60;if(H===12&&!M&&!bare)return'noon';return`${(H+11)%12+1}${M?':'+String(M).padStart(2,'0'):''}${bare?'':H<12?' am':' pm'}`}
/** the time of year, in the middle of a sentence */
export const when=md=>({'12-21':'in midsummer','06-21':'in midwinter','03-20':'in autumn','09-22':'in spring','12-25':'on Christmas Day'})[md]??`in the middle of ${MONTHS[+md.slice(0,2)-1]}`
/** a room as people call it */
export const called=name=>{const n=String(name).replace(/ and dining$/i,' room').replace(/^living$/i,'living room');return/^(bedroom|bed|room) ?\d/i.test(n)?n.toLowerCase():'the '+n.toLowerCase().replace(/\bwc\b/g,'WC')}
/** a room as a label */
export const titled=name=>{const n=String(name).replace(/ and dining$/i,'');return n===n.toUpperCase()&&n.length>3?cap(n.toLowerCase()).replace(/\bwc\b/gi,'WC'):n}
/** the stretches of the day that a floor has the sun: [from, to] in hours, out of how much of it is lit each quarter of an hour. A sliver does not count, a gap of half an hour does not break a stretch, and nor does sun that comes and goes through trees */
export function stretches(patches,size,least){
 const few=least??Math.min(Math.max(.3,size*.02),Math.max(.1,Math.max(0,...patches.map(p=>p.area))*.3)),out=[];let thin=true;for(const p of patches){if(p.area<few*.25)thin=true;if(p.area<few)continue;const l=out.at(-1);if(l&&(p.h-l[1]<.8||!thin))l[1]=p.h;else out.push([p.h,p.h]);thin=false}
 return out.filter(([a,b])=>b-a>=.25)
}
const HOURS=['','an hour','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'],hours=v=>{const q=Math.round(v*4)/4;if(q<.8)return`${Math.max(5,Math.round(v*60/5)*5)} minutes`;const w=Math.floor(q),f=q-w,n=HOURS[w]??w;return w===1?n+(f===.25?' and a quarter':f===.5?' and a half':f===.75?' and three quarters':''):`${n}${f===.25?' and a quarter':f===.5?' and a half':f===.75?' and three quarter':''} hours`}
const num=(v,d=1)=>{const t=v.toFixed(d);return d?t.replace(/\.?0+$/,''):t},metres=(v,d=1)=>v<.97?`${Math.round(v*20)*5} cm`:`${num(v,d)} ${Math.abs(v-1)<.05?'metre':'metres'}`
const share=f=>f>.9?'nearly all':f>.72?'three quarters':f>.6?'two thirds':f>.45?'half':f>.29?'a third':f>.22?'a quarter':f>.17?'a fifth':f>.12?'a seventh':f>.07?'a tenth':'a corner'
/** the sun on a floor over a day: {name, md, spans: stretches, most: hours, other: {md, spans} a time of year when it does get some} */
export function sunSay({name,md,spans,most,other}){
 const W=cap(when(md)),R=called(name);if(!spans.length){const o=other?.spans?.[0];return`${W} no sun gets into ${R}.${o?` ${cap(when(other.md))} it does, from ${stretch(o)}.`:''}`}
 let a=longestOf(spans),b=longestOf(spans.filter(s=>s!==a));if(b&&b[1]-b[0]>=1&&b[0]<a[0])[a,b]=[b,a];const again=!b?'':b[1]-b[0]<1?`, with a little ${b[0]<a[0]?'at':'more at'} ${clock(b[0])}`:`, and again from ${stretch(b)}`
 return`${W} the sun is in ${R} from ${stretch(a)}${again}. ${most>=.8?`The sunniest spot gets ${hours(most)}.`:`No spot has it for more than ${hours(Math.max(.12,most))}.`}`
}
/** the sun on a floor in one part of the day: {name, md, part, spans: in that part, all: in the whole day} */
export function partSay({name,md,part,spans,all}){
 const R=called(name),W=when(md);if(spans.length)return`Yes. ${cap(W)} the sun is in ${R} from ${stretch(spans[0])}.`
 const next=longestOf(all);return`Not in the ${part}. ${next?`${cap(W)} the sun is in ${R} from ${stretch(next)}.`:`${cap(W)} no sun gets into ${R} at all.`}`
}
const stretch=([a,b])=>`${clock(a,(a<12)===(b<12)&&clock(b)!=='noon')} until ${clock(b)}`
/** the sun on a floor at an hour: {name, md, h, lit: the share of the floor, deep: metres in from the glass, spans} */
export function hourSay({name,md,h,lit,deep,spans}){
 const R=called(name),W=when(md);if(lit<.012){const next=spans.find(s=>s[0]>h),was=[...spans].reverse().find(s=>s[1]<h);return`At ${clock(h)} ${W} there’s no sun in ${R}.${next?` It gets there at ${clock(next[0])}.`:was?` It left at ${clock(was[1])}.`:''}`}
 return`At ${clock(h)} ${W} the sun reaches ${metres(deep)} into ${R} and covers ${share(lit)} of ${lit>.12?'the floor':'it'}.`
}
/** the sun on a deck: {md, spans, half: when half of it has gone into shade} */
export function deckSay({md,spans,half}){const W=cap(when(md));if(!spans.length)return`${W} the deck gets no sun at all.`;const a=spans[0][0],b=spans.at(-1)[1];return`${W} the deck has sun from ${clock(a)}. ${half&&half<b-.4?`Half of it is in shade by ${clock(half)}, and the last of the sun goes at ${clock(b)}.`:`The last of it goes at ${clock(b)}.`}`}
/** the longest of some stretches */
export const longestOf=s=>s.reduce((x,v)=>!x||v[1]-v[0]>x[1]-x[0]?v:x,null)
/** the rooms by how much sun they get: [{name, sum, spans}], most first */
export function mostSay({md,list}){const[a,b]=list,W=cap(when(md));if(!a||a.sum<=0)return`${W} no room gets any sun.`;const by=b&&b.sum>0?a.sum/b.sum:99;return`${cap(called(a.name))}${by>2.2?', by a long way':by>1.3?', comfortably':', but only just'}. ${W} the sun is in there from ${stretch(longestOf(a.spans)??[a.from,a.to])}${b&&b.sum>0?`. ${cap(called(b.name))} is next`:''}.`}
export const endsSay=({md,up,down})=>`${cap(when(md))} the sun comes up at ${clock(up,false,1)} and sets at ${clock(down,false,1)}.`
const NAMES={floor:['A','floor'],walls:['','walls'],ceiling:['A','ceiling'],'the sofa':['A','sofa'],'the rug':['A','rug'],'the kitchen units':['A','kitchen'],'the island':['A','island'],'the benchtop':['A','benchtop'],'the bedding':['','bedding'],'the cushions':['','cushions'],'the coffee table':['A','coffee table'],'the throw':['A','throw'],'the door':['','doors'],'the deck':['A','deck'],'the wardrobe':['A','wardrobe'],'the window frame':['','window frames']}
/** a thing in a colour: a dark floor, sage walls */
export function painted(thing,word){const[a,n]=NAMES[thing]??['A',thing.replace(/^the /,'')];return`${a?(/^[aeiou]/.test(word)?'an ':'a '):''}${word} ${n}`}
const SAID={floor:'the floor',walls:'the walls',ceiling:'the ceiling','the kitchen units':'the kitchen','the benchtop':'the benchtop','the door':'the doors','the window frame':'the window frames'}
/** a thing in a question: what if … was, or were */
export const asThing=t=>SAID[t]??t,many=t=>/^(walls|the door|the cushions|the window frame)$/.test(t)
/** what had to be taken out, by the names of the sets it came in */
export const inWay=names=>names.length!==1?'the furniture':/sofa/i.test(names[0])?'the sofa':/\bbed\b/i.test(names[0])?'the bed':/desk/i.test(names[0])?'the desk':/table/i.test(names[0])?'the table':'the furniture'
/** what the colours do to the light in a room: {all: [{thing, word}] whatever is painted, keeps: the share of its light the room keeps, tint: how much of its red, green and blue, name, h, md} */
export function paintSay({all,keeps,tint,name,h,md,lit}){
 const c=Math.round((1-keeps)*100),list=all.map(a=>painted(a.thing,a.word)),what=cap(list.length>1?`with ${list.slice(0,-1).join(', ')} and ${list.at(-1)}`:list[0]),R=called(name),warm=tint?tint[0]/Math.max(.01,tint[2]):1,at=lit?' That’s with the lamps on.':` That’s at ${clock(h)} ${when(md)}.`
 if(list.length>1)return Math.abs(c)<=2?`${what}, ${R} would have much the same light.${at}`:`${what}, ${R} would ${c>0?'lose':'gain'} ${Math.abs(c)}% of its light.${at}`
 if(Math.abs(c)<=2)return`${what} would hardly change the light in ${R}.${at}`
 return c>0?`${what} would take ${c}% of the light out of ${R}${warm>1.12?', and warm up what’s left':warm<.86?', and cool what’s left':''}.${at}`:`${what} would give ${R} ${-c}% more light${warm>1.12?', and warmer':warm<.9?', and cooler':''}.${at}`
}
/** the area inside an outline: [[x, z], …] */
export const areaOf=p=>Math.abs(p.reduce((s,[x,z],i)=>{const[a,b]=p[(i+1)%p.length];return s+x*b-a*z},0)/2)
export const backSay=()=>'As it was drawn.'
/** a room's size: {name, w, d, high: [lowest, highest]} */
export function sizeSay({name,w,d,high},tall=false){
 const area=w*d,c=high?high[1]-high[0]>.12?`The ceiling climbs from ${metres(high[0])} to ${num(high[1])}`:`The ceiling is ${metres(high[1])} up`:'',a=`${cap(called(name))} is ${metres(Math.max(w,d),2)} by ${num(Math.min(w,d),2)}, which makes ${num(area,area<10?1:0)} square metres`
 return tall&&c?`${c} in ${called(name)}. ${a.replace(/^the/,'The')}.`:`${a}.${c?` ${c}.`:''}`
}
/**
 * Whether something goes in: {word, w, long: whether it has a length worth saying, name, fits, room: metres of clear floor beside it, swap: it fits once the
 * furniture is out, then: the clear floor in that case, beside: the longest that goes in as things are, best: the longest that would go, high: too tall, and by how much}
 */
export function fitSay(r){
 const it=r.long?`a ${num(r.w)} metre ${r.word}`:`${/^[aeiou]/.test(r.word)?'an':'a'} ${r.word}`,R=called(r.name),free=m=>m>=1.15?'plenty of room to walk round it':m>=.55?`${metres(m)} to walk round it`:`${metres(m)} beside it`
 if(r.tooHigh)return`No. ${cap(it)} is ${metres(r.tooHigh)} taller than the ceiling in ${R}.`
 if(r.fits)return`Yes. ${cap(it)} goes in ${R} with ${free(r.room)}.`
 if(r.swap)return`Not with ${r.inway??'the furniture'} there${r.beside?`: the longest that goes in beside it is ${metres(r.beside)}`:''}. Take that out and ${it} fits, with ${free(r.then)}.`
 return`No. ${r.best?`The longest that goes in ${R} is ${metres(r.best)}.`:`${cap(it)} won’t go in ${R}, even with everything else out.`}`
}
export const nightSay=({name,h,md})=>`${cap(called(name))} at ${clock(h)} ${when(md)}, with the lamps on.`
export const madeSay='The walls, the windows, the deck and the land are from the plans. The furniture, the colours and the garden are ours.'
/** an answer in one line, for over the picture: the first sentence, with the one after it when the first is only a yes or a no */
export const brief=t=>{const p=String(t).replace(/([.!?]) (?=[A-Z])/g,'$1\n').split('\n'),n=/^(Yes|No|Not in the \w+)\.$/.test(p[0])&&p[1]?2:1;return p.slice(0,n).join(' ').replace(/, with a little (more )?at [^,.]+\.$/,'.')}
/** what it says when it cannot answer */
export const NO={what:'That one’s beyond it. It knows this house’s light, its colours and its sizes.',cost:'No prices in here. The drawings don’t have any, and it won’t guess.',heat:'It follows light, not heat, so it can’t say yet.',view:'It can’t judge a view yet. It can take you to the window.',rules:'That’s one for the council or your architect. It only knows the house.'}
