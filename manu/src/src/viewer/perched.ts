import type { BirdHandle } from '../engine/bird';

// Perched behaviour only. Angles are degrees in the direction table. The
// animation layer is evaluated in seconds by the existing skeletal solver.
// These are illustrative timing ranges, not field-measured frequencies.
const actions: Record<string, any> = {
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
const ease=(x:number)=>x<=0?0:x>=1?1:x*x*x*(10+x*(-15+x*6))
const blend=(a:number,b:number,t:number)=>a+(b-a)*t
export function observe(bird:BirdHandle,id:string){
 const [hold,speed,range,down,cant,dip,fan,tail]=actions[id]
 let state=bird.species.seed+731
 const random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
 const gaze:[number,number,number]=[16,4,0]
 bird.mind.pinGaze=gaze
 bird.mind.quiet=true
 let t=0,next=.67+random()*.54,start=-4,duration=speed,side=-1,from:number[]=gaze.slice(),to:number[]=gaze.slice(),peering=false,amount=0,turn=0
 // The atlas pins the toes and gaze. Keep the independent layers that
 // quiet mode leaves dormant, without triggering flight off the perch.
 const mind=bird.mind,blink=bird.layer<any>('blink'),wings=bird.layer<any>('wings')
 const lively=['hihi','tauhou','piwakawaka'].includes(id)
 let lid=.85+random()*1.32,settle=2.4+random()*1.6,adjust=0
 // Separate the tail display from the head clock. A fantail often
 // holds the fan while looking from side to side.
 let fanAt=1.3+random(),fanStart=-8,fanDuration=1
 const prior=bird.onPose
 bird.onPose=(p,m)=>{
   prior?.(p,m)
   if(bird.preening||p.reachWeight>.01||p.grip<.8)return
   const phase=t-start
   const bow=peering?ease((phase-.06)/.27)*(1-ease((phase-.48)/.31)):0
   const shift=ease((phase-.035)/.22)*(1-ease((phase-.32)/.42))*(.28+.72*Math.min(1,Math.abs(turn)*1.7))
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
   // A small head correction steadies the eye as the body settles.
   p.headShift.x-=.009*turn*settleBack
   p.headShift.y+=.004*shift
   if(id==='kereru')p.headShift.z+=.019*shift-.008*settleBack
   p.tailFan=Math.min(.98,Math.max(0,p.tailFan+fan*flick*amount))
   p.tailPitch-=tail*rad*flick*amount
   p.tailYaw-=turn*shift*.07
   p.tailRoll+=turn*flick*(id==='piwakawaka'?.21:.04)
   if(id==='piwakawaka'){
     const age=t-fanStart
     const fanOut=ease(age/.18)*(1-ease((age-fanDuration)/.49))
     p.tailRoll+=.13+fanOut*.21
     p.tailPitch-=.22*fanOut
     p.tailFan=Math.min(.97,p.tailFan+.13+.74*fanOut)
   }
 }
 return (dt:number)=>{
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
    if(id==='piwakawaka'&&t>=fanAt){
     fanStart=t;fanDuration=.52+random()*.87
     fanAt=t+fanDuration+1.42+random()*2.12
    }
    if(t>=next){
      start=t
      from=gaze.slice()
      // Alternate a sustained look with brief local fixations. Small
      // changes of attention need no full-body movement.
      const nearby=random()<(lively?.43:.31)
      if(!nearby)side=random()<.66?-side:(random()<.5?1:-1)
      peering=!nearby&&random()<(['tui','korimako'].includes(id)?.13:.38)
      if(nearby){
       to=[Math.max(10-range,Math.min(10+range,from[0]+range*(random()-.5)*.48)),
           Math.max(-down,Math.min(16,from[1]+(random()-.5)*13)),(random()-.5)*cant]
      }else{
       to=[10+side*range*(.28+.66*random()),peering?-down*(.61+.38*random()):random()*19-6,side*cant*(peering?.86:random()*.52)]
      }
      turn=(to[0]-from[0])/(2*range)
      duration=speed*(.7+.39*Math.abs(turn)+.12*random())
      amount=nearby?.06:id==='piwakawaka'?.38+.31*random():random()<.5?.08:.43+.38*random()
      next=t+duration+blend(hold[0],hold[1],random())*(nearby?.69:1)
    }
    const f=ease((t-start)/duration)
    for(let j=0;j<3;j++)gaze[j]=blend(from[j],to[j],f)
   }
   bird.update(dt)
 }
}
