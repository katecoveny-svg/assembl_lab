// A compact alpha-tested atlas generated from branching instructions. Each
// card depicts the sprays of one crown, including the forked structure and
// the open areas underneath. Cards stand in the terrain, in banks and on
// real branches. Neither position nor face direction follows the camera.
import {CustomBlending,OneFactor,ZeroFactor,OneMinusSrcAlphaFactor} from 'three'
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
    if(k===6){
      // Thin folded tussock blades and arching seed heads on exposed faces.
      for(let i=0;i<94;i++){
        const lean=(rng()-.5)*127,h=52+78*rng(),fall=11+Math.abs(lean)*.79
        const tone=.56+.49*rng(),a=82+7*(rng()-.5),tip=rng()>.83
        for(let j=0;j<=93;j++){
          const t=j/93,x=a+lean*t*t+8*t,y=7+h*t-fall*t*t*t
          const l=(.29+.71*t)*tone
          dab(x,y,1.42-.92*t,.95,lean*.004,139*l,138*l,72*l)
          if(tip&&j>78)dab(x,y,.86,1.03,.15,201*l,171*l,107*l)
        }
      }
      continue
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
        tips.push([tx,ty,4+8*rng(),4+8*rng(),m===4,.79+.43*rng()])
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
        const bloom=k===4&&rng()<.12&&ty>68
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
    // Compact scarlet brushes only on the outer, sunlit tips. Small gold
    // anthers break the silhouette of the crimson stamens.
    if(k===4)for(const [x,y] of tips){
      if(y<72||rng()<.42)continue
      const r=3+rng()*5
      for(let i=0;i<22;i++){
        const angle=(rng()-.5)*2.74,extent=r*(.47+.58*rng())
        const lum=.58+.45*rng(),dx=Math.sin(angle),dy=Math.cos(angle)
        for(let j=0;j<extent;j++)dab(x+j*dx,y+j*dy,.96,.95,0,218*lum,42*lum,21*lum)
        dab(x+dx*extent,y+dy*extent,.79,.78,0,232,125*lum,45*lum)
      }
    }
  }
  return pixels(data,size,tile*rows,false)
}
function saturate(x){return Math.max(0,Math.min(1,x))}
const leaf=/* glsl */`
  uniform sampler2D grove;
  void main(){
    vec4 sprig=texture2D(grove,st,-.61);
    #ifdef BANK_SPRAYS
      if(st.x<0.)sprig=vec4(.33,.244,.173,1.);
    #endif
    sprig.a*=smoothstep(.24,.77,w.y-level);
    if(sprig.a<.24)discard;
    // Premultiplied by the empty texels when mipmapped. A partial correction
    // preserves the brightness of the high silhouette without a white fringe.
    vec3 base=sprig.rgb/max(.51,sprig.a);
    vec2 p=w.xz*.116+w.y*vec2(.08,.12);
    float groveTone=mottled(p);
    float halfLight=mottled(p*4.39+groveTone);
    float edge=smoothstep(.46,.72,halfLight+.21*(1.-sprig.a));
    // A wind-pruned crown has a lit shoulder and a shaded foot.
    float shoulder=fract(st.y*2.);
    float side=clamp(.34+.39*shoulder+.32*sin(.56*w.x+.32*w.z+2.1*groveTone),0.,1.);
    vec3 mineral=mix(vec3(.63,.85,.93),vec3(1.27,1.02,.71),smoothstep(.29,.77,groveTone));
    vec3 key=day*(.09+.21*side+.23*edge);
    vec3 l=(base*base*.84+base*.067)*(ambient*.89+key)*tint*mineral;
    l*=.75+.45*halfLight+.29*shoulder;
    float back=pow(max(0.,dot(normalize(w-cameraPosition),sun)),4.);
    l+=day*vec3(.051,.065,.019)*back*edge*shoulder;
    l+=vec3(.014,.019,.006)*smoothstep(.38,.76,halfLight)*day;
    l+=day*vec3(.019,.021,.007)*edge*(1.-sprig.a);
    float red=smoothstep(.071,.35,base.r-base.g);
    l=mix(l,l*vec3(.73,.76,.71)+vec3(.086,.004,.002)*(.42+day*.58),red);
    vec2 twig=noiseAt(w.xz*6.72+w.y*vec2(4.64,3.11));
    l*=.69+.61*twig.g;
    #ifdef BANK_SPRAYS
      if(st.x>=0.&&st.y>.5){
        vec3 face=normalize(N)*(gl_FrontFacing?1.:-1.);
        float incidence=dot(face,sun);
        float transmission=max(0.,-incidence);
        l*=.89+.53*max(0.,incidence);
        l+=day*base*base*vec3(.32,.49,.18)*transmission*(.37+.63*shoulder);
        vec3 halfRay=normalize(sun+normalize(cameraPosition-w));
        l+=day*.031*pow(max(0.,dot(face,halfRay)),21.)*halfLight;
      }
    #endif
    vec3 c=air(l);
`
export function bush(uniforms,texture=atlas(),near=false){
  const sway=`
    float crown=fract(st.y*2.);
    float gust=.61*sin(.85*moment+w.x*.36+w.z*.48)+.39*sin(moment*1.47+w.z*.69+w.y*1.1);
    #ifdef BANK_SPRAYS
      // The attached shoots bend less than the grasses on the lower row.
      if(st.y>.5)crown*=.39;
    #endif
    w.xz+=vec2(.051,-.016)*gust*crown*crown;
  `
  // Coverage controls MSAA sample selection only. Keep the already opaque
  // backdrop alpha so the browser cannot bleed the page through leaf edges.
  const material=surface({...uniforms,grove:{value:texture}},leaf,sway,{
    alphaToCoverage:true,blending:CustomBlending,
    blendSrc:OneFactor,blendDst:ZeroFactor,blendSrcAlpha:OneFactor,blendDstAlpha:OneMinusSrcAlphaFactor
  })
  if(near)material.defines.BANK_SPRAYS=1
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
      const dz=breadth*(j===1?0:.11+.09*tint)
      for(let h=0;h<=1;h++){
        const value=brightness*(h===0?.61:1.12)*(.85+.25*rng())
        this.vertex(x+(dx+h*height*bend)*ax-dz*az,y+height*h*(1+(t-.5)*bend*1.85),z+(dx+h*height*bend)*az+dz*ax,
          value*(.69+russet),value*(.82+.15*tint),value*(1.05-.43*tint),u+(.012+.976*(flip?1-t:t))/cols,v+(.008+.984*h)/rows)
      }
      if(j){const n=start+2*j;this.panel(n-2,n-1,n+1,n)}
    }
  }
}
