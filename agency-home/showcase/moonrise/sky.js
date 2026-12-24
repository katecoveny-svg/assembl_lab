// The night sky, once, for the dome, the water and anything polished.
import * as T from 'three/webgpu'
import {dusk} from './dusk.js'
import {Fn,step,cos,atan,vec2,vec3,vec4,float,uniform,texture,mix,smoothstep,exp,acos,dot,max,min,pow,fwidth,normalize,cross,clamp,length} from 'three/tsl'

const lerp=(a,b,t)=>a+(b-a)*t,smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
// Tiling noise in two channels, for the cloud and the pearl.
function grain(size=512){
 const out=new Uint8Array(size*size*4)
 let seed=9;const rand=()=>(seed=(seed*16807)%2147483647)/2147483647
 const field=(first,octaves,fall)=>{
  const sum=new Float32Array(size*size);let amp=1,total=0
  for(let o=0,f=first;o<octaves;o++,f*=2,amp*=fall){
   const g=new Float32Array(f*f);for(let i=0;i<g.length;i++)g[i]=rand()
   for(let y=0;y<size;y++){
    const v=y/size*f,j=Math.floor(v),b=v-j,s=b*b*(3-2*b)
    for(let x=0;x<size;x++){
     const u=x/size*f,i=Math.floor(u),a=u-i,r=a*a*(3-2*a),i2=(i+1)%f,j2=(j+1)%f
     sum[y*size+x]+=amp*lerp(lerp(g[j*f+i],g[j*f+i2],r),lerp(g[j2*f+i],g[j2*f+i2],r),s)
    }
   }
   total+=amp
  }
  return sum.map(x=>x/total)
 }
 const a=field(4,7,.55),b=field(8,6,.5),c=field(5,5,.6)
 for(let i=0;i<size*size;i++){out[i*4]=a[i]*255;out[i*4+1]=b[i]*255;out[i*4+2]=c[i]*255;out[i*4+3]=255}
 const map=new T.DataTexture(out,size,size);map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=8;map.needsUpdate=true
 return map
}

export function heavens(clouds,front=false,real_=null){
 const noise=grain(),disc=new T.DataTexture(new Uint8Array([210,214,222,255]),1,1);disc.colorSpace=T.SRGBColorSpace;disc.needsUpdate=true
 const moon=uniform(new T.Vector3(0,.26,-1).normalize()),size=uniform(.080),soft=uniform(.5),show=uniform(1),clock=uniform(0),blue=uniform(0),dawn=uniform(0),peak=uniform(0),lunar=texture(disc)
 // The evening the house stands in is a real one.
 if(real_){const d=dusk(real_,noise,clock);return {noise,moon,size,soft,show,clock,blue,dawn,peak,dusk:true,bearing:d.face,air:d.air,seen:d.seen,whole:d.whole,around:d.around}}
 // Colours in linear light. Deep, clean blue overhead, open and luminous low down.
 // Where the sun went down, for the lighter hour: behind the house and a little to the left of the view.
 const SUN=normalize(vec3(-.243,0,-.970))
 const air=Fn(([d])=>{
  const y=max(d.y,0),m=clamp(dot(d,moon),-1,1),a=acos(m)
  const c=mix(vec3(.0050,.0245,.092),vec3(.0011,.0036,.026),smoothstep(0,.62,pow(y.add(.0001),.72))).toVar()
  // The blue hour: no moon, a clear sky that is lightest where it meets the hills.
  const even=mix(vec3(.050,.132,.222),vec3(.0060,.0240,.070),smoothstep(0,.62,pow(y.add(.0001),.66))).add(vec3(.330,.240,.118).mul(exp(y.mul(-15))).mul(smoothstep(-1.0,.6,d.x.negate()).mul(.75).add(.25)))
  c.addAssign(vec3(.002,.036,.060).mul(exp(y.mul(-10))))
  c.addAssign(vec3(.15,.29,.56).mul(exp(a.mul(-8.5))).mul(.62))
  c.addAssign(vec3(.036,.095,.235).mul(exp(a.mul(-2.5))).mul(.50))
  // The lighter hour, just after sunset. Clear blue overhead, rose and gold where the sun went down, and three kinds of cloud
  // catching the last light: long high streaks, a field of small ripples, and dark bars low on the horizon.
  const flat=normalize(vec3(d.x,0,d.z)),toSun=dot(flat,SUN).mul(.5).add(.5),near=max(dot(d,normalize(vec3(SUN.x,-.04,SUN.z))),0)
  const rise=smoothstep(0,.70,pow(y.add(.0001),.60))
  const low=mix(vec3(.60,.50,.62),vec3(1.05,.66,.44),pow(toSun,2.2)),high=mix(vec3(.060,.150,.400),vec3(.090,.200,.470),toSun)
  const clear=mix(low,mix(vec3(.30,.40,.62),high,smoothstep(.25,1,rise)),rise).add(vec3(1.25,.62,.22).mul(pow(near,4)).mul(.50)).add(vec3(1.6,1.05,.50).mul(pow(near,40)).mul(.6)).toVar()
  const q=d.xz.div(y.add(.16)).add(vec2(clock.mul(.0016),clock.mul(.0006))),N=at=>texture(noise,at)
  // Long streaks, combed one way by the wind.
  const w1=vec2(q.x.mul(.80).add(q.y.mul(.60)),q.x.mul(-.60).add(q.y.mul(.80)))
  const s=N(w1.mul(vec2(.030,.115)).add(.21)).r.mul(.55).add(N(w1.mul(vec2(.074,.30)).add(.63)).g.mul(.30)).add(N(w1.mul(vec2(.21,.86))).b.mul(.15))
  const streak=smoothstep(.42,.56,s).mul(smoothstep(.02,.16,y)).mul(.95)
  // A field of small ripples in one part of the sky, each lit from beneath.
  const patch=smoothstep(.38,.56,N(q.mul(.021).add(.37)).g),cell=N(q.mul(.30)).r.mul(.6).add(N(q.mul(.71).add(.5)).b.mul(.4))
  const ripple=smoothstep(.44,.56,cell).mul(patch).mul(smoothstep(.05,.22,y))
  const lit=mix(vec3(.74,.56,.68),vec3(1.45,.70,.46),pow(toSun,1.6)),shadow=mix(vec3(.30,.30,.46),vec3(.52,.36,.44),toSun)
  clear.assign(mix(clear,mix(lit,vec3(1.0,.90,.92),smoothstep(.40,.95,y)),streak))
  clear.assign(mix(clear,mix(shadow,lit,smoothstep(.50,.80,cell)),ripple.mul(.9)))
  // Heaped cloud lower down, violet in its body and gold along the edges that face the sun.
  const heap=at=>N(at.mul(.115).add(N(at.mul(.045)).gb.mul(.16))).r.mul(.56).add(N(at.mul(.29).add(.31)).g.mul(.29)).add(N(at.mul(.78).add(.73)).b.mul(.15))
  const toward=vec2(SUN.x,SUN.z).mul(.8),body=heap(q),beyond=heap(q.add(toward)),mass=smoothstep(.49,.56,body).mul(smoothstep(.035,.11,y)).mul(smoothstep(.34,.62,y).oneMinus())
  const edge=clamp(body.sub(beyond).mul(7).add(.42),0,1),gold=mix(vec3(.95,.52,.50),vec3(1.9,.92,.34),pow(toSun,1.4)),violet=mix(vec3(.26,.24,.40),vec3(.40,.25,.38),toSun)
  clear.assign(mix(clear,mix(violet,gold,edge.mul(edge)),mass.mul(.93)))
  // Bars of cloud lying along the horizon, dark against the glow with a bright lower edge.
  const az=atan(d.x,d.z.negate()),lie=N(vec2(az.mul(.55),y.mul(5.5).add(.2))).r.mul(.65).add(N(vec2(az.mul(1.7),y.mul(13))).g.mul(.35))
  const bar=smoothstep(.54,.64,lie).mul(smoothstep(.035,.07,y)).mul(smoothstep(.10,.17,y).oneMinus())
  clear.assign(mix(clear,mix(vec3(.30,.24,.36),vec3(1.5,.74,.36),smoothstep(.54,.60,lie).oneMinus().mul(pow(toSun,3))),bar.mul(.8)))
  const pale=clear
  return mix(mix(c,even,blue),pale,dawn)
 })
 const cloud=Fn(([d,c])=>{
  const y=max(d.y,.0),k=float(1).div(y.add(.10)),p=d.xz.mul(k).mul(vec2(.115,.20)).add(vec2(clock.mul(.0011),0))
  const n=texture(noise,p).r.mul(.62).add(texture(noise,p.mul(2.3).add(vec2(clock.mul(.0016),.31))).g.mul(.38))
  const body=smoothstep(.49,.70,n).mul(smoothstep(.012,.10,y)).mul(smoothstep(.62,.30,y)).toVar()
  const a=acos(clamp(dot(d,moon),-1,1))
  const lit=vec3(.40,.58,.92).mul(exp(a.mul(-5.4))).mul(1.05).add(vec3(.010,.030,.085))
  // Thin edges near the moon glow. The thick of the cloud stays blue.
  const edge=body.mul(float(1).sub(body.mul(.62)))
  return vec4(mix(c,lit,edge.mul(.86)),body)
 })
 const moonlight=Fn(([d,c,cover])=>{
  const right=normalize(cross(vec3(0,1,0),moon)),up=cross(moon,right)
  const q=vec2(dot(d,right).negate(),dot(d,up)).div(size),r=length(q),front=smoothstep(0,.2,dot(d,moon))
  const edge=smoothstep(float(1).add(fwidth(r)),float(1).sub(fwidth(r)),r).mul(front)
  const face=lunar.sample(q.mul(.495).add(.5)).rgb
  // Glowing, not photographed: the dark seas are lifted, and the air near the horizon washes over it.
  const lit=mix(pow(face,vec3(.86)).mul(vec3(1.86,1.96,2.06)),vec3(1.02,1.22,1.52).mul(face.g.mul(1.15).add(.52)),soft)
  const air2=exp(max(d.y,0).mul(-9)).mul(soft).mul(.72)
  return mix(c,mix(lit,c.mul(1.5).add(vec3(.03,.10,.17)),air2),edge.mul(float(1).sub(cover.mul(.42))).mul(show))
 })
 // Two lines of hills across the bay, a long way off, with bush along the top.
 const land=Fn(([d,c])=>{
  const az=atan(d.x,d.z.negate()),n=(k,o)=>texture(noise,vec2(az.mul(k).add(o),o)).level(0)
  const far=float(.031).add(n(.38,.31).r.sub(.5).mul(.125)).add(n(.61,.77).g.sub(.5).mul(.020)).add(n(4.1,.11).g.sub(.5).mul(.0036)),near=float(.0115).add(n(.47,.63).r.sub(.52).mul(.088)).add(n(1.1,.19).g.sub(.5).mul(.016)).add(n(7.3,.43).g.sub(.5).mul(.0040))
  const e=fwidth(d.y).mul(.7).add(.00012),a=smoothstep(far.add(e),far.sub(e),d.y),b=smoothstep(near.add(e),near.sub(e),d.y),mist=exp(max(d.y,0).mul(-42))
  const hills=mix(c,mix(mix(vec3(.020,.045,.088),vec3(.20,.22,.27),dawn),mix(vec3(.060,.100,.138),vec3(.50,.40,.40),dawn),mist),a)
  // The island across the gulf: long even slopes to a small crown, the shape Aucklanders know, standing against the last of the light.
  const u=az.sub(-.20).div(.50),up=max(float(1).sub(u.abs()),0),crown=smoothstep(.62,1,up)
  const top=up.mul(.125).add(crown.mul(.018)).add(cos(u.mul(40)).mul(.0045).mul(smoothstep(.88,1,up))).add(n(11.,.57).g.sub(.5).mul(.0030).mul(up)).mul(peak)
  const isle=smoothstep(top.add(e),top.sub(e),d.y).mul(step(.0005,top)),haze=exp(max(d.y,0).mul(-30))
  const flank=mix(mix(vec3(.010,.018,.036),vec3(.060,.058,.090),dawn),mix(vec3(.030,.048,.076),vec3(.46,.33,.34),dawn),haze.mul(.85)).add(vec3(.20,.09,.05).mul(dawn).mul(smoothstep(.0,.9,u.negate())).mul(haze.oneMinus()).mul(.35))
  const lower=near.mul(float(1).sub(exp(u.mul(u).mul(-1.6)).mul(.75).mul(peak))),b2=smoothstep(lower.add(e),lower.sub(e),d.y)
  return mix(mix(hills,flank,isle),mix(mix(vec3(.0062,.0140,.0290),vec3(.045,.065,.06),dawn),mix(vec3(.020,.038,.064),vec3(.22,.21,.22),dawn),mist.mul(mist)),b2)
 })
 // Where the graphics card can build them, real cloud volumes stand in for the painted ones.
 const real=clouds?.(moon,noise),veil=Fn(([d,c])=>{const q=real.seen(d);return vec4(c.mul(q.a.oneMinus()).add(q.rgb),q.a)}),over=real?veil:cloud
 // What a surface sees: the air and the glow, without the hard disc.
 // Anything else in the sky (the galaxy) is added behind the hills.
 const api={extra:null},more=d=>api.extra?api.extra(d):vec3(0)
 const seen=Fn(([d])=>{if(front)return land(d,air(d).add(more(d).mul(.5)));if(!real)return cloud(d,air(d)).rgb;const q=real.calm(d);return air(d).mul(q.a.oneMinus()).add(q.rgb)})
 const whole=Fn(([d])=>{if(front)return land(d,air(d).add(more(d)));const c=over(d,air(d));return moonlight(d,c.rgb,c.a)})
 // The disc is only fetched where the moon itself is in the picture.
 const face=()=>new T.TextureLoader().load(new URL('./moon.webp',import.meta.url).href,t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;lunar.value=t})
 return Object.assign(api,{face,moon,size,soft,show,clock,air,seen,whole,noise,lunar,real,blue,dawn,peak})
}

// The same light as a picture for the pearl and the paint, with two long soft windows a photographer would add.
export function studio(){
 const w=256,h=128,v=new Uint16Array(w*h*4),half=T.DataUtils.toHalfFloat
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const a=((i+.5)/w-.5)*Math.PI*2,b=((j+.5)/h-.5)*Math.PI
  const x=Math.cos(a)*Math.cos(b),y=Math.sin(b),z=Math.sin(a)*Math.cos(b),up=Math.max(0,y)
  const moon=Math.max(0,x*.10+y*.30-z*.95)**60,band=smooth((y-.40)/.06)*smooth((.74-y)/.06)*smooth((z+.05)/.25),side=smooth((-.66-x)/.06)*smooth((x+.97)/.05)*smooth((.55-Math.abs(y-.05))/.12),rose=smooth((x-.72)/.06)*smooth((.97-x)/.05)*smooth((.42-Math.abs(y+.02))/.1)
  const n=(j*w+i)*4
  for(let k=0;k<3;k++){
   const sky=lerp([.035,.15,.33][k],[.008,.028,.12][k],Math.min(1,up*1.6))
   const sea=[.004,.030,.075][k]+Math.exp(y*8)*[.020,.085,.14][k]
   v[n+k]=half((y>0?sky:sea)+moon*[7,8.4,10][k]+band*[2.6,3.0,3.6][k]+side*[.6,2.0,2.7][k]+rose*[2.3,1.05,1.9][k])
  }
  v[n+3]=half(1)
 }
 const map=new T.DataTexture(v,w,h,T.RGBAFormat,T.HalfFloatType);map.mapping=T.EquirectangularReflectionMapping
 map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
 return map
}

// Open water by moonlight, for the boat: a bright horizon to run along the topsides, a dark sea below it, no studio lamps.
export function evening(){
 const w=512,h=256,v=new Uint16Array(w*h*4),half=T.DataUtils.toHalfFloat
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const a=((i+.5)/w-.5)*Math.PI*2,b=((j+.5)/h-.5)*Math.PI
  const x=Math.cos(a)*Math.cos(b),y=Math.sin(b),z=Math.sin(a)*Math.cos(b),up=Math.max(0,y),n=(j*w+i)*4
  const moon=Math.max(0,y*.24-z*.97),glow=moon**9*.9+moon**90*9,low=Math.exp(-up*7),behind=Math.max(0,z)**1.4*Math.exp(-(((up-.30)/.20)**2))
  for(let k=0;k<3;k++){
   const sky=lerp([.020,.040,.105][k],[.006,.015,.05][k],Math.min(1,up*1.4))+low*[.17,.25,.38][k]+glow*[.62,.78,1][k]+behind*[.30,.37,.52][k]
   const sea=[.0025,.009,.022][k]+Math.exp(y*13)*[.035,.075,.12][k]*(1+moon**6*3)
   v[n+k]=half(y>0?sky:sea)
  }
  v[n+3]=half(1)
 }
 const map=new T.DataTexture(v,w,h,T.RGBAFormat,T.HalfFloatType);map.mapping=T.EquirectangularReflectionMapping
 map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
 return map
}
