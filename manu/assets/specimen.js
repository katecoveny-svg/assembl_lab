import {C as Color,e as Vector3} from './flora-DQLnFpmS.js'



// The atlas has a fixed landing point. Fit the two feet independently against
// the actual twig here, before the holder is rotated or scaled for presentation.
// Keep the original toe and tarsus weights, including the animated toe release.
function grip(bird            , mesh      , branch         , contact                                ) {
  const { rig, species, pose } = bird;
  const leg = species.legs;
  const g = mesh.geometry;
  const ids = g.getAttribute('skinIndex');
  const names = ['position','normal','color','uv','skinIndex','skinWeight'];
  const attrs = names.map(name => g.getAttribute(name)                   );
  const data             = names.map(() => []);
  const indices           = [];
  const remove = new Set        ();
  for (const side of ['L','R']) {
    remove.add(rig.index('tarsus.' + side));
    for (let j=1; j<=4; j++) remove.add(rig.index('toe.' + side + '.' + j));
  }
  // Preserve the lids, eye surrounds and tūī throat curls in the same draw.
  const map = new Uint32Array(ids.count);
  for (let i=0; i<ids.count; i++) {
    if (remove.has(ids.getX(i))) continue;
    map[i] = data[0].length / 3;
    attrs.forEach((a,k) => {
      for (let j=0; j<a.itemSize; j++) data[k].push(a.array[i*a.itemSize+j]);
    });
  }
  for (const i of g.index .array) if (!remove.has(ids.getX(i))) indices.push(map[i]);

  const xAxis = new Vector3(1,0,0), zAxis = new Vector3(0,0,1);
  const frame = { point:new Vector3(), up:new Vector3(), tangent:new Vector3(), radius:leg.perchRadius };
  const skin = new Color(leg.color).lerp(new Color(0x8b7971), .12);
  const horn = skin.clone().lerp(new Color(0x332c26), .8);
  const thick = leg.thick ?? .011;
  const footSize = Math.min(1.25,Math.max(.72,leg.spread/.058));
  const pigeon = species.name.startsWith('Hemiphaga');
  if(pigeon)skin.lerp(new Color(0xb53146),.46);
  const scale = pose.feetScale;
  const twig=branch.getObjectByName('perch')                    ;
  const surface          =[];
  if(twig){
    branch.updateWorldMatrix(true,true);
    const local=branch.matrixWorld.clone().invert().multiply(twig.matrixWorld);
    const verts=twig.geometry.getAttribute('position'), q=new Vector3();
    for(let i=0;i<verts.count;i++){
      q.fromBufferAttribute(verts,i).applyMatrix4(local);
      if(Math.abs(q.x-bird.root.position.x)<leg.spread+.15) surface.push(q.clone());
    }
  }
  for (const side of ['L','R']         ) {
    const foot = rig.rest['foot.'+side].worldPos;
    const sign = Math.sign(foot.x);
    const origin = foot.clone().applyAxisAngle(zAxis,pose.feetSlope).add(bird.root.position);
    const fit = contact(origin.x,frame);
    const delta = fit ? fit.point.clone().sub(origin).applyAxisAngle(zAxis,-pose.feetSlope).divideScalar(scale) : new Vector3();
    const yaw = fit ? Math.atan2(fit.tangent.z,fit.tangent.x) : 0;
    const radius = fit ? fit.radius/scale : leg.perchRadius;
    // Project a narrow strip of bark into this foot's frame. Estimate the
    // local radius at each pad by blending nearby samples on the same side.
    const Y=new Vector3(0,1,0);
    const bark=surface.map(q=>q.clone().sub(origin).applyAxisAngle(zAxis,-pose.feetSlope)
      .divideScalar(scale).sub(delta).applyAxisAngle(Y,yaw));
    function barkAt(x       ,angle       ){
      let sum=0,weight=0;
      const a=Math.cos(angle),b=Math.sin(angle);
      for(const q of bark){
        const dy=q.y+radius, dz=q.z;
        const r=dy*a+dz*b;
        if(r<radius*.45)continue;
        const dist=(q.x-x)**2+(dy*b-dz*a)**2;
        const w=1/(.000045+dist)**2;
        sum+=Math.hypot(dy,dz)*w; weight+=w;
      }
      return weight?Math.min(radius*1.42,Math.max(radius*.74,sum/weight)):radius;
    }
    const ankle = rig.ankle[side].clone().sub(foot);
    const root = new Vector3(0,thick*1.17,-thick*.37);
    // Closed tube sections, separate lateral and pad radii. The plate
    // coordinate encodes successive rows of scutes for the material.
    function tube(bone       , pts          , up        , profile                     , count       ) {
      const joint=rig.index(bone), sides=10;
      const start=data[0].length/3;
      for (let j=0; j<pts.length; j++) {
        const t=j/(pts.length-1);
        const d=pts[Math.min(j+1,pts.length-1)].clone().sub(pts[Math.max(j-1,0)]).normalize();
        const a=up.clone().cross(d).normalize(), b=d.clone().cross(a);
        const [rx,ry,tone,claw]=profile(t);
        const c=skin.clone().lerp(horn,claw).multiplyScalar(tone);
        for(let k=0;k<=sides;k++){
          const u=k/sides, x=Math.cos(u*Math.PI*2), y=Math.sin(u*Math.PI*2);
          const p=pts[j].clone().addScaledVector(a,x*rx).addScaledVector(b,y*ry).add(foot);
          const n=a.clone().multiplyScalar(x/rx).addScaledVector(b,y/ry).normalize();
          data[0].push(p.x,p.y,p.z); data[1].push(n.x,n.y,n.z);
          data[2].push(c.r,c.g,c.b); data[3].push(u,1+t*count);
          data[4].push(joint,0,0,0);data[5].push(1,0,0,0);
          if(j&&k){
            const v=start+j*(sides+1)+k;
            indices.push(v-sides-2,v-sides-1,v-1,v-1,v-sides-1,v);
          }
        }
      }
    }
    const upper=zAxis.clone().applyQuaternion(rig.rest['tarsus.'+side].worldQuat);
    const shaft=Array.from({length:43},(_,j)=>{
      const t=j/42;
      return ankle.clone().addScaledVector(upper,rig.tarsusLength*t*1.14)
        .lerp(root,Math.max(0,1-t*17)).addScaledVector(delta,(1-t)**2);
    });
    tube('tarsus.'+side,shaft,xAxis,t=>{
      const r=thick*(.77+.30*t+.58*Math.exp(-((t-.042)**2)/.003)+.19*Math.exp(-((t-.73)**2)/.008));
      return [r*1.05,r,.7+.32*Math.sin(Math.PI*t),0];
    },16);
    // Three forward digits with different joint spacing and an opposing
    // hallux. The claw curls back into the bark beyond the last toe pad.
    const sweep=Math.min(3.34,leg.toe/(radius+thick*.76));
    // Digit II, III, IV and the opposing digit I. Stagger the left and right
    // grips slightly instead of aligning the last joints like a pair of rings.
    const digits=[[-.026,.73,2],[.001,.97,3],[.033,.82,4],[-.012,-.78,2]];
    digits.forEach(([spread,reach,pads],i)=>{
      spread*=footSize;
      const rt=thick*[.59,.71,.55,.78][i];
      const padEnd=i===3?.665:.738;
      const arcLength=sweep*reach*(1+.025*sign);
      const padAngle=arcLength*padEnd;
      const arc=Array.from({length:37},(_,j)=>{
        const t=j/36, joint=Math.min(1,t/padEnd);
        const hook=Math.max(0,(t-padEnd)/(1-padEnd));
        const th=joint*padAngle+(arcLength-padAngle)*hook*(1.39-.39*hook);
        const splay=spread*sign*Math.sin(joint*1.38)+sign*rt*(i===3?-1:.48)*hook;
        // Joint creases, low pads, elevated claw base, recurved horn tip.
        const ridge=.15*Math.cos(2*Math.PI*pads*joint);
        const rr=barkAt(splay,th)+rt*(.95+ridge+.69*Math.sin(hook*Math.PI)-1.16*hook**2);
        const p=new Vector3(splay,rr*Math.cos(th)-radius,rr*Math.sin(th));
        p.applyAxisAngle(Y,-yaw);
        return p.lerp(root,Math.max(0,1-t*4)**2).add(delta);
      });
      tube('toe.'+side+'.'+(i+1),arc,xAxis,t=>{
        const hook=Math.max(0,(t-padEnd)/(1-padEnd));
        const pad=Math.sin(Math.PI*Math.min(t,padEnd)*pads/padEnd)**4;
        const r=rt*(.78+.34*pad)*Math.pow(1-.992*hook,.78);
        return [r*(1.04+.17*pad),r*(1-.25*hook),.75+.26*pad+.29*hook,Math.min(1,hook*9)];
      },pads*4);
    });
  }
  attrs.forEach((a,i)=>{
    const Attribute=a.constructor                                                      ;
    g.setAttribute(names[i],new Attribute(data[i],a.itemSize));
  });
  g.setIndex(indices);
}

function materialOf(o         ) {return (o        ).material                        ;}
function finish(m                     ,key       ,fragment                   ,vertex                    ) {
  const previous=m.onBeforeCompile;
  const program=m.customProgramCacheKey();
  m.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    if(vertex)shader.vertexShader=vertex(shader.vertexShader);
    shader.fragmentShader=fragment(shader.fragmentShader);
  };
  m.customProgramCacheKey=()=>program+'-'+key;
  m.needsUpdate=true;
}

export function dressSpecimen(bird           ,branch         ,contact                               ,msaa=false){
  const bare=bird.root.getObjectByName('bird.bare')        ;
  grip(bird,bare,branch,contact);
  const varying='\nvarying vec2 vPlate;\n';
  finish(materialOf(bare),'scutes',s=>varying+s.replace('#include <color_fragment>',`#include <color_fragment>
    if (vPlate.y>=1.0) {
      float a=vPlate.y+0.10*sin(12.566*vPlate.x+vPlate.y*.6);
      float f=fract(a);
      float gap=smoothstep(.02,.13,f)*(1.0-smoothstep(.83,1.0,f));
      float ridge=(1.0-smoothstep(.0,.12,abs(f-.22)));
      float scute = .5+.5*cos(18.84955*vPlate.x+.46*sin(a*2.));
      diffuseColor.rgb*=mix(.56+gap*.39+ridge*.22+.13*scute,1.,smoothstep(.23,.78,fwidth(a)));
    }`),s=>varying+s.replace('#include <uv_vertex>','#include <uv_vertex>\nvPlate=uv;'));
  const eyes=materialOf(bird.root.getObjectByName('bird.eyes') );
  // A smaller pupil reveals a narrow ring of iris in the orbital opening.
  // Include the species in the shader key: iris colour is compiled as a literal.
  finish(eyes,'iris-'+bird.species.seed,s=>s.replace('smoothstep(0.93, 0.86, vEyeCos)','(1.0-smoothstep(.952,.968,vEyeCos))')
    .replace('Rw.y + 0.45','max(0.05,Rw.y + 0.45)')
    .replace('IRIS_COLOR, iris','IRIS_COLOR * 1.25 + vec3(.009,.004,.001), iris'));
  const plume=bird.feathers.contour.material                        ;
  // With no multisampling a transparent fuzz shell otherwise hides the face.
  // Lift only low-value keratin in shadow; leave the white collar unchanged.
  // Contour, flight and fuzz share the same material. Work in the original
  // vane coordinates so the barb pattern stays fixed during a wing flex.
  finish(plume,'vane5-'+msaa,s=>s
    .replace('#ifdef ALPHA_TO_COVERAGE\n  if (!flight)', '#if 1\n  if (!flight)')
    .replace('v * 520.0 - au * 38.0 + rnd * 6.28',
      'v * (489.0+76.0*rnd) - au*(36.0-17.0*v) - au*au*8.0 + rnd*6.28')
    .replace('mix(0.42, 1.25, strip * strip)', 'mix(.74,1.08,strip)')
    .replace('vBase.rgb * 2.6 + 0.004', 'vBase.rgb * 1.48 + .001')
    .replace('pig += vBase.rgb * 1.2 * smoothstep(0.8, 0.98, lead) + vBase.rgb * 0.5 * smoothstep(0.88, 1.0, au);',`
      // Broad low contrast groups remain even where individual barbs
      // are narrower than a pixel. Attenuate before they alias.
      float band = arg * .253 + .51*sin(arg*.117+rnd*6.28);
      float grain = sin(band)*(1.-smoothstep(.8,2.9,fw*.32));
      pig *= 1.+.107*grain+.12*fBarb;
      pig += vec3(.002,.0038,.0034)*(.5+.5*grain)*smoothstep(.18,.89,v);
      pig *= 1.-.09*smoothstep(.79,1.,au);
    `)
    .replace('pig * 2.0 + vec3(0.006, 0.006, 0.008)', 'pig * 1.25 + vec3(.002,.003,.0035)')
    .replace('0.55, 0.6, 0.75) * fEdge','0.069, 0.082, 0.09) * fEdge')
    .replace('mix(2.5, 1.6, fSoft)','mix(.94,1.23,fSoft)')
    .replace('scale ? 0.42 : mix(0.86, 0.97, plush)','scale ? 0.72 : mix(0.91, 0.98, plush)')
    .replace('smoothstep(0.8, 1.0, edge) * 0.45','smoothstep(0.8, 1.0, edge) * 0.16')
    .replace('step(h2, 0.035) * smoothstep(0.55, 0.75, au)', 'step(h2, .095) * smoothstep(.68, .93, au)')
    .replace('#include <roughnessmap_fragment>',`
    ${msaa?'':'if (diffuseColor.a < 0.36) discard;'}
    #include <roughnessmap_fragment>
  `).replace('totalEmissiveRadiance += fl * fIriMask;',`
    float darkCoat = 1.0-smoothstep(.006,.064,max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b));
    // Use the existing feather LOD. At a distance fBarb tends to zero,
    // so the grain and directional contrast vanish together.
    float fiber = .84 + .32*fBarbRand;
    // Break the scales into overlapping vanes. Filter by the projected
    // frequency so only close views pay a visible contrast cost.
    float rachis=abs(vFUv.x);
    float shaftWidth=max(.012,fwidth(rachis));
    float filament=1.-smoothstep(.0,shaftWidth,rachis);
    float narrow=1.-smoothstep(.016,.085,shaftWidth);
    // A feather has two vanes. A shallow crease flanks the raised
    // rachis. The barbs comb towards the tip on either side of the shaft.
    float along=vFUv.y;
    float arc=along*(vFData.y>2.5?49.:14.)-rachis*(vFData.y>2.5?5.1:2.6)+vFData.x*4.;
    float resolved=1.-smoothstep(.16,.56,fwidth(arc));
    float barb=cos(6.283185*arc)*resolved;
    float groove=exp(-pow(abs(rachis-.064)*25.,2.))*narrow;
    float tipLight=smoothstep(.58,.95,along)*(1.-fFuzz)*narrow;
    float vane=1.+.093*fBarb*fSoft+.072*narrow*filament-.14*groove;
    vane+=.058*barb*(1.-fFuzz)+.036*tipLight;
    vane*=1.-.115*(1.-smoothstep(.13,.65,along))*(1.-fFuzz);
    vane*=1.-.09*fEdge*narrow;
    vane*=.98+.04*fBarbRand;
    
    reflectedLight.directDiffuse *= vane;
    reflectedLight.indirectDiffuse *= mix(1.0,vane,.53);
    float sky = .5+.5*clamp(dot(normal,viewMatrix[1].xyz),-1.,1.);
    reflectedLight.indirectDiffuse += darkCoat*sky*fiber*(diffuseColor.rgb*.86+vec3(.006,.008,.011));
    vec3 skyFill = min(ambient,vec3(1.2));
    // The directional flash stays coloured in deep plumage. Filter the
    // individual strand mask on distant birds to avoid pinprick flicker.
    float veil=mix(.76,1.,narrow);
    totalEmissiveRadiance += fl*mix(.56,fIriMask,veil);
    reflectedLight.indirectDiffuse+=vec3(.009,.019,.024)*darkCoat*(.4+.6*sky)*tipLight;
    reflectedLight.directDiffuse*=1.-.11*smoothstep(.57,.94,max(diffuseColor.r,diffuseColor.g));
    reflectedLight.indirectDiffuse += darkCoat*colV*strength*sky*fiber*.225*uFlash*skyFill;
  `));
  const perch=branch.getObjectByName('perch');
  if(perch && !Array.isArray((perch        ).material) && !perch.userData.barkDetail){
    perch.userData.barkDetail=true;
    const pos='\nvarying vec3 vTwig;\n';
    finish(materialOf(perch),'cambium',s=>pos+s.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    {
      vec3 p=vTwig*vec3(89.,740.,740.);
      float curl=sin(p.x*.27+p.y*.15)+sin(p.z*.27+p.x*.15);
      float grain=p.y+p.z*.72+curl*3.0+sin(p.x*1.7)+.52*sin(p.x*2.98+p.y*.41);
      float cleft=pow(max(0.,cos(grain)),5.);
      float detail=1.-smoothstep(.6,3.,fwidth(grain));
      diffuseColor.rgb*=.95+detail*(.12*sin(grain)-.23*cleft+.09*sin(p.z*2.+p.x)*cos(p.x+p.y));
    }`),s=>pos+s.replace('#include <begin_vertex>','#include <begin_vertex>\nvTwig=position;'));
  }
}
