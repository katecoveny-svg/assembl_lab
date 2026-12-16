// A compact alpha-tested atlas generated from branching instructions. Each
// card depicts the sprays of one crown, including the forked structure and
// the open areas underneath. Cards stand in the terrain, in banks and on
// real branches. Neither position nor face direction follows the camera.
import {seeded,clamp,tau,mix,pixels,surface,Surface} from './inlet-surface.mjs'
const tile=160,cols=4,rows=2
const size=tile*cols
function atlas(){
  const rng=seeded(9294101)
  const data=new Uint8Array(size*tile*rows*4)
  for(let k=0;k<cols*rows;k++){
    const X=(k%cols)*tile,Y=Math.floor(k/cols)*tile
    function dab(x,y,rx,ry,tilt,r,g,b,a=255){
      const sy=1/(ry*ry),sx=1/(rx*rx)
      for(let j=Math.max(0,Math.floor(y-ry));j<=Math.min(tile-1,y+ry);j++){
        const centre=x+tilt*(j-y)
        const z=(j-y)*(j-y)*sy
        for(let i=Math.max(0,Math.floor(centre-rx));i<=Math.min(tile-1,centre+rx);i++){
          if((i-centre)*(i-centre)*sx+z>1)continue
          const p=((Y+j)*size+X+i)*4
          data[p]=r;data[p+1]=g;data[p+2]=b;data[p+3]=a
        }
      }
    }
    function limb(x,y,endX,endY,r){
      const n=Math.ceil(Math.hypot(endX-x,endY-y))
      const twist=r*(rng()-.5)*3
      for(let j=0;j<=n;j++){
        const f=j/n,u=(1-.64*f)*r,v=38+19*rng()
        dab(mix(x,endX,f)+Math.sin(f*Math.PI)*twist,mix(y,endY,f),u,u+.35,0,v,v*.83,v*.63)
      }
    }
    const bush=k>4,wind=(rng()-.58)*39
    const reach=[.82,1.14,1.03,.71,1.08,.94,1.11,.86][k]
    const fork=bush?17:25+rng()*17
    limb(80,1,80+wind*.3,fork,bush?3:5)
    const tips=[]
    for(let i=0;i<13;i++){
      const lean=2*(i+.2+rng()*.6)/13-1
      const px=80+lean*(bush?56:48)*reach+wind*.29
      const crown=125+10*Math.sin(lean*5+k)-Math.abs(lean)*(k===3?62:k===2?14:33)
      const py=(bush?79+17*Math.sin(lean*7+k*3)-Math.abs(lean)*13:crown)
        +(rng()-.5)*21+lean*wind*.56
      const bx=80+wind*.3+lean*(12+23*rng()),by=fork+6+rng()*21
      limb(80+wind*.25,fork*.77,bx,by,2+rng()*2)
      limb(bx,by,px,py,1.7)
      for(let m=0;m<(bush?9:5);m++){
        const tx=clamp(px+35*(rng()-.5),15,145),ty=clamp(py+(m>3?-42*rng():33*(rng()-.5)),26,139)
        limb(mix(bx,px,.6),mix(by,py,.6),tx,ty,1.1)
        tips.push([tx,ty,5+10*rng(),6+10*rng(),m===4,.72+.54*rng()])
      }
    }
    // Build lobes from shaded cores out to brighter, oblique leaf sprays.
    // Preserve irregular gaps and a one-pixel margin around every tile.
    for(const [x,y,w,h,inner,v] of tips){
      const tone=(inner?.47:1)*v*(.78+.32*y/tile)
      dab(x,y,w*.55,h*.54,.37,22*tone,32*tone,23*tone)
      for(let i=0;i<21;i++){
        const phi=tau*rng(),r=Math.sqrt(rng())
        const tx=clamp(x+w*r*Math.cos(phi),6,tile-7),ty=clamp(y+h*r*Math.sin(phi),9,tile-8)
        const ink=tone*(.68+1.07*saturate(r*Math.sin(phi)+.2))*(.71+.6*rng())
        dab(tx,ty,2+2.4*rng(),2+1.8*rng(),.42,35*ink,47*ink,32*ink)
        const bloom=(k===2||k===4)&&rng()<.066&&ty>82
        for(let j=0;j<13;j++){
          const angle=tau*rng(),f=1+4.7*rng()
          const lum=ink*(.4+.72*rng()+.32*Math.sin(angle))
          const rx=.45+rng()*.86,ry=.52+rng()*1.32
          const i=tx+f*Math.cos(angle),o=ty+f*Math.sin(angle)
          if(i<3||o<3||i>tile-4||o>tile-4)continue
          const red=bloom&&j>6
          dab(i,o,rx,ry,(rng()-.5)*1.8,Math.min(245,red?152*lum:50*lum),
              Math.min(255,red?34*lum:65*lum),Math.min(220,red?18*lum:43*lum))
        }
      }
    }
  }
  return pixels(data,size,tile*rows,false)
}
function saturate(x){return Math.max(0,Math.min(1,x))}
const leaf=/* glsl */`
  uniform sampler2D grove;
  void main(){
    vec4 sprig=texture2D(grove,st);
    sprig.a*=smoothstep(.24,.77,w.y-level);
    if(sprig.a<.24)discard;
    // Premultiplied by the empty texels when mipmapped. A partial correction
    // preserves the brightness of the high silhouette without a white fringe.
    vec3 base=sprig.rgb/max(.51,sprig.a);
    vec2 p=w.xz*.116+w.y*vec2(.08,.12);
    float groveTone=mottled(p);
    float halfLight=mottled(p*4.39+groveTone);
    float edge=smoothstep(.46,.72,halfLight+.21*(1.-sprig.a));
    float side=.45+.55*sin(.56*w.x+.32*w.z);
    vec3 mineral=mix(vec3(.63,.85,.93),vec3(1.27,1.02,.71),smoothstep(.29,.77,groveTone));
    vec3 key=day*(.09+.21*side+.23*edge);
    vec3 l=(base*base*.84+base*.067)*(ambient*.89+key)*tint*mineral;
    l*=.92+.43*halfLight;
    l+=vec3(.014,.019,.006)*smoothstep(.38,.76,halfLight)*day;
    l+=day*vec3(.019,.021,.007)*edge*(1.-sprig.a);
    vec3 c=air(l);
`
export function bush(uniforms,texture=atlas()){
  const sway=`
    float crown=fract(st.y*2.);
    float gust=.61*sin(.85*moment+w.x*.36+w.z*.48)+.39*sin(moment*1.47+w.z*.69+w.y*1.1);
    w.xz+=vec2(.051,-.016)*gust*crown*crown;
  `
  const material=surface({...uniforms,grove:{value:texture}},leaf,sway,{alphaToCoverage:true})
  material.fragmentShader=material.fragmentShader.replace('vec4(c,1.)','vec4(c,smoothstep(.24,.75,sprig.a))')
  return material
}
export class Stand extends Surface {
  // Low, intertwined understorey on the same slope as the emergent trees.
  thicket(rng,x,y,z,width,height,angle,value){
    const k=5+Math.floor(rng()*3)
    const dx=Math.cos(angle)*width*.5,dz=-Math.sin(angle)*width*.5
    const g=.83+.33*rng(),flip=rng()>.5
    const start=this.points.length/3
    for(const t of [-1,1])for(const h of [0,1]){
      const u=.5+.472*t*(flip?-1:1)
      const bright=value*(.42+.79*h)
      this.vertex(x+dx*t,y+(h-.16)*height,z+dz*t,
        bright*(.78+.52*rng()),bright*g,bright*(.52+.43*rng()),
        (k%cols+u)/cols,(1.218+h*.772)/rows)
    }
    this.panel(start,start+1,start+3,start+2)
  }
  add(rng,x,y,z,breadth,height,angle,brightness,k){
    const u=(k%cols)/cols,v=Math.floor(k/cols)/rows
    const ax=Math.cos(angle),az=-Math.sin(angle),bend=(rng()-.5)*.24
    const tint=rng(),russet=(k>5?.14:0)+Math.max(0,tint-.51)*.68
    const flip=rng()>.5
    const start=this.points.length/3
    for(let j=0;j<3;j++){
      const t=j*.5,dx=breadth*(t-.5)
      const dz=breadth*(j===1?0:.11)
      for(let h=0;h<=1;h++){
        const value=brightness*(h===0?.61:1.12)*(.85+.25*rng())
        this.vertex(x+(dx+h*height*bend)*ax-dz*az,y+height*h,z+(dx+h*height*bend)*az+dz*ax,
          value*(.69+russet),value*(.82+.15*tint),value*(1.05-.43*tint),u+(.012+.976*(flip?1-t:t))/cols,v+(.008+.984*h)/rows)
      }
      if(j){const n=start+2*j;this.panel(n-2,n-1,n+1,n)}
    }
  }
}
