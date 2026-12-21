import {rng,tau} from './meadow.mjs?v=bed1'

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
      varying vec3 shade,rock,slope;
      void main(){
        stoneUV=uv;rock=position;slope=normal;
        float sun=max(0.,dot(normal,normalize(vec3(-.56,.78,.24))));
        shade=tint*(.68+.52*sun)*mix(.39,1.,smoothstep(.003,.094,position.y));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D map;
      uniform vec3 day;
      varying vec2 stoneUV;
      varying vec3 shade,rock,slope;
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
        // A darkened channel with patches of grazing reflection on the lip.
        float course=abs(rock.x+1.24-.48*(rock.z+1.32)+.037*grain);
        float wet=(1.-smoothstep(.105,.32,course))*smoothstep(-1.47,-1.3,rock.z);
        vec3 N=normalize(slope+vec3(.22*(grain-.58),0.,.28*(chips.g-.07)));
        vec3 R=reflect(normalize(rock-cameraPosition),N);
        float sheen=smoothstep(-.14,.78,R.y+grain*.71)*(.013+.183*smoothstep(.24,.87,grain));
        gl_FragColor=vec4(day*((surface+.006)*shade*(1.-.34*wet)+vec3(.76,.86,.93)*sheen*wet),1.);
        #include <colorspace_fragment>
      }`
  })
  bank.geometry.setAttribute('tint',new T.Float32BufferAttribute(albedo,3))
  bank.geometry.computeVertexNormals()

  // A single transparent pass for free-falling strands, spray and bubbles.
  const xyz=[],uv=[],idx=[],kind=[]
  // Pack flight seconds (< .5), spray radius (1 + metres) or foam (2)
  // with a per-sheet seed in one shared attribute.
  function ribbon(steps,type,seed,fn){
    for(let j=0;j<=steps;j++)for(const side of [-1,1]){
      const t=j/steps
      xyz.push(...fn(t,side));uv.push(side,t);kind.push(type,seed)
      const i=xyz.length/3-1
      if(j&&side===1)idx.push(i-3,i-2,i,i-3,i,i-1)
    }
  }
  // The lateral coordinate curves around each crest. One wide sheet
  // narrows as it accelerates. Several slimmer flows leave by side channels.
  function pour(x,y,z,dx,dz,width,drop,seed){
    const arc=.023*seed
    ribbon(15,Math.sqrt(2*drop/9.81),seed,(t,side)=>[
      x+dx*t+side*width*(1-.42*t+.045*cos(seed*49+t*11))+arc*t*t,
      y-drop*t*t+side*.006*(.5-seed),
      z+dz*t+side*.016*sin(15*seed+t*3.2)])
  }
  pour(-1.235,.523,-1.35,.071,.295,.144,.17,.83)
  pour(-1.322,.516,-1.34,.07,.265,.069,.177,.34)
  pour(-1.135,.517,-1.32,.032,.245,.05,.159,.2)
  pour(-1.076,.388,-1.055,.078,.368,.115,.406,.94)
  pour(-1.205,.382,-1.069,.007,.348,.067,.402,.73)
  pour(-1.211,.374,-1.052,.071,.372,.033,.39,.47)
  pour(-1.294,.372,-1.048,.056,.318,.026,.39,.3)
  pour(-.992,.372,-1.059,.015,.33,.025,.393,.42)
  // Spray at each impact, including the shorter hop on the middle step.
  for(let i=0;i<102;i++){
    const upper=i%5===0
    const x=(upper?-1.16:i%3?-.981:-1.165)+(rand()-.5)*.139
    const z=(upper?-1.051:i%3?-.683:-.728)+(rand()-.5)*.108
    const radius=.0015+rand()*.0033
    ribbon(1,1+radius,rand(),()=>[x,upper?.36:0,z])
  }
  ribbon(1,2,0,(t,side)=>[-1.061+side*.549,.005,-.699+(t-.5)*.91])
  ribbon(1,2,1,(t,side)=>[-1.143+side*.32,.369,-1.057+(t-.5)*.246])
  const flow=mesh('Spring · falling water',xyz,uv,idx,{
    uniforms:{clock,day},
    vertexShader:`
      uniform float clock;
      attribute vec2 info;
      varying vec2 st,code;
      varying float life;
      void main(){
        vec3 p=position;
        code=info;st=uv;life=1.;
        float seed=info.y;
        if(info.x<.5){
          float shift=uv.y*8.-clock*24.+seed*23.;
          p.xz+=uv.y*vec2(.009*sin(shift),.011*cos(.77*shift));
        }else if(info.x<1.5){
          float flight=(.113+.161*seed)*(position.y>.31?.56:1.);
          float t=fract(clock/flight+seed*25.);
          float a=seed*127.;
          p.xz+=vec2(cos(a),sin(a))*t*flight*(.46+.24*seed);
          p.y+=t*(1.-t)*4.905*flight*flight;
          st.y=uv.y*2.-1.;
          life=sin(t*3.14159);
        }
        vec4 point=modelViewMatrix*vec4(p,1.);
        if(info.x>1.&&info.x<1.5)point.xy+=st*(info.x-1.);
        gl_Position=projectionMatrix*point;
      }`,
    fragmentShader:`
      uniform float clock;
      uniform vec3 day;
      varying vec2 st,code;
      varying float life;
      // Layer small, continuous eddies in sheet coordinates. Time down
      // the spill is linear in st.y while its height follows gravity.
      float hash(vec2 p){
        vec3 v=fract(p.xyx*vec3(.11369,.13787,.10547));
        v+=dot(v,v.zyx+19.19);
        return fract((v.x+v.y)*v.z);
      }
      float field(vec2 p){
        vec2 a=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(a),hash(a+vec2(1.,0.)),f.x),
          mix(hash(a+vec2(0.,1.)),hash(a+1.),f.x),f.y);
      }
      void main(){
        float a;
        vec3 col=vec3(.81,.91,.97);
        if(code.x<.5){
          float x=st.x,y=st.y,seed=code.y,z=y-clock/code.x;
          float drift=field(vec2(x*3.+seed*61.,z*3.1))-.5;
          float q=x+drift*(.29+.27*y)+.06*sin(y*31.+seed*17.);
          float streak=field(vec2(q*9.+seed*21.,z*2.9));
          float gap=field(vec2(q*3.4-seed*41.,z*3.6));
          float gloss=field(vec2(q*17.+drift,z*12.));
          float edge=1.-smoothstep(.53,.98,abs(q));
          float air=smoothstep(.28,.88,y)*streak+.29*gap;
          float light=smoothstep(.35,.9,streak)+.34*gloss;
          col=mix(vec3(.018,.037,.048),vec3(.75,.87,.96),.06+.54*light+.29*air);
          col+=.43*smoothstep(.66,.95,gloss);
          a=edge*(.11+.45*streak+.22*air+.12*gloss)*(.48+.52*seed);
          a*=smoothstep(.15,.56,gap+.21*(1.-y))*smoothstep(.0,.15,y)*(1.-smoothstep(.91,1.,y));
        }else if(code.x<1.5){
          a=.84*life*(1.-smoothstep(.13,1.,dot(st,st)));
        }else{
          vec2 q=vec2(st.x,st.y*2.-1.);
          float d=length(q);
          float t=clock*.92;
          float swirl=field(q*11.+vec2(t,-t))-.5;
          float fleck=field(q*41.+vec2(t*1.8,-t*4.)+swirl);
          float front=d+.055*swirl+.02*cos(q.x*23.+t);
          float ripple=smoothstep(.79,.99,cos(front*44.-t*7.));
          vec2 hit=q*vec2(.89,1.39-.54*code.y);
          float x=.141*(1.-code.y);
          float foam=min(length(hit-vec2(x,.04)),length(hit+vec2(x,.05))+.036);
          foam+=.17*swirl+.087*(fleck-.5);
          float bubbles=(1.-smoothstep(.04,.42,foam))*(.23+.72*fleck);
          col=mix(vec3(.23,.42,.47),col,.27+fleck*.83);
          float ring=.2*(1.-smoothstep(.14,.96,d))*ripple*max(.0,.55+swirl);
          a=(bubbles+ring*(1.-code.y))*(1.-code.y*.28);
        }
        gl_FragColor=vec4(day*col,a);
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
