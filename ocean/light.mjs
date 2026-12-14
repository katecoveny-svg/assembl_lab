import {waves} from './voyage.mjs?v=reef4'
// A deliberately small common expression vocabulary. Compile identical
// positions and lighting to native WGSL and GLSL ES 3, without a runtime dependency.
const field=`
float sat(float x){return clamp(x,0.0,1.0);}
float hash(vec2 v){
 vec3 p=fract(vec3(v.x,v.y,v.x)*vec3(0.1031,0.1030,0.0973));
 p=p+vec3(dot(p,p.yzx+vec3(33.33)));
 return fract((p.x+p.y)*p.z);
}
float noise2(vec2 p){
 vec2 i=floor(p);
 vec2 f=fract(p);
 f=f*f*(vec2(3.0)-2.0*f);
 return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0)),f.x),f.y);
}
float folds(vec2 p){
 float n=noise2(p);
 vec2 rot=vec2(1.8*p.x-1.1*p.y,1.1*p.x+1.8*p.y);
 return 0.51*n+0.265*noise2(rot)+0.14*noise2(rot*2.03)+0.085*noise2(rot*4.2);
}
vec3 sea(vec2 p,float t){
 vec3 o=vec3(0.0);
 ${waves.map(([a,b,w,h],i)=>`
 vec2 k${i}=vec2(${a.toFixed(7)},${b.toFixed(7)});
 float phase${i}=dot(p,k${i})-t*${w.toFixed(7)};
 o=o+${h.toFixed(7)}*vec3(k${i}*cos(phase${i}),sin(phase${i}));`).join('')}
 return o*u[3].w;
}
vec2 turn(vec2 v,float a){return v*cos(a)+vec2(-v.y,v.x)*sin(a);}
`
const vertex=`
 float t=u[0].w;
 vec3 eye=u[0].xyz;
 float k=pos.w;
 float id=normal.w;
 vec3 p=pos.xyz;
 vec3 n=normal.xyz;
 vec4 col=paint;
 if(k==0.0){
   p=eye+180.0*(u[1].xyz+(u[2].xyz*pos.x*u[2].w+u[3].xyz*pos.y)*u[1].w);
 }
 if(k==1.0){
   vec2 st=p.xz+eye.xz;
   vec3 wave=sea(st,t);
   p=vec3(st.x,wave.z,st.y);
   n=vec3(-wave.x,1.0,-wave.y);
   col=vec4(st,wave.z,0.0);
 }
 if(k==2.0||k==3.0){
   vec4 pose=u[6];
   float size=1.0;
   if(k==3.0){pose=u[7];size=0.425;}
   float tail=pow(sat((-p.x-0.3)/6.4),1.74);
   float beat=u[5].z;
   if(k==3.0){beat=sin(3.2*t);}
   float arch=smoothstep(1.75,3.25,t)*(1.0-smoothstep(3.6,5.05,t));
   float undulate=sin(2.28*t+0.47*p.x)*0.58;
   p.y=p.y+tail*(beat+undulate)*1.47+arch*(0.44-0.024*p.x*p.x);
   n=vec3(turn(n.xy,-0.048*arch*p.x),n.z);
   n=vec3(turn(n.xy,-0.42*tail*(beat+undulate)),n.z);
   float fin=sat((abs(p.z)-1.2)*0.53)*sat(p.x+3.0);
   p.y=p.y+fin*(0.62+0.86*sin(t*1.76+k)+0.1*u[5].w);
   id=pos.x+pos.z*0.68;
   col.w=pos.y+pos.z*0.36;
   float roll=0.17*sin(t*0.75)-1.09*smoothstep(1.54,4.24,t)*(1.0-smoothstep(5.0,9.0,t));
   if(k==3.0){roll=0.21*cos(t*1.75);}
   p=vec3(p.x,turn(p.yz,roll));
   n=vec3(n.x,turn(n.yz,roll));
   p=vec3(turn(p.xy,pose.w),p.z);
   n=vec3(turn(n.xy,pose.w),n.z);

   float heading=0.18*cos(t*0.63)+0.052;
   p=pose.xyz+size*vec3(p.x*cos(heading)-p.z*sin(heading),p.y,p.x*sin(heading)+p.z*cos(heading));
   n=vec3(n.x*cos(heading)-n.z*sin(heading),n.y,n.x*sin(heading)+n.z*cos(heading));
 }
 if(k==4.0){
   p=u[8].xyz+vec3(p.x,turn(p.yz,u[8].w));
   n=vec3(n.x,turn(n.yz,u[8].w));
 }
 if(k==5.0||k==6.0){p.y=p.y-u[9].x;}
 if(k==6.0){
   float flow=0.46*sin(1.31*t+0.37*p.x+0.43*p.z);
   n=vec3(turn(n.xy,paint.w*flow),n.z);
   p.x=p.x+paint.w*(0.7*sin(1.4*t+0.65*p.z)+0.12*sin(2.7*t+floor(id)));
   p.z=p.z+paint.w*0.39*sin(t*1.5+p.x);
 }
 if(k==7.0){
   float a=hash(vec2(id,12.7));
   float b=hash(vec2(6.54,id));
   float c=hash(vec2(19.0,id));
   float phase=t*(0.183+0.021*a)+a*1.84+0.99;
   float sz=0.52+b*0.62;
   float yaw=phase+1.57+.06*sin(t*4.5+id);
   col.w=pos.y;
   p.z=p.z+0.112*sin(10.3*t+id+6.8*p.x)*sat(0.15-p.x);
   p=vec3(p.x*cos(yaw)-p.z*sin(yaw),p.y,p.z*cos(yaw)+p.x*sin(yaw))*sz;
   n=vec3(n.x*cos(yaw)-n.z*sin(yaw),n.y,n.z*cos(yaw)+n.x*sin(yaw));
   id=pos.x;
   p=p+vec3(3.8+cos(phase)*(4.1+b*5.1),-9.8+3.54*c+sin(phase*3.0)*0.55,-4.4+sin(phase)*(4.8+b*5.6));
 }
 if(k==8.0){
   float a=p.x*6.283185;
   float b=p.y;
   float c=p.z;
   float r=0.0;
   float alpha=0.0;
   float age=t-4.51-c*0.73-0.26*sin(5.0*a);
   vec3 centre=vec3(2.35,0.0,0.0);
   if(id<0.30){age=t-1.52-c*1.23-0.13*cos(7.0*a);centre=vec3(-1.32,0.0,0.0);}
   if(id<0.76){
     float speed=2.2+b*b*9.3+1.3*sin(4.0*a);
     if(id<0.3){speed=speed*0.89;}
     float radius=0.43+1.74*c+age*(0.89+c*2.13);
     p=centre+vec3(radius*cos(a)*1.71,age*(speed-6.1*age),radius*sin(a));
     r=(0.007+0.065*c*c)*(1.09-b*0.64);
     alpha=sat(p.y*4.0)*0.94;
     if(b<0.46){r=0.24+0.43*b;alpha=alpha*0.13;}
     if(id>0.36&&id<0.68&&t<4.8){
       float since=t-1.75-b*1.32;
       float toss=sin(a*7.0)*.81+.64*sin(a*11.0);
       float reach=c*.77+1.54+since*(1.86+toss);
       p=vec3(-2.3+reach*cos(a)*1.42,since*(4.4+3.71*c+toss-5.7*since),reach*sin(a));
       r=.007+.025*b;
       alpha=sat(p.y*2.8)*.88*(1.0-smoothstep(4.3,4.8,t));
       if(c<.43){r=.19+.14*c;alpha=alpha*.135;}
     }
     if(u[5].x>0.0){
       p=centre+vec3(9.0*b*cos(a),-6.3*c+age*0.55,9.0*b*sin(a));
       alpha=sat(age)*sat(-p.y)*0.52;
       r=0.004+0.044*b*b;
     }
   }else{
     p=vec3(32.0*pos.x-16.0,-14.0*fract(b-t*0.013),27.0*c-10.0);
     r=0.007+0.017*b*b;
     alpha=0.24*smoothstep(0.0,2.0,u[5].x);
   }
   p=p+(u[2].xyz*n.x+u[3].xyz*n.y)*r;
   col=vec4(1.0,0.94,0.79,alpha);
 }
 vec3 rel=p-eye;
 float z=dot(rel,u[1].xyz);
 float depth=1.0001*z-0.038;
 vec4 clipPos=vec4(dot(rel,u[2].xyz)/(u[1].w*u[2].w),dot(rel,u[3].xyz)/u[1].w,depth,z);
 if(k==0.0){clipPos=vec4(pos.xy,0.999999,1.0);}
`
const lighting=`
vec3 sky(vec3 d,float detail){
 float day=u[4].w;
 vec3 sun=u[4].xyz;
 float t=u[0].w;
 float glow=sat(dot(d,sun));
 float alt=max(0.0,d.y);
 vec3 rim=mix(vec3(0.94,0.38,0.145),vec3(0.78,0.9,0.96),day);
 vec3 high=mix(vec3(0.035,0.115,0.25),vec3(0.06,0.33,0.58),day);
 vec3 fog=mix(rim,high,1.0-exp(-alt*6.1));
 vec3 clouds=vec3(0.0);
 vec2 uv=d.xz/(alt+0.061)*0.57+vec2(0.012*t,0.0);
 float density=folds(uv*vec2(1.0,2.32));
 float cl=smoothstep(0.49,0.73,density)*smoothstep(0.015,0.18,alt);
 clouds=mix(vec3(0.99,0.84,0.74),vec3(0.36,0.38,0.47),smoothstep(0.5,0.87,density));
 clouds=clouds+vec3(0.13*day);
 fog=mix(fog,clouds,cl*0.86);
 vec3 tint=mix(vec3(1.0,0.394,0.06),vec3(1.0,0.93,0.81),day);
 vec3 c=fog+tint*(0.34*pow(glow,7.0)+0.64*pow(glow,145.0)+1.1*pow(glow,1490.0))*(1.0-0.55*cl);
 if(detail>0.5){c=c+vec3(4.5,3.3,2.5)*smoothstep(0.999919,0.999962,glow);}
 float h=d.x+0.12*d.z;
 float hills=0.013+0.057*folds(vec2(h*7.8,0.36))+0.051*smoothstep(0.15,0.77,abs(h+0.34));
 float crest=hills-0.033*exp(-36.0*(h+0.42)*(h+0.42));
 c=mix(c,0.27*fog+vec3(0.043,0.076,0.119),1.0-smoothstep(crest,crest+0.0027,d.y));
 if(detail<0.5){return c;}
 float ridge=(0.20*smoothstep(0.24,0.86,abs(h+0.3))+0.028)*folds(vec2(h*12.4,36.0))+0.009*noise2(vec2(h*445.0,2.2));
 float cone=abs(d.x-0.39);
 float volcano=0.015+0.045*exp(-5.2*cone)+0.017*(1.0-smoothstep(.031,.081,cone))+0.004*cos(148.0*cone)*exp(-28.0*cone);
 ridge=mix(ridge,volcano+0.0022*noise2(vec2(h*317.0,8.0)),smoothstep(-.15,.12,d.x));
 c=mix(c,0.065*fog+vec3(0.009,0.036,0.045)+vec3(0.05,0.044,0.023)*folds(vec2(h*83.0,d.y*53.0)),1.0-smoothstep(ridge,ridge+0.001,d.y));
 return c;
}
float sunOcclusion(vec3 world){
 vec3 a=world-u[6].xyz;
 vec3 b=world-u[7].xyz;
 vec2 slope=u[4].xz*0.71;
 vec2 mother=(a.xz-a.y*slope)*vec2(0.19,0.86);
 vec2 calf=(b.xz-b.y*slope)*vec2(0.45,1.72);
 return 1.0-0.83*exp(-dot(mother,mother))*smoothstep(0.0,1.25,-a.y)-0.64*exp(-dot(calf,calf))*smoothstep(0.0,0.66,-b.y);
}
float caustic(vec3 p){
 vec2 drift=u[4].xz*0.68;
 vec2 st=p.xz-p.y*drift;
 float t=u[0].w;
 vec2 flow=st*1.54+0.72*sin(st.yx*1.65+vec2(t,1.23*t))+0.24*cos(st*2.7-vec2(t));
 float a=abs(sin(flow.x+0.82*t)+cos(flow.y-0.51*t)+0.64*sin(flow.x+flow.y*1.33+0.41*t));
 float b=abs(sin(flow.x+1.71*flow.y+0.71*t)+cos(flow.x*1.42-0.6*t));
 return 0.42+1.86*exp(-a*8.0)+1.12*exp(-b*9.0);
}
vec3 deep(vec3 d,float len){
 vec3 s=normalize(vec3(u[4].x,0.98,u[4].z));
 float sun=sat(dot(s,d));
 float den=sat(0.49+d.y*0.59);
 vec3 water=mix(vec3(0.002,0.025,0.066),vec3(0.018,0.292,0.346),den*den);
 water=water+vec3(0.24,0.47,0.44)*pow(sun,13.0);
 float travel=min(27.0,len);
 vec3 eye=u[0].xyz;
 float volume=0.0;
 ${Array.from({length:7},(_,i)=>`
 vec3 sample${i}=eye+d*(${((i+.38)/7).toFixed(6)}*travel);
 vec2 uv${i}=sample${i}.xz-u[4].xz*sample${i}.y*0.68;
 float f${i}=noise2(uv${i}*0.61+vec2(0.21*u[0].w,0.0));
 volume=volume+sunOcclusion(sample${i})*f${i}*f${i}*(0.61+0.52*caustic(sample${i}));`).join('')}
 vec3 scatter=vec3(0.031,0.078,0.071)*volume*(0.047+0.93*pow(sun,3.0)+0.16*den);
 return (water*(0.54+0.17*volume)+scatter)*(0.92+0.38*u[4].w);
}
vec3 outputColour(vec3 radiance){
 vec3 c=max(radiance,vec3(0.0));
 return clamp(c*(1.32*c+vec3(0.19))/(c*(1.21*c+vec3(0.38))+vec3(0.076)),vec3(0.0),vec3(1.0));
}
`
const fragment=`
 vec3 p=wp.xyz;
 float k=floor(wp.w+0.5);
 vec3 eye=u[0].xyz;
 vec3 ray=p-eye;
 float len=length(ray);
 vec3 d=normalize(ray);
 float t=u[0].w;
 float day=u[4].w;
 vec3 sun=u[4].xyz;
 vec3 colour=vec3(0.0);
 float alpha=1.0;
 bool under=u[5].x>0.0;
 vec3 n=normalize(norm.xyz+vec3(0.00001));
 if(k==0.0){
   if(under){colour=deep(d,len);}else{colour=sky(d,1.0);}
 }else if(k==1.0){
   vec2 st=p.xz;
   float fade=1.0-smoothstep(8.0,64.0,len);
   vec2 tex=st*vec2(1.0,1.23);
   vec2 q=tex+vec2(0.32*t,-0.46*t);
   vec2 shortWaves=vec2(0.0);
   ${Array.from({length:9},(_,i)=>{
     const k=15.4*1.29**i,a=1.45*Math.sin(i*13.9)+.28,fmt=x=>x.toFixed(6)
     return `vec2 rippleDir${i}=vec2(${fmt(Math.cos(a))},${fmt(Math.sin(a))});
     shortWaves=shortWaves+rippleDir${i}*cos(dot(rippleDir${i},tex)*${fmt(k)}-t*${fmt(Math.sqrt(9.81*k))}+3.9*p.y)*${fmt(.038*.884**i)};`
   }).join('')}
   
   float fine=folds(q*3.8);
   vec2 jitter=vec2(noise2(tex*8.0+vec2(0.0,t)),noise2(q*15.0))-vec2(0.5);
   vec2 ripple=shortWaves*(0.57+1.9*fade)+0.49*vec2(fine-0.5,noise2(q*4.2)-0.5)+jitter*0.44;
   vec3 m=normalize(n+vec3(ripple.x,0.0,ripple.y)*(0.16+0.24*fade)*u[3].w);
   if(under){
     float cone=smoothstep(0.56,0.73,abs(dot(m,d)));
     float ceilLight=pow(sat(dot(normalize(d+m*0.34),normalize(vec3(-0.32,1.1,-1.0)))),18.0);
     colour=mix(vec3(0.008,0.155,0.21),vec3(0.34,0.71,0.68),cone);
     colour=colour+vec3(1.25,1.14,0.81)*ceilLight*(0.31+fine);
     colour=mix(colour,deep(d,len),1.0-exp(-0.049*len));
   }else{
     vec3 r=reflect(d,m);
     float fresnel=0.038+0.962*pow(1.0-sat(-dot(m,d)),4.8);
     float glint=sat(dot(r,sun));
     vec3 hot=mix(vec3(1.0,0.45,0.16),vec3(1.0,0.93,0.76),day);
     vec3 trough=mix(vec3(0.004,0.042,0.062),vec3(0.003,0.148,0.16),day);
     float scatter=smoothstep(-0.21,0.59,p.y)*sat(0.47+dot(sun,m));
     vec3 base=trough+scatter*vec3(0.005,0.108,0.095);
     vec3 env=sky(vec3(r.x,abs(r.y),r.z),0.0);
     float sailDist=(u[8].z-p.z)/min(-0.08,r.z);
     vec2 sail=p.xy+r.xy*sailDist-u[8].xy;
     float shade=sat(1.8-abs(sail.x)*0.36-max(0.0,sail.y*0.135));
     if(sailDist>0.0&&sail.y<11.84){env=mix(env,vec3(0.12,0.09,0.081),shade*0.78);}
     colour=mix(base,env,0.065+0.77*fresnel);
     colour=colour+hot*(0.38*pow(glint,72.0)+1.6*pow(glint,630.0)+11.0*pow(glint,4100.0));
     vec2 hit=st-vec2(2.36,0.0);
     float age=t-4.72;
     if(t<4.51){hit=st+vec2(1.24,0.0);age=0.56*(t-1.85);}
     float dist=length(hit*vec2(0.65,1.0));
     float wake=exp(-0.32*max(0.0,age))*smoothstep(-0.12,0.5,age);
     float wash=1.0-smoothstep(1.0,3.0+1.44*max(0.0,age),dist-fine);
     float ring=exp(-abs(dist-1.7-1.74*age)*1.5);
     float foam=sat(2.56*wake*(wash+ring)+smoothstep(0.37,0.73,p.y)*0.86);
     colour=mix(colour,vec3(1.35,1.22,0.97),sat(foam*(fine*2.0+0.63*jitter.y-0.41)));
     colour=mix(colour,vec3(0.57,0.57,0.54),smoothstep(44.0,300.0,len)*0.53);
   }
 }else if(k==8.0){
   float r2=dot(norm.xy,norm.xy);
   if(r2>1.0){discard;}
   alpha=colourIn.w*(1.0-r2);
   colour=vec3(1.69,1.27,0.96);
   if(under){colour=vec3(0.33,0.82,0.86);alpha=alpha*(0.44+0.56*smoothstep(0.49,0.8,r2));}
 }else{
   if(k==7.0&&u[5].y<0.5){discard;}
   vec3 base=colourIn.rgb;
   if(k==2.0||k==3.0){
      vec2 grain=vec2(norm.w,colourIn.w);
      float freckle=noise2(grain*53.0);
      float patches=folds(grain*3.7);
      base=base*(0.64+patches*0.72+freckle*0.19);
      float scars=noise2(grain*vec2(3.1,47.1)+patches*vec2(3.4));
      base=base+vec3(0.128)*smoothstep(0.82,0.98,freckle)+vec3(0.066)*smoothstep(0.83,0.99,scars);
      base=base*mix(vec3(0.71,0.76,0.8),vec3(1.14,1.11,1.08),smoothstep(.18,.81,patches));
      if(abs(p.x-u[6].x)<4.1&&k==2.0){base=base+vec3(0.034*pow(sat(sin(colourIn.w*220.0)),9.0));}
   }
   if(k==7.0&&base.g>.11){
     vec2 side=vec2(norm.w,colourIn.w);
     float scales=noise2(side*170.0);
     float spots=sin(78.0*side.x+sin(side.y*147.0))*sin(113.0*side.y);
     float gill=abs(side.x-.209+.041*cos(21.0*side.y));
     base=base*(.78+.34*scales-.52*exp(-gill*104.)-.37*smoothstep(.42,.7,spots)*step(.01,side.y));
     base=base+vec3(.193,.205,.19)*exp(-109.*abs(side.y-.016));
   }
   if(k==5.0){
     vec2 rock=vec2(p.x+p.y*.64,p.z+p.y*.88);
     float grit=folds(rock*7.5);
     float grain=noise2(rock*151.0);
     float pores=noise2(rock*49.0);
     if(norm.w<0.5){
       float ripple=sin(27.0*p.x+7.0*p.z+5.3*noise2(p.xz*1.3)+0.43*grit);
       n=normalize(n+vec3(.17*ripple,0.,.047*ripple));
       base=base*(.54+.31*grit+.32*grain+.22*ripple+.22*pores);
     }else{
       n=normalize(n+vec3(grit-.5,pores-.5,grain-.5)*.43);
       float stain=folds(rock*2.26+vec2(.17*pores));
       float lichen=smoothstep(.55,.73,stain+.12*(pores-.5));
       base=base*mix(vec3(.54,.61,.49),vec3(1.74,.67,.88),lichen)*(.28+.71*grit+.51*grain+.21*pores);
     }
   }
   if(k==6.0){
     if(dot(n,d)>0.0){n=-n;}
     float width=fract(norm.w)*2.04;
     float ribs=abs(width-.5);
     float textureKelp=noise2(vec2(width*64.0,colourIn.w*9.0+floor(norm.w)));
     float cells=noise2(vec2(width*110.0,colourIn.w*170.0));
     base=base*(0.63+0.41*textureKelp+0.33*cells+0.49*exp(-72.0*ribs));
     base=base*(1.0-0.56*smoothstep(.82,.97,cells)*smoothstep(.38,.47,ribs));
   }
   vec3 key=sun;
   if(under){key=normalize(vec3(sun.x,1.63,sun.z));}
   float lit=sat(dot(n,key));
   float rim=pow(1.0-sat(abs(dot(n,d))),3.0);
   float spec=sat(dot(reflect(d,n),key));
   if(under){
     float c=caustic(p);
     float exposureK=1.0;
     if(k>=5.0){exposureK=sunOcclusion(p);}
     float ambient=.28;
     if(k==5.0){ambient=.115;}
     if(k==6.0){
       lit=.21+.79*abs(dot(n,key));
       ambient=.11;
       base=base*(1.0+pow(sat(dot(key,d)),3.)*2.13);
     }
     vec3 spectrum=vec3(.71,.95,.88)*exp(min(0.0,p.y)*vec3(.048,.021,.016));
     float focus=0.57+0.92*c;
     colour=base*spectrum*(ambient+exposureK*lit*focus*(1.22+.74*day));
     if(k<5.0||k==7.0){
       colour=colour+vec3(.24,.55,.65)*(.21*rim+pow(spec,39.0)*1.14)*focus;
       if(k==7.0){colour=colour+vec3(.2,.31,.39)*pow(sat(n.y+.48),3.)*.29;}
     }
     vec3 trans=exp(-len*vec3(.122,.058,.047));
     colour=mix(deep(d,len),colour,trans);
   }else{
     vec3 fill=vec3(0.53,0.62,0.76)*(0.63+0.39*n.y);
     colour=base*(fill+vec3(1.12,0.78,0.52)*lit);
     if(k==4.0&&norm.w>0.5){colour=colour+base*vec3(1.1,0.6,0.21);}
     if(k==2.0||k==3.0){
        colour=colour+vec3(0.33,0.43,0.59)*(0.28*rim+0.09*max(0.0,n.y));
        colour=colour+vec3(1.0,0.74,0.47)*(pow(spec,142.0)*3.0+pow(spec,27.0)*0.6+rim*lit);
     }
     colour=mix(colour,vec3(0.65,0.63,0.59),sat(0.003*len));
   }
 }
 float film=1.0-smoothstep(0.0,0.34,abs(u[5].x));
 colour=mix(colour,vec3(0.073,0.29,0.32),film*0.69);
 colour=mix(colour,colour*vec3(.072,.151,.29),u[9].y*.97);
 return vec4(outputColour(colour),alpha);
`
const gl=`#version 300 es
precision highp float;
uniform vec4 u[10];
`
export const glVertex=gl+field+`
layout(location=0) in vec4 pos;
layout(location=1) in vec4 normal;
layout(location=2) in vec4 paint;
out vec4 wp,norm,colourIn;
void main(){${vertex}
wp=vec4(p,k);norm=vec4(n,id);colourIn=col;
gl_Position=vec4(clipPos.xy,2.0*clipPos.z-clipPos.w,clipPos.w);
}`
export const glFragment=gl+field+lighting+`
in vec4 wp,norm,colourIn;
out vec4 pixel;
vec4 shade(){${fragment}}
void main(){pixel=shade();}`
function wg(s){
 return s.replace(/(float|vec[234]|bool) (\w+)\(([^)]*)\)\{/g,(_,ty,name,args)=>
   'fn '+name+'('+args.replace(/(\w+) (\w+)/g,'$2:$1')+')->'+ty+'{')
 .replace(/\b(float|vec[234]|bool) (\w+)=/g,'var $2:$1=')
 .replace(/\bvec([234])\b/g,'vec$1f').replace(/\bfloat\b/g,'f32')
}
export const waveFunction=wg(field)
const projected=lighting.replace(/float caustic[\s\S]*?\n}/,`
float caustic(vec3 p){
 vec2 xy=p.xz-0.74*p.y*u[4].xz;
 vec2 v=vec2(xy.x,-xy.y)/36.0+vec2(.5);
 float concentration=textureSampleLevel(irradiance,linearFilter,v,0.0).r*6.897;
 float edge=max(abs(xy.x),abs(xy.y));
 float ripple=abs(sin(xy.x*1.9+.75*u[0].w+sin(xy.y*2.16))+cos(1.6*xy.y-.39*u[0].w+.31*sin(xy.x)));
 return mix(min(4.4,concentration),.76,smoothstep(15.0,17.6,edge))+.64*exp(-10.4*ripple);
}`)
export const wgsl=`
@group(0) @binding(0) var<uniform> u:array<vec4f,10>;
struct Output {
 @builtin(position) position:vec4f,
 @location(0) wp:vec4f,
 @location(1) norm:vec4f,
 @location(2) colourIn:vec4f,
}
@group(0) @binding(1) var irradiance:texture_2d<f32>;
@group(0) @binding(2) var linearFilter:sampler;
${wg(field+projected)}
@vertex fn vs(@location(0) pos:vec4f,@location(1) normal:vec4f,@location(2) paint:vec4f)->Output{
 ${wg(vertex)}
 return Output(clipPos,vec4f(p,k),vec4f(n,id),col);
}
@fragment fn fs(f:Output)->@location(0) vec4f{
 let wp=f.wp;
 let norm=f.norm;
 let colourIn=f.colourIn;
 ${wg(fragment)}
}`
