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
    const root = new Vector3(0,thick*.98,-.008);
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
      const r=thick*(.82+.48*t+.49*Math.exp(-((t-.028)**2)/.002)+.15*Math.sin(t*12));
      return [r*1.05,r,.7+.32*Math.sin(Math.PI*t),0];
    },16);
    // Three forward digits with different joint spacing and an opposing
    // hallux. The claw curls back into the bark beyond the last toe pad.
    const sweep=Math.min(3.34,leg.toe/(radius+thick*.76));
    const digits=[[-.027,.79,2],[.002,.96,3],[.031,.86,4],[-.009,-.72,2]];
    digits.forEach(([spread,reach,pads],i)=>{
      const rt=thick*(i===3?.83:.71);
      const arc=Array.from({length:37},(_,j)=>{
        const t=j/36, th=sweep*reach*t;
        const hook=Math.max(0,(t-.74)/.26);
        const rr=barkAt(spread*sign*Math.sin(t*1.62),th)+rt*(1.02+.48*hook-1.65*hook*hook);
        const p=new Vector3(spread*sign*Math.sin(t*1.62),rr*Math.cos(th)-radius,rr*Math.sin(th));
        p.applyAxisAngle(Y,-yaw);
        return p.lerp(root,Math.max(0,1-t*4)**2).add(delta);
      });
      tube('toe.'+side+'.'+(i+1),arc,xAxis,t=>{
        const hook=Math.max(0,(t-.74)/.26);
        const pad=Math.sin(Math.PI*t*pads/.74)**4;
        const r=rt*(.88+.22*pad)*(1-.96*hook);
        return [r*(1.05+.28*pad),r*(1-.25*hook),.82+.28*pad+.35*hook,Math.min(1,hook*9)];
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
      diffuseColor.rgb*=mix(.53+gap*.5+ridge*.42,1.,smoothstep(.23,.78,fwidth(a)));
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
  finish(plume,'barbs-'+msaa,s=>s.replace('#include <roughnessmap_fragment>',`
    ${msaa?'':'if (diffuseColor.a < 0.36) discard;'}
    #include <roughnessmap_fragment>
  `).replace('totalEmissiveRadiance += fl * fIriMask;',`
    float darkCoat = 1.0-smoothstep(.006,.064,max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b));
    // Use the existing feather LOD. At a distance fBarb tends to zero,
    // so the grain and directional contrast vanish together.
    float fiber = .84 + .32*fBarbRand;
    float vane = 1.0 + .115*fBarb*fSoft;
    reflectedLight.directDiffuse *= vane;
    reflectedLight.indirectDiffuse *= mix(1.0,vane,.41);
    float sky = .5+.5*clamp(dot(normal,viewMatrix[1].xyz),-1.,1.);
    reflectedLight.indirectDiffuse += darkCoat*sky*fiber*(diffuseColor.rgb*.86+vec3(.006,.008,.011));
    vec3 skyFill = min(ambient,vec3(1.2));
    totalEmissiveRadiance += fl*fIriMask;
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
