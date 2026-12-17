// Northern cove, metres. The survey lens is fixed in the world so a moving
// observer sees parallax, occlusion and highlights from the actual surfaces.
import * as T from '/assets/vendor/three/three.module.min.js'

const W=1672,H=941,F=1610,eye=2.70,level=85.7,seaLevel=-11.6
const tau=2*Math.PI,{sin,cos,max,min,abs}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const at=(u,v,d)=>V((u-W/2)*d/F,eye+(level-v)*d/F,-d)
const floor=(u,v,h=0)=>at(u,v,(eye-h)*F/(v-level))
const bounded=(n,a,b)=>max(a,min(n,b))
const mix=(a,b,t)=>a+(b-a)*t
// The mesh and refracted ray intersections use the same pool dimensions.
const waterline=-.092, baseY=-1.7, stepCount=6, rise=.225, tread=.29, firstRadius=.57
const SURF=1,DECK=2,LEAF=3,LAND=4,SEA=5,SKY=6,FABRIC=7,STONE=8,GLASS=9,SHRUB=10,SAIL=11,TEAK=12,RIDGE=13,CRAG=14,OLIVE=15,BARK=16,BACKROW=17

// Batch indexed geometry by motion. All meshes use the same linear-light
// material and the same atlas. The sun umbrellas and sea share no planes.
function batch(){
  const P=[],K=[],I=[]
  function vertex(point,kind=0,weight=0){
    const i=P.length/3
    P.push(point.x,point.y,point.z);K.push(kind,weight)
    return i
  }
  function patch(nx,ny,kind,fn,weight=0){
    const n=P.length/3
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const s=i/nx,t=j/ny
      vertex(fn(s,t,i,j),kind,typeof weight==='function'?weight(s,t):weight)
      if(!i||!j)continue
      const k=n+j*(nx+1)+i
      I.push(k-nx-2,k-nx-1,k-1,k-1,k-nx-1,k)
    }
  }
  function quad(a,b,c,d,kind){
    const n=vertex(a,kind)
    vertex(b,kind);vertex(c,kind);vertex(d,kind)
    I.push(n,n+1,n+2,n,n+2,n+3)
  }
  function rod(a,b,r1,r2=r1,kind=0,n=7){
    const k=b.clone().sub(a).normalize()
    const i=V().crossVectors(k,abs(k.y)<.9?V(0,1,0):V(1,0,0)).normalize()
    const j=V().crossVectors(k,i)
    patch(n,1,kind,(s,t)=>{
      const r=mix(r1,r2,t)
      return a.clone().lerp(b,t).addScaledVector(i,cos(tau*s)*r).addScaledVector(j,sin(tau*s)*r)
    })
  }
  function mesh(name,material,scene){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(P,3))
    g.setAttribute('finish',new T.Float32BufferAttribute(K,2))
    g.setIndex(I)
    g.computeVertexNormals()
    const m=new T.Mesh(g,material)
    m.name=name;scene.add(m)
    return m
  }
  return {vertex,patch,quad,rod,mesh}
}

function textileMaterial(atlas){
  const uniforms={
    atlas:{value:atlas},clock:{value:0},
    cloth:{value:V(1,1,1)},
    stepOrigin:{value:new T.Vector2()},
    walls:{value:[]},
    impacts:{value:[0,1,2].map(()=>new T.Vector3(0,0,-50))}
  }
  const common=`
    uniform float clock;
    uniform vec3 impacts[3];
    varying vec3 survey;
    varying vec3 world;
    varying vec3 norm;
    varying vec2 zone;
    // Height and analytic gradients, including the transient ring fronts.
    vec3 waveAt(vec2 p) {
      vec2 a=vec2(7.2,3.6), b=vec2(-6.4,8.7), c=vec2(13.5,-10.2);
      float u=dot(p,a)+clock*1.5, v=dot(p,b)-clock*1.72, w=dot(p,c)+clock*2.35;
      float h=.005*cos(u)+.004*sin(v)+.0025*sin(w);
      vec2 grad=-.005*sin(u)*a+.004*cos(v)*b+.0025*cos(w)*c;
      for(int i=0;i<3;i++) {
        float t=clock-impacts[i].z;
        if(t>=0. && t<4.5) {
          vec2 delta=p-impacts[i].xy;
          float r=length(delta);
          float f=r-t*1.16;
          float envelope=.03*exp(-6.*f*f-t*.72)*smoothstep(0.,.16,t);
          h+=envelope*sin(f*19.);
          grad+=envelope*(19.*cos(f*19.)-12.*f*sin(f*19.))*delta/max(.001,r);
        }
      }
      return vec3(h,grad);
    }
  `
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms,
    vertexShader:common+`
      attribute vec2 finish;
      void main(){
        vec3 p=position;
        zone=finish;survey=position;
        if(finish.x==1.0)p.y+=waveAt(p.xz).x;
        if(finish.x==5.0)p.y+=.054*sin(dot(p.xz,vec2(.51,.66))+clock);
        if(finish.y>0.&&finish.x!=1.){
          float bend=sin(dot(p.xz,vec2(.97,.76))+clock*1.63)+.35*sin(clock*2.71+p.y*2.21);
          p.x+=bend*finish.y;
          p.z+=bend*.28*finish.y;
        }
        norm=normal;
        world=(modelMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader:common+`
      uniform sampler2D atlas;
      uniform vec3 cloth;
      uniform vec2 stepOrigin;
      uniform vec3 walls[4];
      vec2 projectPoint(vec3 p){
        return vec2(836.,85.7)+vec2(p.x,2.7-p.y)*1610./max(.05,-p.z);
      }
      vec3 sampleAt(vec2 q){
        return texture2D(atlas,vec2(q.x/1672.,1.-q.y/941.)).rgb;
      }
      float repeatEdge(float n,float l) {return abs(mod(n+l,2.*l)-l);}
      float reflectRange(float n,float a,float b) {return a+repeatEdge(n-a,b-a);}
      float hash(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
        p3+=dot(p3,p3.yzx+19.19);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise2(vec2 p){
        vec2 f=fract(p),i=floor(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      const vec3 sun=vec3(-.65,.70,.28);
      // causticLace, water.glsl (MIT, Copyright 2026 gokayfem).
      float causticLace(vec2 p, float time, float footprint) {
        vec2 q=p+0.22*vec2(sin(1.7*p.y+time),cos(1.3*p.x-0.7*time));
        float f=sin(2.9*q.x+q.y)+0.80*sin(2.6*q.y-1.2*q.x);
        float width=clamp(2.0*footprint,0.015,0.30);
        float line=1.0-smoothstep(0.055,0.055+width,abs(f));
        return mix(line,0.085,smoothstep(0.08,0.32,footprint));
      }

      // Trace the transmitted ray to the nearest physical lining, including
      // vertical walls and the quarter-circle treads at the far left corner.
      float receiverDistance(vec3 ray) {
        float invY=1./max(.001,-ray.y);
        float hit=(world.y - ${baseY})*invY;
        for(int i=0;i<4;i++){
          vec3 w=walls[i];
          float dist=dot(w,vec3(world.xz,1.));
          hit=min(hit,max(0.,dist)/max(1e-5,-dot(w.xy,ray.xz)));
        }
        vec2 v=world.xz-stepOrigin;
        if(dot(v,v)<18.){
          float A=max(.0001,dot(ray.xz,ray.xz)),B=dot(v,ray.xz);
          for(int i=0;i<${stepCount};i++) {
            float top=(world.y - ${waterline}+(float(i)+1.)*${rise})*invY;
            float rad=${firstRadius}+float(i)*${tread};
            float D=B*B-A*(dot(v,v)-rad*rad);
            float root=sqrt(max(0.,D));
            float entry=max(top,(-B-root)/A);
            if(D>=0. && entry<=(-B+root)/A)hit=min(hit,entry);
          }
        }
        return hit;
      }

      float poolLight(vec3 hit,vec3 bed,float path) {
        // Backproject to the pool surface along the refracted sun ray.
        // Wall and stair faces inherit the same light as adjoining tiles.
        vec3 beam=refract(-normalize(sun),vec3(0.,1.,0.),.75188);
        vec2 uv=hit.xz+beam.xz*((${waterline}-hit.y)/beam.y);
        vec2 k=uv*3.82;
        // Break up straight runs while keeping metres consistent across
        // the wall, the curved risers and the bottom.
        k+=.24*sin(.87*k.yx+vec2(-.27,.36)*clock);
        vec2 dx=dFdx(k),dy=dFdy(k);
        float footprint=max(.028,1.17*max(length(dx),length(dy)));
        float t=clock*.73;
        float mainLace=causticLace(k,t,footprint);
        vec2 secondary=mat2(1.04,.82,-.82,1.04)*k;
        float fine=causticLace(secondary+vec2(2.5,1.9),-.77*t,1.325*footprint);
        float sunlit=mix(.25,1.,smoothstep(.12,.45,bed.g));
        float loss=exp(-.18*path);
        return 1.+sunlit*loss*(.62*(mainLace-.085)+.28*(fine-.085));
      }
      vec3 water(vec3 view){
        vec2 slope=waveAt(world.xz).yz;
        vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
        vec3 r=reflect(-view,n);
        float fresnel=.022+.965*pow(1.-clamp(dot(n,view),0.,1.),5.);
        vec3 transmission=refract(-view,n,.75188);
        vec3 reference=refract(normalize(survey-vec3(0.,2.7,0.)),vec3(0.,1.,0.),.75188);
        vec2 dp=(transmission.xz/abs(transmission.y)-reference.xz/abs(reference.y));
        float shift=smoothstep(.0,.14,zone.y);
        vec2 uv=projectPoint(survey+vec3(dp.x,0.,dp.y)*.23*shift);
        float y=reflectRange(uv.y,401.,935.);
        float lo=max(144.+(y-437.)*1.259,544.-(y-399.)*7.95);
        float hi=min(1668.,544.+(y-401.)*2.81);
        float x=reflectRange(uv.x,min(lo,hi-1.),hi);
        vec2 tile=vec2(x/1672.,1.-y/941.);
        vec3 bed=texture2D(atlas,tile).rgb;
        // Remove the brightest fixed filaments while keeping joints,
        // coloured lane tiles and the existing dappled shadow intact.
        vec3 diffuse=textureLod(atlas,tile,2.5).rgb;
        float baked=smoothstep(.019,.29,bed.r)*smoothstep(.17,.51,bed.g);
        bed-=.79*baked*max(vec3(0.),bed-diffuse);
        float path=receiverDistance(transmission);
        vec3 hit=world+path*transmission;
        float light=poolLight(hit,bed,path);
        vec3 reflection=mix(vec3(.035,.09,.083),vec3(.38,.73,.94),smoothstep(.22,.46,r.y+.1*sin(r.x*13.)));
        float spark=pow(max(dot(r,normalize(sun)),0.),540.);
        return mix(bed*light,reflection,fresnel*.57)+spark*4.;
      }

      float foot(vec2 p,vec2 c,vec2 scale,float rake){
        vec2 d=p-c;
        d.y+=rake*d.x;
        return 1.-smoothstep(.64,1.04,length(d/scale));
      }
      float rect(vec2 p,float x1,float x2,float y,float rake){
        float e=max(p.x-x2,max(x1-p.x,p.y-y+rake*(p.x-x1)));
        return 1.-smoothstep(0.,4.,e);
      }
      vec3 deck(vec2 p) {
        float x=p.x,y=p.y;
        // Match the shadow boundaries at the two sunbeds. All legs
        // are opaque geometry with their own short contact shadows.
        float farBed=rect(p,825.,1080.,411.,.090);
        float farFeet=max(rect(p,823.,833.,425.,0.),max(rect(p,887.,895.,443.,0.),rect(p,1070.,1081.,418.,0.)));
        float chairs=max(rect(p,1180.,1511.,451.,-.075),rect(p,1234.,1420.,482.,-.017));
        float nearBed=max(rect(p,1341.,1720.,564.,.035),rect(p,1466.,1554.,615.,-.09));
        float nearFeet=max(rect(p,1340.,1351.,580.,0.),rect(p,1555.,1655.,632.,-.073));
        float footings=max(rect(p,1125.,1200.,440.,-.022),rect(p,1178.,1193.,462.,0.));
        footings=max(footings,rect(p,1474.,1487.,476.,0.));
        footings=max(footings,rect(p,1404.,1415.,496.,0.));
        float clear=max(max(farBed,farFeet),max(max(chairs,footings),max(nearBed,nearFeet)));
        float edge=smoothstep(1658.,1672.,x)+1.-smoothstep(6.,79.,x)+smoothstep(922.,939.,y);
        float shrub=(1.-smoothstep(0.,27.,x-128.-(y-442.)*1.016))*smoothstep(430.,459.,y);
        float u=reflectRange(x+74.,491.,636.);
        float v=reflectRange(y-25.,849.,920.);
        vec3 pale=sampleAt(vec2(u,v));
        vec3 shade=sampleAt(vec2(reflectRange(x,965.,1085.),reflectRange(y,424.,448.)));
        float shadow=max(foot(p,vec2(924.,414.),vec2(184.,33.),.058),foot(p,vec2(1072.,418.),vec2(150.,45.),.017));
        shadow=max(shadow,foot(p,vec2(1336.,462.),vec2(201.,33.),-.12));
        shadow=max(shadow,foot(p,vec2(1493.,543.),vec2(249.,76.),.009));
        float contact=foot(p,vec2(943.,421.),vec2(120.,18.),.09);
        contact+=foot(p,vec2(1168.,441.),vec2(53.,9.),-.01)+foot(p,vec2(1300.,469.),vec2(115.,12.),-.09);
        contact+=foot(p,vec2(1501.,583.),vec2(160.,34.),.094)+foot(p,vec2(1591.,635.),vec2(60.,12.),-.06);
        vec3 covered=mix(pale,shade,shadow)*(1.-.54*min(contact,1.));
        vec3 stone=mix(sampleAt(p),covered,clamp(max(clear,max(edge,shrub)),0.,1.));
        // Chair feet cast a short, crisp umbra on the stone.
        vec2 skew=vec2(12.,3.8);
        float feet=foot(p,vec2(1185.,459.),skew,.05)+foot(p,vec2(1231.,478.),skew,.07)
          +foot(p,vec2(1404.,491.),skew,.08)+foot(p,vec2(1483.,471.),skew,.08)
          +foot(p,vec2(1346.,580.),skew,.2)+foot(p,vec2(1477.,612.),skew,.1)
          +foot(p,vec2(891.,444.),skew,.08)+foot(p,vec2(1077.,417.),skew,.08);
        stone*=1.-.52*feet;
        float s=fract((world.x*.509-world.z*.86)*1.26);
        float t=fract((world.x*.86+world.z*.509)*.78);
        return stone*(.997+.023*noise2(world.xz*25.)-.044*(1.-smoothstep(.0,.005,min(s,t))));
      }

      void main(){
        vec2 q=projectPoint(survey);
        int id=int(zone.x+.5);
        vec3 view=normalize(cameraPosition-world);
        vec3 n=normalize(norm);
        vec3 col;
        if(id==1){
          col=water(view);
        }else if(id==2){
          col=deck(q);
        }else if(id==6){
          col=mix(vec3(.65,.85,1.),vec3(.045,.37,.84),smoothstep(-.04,.26,-view.y));
        }else if(id==5){
          vec2 p=world.xz;
          float a=noise2(p*vec2(.40,2.9)+vec2(clock*.35,.22*clock));
          float b=noise2(p*vec2(.71,7.0)+vec2(-clock*.21,.11*clock));
          float h=smoothstep(104.,322.,q.y);
          vec3 deep=vec3(.019,.159,.311);
          vec3 base=mix(deep,vec3(.015,.412,.51),h);
          float x=reflectRange(q.x,713.,1152.);
          float y=reflectRange(q.y,228.,249.);
          col=mix(base,sampleAt(vec2(x,y+1.4*a)),.28)*(.74+.31*a+.19*b);
          col+=vec3(.55,.75,.82)*smoothstep(.83,.99,.68*a+.32*b);
        }else{
          vec2 st=q;
          st.x=reflectRange(st.x,1.,1671.);
          st.y=reflectRange(st.y,1.,940.);
          col=sampleAt(st);
          if(id==4){


            float hem=102.+abs(q.x-1166.)*.32;
            if(q.y>hem&&q.x>980.&&q.x<1356.)col=sampleAt(vec2(reflectRange(q.x,1032.,1286.),reflectRange(q.y,62.,103.)));
            if(q.x>1430.)col=sampleAt(vec2(reflectRange(q.x,1191.,1429.),reflectRange(q.y,24.,119.)));
            if(q.x>884.&&q.x<922.&&q.y>126.)col=sampleAt(vec2(q.x+42.,q.y-9.));
            if(q.y<0.)col=vec3(.123,.167,.076);
          }else if(id==13){
            col=sampleAt(vec2(reflectRange(q.x,697.,756.),reflectRange(q.y,84.,98.)))*.96;
          }else if(id==14){
            float w=(1.-smoothstep(333.,456.,q.x))*smoothstep(171.,224.,q.y);
            q.x+=12.*noise2(q*.026)+4.*noise2(q*.051);
            q.y+=8.*noise2(q*.036);
            col=mix(col,sampleAt(vec2(reflectRange(q.x,449.,547.),reflectRange(q.y,222.,253.))),w);
          }else if(id==15){
            float foil=abs(dot(n,sun));
            float tint=noise2(survey.xz*27.);
            float fill=.21+.83*foil*foil+.19*tint;
            col=mix(vec3(.12,.112,.035),vec3(.44,.392,.205),tint)*fill;
            col+=.30*pow(max(0.,dot(normalize(sun+view),n)),26.);
          }else if(id==16){
            col=vec3(.19,.134,.071)*(.43+.44*abs(dot(n,sun)));
          }else if(id==3 || id==10 || id==17) {
            // Leaf clusters have a folded section and individual gaps.
            if(id==3){
              if(col.b>col.r*1.22&&col.b>col.g*.88&&col.b>.072)discard;
              // The bark occupies a strip along the living outside edge.
              if(q.x<5.&&q.y>230.&&q.y<467.)col=sampleAt(vec2(reflectRange(q.x,36.,71.),reflectRange(q.y,361.,398.)));
              if(q.x<9.&&q.y>467.)col=sampleAt(vec2(reflectRange(q.x+.08*q.y,46.,107.),reflectRange(q.y,653.,820.)));
              if(q.y>445.&&q.y<557.+15.*noise2(q*.09)&&world.z>-6.25)discard;
              if(q.y>450.&&q.x>42.&&q.y<932.){
                float fringe=39.*noise2(q*.109)+21.*noise2(q*.033);
                bool shadow=q.x>72.+max(0.,q.y-586.)*.91+fringe;
                if(q.x>31.+fringe+.25*max(q.y-486.,0.)&&q.y<642.)discard;
                if(col.r>col.g*1.11&&col.r>.26 || shadow || (q.x>124.+fringe&&q.y<650.+fringe&&col.b>col.g*.52))discard;
              }
              if(q.x>415.&&q.y>202.&&q.y<357.)discard;
            }
            if(id==10 || id==17){
              float x=q.x, y=q.y;
              float variation=26.*(noise2(q*.047)-.5)+16.*(noise2(q*.19)-.5);
              float rim=372.-32.*smoothstep(40.,344.,x)-55.*smoothstep(739.,943.,x)+20.*smoothstep(1024.,1170.,x)+variation;
              if(x>1126.)rim=310.-.632*(x-1126.)+variation;
              if(x>1300.)rim=189.-.555*(x-1300.)+variation;
              if(x>1023.&&y<rim-11.)discard;
              bool sea=col.b>col.r*1.69&&col.b>.09;
              if(x<621. && y<329.+variation)discard;
              float deckLine=x<608.?392.-.104*(x-298.):x<986.?384.-.05*(x-791.):365.+(x-983.)*.139;
              // For the leaves obscured by the canvas or furniture use
              // the reverse side of the same dense karaka crown.
              float bleed=2.+variation*.58;
              bool parasol=(x>1301.-bleed&&y<274.+bleed&&y>68.+.31*abs(x-1573.)-bleed);
              bool people=(x>1177.-bleed&&x<1512.+bleed&&y>292.-bleed);
              bool pole=(x>1153.-bleed&&x<1179.+bleed)||(x>1551.-bleed&&x<1598.+bleed);
              bool bed=x>823.-bleed&&x<1084.+bleed&&y>313.-bleed;
              if(x>1221. && y<max(3.,237.-.79*(x-1240.)+1.6*variation))discard;
              if(id==17||parasol||people||bed||pole||x>1662.||x<10.||y>deckLine-bleed){
                if(y<rim+(id==17?13.:0.)&&!bed)discard;
                float j=noise2(q*.04)*4.;
                float u=reflectRange(x+.29*y+j,1477.,1546.);
                float v=reflectRange(y-.22*x+j,282.,362.);
                col=sampleAt(vec2(u,v))*(.64+.38*noise2(q*.053));
                if(id==17)col*=.927;
              }else if(col.r>.59&&col.g>.49 || sea || y<0.)discard;
            }
            float ndl=abs(dot(n,sun));
            col*=.95+.112*ndl;
          }else if(id==7){
            float band=smoothstep(.075,.27,col.r-col.g)*smoothstep(.095,.24,col.r-col.b);
            float grey=dot(col,vec3(.415,.41,.175));
            col=mix(col,mix(col,grey*cloth,step(.01,abs(cloth.r-1.))),band);
            col*=.953+.071*abs(dot(n,sun));
          }else if(id==8){
            col=sampleAt(vec2(reflectRange(q.x,1063.,1185.),reflectRange(q.y,475.,515.)))*.76;
          }else if(id==9){
            col+=.32*pow(abs(dot(n,normalize(sun+view))),45.);
          }else if(id==11){
            float sunward=step(.0,n.x);
            float y=q.x>884.?(q.y-179.)/56.:(q.y-220.)/65.;
            float x=q.x>884.?(q.x-915.)/56.:(q.x-850.)/65.;
            vec3 fabric=vec3(.77,.90,.95)*(.8+.2*sunward)*(.64+.25*abs(dot(n,sun)));
            if(y<-.11)col=mix(fabric,sampleAt(vec2(850.+66.*x,220.+65.*y)),.84);
            else col=vec3(.85,.91,.93)*(.69+.19*smoothstep(.02,.08,-y));
          }else if(id==12){
            float grain=noise2(world.xz*430.+world.y*13.);
            col=vec3(.203,.066,.018)*(.55+.38*grain+.78*abs(dot(n,sun)));
          }else{
            col*=.981+.04*abs(dot(n,sun));
          }
        }
        gl_FragColor=vec4(max(col,vec3(0.)),1.);
        #include <colorspace_fragment>
      }`
  })
  return {uniforms,material}
}

function poolside(g,pool,low,uniforms) {
  const y=waterline
  const a=floor(140,436),b=floor(544,388),c=floor(1668,789),d=floor(773,940)
  const dir1=d.clone().sub(a).normalize(),dir2=c.clone().sub(b).normalize()
  const left=a.clone().addScaledVector(dir1,11.4),right=b.clone().addScaledVector(dir2,11.4)
  // A coping ring, an inset waterline and a submerged bed. Leave the
  // overflow return below the terrace datum on all three long sides.
  const down=(p,h=y)=>p.clone().setY(h)
  const side=(a,b)=>g.quad(a,b,down(b,baseY),down(a,baseY),0)
  side(a,b);side(b,right);side(left,a);side(right,left)
  g.quad(down(a,baseY),down(b,baseY),down(right,baseY),down(left,baseY),STONE)
  uniforms.stepOrigin.value.set(a.x,a.z)
  const loop=[a,b,right,left]
  for(let i=0;i<4;i++){
    const u=loop[i],v=loop[(i+1)%4]
    const n=V(u.z-v.z,v.x-u.x,0).normalize()
    n.z=-(n.x*u.x+n.y*u.z)
    uniforms.walls.value.push(n)
  }
  const heading=Math.atan2(b.z-a.z,b.x-a.x)
  const angle=Math.atan2(dir1.z,dir1.x)-heading
  for(let i=0;i<stepCount;i++){
    const h=y-(i+1)*rise, r=firstRadius+tread*i
    const point=(s,rad,height)=>V(a.x+rad*cos(heading+angle*s),height,a.z+rad*sin(heading+angle*s))
    g.patch(24,1,STONE,(s,t)=>point(s,mix(i?r-tread:0,r,t),h))
    g.patch(24,1,STONE,(s,t)=>point(s,r,mix(h,i===stepCount-1?baseY:h-rise,t)))
  }
  const lateral=b.clone().sub(a).normalize()
  const nw=a.clone().addScaledVector(lateral,-6)
  const ne=b.clone()
  const back=dir1.clone().multiplyScalar(-.591)
  g.quad(nw,ne,ne.clone().add(back),nw.clone().add(back),DECK)
  g.quad(a,nw,nw.clone().addScaledVector(dir1,11.4),left,DECK)

  // Deck steps out from behind the far lounger.
  const far=floor(1040,383),farRight=floor(2000,553),corner=floor(850,370)
  g.quad(b,b.clone().add(back),corner,corner,DECK)
  g.quad(b,corner,far,farRight,DECK)
  g.quad(b,farRight,farRight.clone().addScaledVector(dir2,10),right,DECK)
  g.quad(farRight,far,down(far,-1.2),down(farRight,-1.2),STONE)
  g.quad(far,corner,down(corner,-1.2),down(far,-1.2),STONE)
  const begin=down(a),end=down(b)
  pool.patch(low?42:62,low?120:195,SURF,
    (s,t)=>begin.clone().lerp(end,s).addScaledVector(dir1.clone().lerp(dir2,s),11.4*t),
    (s,t)=>min(s,1-s,t*3.9))
}

// On the terrace, upholstered cushions are sectioned across the nap.
// All the backs, rails and feet continue round the unseen side.
function fittings(g,canopy) {
  function line(a,b,r,k=0){g.rod(at(...a),at(...b),r,r,k,8)}
  function pillow(corners,thickness,bulge,kind=0){
    const [a,b,c,d]=corners.map(p=>at(...p))
    const low=p=>p.clone().add(V(0,-thickness,0))
    g.patch(9,9,kind,(s,t)=>{
      const p=a.clone().lerp(b,s).lerp(d.clone().lerp(c,s),t)
      p.y+=Math.pow(sin(Math.PI*s)*sin(Math.PI*t),.51)*bulge
      return p
    })
    for(let i=0,points=[a,b,c,d];i<4;i++){
      const u=points[i],v=points[(i+1)%4]
      g.quad(u,v,low(v),low(u),kind)
    }
    g.quad(low(a),low(b),low(c),low(d),kind)
  }
  function turn(u,v,depth,profile,kind=0){
    const m=at(u,v,depth)
    g.patch(28,profile.length-1,kind,(s,t,i,j)=>{
      const [h,r]=profile[j]
      return V(m.x+r*cos(s*tau),m.y+h,m.z+r*sin(s*tau))
    })
  }
  function bistro(u,v,d,r,h){
    turn(u,v,d,[[0,0],[0,r*.64],[.032,r*.65],[.065,r*.60],[h-.12,r*.24],[h-.04,r*.32],
      [h-.03,r],[h,r],[h,0]])
  }
  function glass(u,v,d,r,h){
    turn(u,v,d,[[0,0],[.004,r*.72],[h,r],[h-.005,r*.89],[.02,r*.63],[.02,0]],GLASS)
  }
  // Each profile is [height in survey, left, right, depth, front/back radius].
  // The near half and the far half form a closed, asymmetric volume.
  function contour(profile,kind=0){
    g.patch(18,profile.length-1,kind,(s,t,i,j)=>{
      const [v,x1,x2,d,r]=profile[j],a=tau*s
      return at(mix(x1,x2,.5+.5*cos(a)),v,d+sin(a)*r)
    })
  }
  function lounger(legs,seat,back,cushion){
    for(const [x,y,d] of legs)line([x,y,d],[x,y-.26*F/d,d],.024,TEAK)
    const p=legs.map(([x,y,d])=>at(x,y,d).setY(.216))
    for(let i=0;i<4;i++)g.rod(p[i],p[(i+1)%4],.043,.043,0,4)
    pillow(seat,.104,.045)
    pillow(back,.076,.052)
    pillow(cushion,.063,.044)
  }
  lounger([[829,426,12.82],[891,444,12.1],[1077,417,13.13],[1013,402,13.85]],
    [[827,376,12.82],[892,393,12.1],[1016,379,12.75],[945,359,13.43]],
    [[945,359,13.43],[1016,379,12.75],[1063,332,13.09],[978,323,13.77]],
    [[960,343,13.57],[1041,356,12.94],[1060,331,13.06],[980,322,13.75]])
  lounger([[1346,580,8.8],[1477,612,8.25],[1741,551,9.27],[1614,518,10.02]],
    [[1348,511,8.78],[1470,541,8.31],[1638,501,9.03],[1509,476,9.52]],
    [[1509,476,9.52],[1638,501,9.03],[1734,433,9.37],[1552,418,9.93]],
    [[1538,445,9.83],[1689,467,9.24],[1725,428,9.34],[1558,418,9.94]])
  // Loose folded towel drapes over the end of the second lounger.
  contour([[476,1506,1528,9.22,.04],[484,1472,1541,9.04,.106],
    [503,1452,1558,8.71,.15],[531,1467,1554,8.28,.087],[555,1482,1544,8.19,.033],
    [593,1487,1539,8.19,.038],[617,1506,1530,8.24,.028],[620,1520,1526,8.24,.006]])
  turn(1603,640,7.85,[[0,0],[0,.228],[.06,.235],[.396,.235],[.412,.227],[.412,0]])
  glass(1607,551,7.84,.044,.197)
  glass(1626,559,7.76,.038,.13)
  // Two bentwood frames
  for(const [points,back,seat] of [
    [[[1188,459,11.65],[1231,478,11.1],[1287,453,11.87],[1231,440,12.2]],
      [[1193,414,11.71],[1267,424,11.47],[1262,367,11.59],[1185,357,11.87]],
      [[1191,411,11.76],[1236,420,11.13],[1280,409,11.69],[1246,402,12.04]]],
    [[[1352,461,11.6],[1404,491,10.72],[1483,471,11.28],[1435,451,11.88]],
      [[1399,434,10.78],[1474,431,11.29],[1499,383,11.49],[1433,371,11.22]],
      [[1357,417,11.68],[1414,431,10.85],[1478,427,11.34],[1423,405,11.94]]]
  ]){
    for(const [x,y,d] of points)line([x,y+1,d],[x+6,y-.445*F/d,d],.017,TEAK)
    for(let j=0;j<4;j++)line(seat[j],seat[(j+1)%4],.019,TEAK)
    pillow(seat,.065,.02)
    pillow(back,.048,.016)
    line(back[1],back[2],.018,TEAK)
  }
  // Seated figures, modelled across their garment, limb and face contours.
  contour([[303,1223,1232,11.67,.017],[308,1212,1244,11.67,.079],[318,1207,1253,11.67,.105],
    [333,1214,1252,11.67,.093],[340,1220,1247,11.67,.074],[346,1205,1257,11.66,.102],
    [359,1196,1268,11.63,.164],[377,1195,1272,11.59,.144],[395,1199,1266,11.57,.115],
    [411,1203,1254,11.48,.116],[416,1211,1244,11.48,.043]])
  contour([[382,1234,1260,11.3,.052],[393,1214,1271,11.24,.068],[402,1225,1275,11.17,.068],
    [421,1234,1283,11.16,.071],[441,1239,1283,11.16,.077],[453,1240,1301,11.14,.065],
    [460,1242,1296,11.14,.042],[463,1242,1268,11.09,.053],[479,1251,1273,11.01,.042],[484,1258,1268,11.01,.024]])
  line([1212,392,11.32],[1237,399,11.22],.028)
  line([1251,328,11.55],[1267,354,11.52],.041)
  contour([[311,1412,1425,11.36,.036],[318,1399,1436,11.36,.085],[331,1397,1443,11.36,.109],
    [347,1396,1442,11.34,.096],[352,1406,1449,11.33,.119],[363,1399,1452,11.31,.131],
    [381,1393,1455,11.28,.145],[400,1375,1461,11.22,.142],[419,1359,1466,11.17,.154],
    [432,1353,1457,11.14,.125],[444,1347,1411,11.1,.096],[462,1341,1397,11.04,.094],
    [478,1320,1385,10.96,.097],[486,1340,1381,10.93,.063],[489,1361,1375,10.92,.02]])
  line([1367,374,11.03],[1416,397,11.07],.033)
  bistro(1330,470,11.19,.35,.61)
  glass(1300,380,11.16,.035,.148)
  glass(1322,381,11.24,.048,.238)
  function parasol(cx,cy,d,rx,ry){
    const base=floor(cx,cy+ry),top=at(cx,cy,d)
    const ctr=top.x
    const point=(u,v,z)=>at(cx+u*rx,cy+v*ry,d-z*rx*d/F)
    // Offset rib ends, a high vent and scalloped canvas.
    const ring=[[-1,.237,0],[-.788,.286,.63],[-.3,.312,.965],
      [.419,.317,.907],[.91,.282,.48],[1,.236,0],[.68,.197,-.71],[0,.175,-1],[-.66,.194,-.75]]
    const ends=ring.map(v=>point(...v))
    const pivot=V(ctr,point(0,.315,0).y,-d)
    g.rod(base,pivot,.021,.024,0,12)
    g.rod(pivot,top,.027,.019,0,12)
    turn(cx,cy+ry,d,[[0,.28],[.047,.28],[.055,.025]])
    const vent=point(0,.025,0)
    g.rod(top,vent,.018)
    for(let i=0;i<ends.length;i++){
      const a=ends[i],b=ends[(i+1)%ends.length]
      canopy.patch(7,7,FABRIC,(s,t)=>{
        const p=a.clone().lerp(b,s).lerp(vent,1-t)
        p.y+=t*(1-t)*.29-.028*t*sin(Math.PI*s)
        return p
      })
      g.rod(pivot,a.clone().lerp(vent,.51),.009)
      g.rod(a,vent,.008)
    }
  }
  parasol(1166,103,12.16,177,338)
  parasol(1579,125,10.24,235,386)
}

function coast(g,sloops,low) {
  let seed=19543
  const R=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  // At 12-15 m above the tide, the tangent sightline passes over separated
  // headland meshes. Their feet go below sea level and the ridges rise inland.
  g.patch(72,24,SKY,(s,t)=>{
    const radius=1220,theta=3.1*(s-.5),alt=2.38*(t-.42)
    return V(radius*cos(alt)*sin(theta),radius*sin(alt),-radius*cos(alt)*cos(theta))
  })
  g.patch(68,48,SEA,(s,t)=>{
    const d=5+1040*t*t
    return V((s-.5)*1.93*d,seaLevel,-d)
  })
  function headland(points,n,kind){
    const k=n*(points.length-1)
    g.patch(k,12,kind,(s,t,i,j)=>{
      const a=min(points.length-2,Math.floor(i/n)),f=i/n-a
      const [x,y,w]=points[a].map((v,c)=>mix(v,points[a+1][c],f))
      const d=F*(eye-seaLevel)/(w-level)

      const edge=y+(R()-.5)*5+1.85*sin(x*.086)
      return at(x,mix(edge,w+2,t),d*(1.+(1.-t)*min((w-y)*.45/(w-level),.122+.028*sin(.068*x)+.012*R())))
    })
  }
  headland([[-470,75,121],[422,63,117],[628,83,119],[701,82,116],[835,95,109]],8,RIDGE)
  headland([[674,127,131],[701,114,129],[735,114,126],[760,95,126],[783,87,128],[857,72,130],[949,62,147],
    [1041,42,156],[1103,37,147],[1168,13,146],[1229,8,138],[1317,19,131],
    [1453,3,142],[1545,10,139],[1633,31,146],[1987,-15,174]],16,LAND)
  headland([[-230,299,381],[72,304,373],[293,208,335],[402,229,326],[446,218,322],[488,207,317],
    [530,202,305],[565,211,300],[582,241,296],[611,256,308],[652,265,300],[693,265,290],[731,276,286],[790,281,283]],9,CRAG)
  // The hull, mast and taut triangular jibs move together on a mooring.
  function yacht(x,y,r){
    const d=F*(eye-seaLevel)/(y-level),p=(u,v,z=0)=>at(x+u*r,y+v*r,d+z*r*d/F)
    const r0=r*d/F
    sloops.quad(p(-.36,-.055,-.045),p(.31,-.05,-.055),p(.25,.006,-.02),p(-.25,0,-.021),SAIL)
    sloops.quad(p(-.36,-.055,-.045),p(-.29,-.08,.059),p(.31,-.05,.063),p(.31,-.05,-.055),SAIL)
    sloops.rod(p(-.081,-.982),p(-.081,-.048),.009*r0,.011*r0,SAIL)
    sloops.quad(p(-.241,-.13),p(-.088,-.954,.01),p(-.085,-.881),p(-.096,-.142,-.024),SAIL)
    sloops.quad(p(-.059,-.094),p(-.064,-.96),p(-.025,-.812,.02),p(.16,-.136,.043),SAIL)
  }
  yacht(850,220,65);yacht(915,179,56)
  function branch(points){
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i]
      const r1=a[3]*a[2]/F,r2=b[3]*b[2]/F
      const A=at(...a),B=at(...b)
      g.rod(A,B,r1,r2,LEAF,9)
      // Buttress at each fork
      if(i<points.length-1)g.patch(8,5,LEAF,(s,t)=>{
        const k=r2*sin(t*Math.PI)
        return V(B.x+k*sin(s*tau),B.y+r2*cos(t*Math.PI),B.z+k*cos(s*tau))
      })
    }
  }
  branch([[-116,659,6.9,53],[-28,501,6.8,38],[16,435,6.75,31],[88,357,6.67,37],
    [111,310,6.54,36],[205,219,6.48,44],[254,161,6.52,39],[369,98,6.66,30],
    [489,22,6.88,27],[631,-125,7.07,12]])
  branch([[-34,460,6.9,24],[76,281,6.87,37],[122,181,6.81,40],[172,59,6.77,55],[218,-113,6.72,43]])
  branch([[109,217,6.77,28],[78,162,6.96,27],[-82,64,7.2,20]])
  branch([[159,250,6.6,28],[269,175,6.66,25],[365,120,7.12,18],[529,81,7.77,12],[671,194,7.94,6]])
  branch([[301,126,6.61,25],[421,135,6.86,18],[518,122,7.05,13],[630,93,7.18,7]])
  branch([[432,63,6.83,14],[654,0,7.36,11],[778,39,7.55,7],[921,12,7.74,7]])
  branch([[109,311,6.55,21],[235,278,6.93,15],[338,242,7.51,11],[443,267,7.91,4]])
  branch([[102,294,6.8,22],[131,248,6.77,14],[219,212,6.73,22],[285,172,6.69,14],[365,149,6.63,16],[432,72,6.76,8]])
  branch([[268,287,6.82,17],[323,267,6.94,14],[431,216,7.15,12],[463,169,7.24,12],[563,113,7.56,5]])
  branch([[181,399,18.3,6],[209,346,18.14,8],[298,278,18.13,8],[391,258,18.4,5]])
  function crown(u,v,rx,ry,z,depth,amount,kind){
    // Lobed crowns with a deep, irregular core and an outer shell of leaf
    // sprays. Each flower cluster is grounded on its own spreading branch.
    const n=low?17:29
    if(kind===SHRUB || rx>89)g.patch(n,9,kind,(s,t)=>{
      const b=Math.PI*t,a=s*tau,r=(.85+.154*R())*sin(b)
      return at(u+rx*r*cos(a),v+ry*r*sin(a),z+depth*cos(b))
    })
    for(let i=0;i<(low?.54:1)*amount;i++){
      const a=i*2.399963,k=Math.sqrt(R()),size=(.08+.17*R())
      const x=u+rx*k*cos(a),y=v+ry*k*sin(a),d=z+depth*((k-.68)*1.42-R())
      const radius=min(rx,ry)*size
      const left=at(x-radius,y-radius*.46,d+.52*depth*size)
      const top=at(x+radius*.48,y-radius,d+.24*depth*size)
      const right=at(x+radius,y+radius*.12,d-.82*depth*size)
      const bottom=at(x-radius*.32,y+radius,d-.43*depth*size)
      const mid=at(x,y,d-.06*R())
      g.patch(2,2,kind,(s,t,j,l)=>{
        if(j===1&&l===1)return mid
        return left.clone().lerp(top,s).lerp(bottom.clone().lerp(right,s),t)
      },(s,t)=>kind===LEAF?.007*(s+t):.012*(s+t))
    }
  }
  for(const arr of [
    [87,37,160,175,6.8,.68,128],[144,144,122,81,7.54,.57,78],[328,23,151,106,6.87,.72,106],
    [509,72,156,120,7.38,.63,132],[619,141,81,78,7.71,.55,85],[812,-20,191,62,7.74,.7,87],
    [347,221,61,47,8.27,.5,86],[351,278,51,28,7.2,.63,104],
    [91,714,168,231,5.4,.58,302],[208,845,233,143,4.8,.45,263],[391,950,86,102,4.74,.43,106]
  ])crown(...arr,LEAF)
  // The darker second row of the hedge continues behind the first set
  // of crowns. Its woody centres sit a further metre down the bank.
  g.patch(105,8,BACKROW,(s,t)=>{
    const x=520.+1320.*s
    const h=300.-Math.max(0.,x-1126.)*.615
    return at(x,mix(h-66.,580.,t),20.2+1.25*sin(21.*s)+.35*R()+.48*cos(t*tau))
  })
  // Individual olive stems, opposite leaf pairs and folded silvery blades.
  // These surround the cuts for taller shrubs planted below the terrace.
  for(let i=0;i<(low?108:163);i++){
    const k=i/(low?108:163)
    const x=k*413
    const y=483.+.916*x+88.*R()
    const d=4.46+.48*R()-.55*k
    const end=at(x+R()*55,y,d+.05)
    const base=at(x-31.-R()*116.,y+53.+R()*77.,d)
    const stem=end.clone().sub(base).normalize()
    g.rod(base,end,.0035,.0012,BARK,4)
    for(let j=0;j<14;j++){
      const a=j*2.4+.5*R()
      const side=V(cos(a),.06+R()*.3,sin(a))
      const p=base.clone().lerp(end,j/14)
      const tip=p.clone().addScaledVector(stem,.026+.037*R()).addScaledVector(side,.05)
      const lateral=V().crossVectors(side,stem).normalize().multiplyScalar(.006+.004*R())
      const mid=p.clone().lerp(tip,.45).add(V(0,.003,0))
      const left=mid.clone().sub(lateral)
      const right=mid.clone().add(lateral)
      g.quad(p,left,tip,right,OLIVE)
    }
  }
  for(const arr of [
    [-103,427,282,98,18.9,.7,98],[141,402,103,55,17.2,.71,105],
    [273,429,126,67,18.1,.75,134],[400,407,163,60,17.91,.87,129],[537,395,97,88,17.7,.91,112],
    [699,408,197,72,17.9,.72,163],[857,390,70,70,17.13,.77,134],[981,371,114,96,17.9,.72,143],
    [1103,385,81,127,17.1,.73,143],[1223,431,131,107,14.12,.8,143],
    [1334,384,101,155,15.3,1.46,155],[1482,281,177,189,15.09,1.41,156],
    [1672,236,207,220,14.68,1.89,148],[1698,459,229,119,14.7,1.76,156]
  ])crown(...arr,SHRUB)
}

export async function createSummer({canvas,low=false,reduced=false}){
  const loader=new T.TextureLoader()
  const atlas=await loader.loadAsync(new URL('../stills/summer-pool.webp',import.meta.url).href)
  atlas.colorSpace=T.SRGBColorSpace
  atlas.anisotropy=4
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info')
  const software=!!debug&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
  const compact=low||software||matchMedia('(pointer:coarse)').matches
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(2*Math.atan(H/(F*2))*180/Math.PI,W/H,.08,1600)
  const {material,uniforms}=textileMaterial(atlas)
  const stat=batch(),shades=batch(),tide=batch(),boats=batch()
  coast(stat,boats,compact)
  poolside(stat,tide,compact,uniforms)
  fittings(stat,shades)
  stat.mesh('Waiheke • terrace, people and landscape',material,scene)
  const umbrellas=shades.mesh('Canvas sunshades',material,scene)
  const water=tide.mesh('Ripple pool',material,scene)
  // Opaque optical composite. Let early depth testing reject the hidden bed.
  water.renderOrder=-1
  const ships=boats.mesh('Swing moorings',material,scene)
  const ray=new T.Raycaster()
  let aspect=1,pan=0,pitch=0,dolly=1,x=0,y=0,z=1,swatch=0,ripple=0
  const palettes=[V(1,1,1),V(.037,.78,1.16),V(.32,.58,.14)]
  function reset(){pan=pitch=0;dolly=1}
  function save(){return {x:pan,y:pitch,zoom:dolly,fabric:swatch}}
  function restore(v={}){
    x=pan=bounded(+v.x||0,-1,1)
    y=pitch=bounded(+v.y||0,-1,1)
    z=dolly=bounded(+v.zoom||1,.66,1.03)
    swatch=bounded(v.fabric|0,0,2)
    uniforms.cloth.value.copy(palettes[swatch])
  }
  function fabric(){
    swatch=(swatch+1)%palettes.length
    return ['Coral','Lagoon','Olive'][swatch]
  }
  function resize(w,h){
    if(w<=0||h<=0)return
    aspect=w/h
    const scale=min(devicePixelRatio||1,compact?1.7:2,Math.sqrt((software?1050000:compact?1500000:2700000)/(w*h)))
    renderer.setSize(Math.round(w*scale),Math.round(h*scale),false)
  }
  function move(dx,dy){
    pan=bounded(pan+dx*(aspect<1?1.04:2.19),-1,1)
    pitch=bounded(pitch+dy*2.05,-1,1)
  }
  function zoom(factor){
    dolly=bounded(dolly*factor,.66,1.03)
  }
  function tap(u,v){
    ray.setFromCamera(new T.Vector2(2*u-1,1-2*v),camera)
    const hit=ray.intersectObjects([water,umbrellas],false)[0]
    if(!hit)return
    if(hit.object===umbrellas)return fabric()
    uniforms.impacts.value[ripple++%3].set(hit.point.x,hit.point.z,uniforms.clock.value)
  }
  function render(seconds,dt,progress=0){
    const t=reduced?0:seconds
    const a=reduced?1:1-Math.exp(-max(.001,min(dt||.033,.19))*11)
    x+=a*(pan-x);y+=a*(pitch-y);z+=a*(dolly-z)
    const narrow=bounded((1.65-aspect)/.9,0,1)
    const drift=.157*sin(t*.31)
    const width=min(W*.889,aspect*H*.917)*(.63+.37*z)
    const height=width/aspect
    const cx=836+narrow*453+x*(narrow*(x<0?661:91)+(1-z)*222+12*(1-narrow))
    const cy=H*.5+y*(51+(1-z)*129)
    camera.position.set(x*.71+drift,eye-y*.36+.035*sin(.25*t),-(1-z)*2.8)
    camera.lookAt(x*.16,eye,-12.0)
    camera.setViewOffset(W,H,cx-width*.5,H*.5-level+cy-height*.5,width,height)
    uniforms.clock.value=seconds
    uniforms.cloth.value.lerp(palettes[swatch],a)
    ships.position.set(.41*sin(.19*t),.095*sin(.89*t),.32*sin(.13*t))
    renderer.render(scene,camera)
  }
  function dispose(){
    scene.traverse(o=>o.geometry?.dispose())
    material.dispose();atlas.dispose();renderer.dispose()
  }
  resize(canvas.clientWidth||innerWidth,canvas.clientHeight||innerHeight)
  return {render,resize,tap,move,reset,zoom,dispose,save,restore,fabric,software,backend:'WebGL 2'}
}
