// A word as places for stars to stand. Gives [x, y, letter] with the whole word one unit wide, its middle at nought, y up.
export async function dots(text,{most=1500,font='Instrument'}={}){
 try{await document.fonts.load('500 200px '+font,text)}catch{}
 const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true}),S=200,face=`500 ${S}px ${font}, system-ui, sans-serif`;g.font=face;const chars=[...text],gap=S*.05,w=chars.map(ch=>g.measureText(ch).width+gap),W=w.reduce((a,b)=>a+b,0);c.width=Math.ceil(W)+40;c.height=Math.ceil(S*1.5);g.font=face;g.textBaseline='alphabetic';g.fillStyle='#fff'
 // each letter by itself, so that each can break by itself
 const boxes=[];let x=20;const paint=[];chars.forEach((ch,i)=>{paint.push([ch,x]);boxes.push([x,x+w[i]]);x+=w[i]})
 const ink=[];for(let i=0;i<chars.length;i++){g.clearRect(0,0,c.width,c.height);g.fillText(paint[i][0],paint[i][1],S*1.08);const x0=Math.max(0,Math.floor(boxes[i][0]-12)),x1=Math.min(c.width,Math.ceil(boxes[i][1]+12)),d=g.getImageData(x0,0,Math.max(1,x1-x0),c.height).data;ink.push({x0,w:Math.max(1,x1-x0),d})}
 // as close together as the stars will stretch to
 const sow=step=>{const out=[],row=step*.866;ink.forEach((k,l)=>{for(let j=0,y=row/2;y<c.height;y+=row,j++)for(let x=(j&1?step/2:0);x<k.w;x+=step){const a=k.d[((Math.floor(y)*k.w+Math.floor(x))*4)+3];if(a>150)out.push([k.x0+x+(Math.random()-.5)*step*.62,y+(Math.random()-.5)*step*.62,l])}});return out}
 let step=8.5,o=sow(step);while(o.length>most&&step<60){step*=1.06;o=sow(step)}
 if(!o.length)return {stars:[],letters:0,tall:0};const ys=o.map(p=>p[1]),top=Math.min(...ys),low=Math.max(...ys),my=(top+low)/2,xs=o.map(p=>p[0]),l0=Math.min(...xs),r0=Math.max(...xs),span=Math.max(r0-l0,(low-top)*.9),mx=(l0+r0)/2
 return {stars:o.map(([x,y,l])=>[(x-mx)/span,(my-y)/span,l]),letters:chars.length,tall:(low-top)/span,wide:(r0-l0)/span}
}
