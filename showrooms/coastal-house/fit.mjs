import {pose,products} from '../shared/coastal.mjs'

// Orthographic plan in mm. The dotted boundary is the requested clearance.
// A side elevation reports the independent head-height check.
const line=(x1,y1,x2,y2,c='ink',w=15)=>'<path d="M'+x1+' '+y1+'L'+x2+' '+y2+'" class="'+c+'" fill="none" stroke-width="'+w+'"/>'
const rect=(x,y,w,h,fill,r=0,attrs='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" '+attrs+'/>'
const text=(x,y,t,c='tag',a='middle')=>'<text class="'+c+'" x="'+x+'" y="'+y+'" text-anchor="'+a+'">'+t+'</text>'
const group=(transform,kids)=>'<g transform="'+transform+'">'+kids+'</g>'
const comma=number=>number.toLocaleString('en-NZ')
function piece(s,f){
  const [l,w]=[f.length,f.width],n=s.item?1:3
  const paint=products[s.item].options[s['f'+s.item]][1]
  const a=s.clear
  let body=rect(-l/2-a,-w/2-a,l+a*2,w+a*2,'none',0,'stroke="#683347" stroke-width="14" stroke-dasharray="44 33"')
  body+=rect(-l/2+14,-w/2+30,l,w,'#2a18261c',86)
  body+=rect(-l/2,-w/2,l,w,paint,86,'stroke="#311f27" stroke-width="13"')
  const side=s.item?54:153
  for(let i=0;i<n;i++){
    const width=(l-2*side)/n,x=-l/2+side+i*width
    body+=rect(x+5,-w/2+154,width-10,w-170,'#ffffff13',81,'stroke="#2517218c" stroke-width="12"')
    body+=rect(x+7,-w/2+19,width-14,257,'#ffffff20',91,'stroke="#2517218c" stroke-width="12"')
  }
  return body
}
function dimension(x1,x2,y,label){
  return line(x1,y,x2,y)+line(x1,y-56,x1,y+56)+line(x2,y-56,x2,y+56)+text((x1+x2)/2,y-74,label)
}
export function plan(s){
  const f=pose(s),D=s.turn,b=D/2,w=s.door/2
  const left=-Math.max(f.length+1750,3300)
  const minY=-b-845,maxY=Math.max(3680,b+1420)
  const total=D-left+570
  const bad=!f.ok&&s.progress>=f.stop
  const col=bad?'#a13f32':'#315d4c'
  let svg='<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+products[s.item].name+' delivery plan, '+f.label+'" viewBox="'+[left,minY,total,maxY-minY].join(' ')+'">'
  svg+='<style>.ink{stroke:#583e4a}.tag,.small{font:500 194px Arial,sans-serif;letter-spacing:2px;fill:#382732}.small{font-size:144px;letter-spacing:12px}.route{stroke:#684856;stroke-width:22;stroke-dasharray:55 55;fill:none}.wall{stroke:#3d292f;stroke-width:40;fill:none;stroke-linejoin:round}</style>'
  svg+='<defs><pattern id="boards" width="960" height="183" patternUnits="userSpaceOnUse"><path d="M0 0H960" stroke="#924e301a" stroke-width="12"/></pattern></defs>'
  const slab=(fill)=>rect(0,-b,D,D,fill)+rect(0,b,D,maxY-b-60,fill)+rect(left+150,-w,-left-150,w*2,fill)
  svg+=slab('#fbf6eb')+slab('url(#boards)')
  svg+='<path d="M0 '+(-w)+'V'+(-b)+'H'+D+'V'+(maxY-60)+'M0 '+w+'V'+(maxY-60)+'" class="wall"/>'
  for(const side of [-1,1]){
    svg+=line(left+150,w*side,0,w*side,'ink',21)+rect(-69,side*w-(side<0?200:0),138,200,'#432936',5)
  }
  // The exit is open along the bottom edge of the square.
  svg+=dimension(0,D,-b-307,comma(D)+' mm turn')
  svg+=group('translate(-262 0) rotate(-90)',dimension(-w,w,0,comma(s.door)))
  svg+='<circle cx="'+b+'" cy="0" r="'+(f.diagonal/2+s.clear)+'" stroke="'+(f.pivot<0?'#a13f32':'#3f6955')+'" fill="none" stroke-dasharray="39 30" stroke-width="16" opacity=".7"/>'
  svg+='<path class="route" d="M'+(left+370)+' 0H'+b+'V'+Math.min(maxY-415,2960)+'"/><path class="ink" fill="none" stroke-width="33" d="M'+(b-117)+' 2820l117 145 117 -145"/>'
  svg+=text(left+175,-w-360,'01   ENTRY','small','start')+text(b,maxY-174,'02   LIVING ROOM','small')
  svg+=group('translate('+(-1000*f.z)+' '+(1000*f.x)+') rotate('+(f.a*180/Math.PI)+')',piece(s,f))
  if(bad){
    const x=f.gate?D:0,y=f.gate?0:-w
    svg+='<circle cx="'+x+'" cy="'+y+'" r="138" fill="'+col+'" stroke="#fff" stroke-width="25"/>'
    svg+=line(x-57,y-57,x+57,y+57,'ink',24)+line(x-57,y+57,x+57,y-57,'ink',24)
  }
  const px=left+210,py=maxY-490,scale=.52
  const A=s.door*scale,H=s.head*scale
  svg+=rect(px-36,py-H-34,A+72,H+34,'#fffbf1',0,'stroke="#543a45" stroke-width="36"')
  svg+=rect(px+(A-f.width*scale)/2,py-(f.height+s.clear)*scale,f.width*scale,f.height*scale,products[s.item].options[s['f'+s.item]][1],32,'stroke="'+(f.gate?'#3c5c50':'#a13f32')+'" stroke-width="17"')
  svg+=text(px,py+282,'HEIGHT','small','start')
  svg+=text(px+A+193,py-98,comma(s.head)+' mm','tag','start')
  svg+='</svg>'
  return svg
}
