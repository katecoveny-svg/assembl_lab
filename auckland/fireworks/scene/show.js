// Midnight, as a list of what goes up and when. Seconds from twelve. `s` is across the picture (-1 to 1), `h` how high above the water it breaks in metres,
// `far` how far off it goes up; those marked `tower` leave the Sky Tower itself, `up` metres above its mast.
export const LENGTH=46
export function midnight(){
 const L=[];let seed=7;const r=()=>(seed=seed*16807%2147483647)/2147483647,add=(t,kind,s,h,o={})=>L.push({t,kind,s,h,...o}),tower=(t,kind,s,up,o={})=>L.push({t,kind,s,up,tower:true,...o})
 // the tower opens it
 tower(0,'willow',0,96,{big:1.15});for(const s of[-1,1]){tower(.35,'peony',s*.9,20,{big:.62});tower(.7,'ring',s*1.5,-46,{big:.55})}
 for(let i=0;i<8;i++)tower(2.2+i*.28,i%2?'crackle':'peony',(i%2?1:-1)*(1.6-i*.16),-60+i*20,{big:.55})
 tower(4.9,'palm',0,80,{big:1})
 // then the harbour, from one side to the other and back
 for(let i=0;i<7;i++)add(7+i*.32,'pohutukawa',-.72+i*.24,190+60*Math.sin(i/6*Math.PI),{big:.85})
 tower(9.8,'split',-.7,50,{big:.8});tower(10.2,'split',.7,50,{big:.8});for(let i=0;i<4;i++)tower(12+i*.7,'crackle',i%2?.9:-.9,30+i*12,{big:.6})
 for(let i=0;i<6;i++)add(11.6+i*.42,'peony',(i%2?.55:-.55)*(1-i*.07),250+r()*50,{big:1})
 add(15.2,'willow',-.42,285,{big:1.05});add(15.7,'willow',.42,285,{big:1.05})
 for(let i=0;i<9;i++)tower(18.4+i*.24,'ring',Math.sin(i*1.7)*1.5,10+30*Math.cos(i*1.1),{big:.55})
 for(let i=0;i<4;i++)add(19+i*.5,'peony',-.6+i*.4,250+r()*60,{big:.9})
 for(let i=0;i<5;i++)add(21.4+i*.36,'palm',-.6+i*.3,210+r()*70,{big:.9})
 for(let i=0;i<8;i++)add(24.4+i*.3,'crackle',(r()-.5)*1.3,200+r()*110,{big:.85})
 // a breath, one flower
 add(28.4,'pohutukawa',0,275,{big:1.5})
 // and everything at once
 for(let i=0;i<22;i++){const k=['peony','pohutukawa','crackle','split','ring','peony'][i%6];i%4===3?tower(31+i*.24,k,(r()-.5)*3,20+r()*60,{big:.7}):add(31+i*.24,k,(r()-.5)*1.5,180+r()*150,{big:.8+r()*.3})}
 for(let i=0;i<7;i++)add(36.8+i*.13,'willow',-.75+i*.25,270+40*Math.sin(i/6*Math.PI),{big:1.15})
 tower(37.2,'willow',0,110,{big:1.3})
 return L.sort((a,b)=>a.t-b.t)
}
