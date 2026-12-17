// The pavilion extends from −8 m to the open threshold at z=0. There are
// three glazed bays and a real 3.58 m opening onto the timber terrace.
import * as T from 'three'
import {attr,geometry,mat,vec} from './workshop.mjs'
import {random} from '../../shared/garden/random.mjs'

const {sin,cos,PI,abs}=Math
const TAU=PI*2

export function subfloor(c){
  const {assembly,box,panel,palette,trim}=c
  const rng=random(623)
  const joist=mat(0x604430,.73)
  assembly('floor',()=>{
    box(0,-.067,-4,14,.086,8,joist)
    for(let x=-6.86;x<=6.9;x+=.49)box(x,-.187,-4,.051,.154,7.93,joist)
    for(const z of [-.04,-2.71,-5.38,-7.96]){
      box(0,-.191,z,14,.178,.084,joist)
      for(let x=-6.76;x<6.9;x+=2.27)box(x,-.393,z,.149,.42,.149,trim)
    }
    for(const x of [-6.963,6.963])box(x,-.176,-4,.074,.206,8,joist)
    // Stagger the end joints in 184 mm nominal boards. Every top face
    // shares the atelier's floor material and the same real texture scale.
    const w=14/76
    for(let j=0;j<76;j++){
      const x=-7+(j+.5)*w
      let z=-8
      while(z<-.0001){
        const l=z===-8?.76+1.36*rng():1.89+.81*rng()
        const end=z+l>-.59?0:z+l
        panel(x,-.012,(z+end)/2,w-.00145,.024,end-z-.0018,palette.veneer,0,2)
        z=end
      }
    }
  })
}

function threshold({assembly,box,panel,oak,wood,trim,metal,rod,add,rail},embedded){
  const weather=oak.clone()
  weather.color.setHex(0xb6a999).multiplyScalar(.7)
  // An unsealed, salt-weathered surface has a much broader highlight
  // than interior lacquer. Avoid subpixel sparkles at grazing angles.
  weather.roughnessMap=null;weather.roughness=.87
  weather.normalScale.setScalar(.41)
  // A 3 mm air gap projects to much less than a pixel from the living
  // room. Preserve the real cuts up close. At distance, meet the board
  // edges and integrate the shadow across each pixel's footprint instead.
  // Batching places the deck vertices in pavilion coordinates.
  weather.customProgramCacheKey=()=>'coastal-terrace'
  weather.onBeforeCompile=shader=>{
    const varying='varying vec2 deck;\n'
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float dist=distance(cameraPosition,(modelMatrix*vec4(position,1.)).xyz);
      float fade=smoothstep(1.72,4.35,dist)*step(0.,cameraPosition.y);
      vec2 joint=mod(position.xz+vec2(.21875,.018),vec2(.4375,.144))-vec2(.21875,.072);
      transformed.xz-=sign(joint)*min(abs(joint),vec2(.0025))*fade;
      deck=vec2(transformed.z,fade);
    `)
    if(embedded){
      // A 1 mm chamfer resolves to much less than one pixel across the
      // room. Blend its normal into the board before it starts to glitter.
      shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        float range=distance(cameraPosition,(modelMatrix*vec4(position,1.)).xyz);
        float blendFlat=smoothstep(2.2,4.2,range)*step(-.008,position.y);
        objectNormal=normalize(mix(objectNormal,vec3(0.,1.,0.),blendFlat));
      `)
    }
    shader.fragmentShader=varying+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float width=max(.003,fwidth(deck.x));
      float gap=abs(mod(deck.x+.018,.144)-.072);
      float seam=1.-smoothstep(.0,width,gap);
      diffuseColor.rgb*=1.-.61*seam*deck.y*.003/width;
    `)
  }
  const bearer=wood.clone()
  bearer.color.multiplyScalar(.56)
  const bronze=mat(0x51473d,.36,.72),black=mat(0x201e1d,.62,.25)
  assembly('deck',()=>{
    // Draw the structure including the underside rather than a floating
    // plane. Junctions stop over actual joists at 437.5 mm centres.
    for(let i=0;i<=32;i++){
      const x=-7+i*.4375
      panel(x,-.109,1.72,.049,.132,3.286,bearer,0,2)
    }
    for(const z of [.32,1.74,3.155]){
      panel(0,-.236,z,14,.122,.078,bearer,0,0)
      for(let i=0;i<9;i++){
        const x=(i-4)*1.703
        panel(x,-.48,z,.108,.38,.108,bearer,0,1)
      }
    }
    for(const sign of [-1,1])panel(7.022*sign,-.093,1.7,.029,.172,3.324,bearer,.003,2)
    panel(0,-.094,3.374,14.072,.17,.032,bearer,.003,0)
    const studs=[]
    for(let j=0;j<23;j++){
      const z=.126+j*.144
      const step=(j*3)%7+1
      const centres=[0,step,step+9,step+17,step+25].filter(i=>i<31).concat(32)
      for(let i=1;i<centres.length;i++){
        const a=centres[i-1]*.4375-7,b=centres[i]*.4375-7
        panel((a+b)/2,-.0245,z,b-a-.003,.037,.141,weather,.001,0)
      }
      for(let i=1;i<=31;i++){
        const x=i*.4375-7
        for(const sign of [-1,1]){
          const z1=z+sign*.041
          for(let k=0;k<5;k++){
            const a=k*TAU/5,b=(k+1)*TAU/5
            studs.push(x,-.00553,z1,x+.0035*cos(b),-.00553,z1+.0035*sin(b),x+.0035*cos(a),-.00553,z1+.0035*sin(a))
          }
        }
      }
    }
    const plugs=add(geometry(studs),mat(0x967e67,.66,.31))
    plugs.castShadow=false
  })
  const glazing=glassSurface()
  const posts=[-6.86,-3.15,.15,3.81,6.8]
  assembly('glazing',()=>{
    panel(0,.002,.02,13.84,.021,.158,bronze,.002)
    for(const z of [-.04,-.013,.02,.057,.086])box(0,.015,z,13.69,.009,.005,black)
    panel(0,2.887,.012,13.91,.134,.213,oak,.003,0)
    for(const z of [-.047,.021,.079])panel(0,2.805,z,13.79,.036,.021,trim,.002)
    for(const x of posts){
      panel(x,1.423,.016,.067,2.84,.139,bronze,.004)
      panel(x,1.429,-.056,.041,2.828,.012,black,.002)
      panel(x,1.429,.089,.051,2.828,.012,black,.002)
    }
    for(const [i,j] of [[0,1],[1,2],[3,4]]){
      const a=posts[i]+.032,b=posts[j]-.032,w=b-a,x=(a+b)/2
      const plane=add(new T.PlaneGeometry(w,2.77),glazing,x,1.411,.025)
      plane.renderOrder=1
      plane.name='Low iron sliding pane'
      for(const y of [.045,2.772]){
        panel(x,y,.025,w,.052,.076,bronze,.002)
        panel(x,y+.031*(y<1?1:-1),.025,w,.012,.035,black,.002)
      }
      for(const [e,sign] of [[a,1],[b,-1]]){
        panel(e+sign*.021,1.411,.024,.04,2.712,.071,bronze,.003)
        box(e+sign*.044,1.411,.022,.011,2.712,.036,black)
      }
    }
    // One pair of recessed D pulls. Their mounting pads land on the stiles.
    for(const [x,sign] of [[.098,-1],[3.862,1]]){
      for(const side of [-1,1]){
        const z=.023+.044*side
        panel(x,1.031,z,.036,.419,.019,black,.004)
        for(const y of [.879,1.174])rod([x,y,z],[x,y,z+side*.066],.014,bronze)
        rail([[x,.879,z+side*.045],[x,.88,z+side*.071],[x,.898,z+side*.084],
          [x,1.153,z+side*.084],[x,1.172,z+side*.07],[x,1.174,z+side*.045]],
          .0128,bronze,21,12)
        panel(x+.009*sign,1.025,z+side*.088,.005,.219,.007,metal,.001)
        rod([x,1.209,z],[x,1.209,z+.012*side],.0094,metal)
      }
    }
  })
  return light=>{glazing.uniforms.sceneLight.value.set(...[[1,.858,.704],[.33,.172,.144],[.79,.787,.749]][light])}
}

// Fresnel and a parallax-corrected reflection of the room's large surfaces.
// At normal incidence keep a clear view through the opening. The edge of
// each pane and the second reflected surface become legible at a raking angle.
function glassSurface(){
  const m=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
    uniforms:{sceneLight:{value:vec(1,.84,.72)}},
    vertexShader:/* glsl */`
      varying vec3 w;
      varying vec2 coord;
      void main(){
        w=(modelMatrix*vec4(position,1.)).xyz;
        coord=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec3 w;
      varying vec2 coord;
      uniform vec3 sceneLight;
      float line(float d,float a){
        float aa=max(.001,fwidth(d));
        return 1.-smoothstep(a-aa,a+aa,abs(d));
      }
      void main(){
        vec3 view=normalize(cameraPosition-w);
        vec3 R=vec3(-view.xy,view.z);
        vec3 box=mix(vec3(-6.9,.0,-7.31),vec3(6.88,2.95,3.36),step(vec3(.0),R));
        vec3 d=abs(box-w)/max(abs(R),vec3(.0001));
        float distanceToWall=min(min(d.x,d.y),d.z);
        vec3 hit=w+R*distanceToWall;
        float wall=step(d.x,min(d.y,d.z)),ceiling=step(d.y,min(d.x,d.z))*step(.01,R.y);
        float floorHit=step(d.y,min(d.x,d.z))*step(R.y,.0);
        vec3 interior=vec3(.31,.226,.177);
        float joints=abs(fract(hit.x/.516)-.5);
        interior*=1.-.27*line(joints,.006);
        interior+=vec3(1.45,.94,.43)*line(hit.y-1.61,.018)*step(abs(hit.x+.6),1.51);
        interior=mix(interior,vec3(.55,.495,.396),wall);
        interior=mix(interior,vec3(.27,.192,.119)*(1.-.54*line(fract(hit.z*10.)-.5,.031)),ceiling);
        interior=mix(interior,vec3(.36,.264,.182),floorHit);
        float sky=smoothstep(-.14,.24,R.y);
        vec3 exterior=mix(vec3(.20,.302,.297),vec3(.67,.87,1.08),sky);
        float cosine=abs(view.z);
        float fresnel=.061+.72*pow(1.-cosine,5.);
        vec2 uv=min(coord,1.-coord);
        float edge=1.-smoothstep(.014,.018,min(uv.x,uv.y));
        vec3 reflected=mix(interior,exterior,step(.0,R.z))*sceneLight;
        vec3 c=mix(reflected,vec3(.043,.19,.143),edge*.58);
        gl_FragColor=vec4(c,fresnel+.089*edge);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  m.name='low-iron'
  return m
}

function drapery({assembly,add,panel,rail,trim,metal,cloth,shadow}){
  const linen=cloth(0xf4f0e7)
  linen.name='linen-drape'
  linen.side=T.DoubleSide;linen.roughness=.95
  linen.vertexColors=true
  const tape=mat(0xc4b79e,.93)
  assembly('curtains',()=>{
    panel(0,2.932,-.219,13.63,.044,.079,trim,.003)
    panel(0,2.913,-.219,13.63,.014,.034,metal,.002)
    for(const [x,width,folds,phase] of [[6.474,.708,8,.21],[-.57,1.028,11,.45],[-6.472,.716,8,.67]]){
      const segments=folds*14,rows=22
      const g=new T.PlaneGeometry(1,1,segments,rows)
      const {position:p,uv}=g.attributes,colours=[]
      const hem=[]
      for(let i=0;i<p.count;i++){
        const s=p.getX(i)+.5,j=p.getY(i)+.5,fall=1-j
        const u=TAU*folds*s+phase
        const fold=u+.42*fall*sin(s*19+4*fall)+.24*fall*sin(u*.5+fall*6)
        const amp=.054+.017*fall
        const z=amp*cos(fold)+.014*sin(fold*2)+.006*fall*sin(fall*11+s*7)
        const dx=(s-.5)*width*(1+.092*fall)+.008*fall*sin(5*fall+s*11)
        const y=.022+j*2.869+.0065*cos(fold)*fall
        p.setXYZ(i,dx,y,z)
        uv.setXY(i,s*width*2.69/.15,y/.15)
        const seam=j<.055||j>.937||s<.008||s>.992?.85:1
        const ao=seam*(.91-.15*cos(fold))*(1-.23*fall**8)
        colours.push(ao,ao,ao)
        if(i>=rows*(segments+1))hem.push([x+dx,y+.009,z-.219])
      }
      g.setAttribute('color',attr(colours))
      g.computeVertexNormals()
      add(g,linen,x,0,-.219)
      rail(hem,.0038,tape,segments,5)
      for(let j=0;j<folds;j++){
        const a=x+width*((j+.25)/folds-.5)
        panel(a,2.896,-.219,.015,.031,.024,metal,.002)
      }
      shadow(x,0,-.211,width*1.64,.55,.61)
    }
  })
}

function shell({assembly,palette,box,panel,add,trim,rod,wood,oak},embedded){
  const plaster=mat(0xbcb4a4,.91)
  const lining=palette.veneer.clone()
  lining.roughness=1;lining.roughnessMap=null
  lining.normalScale.setScalar(.24)
  lining.color.setHex(0xe1e8ed).multiplyScalar(1.38)
  if(embedded){
    // Integrate the recessed slat joints across the projected pixel width.
    // Keep the real 100 mm pitch and grain rather than a screen-space grid.
    lining.customProgramCacheKey=()=>'coastal-slats'
    lining.onBeforeCompile=shader=>{
      const decl='varying float battenZ;\n'
      shader.vertexShader=decl+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float gap=mod(position.z+.06,.1)-.05;
        transformed.z-=clamp(gap,-.004,.004);
        battenZ=transformed.z;
      `)
      shader.fragmentShader=decl+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float footprint=max(.008,fwidth(battenZ));
        float seam=abs(mod(battenZ+.06,.1)-.05);
        float cover=1.-smoothstep(0.,footprint,seam);
        diffuseColor.rgb*=1.-.77*cover*.008/footprint;
      `)
    }
  }
  const reveal=mat(0x362c28,.86)
  assembly('cladding',()=>{
    box(0,1.49,-8.025,14,3,.105,plaster)
    box(-6.98,1.49,-4,.15,3,8,plaster)
    box(6.978,1.49,-4,.085,3,8,plaster)
    for(const x of [-6.846,6.846])panel(x,1.48,-.041,.155,2.96,.169,wood,.004,1)
    panel(0,.061,-7.96,13.85,.122,.03,wood,.003,0)
    panel(-6.895,.061,-4,.029,.122,7.92,wood,.003,2)
    box(3.34,2.901,-7.578,2.213,.089,.48,reveal)
  })
  const beam=mat(0xd7c6aa,.42)
  beam.emissive.setHex(0xffce96)
  assembly('ceiling',()=>{
    box(0,3.061,-3.886,14.08,.142,8.66,reveal)
    for(let j=0;j<85;j++)panel(0,2.979,-7.96+j*.1,13.92,.052,.092,lining,0,0)
    // Square-edged eaves with a dark drip reveal and timber soffit return.
    panel(0,3.066,.447,14.17,.202,.059,wood,.003,0)
    panel(0,3.162,.441,14.2,.035,.091,trim,.002)
    panel(0,2.962,.422,14.09,.021,.063,trim,.002)
    for(const x of [-7.034,7.034])panel(x,3.047,-3.92,.053,.204,8.69,wood,.003,2)
    for(const [x,z,side] of [[5.038,-2.866,1],[-5.215,-2.755,-1]]){
      add(new T.CylinderGeometry(.087,.087,.016,32),trim,x,2.947,z)
      const aim=rod([x,2.948,z],[x+side*.105,2.839,z],.051,trim)
      const tip=add(new T.CylinderGeometry(.042,.042,.005,28),beam,x+side*.107,2.837,z)
      tip.quaternion.copy(aim.quaternion)
      tip.castShadow=false
    }
  })
  return i=>{beam.emissiveIntensity=[.57,2.33,.08][i]}
}

export function pavilion(ctx,pad,embedded=false){
  const eaves=shell(ctx,embedded)
  const glazing=threshold(ctx,embedded)
  drapery(ctx)
  const lamp=study(ctx,pad)
  pottedTree(ctx)
  return light=>{glazing(light);lamp(light);eaves(light)}
}

// The west wall is visible from the terrace and at both ends of the walk.
// Keep the reading bay shallow, preserving the aisle alongside the island.
function study(c,pad){
  const {assembly,add,panel,lathe,rail,shadow,rod,metal,wood,oak,trim,pot,cloth}=c
  const sage=mat(0x556455,.86),slip=pot(0xeadfc8,.81),ink=pot(0x445150,.51)
  const terra=pot(0xbd7247,.72),linen=cloth(0xe0d2b5)
  const shade=mat(0xffedc6,.39)
  shade.emissive.setHex(0xffd397)
  const z=-2.66
  assembly('cabinetry',()=>{
    // Built-in seat, shadow plinth and full-depth drawer fronts.
    panel(-6.58,.046,z,.552,.092,3.28,trim,.003)
    panel(-6.548,.212,z,.68,.257,3.38,wood,.004,2)
    for(let i=-2;i<3;i++){
      panel(-6.192,.207,z+i*.675,.041,.226,.666,oak,.003,2)
      panel(-6.169,.277,z+i*.675,.009,.016,.132,trim,.002)
    }
    panel(-6.54,.347,z,.744,.036,3.415,oak,.008,2)
    shadow(-6.371,0,z,1.29,5.18,.56)
    // Wall-hung writing ledge with a battened backing and two oak shelves.
    panel(-6.882,1.494,-5.61,.048,2.814,2.246,sage,.002)
    for(let j=0;j<42;j++)panel(-6.842,1.484,-6.694+j*.053,.043,2.848,.031,wood,.001,1)
    panel(-6.514,.743,-5.61,.743,.049,2.23,oak,.009,2)
    panel(-6.568,.671,-5.61,.639,.109,2.18,wood,.005,2)
    for(const side of [-1,1])panel(-6.23,.667,-5.61+.541*side,.037,.094,1.077,oak,.003,2)
    for(const y of [1.601,2.197]){
      panel(-6.711,y,-5.61,.315,.044,2.221,oak,.005,2)
      panel(-6.574,y-.026,-5.61,.023,.009,2.127,shade,.002)
    }
    // Matching pivot leaf at the rear, within a deep shadow reveal.
    const a=-5.228
    panel(a,1.485,-7.92,3.422,2.97,.06,trim,.003)
    for(const i of [-1,0,1]){
      panel(a+i*1.131,1.485,-7.865,1.121,2.939,.072,wood,.004,1)
      if(i)for(let j=0;j<3;j++)panel(a+i*1.131-.37+j*.37,1.484,-7.823,.007,2.938,.012,trim,0)
    }
    for(const y of [.744,1.467])rod([a+.426,y,-7.835],[a+.426,y,-7.77],.018,metal)
    rod([a+.426,.703,-7.769],[a+.426,1.512,-7.769],.018,metal)
    panel(a,.016,-7.851,1.108,.026,.098,trim,.003)
  })
  assembly('decor',()=>{
    for(const i of [-1,1]){
      pad({x:-6.536,y:.425,z:z+i*.815,w:.67,h:.132,d:1.64,m:linen})
      pad({x:-6.711,y:.716,z:z+i*.805,w:1.605,h:.518,d:.208,vertical:true,soft:true,yaw:PI/2,lean:.22,m:linen})
    }
    for(const i of [-1,1]){
      pad({x:-6.478,y:.673,z:z+i*1.14,w:.452,h:.449,d:.205,vertical:true,soft:true,yaw:PI/2,
        lean:.354,roll:-.23*i,m:i<0?cloth(0xa16c48):cloth(0x6c765f)})
    }
    // A low relief in four slips, cut along a single coastal profile
    // across the three panels. The glaze has a real turned edge.
    for(const i of [-1,0,1]){
      const p=z+i*.817
      panel(-6.868,1.759,p,.058,1.172,.768,wood,.004)
      panel(-6.832,1.759,p,.017,1.141,.734,slip,.003)
      for(const [j,m] of [terra,sage,ink].entries()){
        const form=new T.Shape()
        form.moveTo(-.331,-.53)
        for(let n=0;n<=28;n++){
          const u=(n/28-.5)*.662,t=u-i*.817
          const h=.054-j*.158+.109*sin(t*3.83+j*1.3)
            +.056*cos(t*5.91+j*.8)+.026*sin(t*14.83-j*.4)
          form.lineTo(u,h)
        }
        form.lineTo(.331,-.53);form.closePath()
        const cut=new T.ExtrudeGeometry(form,{depth:.006,bevelThickness:.0015,bevelSize:.001,bevelSegments:1})
        const relief=add(cut,m,-6.8235+j*.007,1.759,p)
        relief.rotation.y=PI/2
      }
      if(i===0)rod([-6.825,2.045,p-.142],[-6.814,2.045,p-.142],.101,metal)
    }
    for(const [y,j] of [[1.623,0],[2.219,1]]){
      for(let i=0;i<9;i++){
        const h=.209+.103*(.5+.5*sin(i*7+j*3)),p=-6.35+j*1.08+i*.049
        panel(-6.705,y+h/2,p,.154,h,.046,[ink,slip,wood,terra][(i+j)%4],.002,1)
        panel(-6.626,y+.038,p,.005,.004,.031,metal,0)
      }
      lathe(-6.705,y,-5.193-j*.83,[[0,0],[.056,0],[.059,.009],[.114,.07],[.116,.091],
        [.108,.091],[.09,.06],[.046,.021],[0,.02]],j?slip:ink,36)
    }
    for(const y of [.782,.811])panel(-6.477,y,-5.529,.267,.028,.324,y>.79?slip:terra,.0015).rotation.y=.1
    rod([-6.39,.829,-5.64],[-6.491,.829,-5.5],.0043,trim)
    // Counterbalanced reading lamp, solid base and cord return into the ledge.
    lathe(-6.692,.768,-6.322,[[0,0],[.113,0],[.117,.017],[.104,.033],[0,.036]],trim,32)
    rail([[-6.692,.797,-6.322],[-6.692,1.115,-6.322],[-6.669,1.24,-6.26],
      [-6.593,1.25,-6.113],[-6.568,1.177,-6.049]],.01,metal,18,10)
    lathe(-6.568,1.104,-6.049,[[.119,0],[.108,.025],[.052,.064],[.024,.08],[0,.08]],trim,36)
    lathe(-6.568,1.1,-6.049,[[0,0],[.11,0],[.115,.006],[0,.006]],shade,32)
    // A low three-legged writing stool fits fully under the desk edge.
    const x=-5.946,p=-5.599
    for(let i=0;i<3;i++){
      const a=i*TAU/3+.42
      const px=x+.244*cos(a),pz=p+.244*sin(a)
      rod([px,.009,pz],[x+.117*cos(a),.426,p+.117*sin(a)],.021,wood)
      lathe(px,0,pz,[[0,0],[.017,0],[.018,.014],[0,.014]],trim,12)
      shadow(px,0,pz,.156,.15,.62)
    }
    lathe(x,.402,p,[[0,0],[.204,0],[.216,.012],[.218,.027],[.206,.038],[0,.038]],oak,44)
    lathe(x,.44,p,[[0,0],[.186,0],[.202,.017],[.201,.029],[.187,.044],[0,.054]],sage,44)
    shadow(x,0,p,.97,.87,.44)
  })
  return i=>{shade.emissiveIntensity=[.72,1.86,.11][i]}
}

function pottedTree({assembly,add,lathe,shadow,ring,rail,pot,wood}){
  const x=5.88,z=-.853
  const ceramic=pot(0xe3d9ca,.71)
  const soil=mat(0x42352a,.92)
  const rng=random(853)
  assembly('decor',()=>{
    shadow(x,0,z,1.22,1.06,.61)
    shadow(x,0,z,.67,.663,.72)
    lathe(x,0,z,[[0,0],[.124,0],[.129,.004],[.132,.019],[.149,.026],[.172,.061],[.191,.136],
      [.203,.218],[.211,.31],[.209,.36],[.205,.375],[.19,.376],[.184,.363],[.185,.324],[.178,.257],[0,.215]],ceramic,56)
    for(let j=0;j<4;j++)ring(x,.312+.009*j,z,.209,.0017,ceramic)
    lathe(x,.31,z,[[0,0],[.187,.004],[.187,.014],[.155,.018],[0,.021]],soil,42)
    const leaves=[],tint=[],idx=[]
    function leaf(origin,direction,angle,length){
      const across=vec(-sin(angle),0,cos(angle))
      const hue=new T.Color(0x163724).lerp(new T.Color(0x82974e),rng()*.83)
      const roll=rng()-.49,scale=.108+.107*rng(),az=rng()*TAU
      const base=leaves.length/3
      for(let j=0;j<=8;j++){
        const t=j/8
        const q=origin.clone().addScaledVector(direction,length*t)
        q.y+=length*(.081*sin(PI*t)-.29*t*t)
        const width=.007+sin(PI*t)**.73
        for(let k=0;k<5;k++){
          const u=[-1,-.26,0,.26,1][k],v=abs(u)
          const p=q.clone().addScaledVector(across,width*length*scale*u)
          p.y+=width*length*(v*.04+u*roll*.163+.008*sin(t*17+az)*v)
          leaves.push(p.x,p.y,p.z)
          const s=.57+.63*t+.18*u+(k===2?.22:0)
          tint.push(hue.r*s,hue.g*s,hue.b*s)
          if(j&&k){
            const b=base+j*5+k
            idx.push(b-6,b-5,b-1,b-1,b-5,b)
          }
        }
      }
    }
    for(let i=0;i<6;i++){
      const angle=i*2.39996
      const h=1.49+.42*rng(),r=.136+.17*rng()
      const trunk=new T.CatmullRomCurve3([[.028,.318],[.033,.493],[.087,.94],[r*.81,h*.85],[r,h]]
        .map(([d,y])=>vec(x+cos(angle)*d,y,z+sin(angle)*d)))
      rail(trunk.points,t=>.014*(1-t)+.0028,wood,16,8,1,vec(1,0,0))
      for(let j=0;j<7;j++){
        const t=.34+.651*j/6,node=trunk.getPoint(t),a=j*2.4+angle
        const side=vec(cos(a),.31+.27*t,sin(a))
        const bud=node.clone().addScaledVector(side,.097+.069*rng())
        const twig=new T.CatmullRomCurve3([node,node.clone().lerp(bud,.54).add(vec(0,-.018,0)),bud])
        rail(twig.points,t=>.0047-.0026*t,wood,6,5)
        for(let k=0;k<4;k++){
          const q=twig.getPoint(.21+k*.258),b=a+1.89*k
          leaf(q,vec(cos(b),.265+.61*rng(),sin(b)),b,.141+.097*rng())
        }
      }
    }
    const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.52})
    add(geometry(leaves,null,idx,tint),material)
  })
}

// A shade with actual folded cloth, binding at both rims, a cross-braced
// carrier and a visible lamp. The cord returns to the adjacent wall outlet.
export function reed({part,add,rod,rail,ring,lathe,panel,shadow,cloth,trim,assembly},point){
  const [x,,z]=point
  const stem=mat(0xb99a6d,.35,.74)
  const shade=cloth(0xf6e8d0)
  shade.name='lamp-shade'
  shade.side=T.DoubleSide
  shade.emissive.setHex(0xffce8d)
  shade.vertexColors=true
  const bulb=mat(0xedead9,.51)
  bulb.emissive.setHex(0xffcf89)
  const linen=mat(0xc5aa84,.87)
  part('lamp',stem)
  shadow(x,0,z,.891,.83,.65)
  shadow(x,0,z,.46,.447,.76)
  lathe(x,0,z,[[0,0],[.139,0],[.152,.004],[.152,.015],[0,.015]],trim,56)
  lathe(x,.008,z,[[0,0],[.159,0],[.167,.003],[.169,.009],[.168,.017],[.163,.021],
    [.084,.027],[.041,.027],[.038,.03],[.038,.043],[.026,.056],[.018,.057],[0,.057]],stem,72)
  rod([x,.053,z],[x,1.338,z],.013,stem)
  for(const y of [.065,.073,1.109,1.121])ring(x,y,z,.015,.0022,stem,24)
  lathe(x,1.112,z,[[.014,0],[.018,.011],[.019,.034],[.026,.082],[.027,.12],[.021,.165],
    [.014,.202],[.014,.231]],stem,36)
  lathe(x,1.302,z,[[.014,0],[.021,.016],[.019,.038],[.028,.048],[.028,.063],[.016,.07]],trim,32)
  const globe=add(new T.SphereGeometry(.055,24,16),bulb,x,1.411,z)
  globe.castShadow=false
  const g=new T.CylinderGeometry(.145,.266,.349,240,6,true)
  const {position:p,uv}=g.attributes,colours=[]
  for(let i=0;i<p.count;i++){
    const s=uv.getX(i),t=uv.getY(i),a=s*TAU
    const pleat=cos(60*a),r=1+.021*pleat+.009*sin(PI*t)
    p.setXYZ(i,p.getX(i)*r,p.getY(i),p.getZ(i)*r)
    uv.setXY(i,s*9,t*.349/.15)
    const value=(.916+.079*pleat)*(.9+.1*sin(t*PI))
    colours.push(value,value,value)
  }
  g.setAttribute('color',attr(colours))
  g.computeVertexNormals()
  add(g,shade,x,1.391,z).castShadow=false
  for(const [y,r] of [[1.565,.145],[1.217,.266]]){
    ring(x,y,z,r,.0049,linen,96)
    ring(x,y+.002,z,r-.004,.0026,stem,96)
  }
  for(let j=0;j<3;j++){
    const a=j*TAU/3
    rod([x,1.319,z],[x+.261*sin(a),1.219,z+.261*cos(a)],.0025,stem)
  }
  rod([x,1.295,z],[x-.069,1.295,z+.018],.005,trim)
  rod([x-.069,1.295,z+.018],[x-.069,1.078,z+.018],.0017,stem)
  lathe(x-.069,1.046,z+.018,[[0,0],[.008,.004],[.007,.024],[.004,.034],[0,.034]],stem,18)
  part()
  assembly('decor',()=>{
    const plate=mat(0xbbaf9e,.63)
    panel(6.866,.241,-5.506,.027,.093,.143,plate,.005)
    panel(6.844,.232,-5.507,.042,.064,.061,trim,.008)
    rail([[x+.142,.019,z],[x+.254,.005,z-.026],[x+.746,.005,z-.18],[x+1.031,.005,z-.158],
      [6.672,.005,-5.483],[6.775,.032,-5.505],[6.787,.158,-5.507],[6.805,.221,-5.507],
      [6.842,.23,-5.507]],.0048,trim,54,7)
  })
  return (light,on)=>{
    bulb.emissiveIntensity=on?[1.77,3.11,1.41][light]:0
    shade.emissiveIntensity=on?[.19,.94,.12][light]:0
  }
}
