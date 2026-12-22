// A short diffuse pass on the actual editable geometry while the full
// studio lighting warms. Same camera, UVs, foliage cutouts and controls.
// Materials are swapped only within a synchronous render call.
import * as T from 'three'
const vertexShader=`
  varying vec3 P, N, C;
  varying vec2 tex;
  uniform vec3 base;
  uniform vec2 scaleUV;
  void main(){
    vec4 p=vec4(position,1.);
    vec3 n=normal;
    C=base;
    #ifdef USE_COLOR
      C*=color;
    #endif
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      mat3 basis=mat3(instanceMatrix);
      n=basis*(n/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
    #endif
    #ifdef USE_INSTANCING_COLOR
      C*=instanceColor;
    #endif
    P=(modelMatrix*p).xyz;
    N=normalize(normalMatrix*n)*mat3(viewMatrix);
    tex=uv*scaleUV;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`
const fragmentShader=`
  varying vec3 P, N, C;
  varying vec2 tex;
  uniform sampler2D image;
  uniform float cut,opacity,kind;
  uniform vec3 glow;
  void main(){
    vec4 sampleColour=texture2D(image,tex);
    if(sampleColour.a<cut)discard;
    vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
    vec3 albedo=C*sampleColour.rgb;
    vec3 L=normalize(vec3(-7.1,8.92,5.98));
    float key=max(dot(n,L),0.);
    vec3 bounce=mix(vec3(.24,.21,.17),vec3(.34,.39,.44),n.y*.5+.5);
    float wave=sin(P.x*1.83+P.z*1.17+.77*P.y)*sin(P.z*1.4-1.71*P.x);
    float wash=.5+.45*wave;
    float aperture=smoothstep(-5.,.34,P.z);
    float alcove=1.-smoothstep(2.72,3.34,abs(P.x-.15*max(-P.z,0.)));
    alcove*=1.-smoothstep(-.02,.05,P.z);
    if(kind==1.){
      if(gl_FragCoord.w>.74)discard;
      bounce*=.61+.54*smoothstep(-.48,4.8,P.y);
      key=(.1+key)*(.16+.66*wash);
      albedo=mix(albedo,vec3(dot(albedo,vec3(.26,.59,.15))),.25);
      bounce*=.67;
    }else if(kind==2.){
      albedo=vec3(.092,.082,.034)*sampleColour.r;
      key*=.21+.46*wash;
    }else if(kind==3.){
      float row=(tex.y/2.6+.19*abs(fract(tex.x/2.6*2.5)*2.-1.))/.35;
      float aa=clamp(fwidth(row)*.65,.004,.24);
      albedo*=mix(.064,.956,smoothstep(.235-aa,.235+aa,abs(fract(row)-.5)));
    }
    vec3 light=bounce+vec3(1.,.945,.87)*key*(.4+wash);
    float spill=.21*max(0.,n.z);
    vec3 inside=vec3(.176,.163,.151)+vec3(.45,.43,.41)*aperture*(.65+spill+.28*n.y);
    inside*=1.-.21*exp(-8.*abs(P.y-2.88));
    if(kind!=1.&&kind!=2.)light=mix(light,inside,alcove);
    vec3 colour=albedo*light+glow;
    float alpha=opacity;
    if(kind==4.)alpha*=sampleColour.g;
    if(kind==5.)colour=vec3(.73,.79,.78)*(.25+.4*smoothstep(.4,5.,P.y));
    float fog=clamp(.000024*dot(P-cameraPosition,P-cameraPosition),0.,.16);
    colour=mix(colour,vec3(.62,.673,.666),fog);
    // Soft shoulder. Use the same linear textures as the full pass.
    colour=colour*(2.43*colour+.035)/(colour*(2.34*colour+.63)+.137);
    gl_FragColor=vec4(colour,alpha);
    #include <colorspace_fragment>
  }`
// The coarse shadow plots extend several metres past the camera frustum.
// During the unlit pass the geometry has no wind displacement or shadows,
// so only submit instances whose full bounds intersect the current view.
// Restore every buffer before leaving the synchronous draw, including on
// errors, to keep the editable, shadow-casting model unchanged.
function openingPlots(items){
  const plots=[]
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),bounds=new T.Box3()
  for(const [mesh] of items){
    if(!mesh.isInstancedMesh||!mesh.frustumCulled||mesh.morphTexture||mesh.children.length)continue
    const g=mesh.geometry
    if(!g.boundingBox)g.computeBoundingBox()
    plots.push({mesh})
  }
  return {
    clip(root,camera){
      camera.updateWorldMatrix(true,false)
      root.updateWorldMatrix(true,true)
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      for(const plot of plots){
        const {mesh}=plot
        if(!mesh.visible||!frustum.intersectsObject(mesh))continue
        const count=plot.count=mesh.count
        const pose=mesh.instanceMatrix.array,tint=mesh.instanceColor?.array
        let write=0
        for(let read=0;read<count;read++){
          mesh.getMatrixAt(read,matrix)
          matrix.premultiply(mesh.matrixWorld)
          bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix)
          if(!frustum.intersectsBox(bounds))continue
          if(write!==read){
            if(!plot.changed){
              if(!plot.pose)plot.pose=pose.slice()
              else plot.pose.set(pose)
              if(tint){
                if(!plot.tint)plot.tint=tint.slice()
                else plot.tint.set(tint)
              }
              plot.changed=true
            }
            pose.copyWithin(write*16,read*16,read*16+16)
            if(tint)tint.copyWithin(write*3,read*3,read*3+3)
          }
          write++
        }
        if(plot.changed){
          mesh.instanceMatrix.needsUpdate=true
          if(tint)mesh.instanceColor.needsUpdate=true
        }
        if(!write)mesh.visible=false
        mesh.count=write
      }
    },
    restore(){
      for(const plot of plots){
        if(plot.count===undefined)continue
        const {mesh}=plot
        mesh.count=plot.count
        plot.count=undefined
        mesh.visible=true
        if(!plot.changed)continue
        mesh.instanceMatrix.array.set(plot.pose)
        mesh.instanceMatrix.needsUpdate=true
        if(plot.tint){
          mesh.instanceColor.array.set(plot.tint)
          mesh.instanceColor.needsUpdate=true
        }
        plot.changed=false
      }
    }
  }
}
export function arrival({renderer,root,scene,camera,sky},state,label){
  if(state.type!=='Waiheke Tent House'||state.time!=='Daylight'||label!=='Exterior')return
  const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)
  white.needsUpdate=true
  const table=new Map(),items=[]
  root.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material
    if(!table.has(m)){
      const pane=o.isReflector,tex=m.alphaMap||m.map||white
      const kind=pane?5:m.alphaMap?4:m.alphaTest?1:m.userData.ownsMap?2:
        m.customProgramCacheKey().endsWith('|woven')?3:0
      const glow=m.emissive?.clone().multiplyScalar(m.emissiveIntensity)||new T.Color(0)
      table.set(m,new T.ShaderMaterial({vertexShader,fragmentShader,
        vertexColors:!!m.vertexColors,side:m.side,transparent:m.transparent,
        depthWrite:m.depthWrite,forceSinglePass:true,
        uniforms:{base:{value:m.color||new T.Color(1,1,1)},cut:{value:m.alphaTest},
          opacity:{value:pane?.14:m.transparent&&!m.alphaMap?.76:m.opacity},
          image:{value:tex},scaleUV:{value:tex.repeat},kind:{value:kind},glow:{value:glow}}}))
    }
    items.push([o,m,table.get(m),o.onBeforeRender])
  })
  const plots=openingPlots(items)
  const noop=()=>{},skyColour=new T.Color(0xdce5e7)
  return {
    draw(){
      const background=scene.background,skyVisible=sky.visible,shadows=renderer.shadowMap.enabled
      try{
        renderer.shadowMap.enabled=false
        scene.background=skyColour
        sky.visible=false
        for(const [o,,material] of items){o.material=material;o.onBeforeRender=noop}
        plots.clip(root,camera)
        renderer.render(scene,camera)
      }finally{
        plots.restore()
        for(const [o,m,,before] of items){o.material=m;o.onBeforeRender=before}
        scene.background=background
        sky.visible=skyVisible
        renderer.shadowMap.enabled=shadows
      }
    },
    dispose(){
      for(const mat of table.values())mat.dispose()
      white.dispose()
    }
  }
}
