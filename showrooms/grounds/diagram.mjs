// Vector print companion. Geometry and the planting positions share the model's
// metre coordinates. Only dimension lettering and rules live in page units.
import {layout,beds} from './plan.mjs'

const ns='http://www.w3.org/2000/svg'
const paper='#f7f5eb', ink='#2f4034', fine='#788470'
let nextId=0
const r=n=>Math.round(n*1000)/1000
const title=s=>s.charAt(0).toUpperCase()+s.slice(1)

export function diagram(svg,plan,portrait=false){
  const id='grounds-'+(++nextId)+'-'
  const url=key=>'url(#'+id+key+')'
  const doc=svg.ownerDocument
  function draw(parent,tag,attrs={},text){
    const el=doc.createElementNS(ns,tag)
    for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,typeof v==='number'?r(v):v)
    if(text!=null) el.textContent=text
    parent.appendChild(el)
    return el
  }
  const group=(parent,transform,more={})=>draw(parent,'g',{transform,...more})
  const rect=(parent,x,y,width,height,fill,more={})=>draw(parent,'rect',{x,y,width,height,fill,...more})
  const circle=(parent,cx,cy,rad,fill,more={})=>draw(parent,'circle',{cx,cy,r:rad,fill,...more})
  const path=(parent,d,stroke,width,fill='none',more={})=>draw(parent,'path',{d,fill,stroke,'stroke-width':width,...more})
  const label=(g,x,y,s,size,attrs={})=>draw(g,'text',{x,y,'font-size':size,fill:ink,...attrs},s)
  const use=(g,key,transform)=>draw(g,'use',{href:'#'+id+key,transform})
  const here=(x,y)=>'translate('+r(x)+' '+r(y)+')'
  const stroke=(colour,size)=>({stroke:colour,'stroke-width':size})
  const {pool:p,pavilion:h,deck:d}=layout(plan)
  const {pool,pavilion,garden}=plan
  const W=d.x1-d.x0,D=d.z1-d.z0,timber=plan.paving==='timber'
  const swatch={cedar:'#b37753',charcoal:'#51534b',oak:'#c6a477'}[pavilion?.finish]||'#b37753'
  const plants=beds(d,garden.count,garden.style)
  const edge=plants.length?3.25:.82
  const S=Math.min(644/(W+2*edge),625/(D+2*edge))
  const cx=387,cy=342
  const root=doc.createDocumentFragment()
  const heading='Outdoor site plan'
  draw(root,'title',{id:id+'title'},heading)
  draw(root,'desc',{id:id+'desc'},plan.summary)
  const defs=draw(root,'defs')
  function gradient(name,stops){
    const g=draw(defs,'linearGradient',{id:id+name,x1:'0%',y1:'0%',x2:'87%',y2:'100%'})
    stops.forEach((s,i)=>draw(g,'stop',{offset:i/(stops.length-1),'stop-color':s}))
  }
  function pattern(name,w,l){
    return draw(defs,'pattern',{id:id+name,patternUnits:'userSpaceOnUse',width:w,height:l})
  }
  const tile=pattern('tile',1.2,.6)
  rect(tile,0,0,1.2,.6,'#e6dfcb')
  path(tile,'M0 .6V0H1.2','#b3af9c',.034)
  const board=pattern('board',3.6,.616)
  rect(board,0,0,3.6,.616,'#cfaa81')
  for(let i=0;i<4;i++){
    const z=.154*i
    rect(board,0,z,3.6,.154,['#d0ad86','#d9ba92','#d6b58a','#cfaa81'][i])
    path(board,'M0 '+z+'h3.6M'+(.21+i*.87)+' '+z+'v.154','#936f51',.011)
  }
  const water=pattern('wave',1.16,.55)
  path(water,'M0 .11q.16-.06 .28 0t.29 0t.29 0t.3 0 M.2 .4q.13-.055 .26 0t.29 0','#d1e7db',.019)
  gradient('water',['#8dc5bb','#76b9b3','#489694'])
  gradient('canopy',['#b0ba84','#809461','#697f56'])
  gradient('fern',['#99b38b','#638168','#456852'])
  gradient('olive',['#caCA92','#a1ae72','#929e6d'])
  gradient('pohutukawa',['#718d69','#4e7157','#375541'])

  // A small library of plan symbols. Each instance has the root, rotation,
  // species and crown radius of the corresponding planted specimen.
  for(let shape=0;shape<5;shape++){
    const symbol=draw(defs,'g',{id:id+'plant'+shape})
    const green=['#536e50','#324c35','#405b48','#778052','#43634e'][shape]
    const form=['canopy','pohutukawa','fern','olive','canopy'][shape]
    const n=[11,18,14,19,12][shape]
    const point=(a,f)=>r(f*Math.cos(a))+' '+r(f*Math.sin(a))
    let outline=''
    for(let j=0;j<n;j++){
      const a=j*Math.PI*2/n,b=(j+1)*Math.PI*2/n
      const v=.80+.06*Math.sin(j*2.8+shape)
      if(!j)outline='M'+point(a,v)
      outline+='Q'+point((a+b)*.5,1.10+.14*Math.cos(j*2.23))+' '+point(b,.80+.06*Math.sin((j+1)*2.8+shape))
    }
    circle(symbol,.11,.15,.96,'#334831',{opacity:.16})
    path(symbol,outline+'Z',green,.036,url(form))
    circle(symbol,0,0,.68,'none',{...stroke('#f3f2d6',.019),opacity:.62,'stroke-dasharray':'.12 .06'})
    for(let j=0;j<n;j++){
      const a=360*j/n
      const part=group(symbol,'rotate('+r(a)+')')
      const length=r(.64+.17*Math.cos(j*2.2))
      if(shape===2||shape===3||shape===4){
        path(part,'M.005 0Q.31 -.16 '+length+' .03Q.34 .01 .005 0Z',green,.019,'#dae3bc',{opacity:.67})
      }else{
        path(part,'M.04 0 Q.21 -.04 .39 .025l.21 -.1 M.38 .025l.14 .115',green,.023,'none',{opacity:.81})
        circle(part,length,.02,.105,'#e4e6b5',{opacity:.28})
        if(shape===1&&j%3===0)circle(part,length,-.12,.048,'#d48468')
      }
    }
    circle(symbol,0,0,.089,green)
    circle(symbol,0,0,.035,'#e9e8c2')
  }
  const sheet=group(root,'translate(0 0)',{'font-family':'Arial, Helvetica, sans-serif'})
  rect(sheet,0,0,1100,740,paper)
  const site=group(sheet,here(cx,cy)+' scale('+S+') '+here(-(d.x0+d.x1)/2,-(d.z0+d.z1)/2))
  const planted=group(site,'translate(0 0)',{'data-layer':'planting'})
  const treeKind={pohutukawa:1,ponga:2,ti:2,flax:4,oioi:3,carex:3,lily:4,fern:2,hebe:0}
  // Gentle underplanting washes on the drawing are centred on actual roots.
  for(const a of plants){
    circle(planted,a.x,a.z,a.radius*1.25,'#99a779',{opacity:.21})
  }
  plants.sort((a,b)=>a.height-b.height)
  for(const a of plants){
    const key=treeKind[a.kind]??0
    use(planted,'plant'+key,here(a.x,a.z)+' rotate('+a.seed%360+') scale('+r(a.radius)+')')
  }
  const terrace=group(site,here(d.x0,d.z0))
  rect(terrace,.085,.105,W,D,'#53503c',{opacity:.15})
  rect(terrace,0,0,W,D,url(timber?'board':'tile'),stroke('#6c725b',.035))
  rect(terrace,.09,.09,W-.18,D-.18,'none',stroke('#fff8ef',.04))
  if(p){
    const {length:l,width:w,depth}=pool
    const waterline=group(site,here(p.x0,p.z0),{'data-layer':'pool'})
    rect(waterline,-.28,-.28,l+.56,w+.56,'#f6efdb',stroke('#918973',.02))
    for(const [len,side] of [[l+.56,false],[w,true]]){
      const count=Math.ceil(len/.78)
      for(let i=1;i<count;i++){
        const u=len*i/count
        path(waterline,side?'M-.28 '+u+'h.28M'+l+' '+u+'h.28':'M'+(u-.28)+' -.28v.28M'+(u-.28)+' '+w+'v.28','#afa58c',.012)
      }
    }
    rect(waterline,0,0,l,w,url('water'),stroke('#265b5c',.035))
    rect(waterline,0,0,l,w,url('wave'),{opacity:.64})
    rect(waterline,.075,.075,l-.15,w-.15,'none',stroke('#d4ede0',.021))
    const steps=Math.ceil(depth/.27)-1,run=Math.min(.28*steps,.4*l)
    for(let i=0;i<steps;i++){
      rect(waterline,i*run/steps,0,run/steps,Math.min(1.16,w*.48),'#deeee0',{...stroke('#356a64',.015),opacity:.96-.45*i/steps})
    }
  }
  if(plan.louvre){
    const {width:w,depth:b,finish,angle}=plan.louvre
    const colour={Bronze:'#87664b',Carbon:'#353c40',Chalk:'#ede9db'}[finish]
    const frame=group(site,here(h.x0,h.z0),{'data-layer':'louvres'})
    const n=Math.ceil((b-.26)/.19),pitch=(b-.26)/n
    const face=Math.max(.03,pitch*.98*Math.cos(angle*Math.PI/180))
    for(let i=0;i<n;i++)rect(frame,.13,.13+pitch*(i+.5)-face/2,w-.26,face,colour,stroke(ink,.009))
    rect(frame,.065,.065,w-.13,b-.13,'none',stroke(colour,.13))
    rect(frame,0,0,w,b,'none',stroke(ink,.025))
  }else if(h){
    const {width:w,depth:b,seats}=pavilion
    const kitchen=group(site,here(h.x,h.z),{'data-layer':'pavilion'})
    const side=w/2,back=-b/2
    rect(kitchen,-side,back,w,b,'#59472c',{opacity:.11})
    rect(kitchen,-side,back,w,b,'none',{...stroke('#6b593f',.026),'stroke-dasharray':'.16 .09'})
    const wall=back-(b<3.6?.32:0)+.023,service=Math.min(4.25,Math.max(2.44,w*.565))
    rect(kitchen,-side+.04,wall-.065,w-.08,.13,swatch,stroke('#5b4836',.011))
    for(let x=-side+.11;x<side-.07;x+=.098)path(kitchen,'M'+x+' '+(wall-.06)+'v.12','#fcf3d2',.018)
    rect(kitchen,-service/2,wall+.057,service,.622,'#f8f4e7',stroke('#746958',.027))
    rect(kitchen,-service*.244-.248,wall+.225,.496,.363,'#d8d6c8',{...stroke('#6f7662',.022),rx:.04})
    circle(kitchen,-service*.244,wall+.40,.038,'#787868')
    const grill=service*.23
    rect(kitchen,grill-.294,wall+.18,.588,.416,'#535649')
    for(let i=-4;i<=4;i++)path(kitchen,'M'+(grill+i*.061)+' '+(wall+.20)+'v.37','#ede4d4',.019)
    for(const a of [-1,1])for(const c of [-1,1]){
      rect(kitchen,a*(side-.143)-.11,c*(b/2-.154)-.11,.22,.22,swatch,stroke('#403c2d',.025))
    }
    const dining=group(kitchen,here(0,b<4.2?.10:0))
    const rows=Math.ceil(seats/2),L=Math.min(w-1.6,Math.max(1.26,rows*.63+.14))
    rect(dining,-L/2+.055,-.39,L,.94,'#4d4e39',{opacity:.18,rx:.05})
    rect(dining,-L/2,-.47,L,.94,'#bd895d',{...stroke('#614c36',.026),rx:.056})
    for(let k=1;k<6;k++)path(dining,'M'+(-L/2)+' '+(-.47+k*.94/6)+'h'+L,'#976646',.012)
    for(let i=0;i<seats;i++){
      const n=i%2?seats-rows:rows
      const x=(Math.floor(i/2)-(n-1)*.5)*Math.min(.675,(L-.14)/n)
      const chair=group(dining,here(x,0)+(i%2?' rotate(180)':''),{'data-seat':i+1})
      rect(chair,-.22,.47,.44,.45,'#efe1c1',{...stroke('#6e563f',.024),rx:.09})
      path(chair,'M-.219 .715Q-.292 .997 0 .975Q.292 .997 .219 .715','#684c36',.052)
      circle(chair,0,.26,.139,'#fcf8ea',stroke('#77684d',.019))
      circle(chair,0,.26,.095,'none',stroke('#a99874',.011))
      circle(chair,.19,.11,.043,'#e7e8dc',stroke('#796144',.014))
    }
    circle(dining,0,0,.107,'#78895c')
    circle(dining,-.047,-.026,.066,'#9dac75')
  }

  // Outside measurements describe the terrace, not a surveyed site boundary.
  const measure=(x,y,n,rotate)=>{
    const g=group(sheet,here(x,y)+(rotate?' rotate(-90)':''))
    const half=n*S*.5
    path(g,'M'+(-half)+' 0H'+half,'#68735f',1)
    for(const s of [-1,1]){
      const q=s*half
      path(g,'M'+q+' -8v16 M'+(q-5)+' 5l10 -10',ink,1.3)
    }
    rect(g,-46,-14,92,28,paper)
    label(g,0,6,r(n)+' m',19,{'text-anchor':'middle'})
  }
  measure(cx,cy+(D*.5+edge)*S+29,W,false)
  measure(cx-(W*.5+edge)*S-23,cy,D,true)
  if(!portrait)path(sheet,'M738 54V688','#c4c7b3',1)
  const key=group(sheet,portrait?'translate(32 722)':'translate(780 0)')
  if(!portrait)label(key,0,98,'Site plan',47,{'font-family':'Georgia, Times New Roman, serif','letter-spacing':-1.5})
  const rows=[]
  if(plan.louvre)rows.push([ink,plan.louvre.finish+' louvres',pavilion.width+' × '+pavilion.depth+' m  ·  '+plan.louvre.angle+'° open'])
  else if(pavilion)rows.push([swatch,title(pavilion.finish)+' pavilion',pavilion.width+' × '+pavilion.depth+' m  ·  '+pavilion.seats+' seats'])
  if(pool)rows.push(['#5fa49f','Pool',pool.length+' × '+pool.width+' m  ·  '+pool.depth+' m deep'])
  rows.push([timber?'#c09566':'#cdc2a2',timber?'Timber deck':'Stone terrace',r(plan.deckArea??(W*D-(pool?pool.length*pool.width:0)))+(timber?' m² of decking':' m² of paving')])
  if(garden.count)rows.push(['#6b8457',({lush:'Lush native',native:'Native',coastal:'Coastal'})[garden.style]+' planting',garden.count+(garden.count===1?' plant':' plants')])
  for(let i=0;i<rows.length;i++){
    const [tone,name,description]=rows[i]
    const row=group(key,portrait?here((i%2)*353,Math.floor(i/2)*102)+' scale(1.23)':here(0,148+i*102))
    path(row,'M0 0H272','#c4c7b3',1)
    circle(row,9,35,8,tone)
    label(row,30,42,name,21,{'font-weight':500})
    label(row,30,70,description,18,{fill:'#51634e'})
  }
  if(!portrait){
  const units=S>55?2:4,unit=S*units/4
  path(key,'M0 556H272','#c4c7b3',1)
  label(key,0,598,'SCALE',14,{'letter-spacing':2.8,fill:fine,'font-weight':600})
  for(let i=0;i<4;i++) rect(key,i*unit,621,unit,8,i%2?paper:ink,stroke(ink,1.05))
  for(const i of [0,2,4])label(key,i*unit,655,(i*units/4)+(i===4?' m':''),17,{'text-anchor':i?'middle':'start'})
  }
  svg.setAttribute('viewBox',portrait?'0 0 740 940':'0 0 1100 740')
  svg.setAttribute('preserveAspectRatio','xMidYMid meet')
  svg.setAttribute('role','img')
  svg.setAttribute('aria-labelledby',id+'title '+id+'desc')
  svg.replaceChildren(root)
}
