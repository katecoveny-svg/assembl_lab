// Local light transfer for fixed joinery. Cabinet, stool and end-panel
// contact is missing from conventional direct sun shadows indoors. Evaluate
// these soft masks in world metres, not in screen space, so orbit, portrait,
// export, reduced motion and the reflected view see the same result.
export function shadeKitchen(meshes,{x,z,d,h,finishes}){
  const kinds=new Map([[finishes.veneer,'timber'],[finishes.slab,'stone']])
  const touched=new Set()
  for(const mesh of meshes){
    const m=mesh.material
    if(!m?.isMeshStandardMaterial||m.transparent||touched.has(m))continue
    touched.add(m)
    const kind=kinds.get(m)??'object'
    m.customProgramCacheKey=()=>'coastal-joinery-v1-'+kind
    m.onBeforeCompile=shader=>{
      shader.uniforms.kRoom={value:[x,z,d,h]}
      shader.vertexShader='varying vec3 kPos;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',`
        #include <worldpos_vertex>
        kPos=(modelMatrix*vec4(transformed,1.)).xyz;`)
      shader.fragmentShader=`
        varying vec3 kPos;
        uniform vec4 kRoom;
        float kRect(vec2 p, vec2 b){return length(max(abs(p)-b,vec2(0.)));}
        float kFall(float d,float r){return 1.-smoothstep(0.,r,d);}
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float X=kPos.x-kRoom.x, Y=kPos.y, Z=kPos.z-kRoom.y;
        float rear=kPos.z+kRoom.z;
        // Soft directional falloff from the glass on the right, and a
        // darker return near the ceiling.
        float occ=.61+.39*smoothstep(-2.6,2.45,X+.63*Y-.58);
        occ*=1.-.28*kFall(kRoom.w-.16-Y,.66);
        if(Y<.012){
          float edge=kRect(vec2(X,Z+.11),vec2(1.49,.36));
          occ*=1.-.67*kFall(edge,.57);
          occ*=1.-.65*kFall(kRect(vec2(X,rear-.36),vec2(2.74,.31)),.56);
          occ*=1.-.69*kFall(rear-.11,.32);
        }
        if(rear<.14){
          float bank=kRect(vec2(X,Y-1.255),vec2(2.74,1.255));
          occ*=1.-.62*kFall(bank,.47);
          occ*=1.-.31*kFall(bank,.111);
        }
        if(rear<.78&&rear>=.14){
          occ*=1.-.51*kFall(Y,.45);
          // The deeper recess should not have an unbroken white field.
          if(Y>.918&&Y<1.626&&abs(X)<1.518&&rear<.54){
            float side=1.518-abs(X),under=Y-.918;
            occ*=.47+.42*smoothstep(.912,1.58,Y);
            occ*=1.-.63*kFall(side,.25);
            occ*=1.-.52*kFall(under,.084);
            occ*=1.-.37*kFall(1.626-Y,.031);
            if(rear<.186){
              occ*=1.-.58*kFall(kRect(vec2(X+1.1,Y-.93),vec2(.14,.18)),.19);
              occ*=1.-.49*kFall(kRect(vec2(X-.93,Y-.93),vec2(.19,.097)),.17);
            }
          }
        }
        if(abs(Z)<1.28&&abs(X)<1.6){
          if(Y<.878&&Z<.52){
            // Counter overhang, the solid cheeks and stool contact.
            occ*=1.-.63*kFall(.883-Y,.24);
            occ*=1.-.38*kFall(1.48-abs(X),.27);
            occ*=1.-.46*kFall(Y,.36);
            if(Z>.197){
              float chair=mod(X+.396,.792)-.396;
              float seat=length(vec2(chair,Y-.603));
              occ*=1.-.58*kFall(seat,.46);
            }
          }
          if(Y>.917&&Y<.925){
            vec2 bowl=vec2(X-1.011,Z-.113);
            vec2 pot=vec2(X+.921,Z+.083);
            occ*=1.-.76*kFall(length(pot)-.09,.042);
            occ*=1.-.46*kFall(length(pot+vec2(.069,.042)),.31);
            occ*=1.-.68*kFall(length(bowl)-.078,.069);
            occ*=1.-.34*kFall(length(bowl+vec2(.068,.026)),.32);
            occ*=1.-.75*kFall(length(vec2(X+.122,Z+.08))-.021,.047);
          }
          if(abs(X-.214)<.275&&abs(Z+.08)<.21&&Y<.917&&Y>.725)
            occ*=.12+.46*smoothstep(.742,.92,Y);
        }
        ${kind==='timber'?`
          if(Y>.05&&Y<.88&&Z>.205&&Z<.214){
            float rib=fract((X+1.46)*33.);
            float groove=smoothstep(0.,.17,rib)*(1.-smoothstep(.88,1.,rib));
            occ*=.60+.35*groove+.07*sin(rib*6.28318);
          }
          occ*=.83;
        `:''}
        outgoingLight*=clamp(occ,.035,1.);
        #include <opaque_fragment>
      `)
    }
  }
}
