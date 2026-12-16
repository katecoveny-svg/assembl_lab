import {rng,tau} from './meadow.mjs'

// Two steps cut into a schist bank. All distances, including the jets'
// landing positions, are in the shared pond coordinate system.
export function makeSpring(T,scene,model,falls){
  if(!model.spring||model.height(-.85,-.72)>=-.045||model.height(-.43,-.72)>=-.045)return ()=>{}
  const rand=rng(7613), {sin,cos,abs,sign}=Math
  const clock={value:0},day={value:new T.Color()}
  function mesh(name,xyz,uv,index,shader,transparent=false){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(index)
    const material=new T.ShaderMaterial({...shader,transparent,side:T.DoubleSide,
      forceSinglePass:true,depthWrite:!transparent})
    const m=new T.Mesh(geo,material)
    m.name=name
    scene.add(m)
    return m
  }

  // Project distinct crops of wet stone, moss and fractured rock from
  // falls.webp onto the strata. Texture coordinates roll over each bevel.
  const crops=[[462,155,110,57],[491,253,132,60],[241,308,105,67],
               [242,209,68,55],[536,324,93,43],[198,135,83,42]]
  const stone=[],tex=[],faces=[],albedo=[],bounds=[]
  function slab(x,y,z,w,h,d,turn,slope,patch,lip=false){
    const n=18, first=stone.length/3, s=sin(turn),c=cos(turn)
    const [u,v,du,dv]=crops[patch],mirror=rand()>.5?-1:1
    const scales=[[.68,0],[.96,.28],[1,.68],[.94,.85],[.68,.967],[.37,.991]]
    bounds.push({first,last:first+scales.length*n,x,y,z,w,h,d})
    const outline=Array.from({length:n},(_,i)=>{
      const a=(i+.42*rand())*tau/n
      const edge=p=>sign(p)*abs(p)**.63*(.87+.16*rand())
      return [edge(cos(a)),edge(sin(a))]
    })
    const shade=.83+rand()*.25
    for(const [j,[scale,e]] of scales.entries()){
      for(let i=0;i<n;i++){
        const [a,b]=outline[i],k=scale*(.96+.08*rand())
        const X=w*(a*k-.12*(1-e)),Z=d*b*k
        const dx=X*c-Z*s,dz=X*s+Z*c
        const dy=e*h+slope*dx-.1*dz+(rand()-.5)*h*(lip?.015:.105)
        stone.push(x+dx,y+dy-h,z+dz)
        tex.push((u+mirror*du*(a*(.38+.12*scale)+.09*b))/864,
          1-(v+dv*(.48-e*.73+.29*b*k))/432)
        const tint=shade*(.24+.85*e)*(.83+.32*rand())
        albedo.push(tint,tint,tint)
        if(j){
          const a=first+(j-1)*n+i,b=first+(j-1)*n+(i+1)%n
          faces.push(a,a+n,b,b,a+n,b+n)
        }
      }
    }
    const cap=first+(scales.length-1)*n
    for(let j=1;j<n-1;j++)faces.push(cap,cap+j+1,cap+j)
  }
  // Plunge pool, spillway, upper ledge and broken side buttresses.
  slab(-1.14,.322,-1.27,.57,.74,.4,-.04,-.023,1,true)
  slab(-1.18,.371,-1.18,.43,.15,.24,-.08,.015,0,true)
  slab(-1.28,.527,-1.48,.39,.29,.27,.15,-.08,3,true)
  slab(-1.72,.541,-1.49,.39,.56,.43,.32,.19,2)
  slab(-1.72,.346,-1.09,.38,.48,.36,-.29,-.14,3)
  slab(-1.66,.162,-.79,.38,.43,.29,.22,-.05,2)
  slab(-1.91,.069,-.54,.23,.24,.19,.1,.12,4)
  slab(-2.08,.25,-1.4,.29,.36,.42,-.21,.15,5)
  slab(-.72,.61,-1.52,.43,.66,.32,.02,-.21,0)
  slab(-.55,.331,-1.18,.44,.52,.31,.32,-.14,1)
  slab(-.58,.13,-.92,.26,.49,.21,.24,-.21,4)
  slab(-.26,.192,-1.23,.37,.45,.29,.5,-.12,2)
  slab(-.071,.069,-1.04,.25,.32,.18,-.31,-.07,0)
  slab(-.32,.065,-.79,.21,.27,.18,.1,-.08,4)
  slab(-.32,.272,-1.58,.52,.34,.36,.34,-.13,5)
  slab(-1.38,.101,-.74,.14,.24,.18,.22,.01,4)
  // Bake neighbouring ledge occlusion once, without a shadow pass.
  for(let j=0;j<stone.length;j+=3){
    for(const b of bounds){
      if(j/3>=b.first&&j/3<b.last)continue
      const dx=(stone[j]-b.x)/b.w,dy=(stone[j+1]-b.y+.47*b.h)/(.49*b.h)
      const dz=(stone[j+2]-b.z)/b.d
      const distance=Math.hypot(dx,dy,dz)
      const k=1-.75*Math.max(0,Math.min(1,(1.51-distance)*1.72))
      for(let i=0;i<3;i++)albedo[j+i]*=k
    }
  }
  const bank=mesh('Spring · schist ledges',stone,tex,faces,{
    uniforms:{map:{value:falls},day},
    vertexShader:`
      attribute vec3 tint;
      varying vec2 stoneUV;
      varying vec3 shade,rock;
      void main(){
        stoneUV=uv;rock=position;
        float sun=max(0.,dot(normal,normalize(vec3(-.56,.78,.24))));
        shade=tint*(.68+.52*sun)*mix(.39,1.,smoothstep(.003,.094,position.y));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D map;
      uniform vec3 day;
      varying vec2 stoneUV;
      varying vec3 shade,rock;
      void main(){
        vec3 base=texture2D(map,stoneUV).rgb;
        // Fine quartz veins in metre coordinates retain their scale on
        // the vertical cuts, including where the top folds over the lip.
        vec2 p=vec2(rock.x-.43*rock.z,rock.y+.16*rock.x-.51*rock.z);
        vec2 f=abs(fract(p*vec2(1.51,2.28))-.5);
        vec2 g=abs(fract((p.yx+p*.28)*vec2(3.78,5.11))-.5);
        vec3 chips=texture2D(map,vec2(.487,.6)+f*vec2(.164,.135)).rgb;
        vec3 mica=texture2D(map,vec2(.514,.38)+g*vec2(.263,.113)).rgb;
        float grain=clamp(4.7*chips.g+4.3*mica.g,.13,1.46);
        vec3 surface=mix(base*.67,chips,.24)*(.4+grain)+.36*mica;
        gl_FragColor=vec4((surface+.006)*shade*day,1.);
        #include <colorspace_fragment>
      }`
  })
  bank.geometry.setAttribute('tint',new T.Float32BufferAttribute(albedo,3))
  bank.geometry.computeVertexNormals()

  // A single transparent pass for free-falling strands, spray and bubbles.
  const xyz=[],uv=[],idx=[],kind=[]
  function ribbon(steps,type,seed,fn){
    for(let j=0;j<=steps;j++)for(const side of [-1,1]){
      const t=j/steps
      xyz.push(...fn(t,side));uv.push(side,t);kind.push(type,seed)
      const i=xyz.length/3-1
      if(j&&side===1)idx.push(i-3,i-2,i,i-3,i,i-1)
    }
  }
  function jet(x,y,z,dx,drop,dz,width,count){
    for(let i=0;i<count;i++){
      const q=(i+.45*rand())/count-.5, w=width/count*(.28+.87*rand())
      const vx=dx+(rand()-.5)*.072,vz=dz+(rand()-.5)*.04
      ribbon(10,0,rand(),(t,side)=>[
        x+q*width+vx*t+w*side*(1-.42*t),y-drop*t*t,
        z+vz*t+.014*sin(13*q)])
    }
  }
  jet(-1.24,.519,-1.345,.09,.157,.289,.215,14)
  jet(-1.072,.38,-1.115,.093,.399,.4,.125,12)
  jet(-1.216,.395,-1.121,.054,.414,.35,.089,7)
  jet(-1.328,.383,-1.105,.039,.402,.304,.033,3)
  for(let i=0;i<78;i++){
    const x=(i%4?-.98:-1.17)+(rand()-.5)*.105,z=-.723+(rand()-.5)*.084
    ribbon(1,1,rand(),(t,side)=>[x+side*.0028,t*.009,z])
  }
  ribbon(1,2,0,(t,side)=>[-1.015+side*.55,.005,-.73+(t-.5)*1.1])
  const flow=mesh('Spring · falling water',xyz,uv,idx,{
    uniforms:{clock,day},
    vertexShader:`
      uniform float clock;
      attribute vec2 info;
      varying vec2 st,code;
      void main(){
        vec3 p=position;
        code=info;st=uv;
        float seed=info.y;
        if(info.x<.5){
          p.x+=.004*sin(seed*23.+uv.y*13.-clock*14.)*uv.y;
        }else if(info.x<1.5){
          float t=fract(clock*(3.8+seed*2.)+seed*25.);
          float a=seed*127.;
          p.xz+=vec2(cos(a),sin(a))*t*(.064+.1*seed);
          p.y+=t*(1.-t)*(.074+.238*seed);
          st.y=t;
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      uniform vec3 day;
      varying vec2 st,code;
      void main(){
        float a;
        if(code.x<.5){
          float phase=st.y*18.-clock*13.4+code.y*37.;
          float flicker=sin(phase)+.69*cos(phase*1.93+code.y*22.);
          a=(.23+.156*flicker+.2*code.y)*(.96-.62*abs(st.x));
        }else if(code.x<1.5){
          a=.58*sin(st.y*3.14159);
        }else{
          vec2 q=vec2(st.x,st.y*2.-1.);
          float d=length(q);
          float fleck=sin(q.x*118.+clock*8.)*cos(q.y*102.-clock*5.);
          float r=d+.017*sin(q.x*31.+clock)+.011*sin(q.y*22.);
          float ripple=smoothstep(.79,.99,cos(r*51.-clock*5.1));
          float froth=length(q*vec2(.78,1.39))+.045*fleck;
          a=.133*(1.-smoothstep(.14,.92,d))*ripple*max(.0,.69+.47*sin(q.x*20.-q.y*6.+clock))
            +(.28+.22*fleck)*(1.-smoothstep(.034,.336,froth));
        }
        gl_FragColor=vec4(day*vec3(.79,.89,.95),a);
        #include <colorspace_fragment>
      }`
  },true)
  flow.geometry.setAttribute('info',new T.Float32BufferAttribute(kind,2))
  flow.renderOrder=5
  flow.userData.noReflect=true
  function animate(t){
    clock.value=t
    if(model.hour===2)day.value.setRGB(.14,.21,.36)
    else if(model.hour===1)day.value.setRGB(1,.68,.42)
    else day.value.setRGB(1,1,1)
  }
  animate(0)
  return animate
}
