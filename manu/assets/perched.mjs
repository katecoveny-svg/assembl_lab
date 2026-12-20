// Perched behaviour only. Angles are degrees in the direction table. The
// animation layer is evaluated in seconds by the existing skeletal solver.
// These are illustrative timing ranges, not field-measured frequencies.
const actions = {
 // dwell, gaze duration, yaw, look down, head tilt, leg compression, fan, tail lift
 miromiro:   [[1.0,2.6],.13,29,24,10,.014,.11,5],
 toutouwai:  [[.9,2.1],.15,34,31,17,.021,.09,4],
 hihi:       [[.46,1.3],.10,40,16,9,.012,.18,9],
 piwakawaka: [[.44,1.2],.11,43,18,11,.016,.89,23],
 korimako:   [[1.2,2.5],.16,33,13,8,.012,.12,5],
 tui:        [[1.4,2.85],.17,35,14,6,.012,.1,5],
 tauhou:     [[.65,1.6],.12,36,22,10,.013,.12,6],
 kereru:     [[1.75,3.4],.25,27,18,3,.019,.045,2]
}
const rad=Math.PI/180
const ease=x=>x<=0?0:x>=1?1:x*x*x*(10+x*(-15+x*6))
const blend=(a,b,t)=>a+(b-a)*t
export function observe(bird,id){
 const [hold,speed,range,down,cant,dip,fan,tail]=actions[id]
 let state=bird.species.seed+731
 const random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
 const gaze=bird.mind.pinGaze=[16,4,0]
 bird.mind.quiet=true
 let t=0,next=.67+random()*.54,start=-4,duration=speed,count=0,from=gaze.slice(),to=gaze.slice(),peering=false,amount=0,turn=0
 // The atlas pins the toes and gaze. Keep the independent layers that
 // quiet mode leaves dormant, without triggering flight off the perch.
 const mind=bird.mind,blink=bird.layer('blink'),wings=bird.layer('wings')
 const lively=['hihi','tauhou','piwakawaka'].includes(id)
 let lid=.85+random()*1.32,settle=2.4+random()*1.6,adjust=0
 const prior=bird.onPose
 bird.onPose=(p,m)=>{
   prior?.(p,m)
   if(bird.preening||p.reachWeight>.01||p.grip<.8)return
   const phase=t-start
   const bow=peering?ease((phase-.06)/.27)*(1-ease((phase-.48)/.31)):0
   const shift=ease((phase-.035)/.22)*(1-ease((phase-.32)/.42))
   const flick=ease((phase-.03)/.135)*(1-ease((phase-.19)/.35))
   // Feet remain locked to their separate rest frames. Compression travels up
   // through the leg IK. The head settles ahead of the body, as in a fixation.
   p.bodyPitch+=bow*.078+shift*.014
   p.bodyShift.y-=dip*(bow+shift*.34)
   p.bodyShift.z+=dip*bow*.89
   p.bodyRoll+=turn*shift*.035
   // Follow a change of gaze with the sternum, then counterbalance with
   // the tail. Head and foot frames stay under the anatomical solver.
   const settleBack=ease((phase-.08)/.19)*(1-ease((phase-.34)/.32))
   p.bodyShift.x+=turn*settleBack*.014
   p.headShift.y-=dip*settleBack*.57
   p.tailPitch+=settleBack*.026
   p.wing.L.lift+=Math.max(0,turn)*settleBack*.041
   p.wing.R.lift+=Math.max(0,-turn)*settleBack*.041
   p.headShift.z+=bow*(id==='kereru'?.032:.012)
   p.headPitch+=bow*.055
   p.headShift.y+=.003*Math.sin(t*3.1)
   p.tailFan=Math.min(.98,Math.max(0,p.tailFan+fan*flick*amount))
   p.tailPitch-=tail*rad*flick*amount
   p.tailYaw-=turn*shift*.07
   p.tailRoll+=turn*flick*(id==='piwakawaka'?.21:.04)
   if(id==='piwakawaka'){
     p.tailRoll+=.21+.09*Math.sin(.92*t)
     p.tailFan=Math.min(.97,p.tailFan+.17+.09*Math.cos(t*2.7))
   }
 }
 return dt=>{
   if(!bird.preening){
    t+=dt
    if(t>=lid){
     blink.start(mind,random()<.19)
     lid=t+blend(lively?1.7:2.8,lively?4.2:6.2,random())
    }
    if(t>=settle&&t-start>.27){
     if(adjust%3===1)wings.shuffle(mind)
     else bird.ruffle(adjust%3===0?'throat':'puff',.24+.18*random())
     adjust++
     settle=t+blend(lively?4:6,lively?8:12,random())
    }
    if(t>=next){
      start=t;count++
      duration=speed*(.84+.36*random())
      next=t+duration+blend(hold[0],hold[1],random())
      from=gaze.slice()
      peering=(count%3===1)&&!['tui','korimako'].includes(id)
      amount=id==='piwakawaka'?.74+.26*random():random()<.5?.08:.5+.5*random()
      const side=count%2===1?-1:1
      to=[10+side*range*(.39+.53*random()),peering?-down*(.61+.38*random()):random()*16-5,side*cant*(peering?.86:random()*.52)]
      turn=(to[0]-from[0])/(2*range)
    }
    const f=ease((t-start)/duration)
    for(let j=0;j<3;j++)gaze[j]=blend(from[j],to[j],f)
   }
   bird.update(dt)
 }
}
