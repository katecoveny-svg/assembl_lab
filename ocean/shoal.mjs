import {clearance} from './relief.mjs'
import {species} from './fish.mjs?v=1'
const {cos,sin,min,max,exp,hypot}=Math
const clamp=(a,m,n)=>min(n,max(m,a))
// The school swims into the current. Positions are in the frame of the reef.
// Only the three guides have preferred viewing stations. Other fish steer
// using position, heading and separation from nearby members of the school.
export function school(compact=false){
  const members=[]
  let seed=38769
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(const [type,count,x,y,z] of [[0,3,-.34,-.157,.35],[1,compact?15:24,.43,.02,.05],[2,compact?6:10,-.12,.345,-.14]]){
    for(let i=0;i<count;i++){
      const size=species[type].length*(i?.55+random()*.38:1)
      const pos=i?[x+(random()-.5)*2.8,y+(random()-.5)*.49,-.66-random()*1.92]:[x,y,z]
      // Schoolmates cruise above the shelf. Keep an open corridor over
      // the low spurs so a close inspection does not bob over each rock.
      if(i)pos[1]+=[.36,.57,.47][type]
      else if(type===2){pos[0]=-.48;pos[1]=.395;pos[2]=-.33}
      const id=members.length
      members.push({id,type,size,guide:!i,pos,home:pos.slice(),burst:0,vel:[0,0,0],acc:[0,0,0],phase:random()*6.28,turn:0,yaw:0,bank:0,pitch:0,amplitude:.73})
    }
  }
  return members
}
export function step(all,dt,t,current=1){
  for(const a of all){
    if(a.controlled)continue
    const [x,y,z]=a.pos,[vx,vy,vz]=a.vel,kind=a.type
    const path=t*(.54+.14*kind)+a.id*2.2,leader=a.guide
    const [hx,hy,hz]=a.home
    const sway=sin(.6*path)+.48*cos(path*1.65)
    const sweep=leader?0:.45*sin(t*.75+kind*3.1+hz*.62)
    const cover=a.cover||0
    const slot=a.id%4
    const goalX=hx+(leader?.121:.48)*sway+sweep+cover*([-.49,.37,-.21,.8][slot]-hx)
    const goalY=hy+.041*cos(path*1.26)+.034*sin(path*.49)
    const goalZ=hz+(.075+.069*kind)*sin(path*.8)+(leader?0:.32*cos(t*.75+kind*3.1+hz*.62))+cover*([-.71,-.92,-1.25,-.33][slot]-hz)
    const gain=leader?2.6:1.15
    let ax=gain*(goalX-x),ay=2.45*(goalY-y),az=gain*(goalZ-z)
    let sx=0,sy=0,sz=0,near=0
    for(const b of all){
      if(a===b)continue
      const dx=x-b.pos[0],dy=y-b.pos[1],dz=z-b.pos[2]
      const d2=dx*dx+dy*dy+dz*dz
      if(d2>.91)continue
      const gap=(a.size+b.size)*.49
      const d=hypot(dx,dy*2.4,dz*2.88)
      if(d<gap*1.55){
        const repel=(gap*1.55-d)*5.5/max(.021,d)
        ax+=dx*repel;ay+=dy*repel*1.7;az+=dz*repel*1.78
      }
      if(!leader&&b.type===kind&&!b.guide&&d2<.58){
        sx+=-dx*.64+(b.vel[0]-vx)*.85
        sy+=-dy*.53+(b.vel[1]-vy)*.85
        sz+=-dz*.58+(b.vel[2]-vz)*.85
        near++
      }
    }
    const m=1/max(1,near)
    a.acc[0]=ax+sx*m-1.39*vx
    a.acc[1]=ay+sy*m-1.77*vy
    a.acc[2]=az+sz*m-1.52*vz
  }
  for(const a of all){
    if(a.controlled)continue
    const f=species[a.type],v=a.vel
    a.burst*=exp(-3.1*dt)
    const top=.5+a.burst
    for(let i=0;i<3;i++){
      v[i]=clamp(v[i]+dt*a.acc[i],-top,top)
      a.pos[i]+=v[i]*dt
    }
    a.pos[1]=max(a.pos[1],clearance(a.pos[0],a.pos[2])+.061,a.guide||a.visited?-.71:[.07,.425,.49][a.type])
    const forward=(a.guide?f.cruise:.16)*current-v[0]
    const speed=max(.12,hypot(forward,v[2]))
    const angle=Math.atan2(v[2],a.guide?max(.14,forward):forward)
    const delta=angle-a.yaw
    const turn=a.yaw+Math.atan2(sin(delta),cos(delta))*min(1,hypot(v[2],forward)*9)
    const ease=1-exp(-4.7*dt),pulse=.5+.5*sin(t*1.77+a.id*.52)
    a.turn+=(clamp((turn-a.yaw)*3.4,-1,1)-a.turn)*ease
    a.yaw+=clamp((turn-a.yaw)*ease,-dt*2.75,dt*2.75)
    a.pitch+=(Math.atan2(-v[1],speed)-a.pitch)*ease
    a.bank+=(a.turn*.31-a.bank)*ease
    a.amplitude+=(clamp(.28+.35*current+.31*pulse+.8*hypot(...v),.35,1.49)-a.amplitude)*ease
    a.phase+=dt*6.283185*f.frequency*(.37+.45*current+.28*pulse+.56*hypot(...v))
  }
}

// A pulse at the ray through a tap. The nearer a fish is to the ray,
// the harder it accelerates away. Steering then restores the school.
export function scatter(all,origin,dir){
  for(const a of all){
    if(a.controlled)continue
    const d=a.pos.map((x,i)=>x-origin[i])
    const along=d[0]*dir[0]+d[1]*dir[1]+d[2]*dir[2]
    if(along<=0)continue
    const delta=d.map((x,i)=>x-along*dir[i])
    const r=hypot(...delta)
    if(r>1.58)continue
    const power=(1-r/1.58)**1.5*(a.guide?.57:1.65)
    a.burst=power
    for(let i=0;i<3;i++)a.vel[i]+=power*(i===1?.56:1)*delta[i]/max(r,.04)
  }
}
