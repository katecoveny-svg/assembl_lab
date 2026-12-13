import * as T from 'three'

// Small crossing plumes have independent local UVs. The noise moves up
// through the fuel bed and the plume narrows as it rises.
export function hearth({add,rod,room,root},x,z){
  const clock={value:0}
  const light=new T.PointLight(0xff9b50,5,5.4,1.65)
  light.position.set(x,1.12,z)
  root.add(light)
  const coal=new T.MeshStandardMaterial({color:0x251815,roughness:1,emissive:0x662209})
  const edge=new T.MeshBasicMaterial({color:0xff6018})
  for(let i=0;i<9;i++){
    const a=i*2.4,c=Math.cos(a),s=Math.sin(a)
    const y=.71+.03*Math.sin(i*4)
    rod([x+.42*c,.65,z+.42*s],[x-.08*c,y,z-.08*s],.051,coal)
    rod([x+.32*c,.707,z+.32*s],[x+.07*c,y+.044,z+.07*s],.004,edge)
  }
  room.shade(x,.355,z,1.32,1.32,.85)
  const material=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock},
    vertexShader:`
      varying vec2 coord;
      varying float seed;
      void main(){
        seed=modelMatrix[0].x*14.+modelMatrix[3].z*3.;
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      varying vec2 coord;
      varying float seed;
      float hash(vec2 p){
        vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),t=fract(p);
        t=t*t*(3.-2.*t);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),t.x),
          mix(hash(i+vec2(0.,1.)),hash(i+1.),t.x),t.y);
      }
      void main(){
        float h=coord.y;
        vec2 p=vec2(coord.x*6.+seed,coord.y*3.-clock*2.6);
        float swirl=noise(p*.78)+.45*noise(p*1.73)+.17*noise(p*4.73);
        float u=(coord.x-.5)*2.+.31*h*sin(11.*h-4.*clock+seed)+.34*(swirl-.8);
        float fuel=1.18-abs(u)*1.34-1.57*h+.8*(swirl-.84);
        float hot=smoothstep(.41,1.,fuel);
        float core=smoothstep(.81,1.32,fuel);
        vec3 colour=mix(vec3(1.2,.077,.004),vec3(1.86,.61,.021),hot)+core*vec3(1.,.82,.46);
        float alpha=smoothstep(.01,.32,fuel)*smoothstep(0.,.13,h)*(1.-smoothstep(.78,1.,abs(coord.x*2.-1.)));
        alpha+=.048*exp(-10.*(u*u+h*h));
        gl_FragColor=vec4(colour,alpha*.68);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  material.forceSinglePass=true
  for(let i=0;i<8;i++){
    const a=2.4*i,r=.27*Math.sqrt(i/8),h=1.08-r*1.68
    const m=add(new T.PlaneGeometry(.48,h),material,x+r*Math.cos(a),.65+h/2,z+r*Math.sin(a))
    m.rotation.y=a
    m.castShadow=false
  }
  const motes=new Float32Array(36*3),dust=new T.BufferGeometry()
  dust.setAttribute('position',new T.BufferAttribute(motes,3))
  const sparks=new T.Points(dust,new T.PointsMaterial({size:.008,color:0xffca6b,transparent:true,opacity:.8,depthWrite:false}))
  sparks.position.set(x,.74,z)
  sparks.frustumCulled=false
  root.add(sparks)
  return t=>{
    clock.value=t
    light.intensity=5.9+.64*Math.sin(t*10)+.48*Math.sin(t*16.17)+.44*Math.sin(t*3.46)
    for(let i=0;i<motes.length/3;i++){
      const f=(i*.372+t*(.39+.13*Math.sin(i)))%1
      dust.attributes.position.setXYZ(i,.22*Math.sin(i*14+f*2)+.17*f*f,f*(.48+.7*Math.cos(7*i)**4),.19*Math.cos(i+f))
    }
    dust.attributes.position.needsUpdate=true
  }
}
