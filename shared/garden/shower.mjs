// Weather is expressed in site metres. Persist wetness between edits, but
// keep GPU resources inside the normal scene disposal lifecycle.
import * as T from 'three'
import {random} from './random.mjs'

import {advance} from './wetness.mjs'

export function passingShower(s,state,kit,boards,pool) {
  const {sun,ambient,scene,root,sky}=kit
  const rain={value:0},wet={value:0},seconds={value:0}
  const {width:w,deck:d}=s
  // Keep the roof overhang and the closed louvre bay dry. Concavities are
  // fixed to the board layout so the glaze never swims across the surface.
  const bounds=new T.Vector4(-.235*w,Math.min(2.55,w*.188)*.5,d,s.louvres==='Closed'?1:s.louvres==='Open'?0:.5)
  const uniforms={rainLevel:rain,waterFilm:wet,weatherTime:seconds,bay:{value:bounds}}
  const shelter=`
    uniform vec4 bay;
    float exposed(vec2 p){
      float roof=(1.-smoothstep(bay.y-.07,bay.y+.07,abs(p.x-bay.x)))*
        smoothstep(.68,.86,p.y)*(1.-smoothstep(bay.z-.4,bay.z-.23,p.y));
      return smoothstep(.06,.45,p.y)*(1.-roof*bay.w);
    }`
  if(boards){
    const m=boards.material
    m.customProgramCacheKey=()=> 'summer-film-2'
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms)
      shader.vertexShader='varying vec3 boardPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvec4 bp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n bp=instanceMatrix*bp;\n#endif\nboardPoint=(modelMatrix*bp).xyz;')
      shader.fragmentShader=`varying vec3 boardPoint;
        uniform float waterFilm,rainLevel,weatherTime;
        ${shelter}
        float hollow(vec2 p,vec2 a,vec2 scale){
          vec2 v=(p-a)/scale;
          return 1.-dot(v,v);
        }
        `+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 b=boardPoint.xz;
          float film=waterFilm*exposed(b);
          float bowl=max(hollow(b,vec2(.51,bay.z*.75),vec2(.96,.31)),
            hollow(b,vec2(bay.x-1.48,bay.z*.39),vec2(.51,.28)));
          bowl=max(bowl,hollow(b,vec2(-1.04,bay.z*.46),vec2(.61,.24)));
          bowl+=.13*sin(b.x*9.+3.*sin(b.y*13.))+.06*cos(23.*b.x-37.*b.y);
          float puddle=film*smoothstep(.81,.91,bowl+film*.62);
          diffuseColor.rgb*=1.-.25*film-.17*puddle;
        `).replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,.34,film);
          roughnessFactor=mix(roughnessFactor,.075,puddle);
        `).replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec2 cell=floor(b*4.);
          float age=fract(weatherTime*1.69+fract(sin(dot(cell,vec2(11.3,91.7)))*2527.));
          vec2 v=fract(b*4.)-.5;
          float radius=length(v);
          float wave=sin(87.*(radius-age*.52))*exp(-abs(radius-age*.52)*24.)*(1.-age);
          vec2 ripple=rainLevel*film*(.1+.65*puddle)*wave*v;
          normal=normalize(mix(normal,normalize(mat3(viewMatrix)*vec3(0.,1.,0.)),puddle*.92)
            +mat3(viewMatrix)*vec3(ripple.x,0.,ripple.y));
        `)
    }
  }
  const baseSun=sun.intensity,baseAmbient=ambient.intensity
  const haze=scene.fog.color.clone(),density=scene.fog.density
  const grade=sky.material.onBeforeCompile
  const key=sky.material.customProgramCacheKey()
  sky.material.customProgramCacheKey=()=>key+'-shower'
  sky.material.onBeforeCompile=function(shader,renderer){
    grade.call(this,shader,renderer)
    shader.uniforms.rainLevel=rain
    shader.fragmentShader='uniform float rainLevel;\n'+shader.fragmentShader.replace('#include <colorspace_fragment>',`
      float grey=dot(gl_FragColor.rgb,vec3(.21,.72,.07));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.55,.63,.73)*grey,rainLevel*.87);
      #include <colorspace_fragment>`)
  }

  const rand=random(829),g=new T.BufferGeometry(),xyz=[]
  for(let i=0;i<1850;i++){
    const x=(rand()-.5)*(w+5),y=rand()*7,z=.08+rand()*(d+10)
    xyz.push(x,y,z,x,y+.065+rand()*.086,z)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
    vertexShader:`uniform float weatherTime,rainLevel;
      varying float opacity;
      ${shelter}
      void main(){
        vec3 p=position;
        float top=mod(p.y-weatherTime*6.5,7.);
        p.x+=.12*top+.19*sin(p.z+weatherTime*1.27);
        p.y=top-.38;
        opacity=rainLevel*(p.y>2.54?1.:exposed(p.xz))*.31;
        if(top<.18||top>6.82||p.z<bay.z&&p.y<0.)opacity=0.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying float opacity;
      void main(){gl_FragColor=vec4(.84,.9,.96,opacity);}`})
  // Use one phase per segment so a drop never stretches across the wrap.
  const base=new Float32Array(xyz.length/3)
  for(let i=0;i<base.length;i+=2)base[i]=base[i+1]=xyz[3*i+1]
  g.setAttribute('phase',new T.BufferAttribute(base,1))
  m.vertexShader='attribute float phase;\n'+m.vertexShader.replace('mod(p.y-weatherTime*6.5,7.)','mod(phase-weatherTime*6.5,7.)+p.y-phase')
  const lines=new T.LineSegments(g,m)
  lines.frustumCulled=false
  root.add(lines)
  const grey=new T.Color(0x91a4ad)
  return time=>{
    advance(state,s.weather,time)
    rain.value=state.rain
    wet.value=state.wet
    seconds.value=state.time
    lines.visible=state.rain>.005&&time!==0
    sun.intensity=baseSun*(1-.76*state.rain)
    ambient.intensity=baseAmbient*(1+.24*state.rain)
    scene.fog.color.copy(haze).lerp(grey,.42*state.rain)
    scene.fog.density=density+.021*state.rain
    pool.uniforms.rain.value=state.rain
    pool.uniforms.time.value=state.time*.71
  }
}
