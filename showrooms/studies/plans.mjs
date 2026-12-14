import {lot,stone} from './seasons.mjs'
import {track,point} from './models.mjs'

const ink='#372535',sand='#d0aa82',pine='#536f55',teal='#1e625f',plum='#883f44',white='#fffdfb'
const rect=(x,z,w,h,c,stroke='none',r=0,opacity=1)=>'<rect x="'+x+'" y="'+z+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+stroke+'" stroke-width=".025" opacity="'+opacity+'"/>'
const line=(x,z,a,b,c=ink,w=.045,dash='')=>'<line x1="'+x+'" y1="'+z+'" x2="'+a+'" y2="'+b+'" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'"/>'
const text=(x,y,s,c=ink,sz=.36)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+c+'" font-size="'+sz+'" font-family="Instrument, sans-serif" font-weight="500">'+s+'</text>'
const circle=(x,y,r,c,stroke='none',opacity=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+stroke+'" stroke-width=".03" opacity="'+opacity+'"/>'
const range=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const poly=(points,c,width,dash='')=>'<polyline fill="none" points="'+points.map(a=>a.join(',')).join(' ')+'" stroke="'+c+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'" stroke-linejoin="round"/>'
function plan(body,width=17,height=14){
  return '<svg viewBox="'+[-width/2,-height/2,width,height].join(' ')+'" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g transform="translate(0 .35)">'+body+'</g></svg>'
}
function shade(rectangle,grid){
  const [l,r,b,t]=rectangle,w=(r-l)/grid.cols,h=(t-b)/grid.rows
  return range(grid.rows,j=>{
    let s=''
    for(let i=0;i<grid.cols;i++){
      if(grid.cells[j*grid.cols+i])continue
      const start=i
      while(i+1<grid.cols&&!grid.cells[j*grid.cols+i+1])i++
      s+=rect(l+start*w,b+j*h,(i-start+1)*w+.012,h+.012,'#162a3d','none',0,.43)
    }
    return s
  })
}
const plants=(x,z,n=5,r=.32)=>range(n,i=>circle(x+i*r*1.32,z+.1*Math.sin(i*2.1),r*(.8+Math.cos(8*i)*.19),[pine,'#9b9c59','#375b48'][i%3],white))
function garden(s,d){
  const v=d.sun.dir
  const arc=range(49,i=>{const a=i/48*Math.PI;return circle(5.5*Math.cos(a),-4.12-1.6*Math.sin(a),.026,'#97866e')})
  const sun=circle(v[0]*5.5,-4.12-1.6*Math.max(0,-v[2]),.195,d.sun.light?'#b87312':'#a5a596',white)
  const compass=line(-6.62,-4.53,-6.62,-3.67)+poly([[-6.8,-4.28],[-6.62,-4.64],[-6.44,-4.28]],ink,.04)+text(-6.62,-4.91,'N')
  const deck=rect(-4.85,-1.2,5,3.22,sand)+range(21,i=>line(-4.85,-1.2+.152*i,.15,-1.2+.152*i,'#ae8460',.013))+shade(lot.deck,d.deck)
  const pool=rect(.6,-4.15,3.91,5.55,'#f0ebdd',ink,.14)+rect(.84,-3.91,3.43,5.07,stone[s.lining],ink,.065)+shade(lot.pool,d.pool)
  const roof=rect(-5.6,2.02,11.05,2.81,'#495555')+range(36,i=>line(-5.51+i*.305,2.07,-5.51+i*.305,4.8,'#72817c',.016))
  const furniture=rect(-3.65,-.12,2.67,.89,white,ink,.15)+range(6,i=>circle(-3.27+(i%3)*.955,i<3?-.42:1.08,.231,white,ink))
  return plan(rect(-6,-5,12,10,'#d9dfc9',ink)+arc+sun+compass+plants(-5.55,-4.17,9,.43)+plants(5.16,-4.18,1,.47)+deck+pool+roof+furniture+
    text(-2.3,-.72,'Deck · '+d.deck.percent+'%',white)+text(2.55,-1.21,'Pool · '+d.pool.percent+'%',white)+
    text(0,3.5,'North-facing roof · '+d.roof+'%',white)+text(0,5.67,'Shade sample  /  '+s.open+'° blades  /  12 × 10 m',ink,.34))
}
function passage(s,d){
  const k=1.91,W=d.fit.across*k,D=d.fit.depth*k
  const m=d.fit.ok?teal:plum
  const body=rect(-6.7,-5.4,13.4,10.5,'#c9e0dc',teal,.25)+
    '<path d="M -4.3 -2.4 L -4.3 -5 Q 0 -6.1 4.3 -5 L 4.3 -2.4 Z" fill="'+white+'" stroke="'+ink+'" stroke-width=".04"/>'+
    text(0,-4.09,'20.4 m concept · '+(s.refit===0?'Cockpit galley':s.refit===1?'Flybridge lounge':'Both refits'))+
    rect(-W/2,-2.4,W,D,sand,ink,.04)+
    range(2,i=>rect(i?W/2:-W/2-.83,-2.4,.83,D,white,ink)+range(5,j=>line(i?W/2:-W/2-.83,-2.4+j*D/5,i?W/2+.83:-W/2,-2.4+j*D/5)))+
    rect(-d.fit.length*k/2,-2.4+D/2-d.fit.beam*k/2,d.fit.length*k,d.fit.beam*k,'#f8f6f0',m,.61)+
    rect(-(d.fit.length+s.margin/500)*k/2,-2.4+D/2-(d.fit.beam+s.margin/500)*k/2,(d.fit.length+s.margin/500)*k,(d.fit.beam+s.margin/500)*k,'none',m)+
    text(0,-2.24+D/2,d.fit.length.toFixed(2)+' × '+d.fit.beam.toFixed(2)+' m',m,.39)+
    text(0,1.98,d.status+'  /  '+d.gap+' mm',m,.39)
  const pos=(u)=>{const [x,y]=point(u);return [1.34*x,3.49+.51*y]}
  const [x,y]=pos(d.leg)
  return plan(body+poly(track.map(t=>pos(t[0])),teal,.05,'.13 .1')+
    poly(Array.from({length:36},(_,i)=>pos(i/35*d.leg)),teal,.08)+
    circle(x,y,.16,plum,white)+text(-4.9,4.7,'Berth')+text(4.78,3.5,'Man O’ War')+text(0,5.72,'Schematic journey  /  '+d.nm+' nm return'))
}
function site(s,d){
  const zone=d.working,gate=d.gateX,cor=d.working?(s.corridor?'#196557':plum):teal
  const bound=d.working&&s.corridor?5.26:6.36
  const base=rect(-6.5,-6,13,12,'#e0d7c3',ink)+rect(-6.5,3.3,13,2.7,'#b3b5b2')+rect(-6.5,2.07,13,1.23,white)+
    (d.ix===5?'':line(-bound,1.96,gate-d.gate/2,1.96,ink,.13)+line(gate+d.gate/2,1.96,bound,1.96,ink,.13))+
    line(-6.5,4.72,6.5,4.72,white,.04,'.61 .42')+plants(-5.8,-5.37,18,.49)
  const pad=range(2,i=>rect((i?d.otherX:d.targetX)-d.w/2,-3.58,d.w,4.22,d.ix===0?'none':d.ix>3?'#8a7356':'#bcad96',ink))
  const envelope=zone?circle(gate,.53,3.82,'#c87039','#a5572b',.24):''
  const placed=range(d.placed,i=>rect((i?d.otherX:d.targetX)-d.w/2,-3.58,d.w,4.22,teal,ink,.69))
  const load=placed+(zone?rect(d.mx-d.w/2,d.mz-2.11,d.w,4.22,d.blocked?plum:teal,ink)+text(d.mx,d.mz,'Module '+(d.placed+1),white):'')
  const walk=d.working&&s.corridor?[[-6,2.68],[-5.84,2.68],[-5.84,-4.51],[5.84,-4.51],[5.84,2.68],[6,2.68]]:[[-6,2.68],[6,2.68]]
  return plan(base+pad+envelope+load+poly(walk,cor,.099,'.22 .13')+text(0,-4.56,d.phaseName,ink,.41)+
    text(0,5.65,d.route+'  /  '+Math.round(d.gate*1000)+' mm opening',ink,.39),18,15)
}
function lodge(s,d){
  const sky=d.daylight?'#ced8bd':'#778776',land=rect(-6,-5,12,10,sky,ink,.12)
  const room=rect(-3.7,-3.46,6.8,3.15,'#594b41',ink)+rect(-3.99,-.31,7.39,.85,sand,ink)+text(-.32,-1.52,'Lodge',white,.44)
  const way=d.arrival.map(([x,,z])=>[x,z])
  const orchard=range(3,j=>plants(-2.17+j*.15,2.61+j*.69,8,.39))
  const water=rect(4.86,-5,1.14,10,'#547d7e')
  const rain=d.wet?range(90,i=>line(-5.8+(i*17.45)%11.47,-4.7+(i*4.51)%9.4,-5.9+(i*17.45)%11.47,-4.46+(i*4.51)%9.4,'#dde4e1',.029)):''
  return plan(land+water+plants(-5.3,-4.34,14,.54)+plants(-4.9,-2.4,1,.75)+room+orchard+poly(way,white,.32)+poly(way,teal,.072,'.15 .13')+rain+
    text(-.28,-2.5,d.daylight?'Inlet lodge':'Evening light','#efd8a0',.38)+circle(-.55,.12,.17,plum,white)+text(0,5.65,d.route+'  /  '+d.destination))
}
const plans={seasons:garden,berth:passage,build:site,stay:lodge}
export const draw=(id,s,d)=>plans[id](s,d)
