import * as T from 'three'

// Contemporary sheer linen for the loft's glazed A-frame end. Ripple-fold
// panels hang from a slim track fixed just below the sloping lining, so the
// track follows the glazing line. The cloth falls straight in even soft
// S-waves to just above the loft floor; open, each panel sits stacked at the
// low side of the glazing. No tie-backs, no gathers. Presentation only: the
// count (two) and position are the ones Astra placed.
export function rippleCurtains({add,frame,room,s,span,front:f,heightAt,radius}){
  const outer=span*.5*.924,rise=f-3-.32,drawn=span*.5*.41
  const trackAt=x=>3.075+rise*(1-x/outer)
  const floor=3,hem=floor+.018,plane=-.168
  // Warm oat linen, lightly translucent. Single layers read thin and glow
  // with daylight; folds seen edge-on read denser, like real sheer cloth.
  const linen=room.bone.clone()
  linen.color.set(0xeee5d4)
  linen.roughness=.96
  linen.side=T.DoubleSide
  linen.transparent=true
  linen.depthWrite=false
  const glow={Daylight:.52,'Golden hour':.4}[s.time]??.05
  linen.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 curtainEdge;\nvarying vec4 vCurtainEdge;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vCurtainEdge=curtainEdge;')
    shader.fragmentShader='varying vec4 vCurtainEdge;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float facing=abs(dot(normal,normalize(vViewPosition)));
      float layers=pow(1.-facing,1.4);
      vec3 aa=fwidth(vCurtainEdge.xyz)+1e-4;
      // Daylight arrives from the front left: one slope of each wave catches it.
      float catchLight=1.+.17*vCurtainEdge.w;
      float hemBand=1.-smoothstep(.046-aa.x,.046+aa.x,vCurtainEdge.x);
      float headBand=1.-smoothstep(.064-aa.y,.064+aa.y,vCurtainEdge.y);
      float sideBand=1.-smoothstep(.03-aa.z,.03+aa.z,vCurtainEdge.z);
      float bands=max(hemBand,max(headBand*.85,sideBand*.7));
      diffuseColor.a=clamp(mix(.7,.95,layers)+bands*.18,0.,.97);
      outgoingLight=outgoingLight*catchLight+${glow.toFixed(3)}*diffuseColor.rgb*(1.-.3*layers+.12*bands)*catchLight;
      // Seen from outside, the cloth sits behind the tinted glass.
      if(cameraPosition.z>.02)outgoingLight*=vec3(.64,.72,.75);
      #include <opaque_fragment>`)
  }
  linen.customProgramCacheKey=()=>'ripple-sheer'+glow
  for(const sign of [-1,1]){
    // An even ripple: a whole number of waves across the stacked panel.
    const waves=Math.max(4,Math.round(drawn/.118)),pitch=drawn/waves
    const cols=waves*12,rows=14
    const g=new T.PlaneGeometry(1,1,cols,rows),p=g.attributes.position,uv=g.attributes.uv
    const edge=new Float32Array(p.count*4)
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)+.5,b=p.getY(i)+.5
      // a runs from the side (0) to the leading edge (1); b from hem to top.
      const x=outer-a*drawn
      const top=trackAt(x)-.024
      const y=hem+(top-hem)*b
      const run=a*drawn/pitch
      // The carriers fix the wave at the heading; it relaxes very slightly
      // and swings a few millimetres towards the weighted hem.
      const amp=.043*(1+.05*Math.sin(a*9.7+1.3))*(1+.08*(1-b)**2)
      const sway=.004*(1-b)**1.5*Math.sin(a*3.1+.6)
      const z=plane+amp*Math.sin(run*Math.PI*2)+sway
      p.setXYZ(i,sign*x,y,z)
      uv.setXY(i,x*2.2,y*2.2)
      edge[i*4]=y-hem
      edge[i*4+1]=top-y
      edge[i*4+2]=(1-a)*drawn
      // World-x slope of the wave, which sets how much light each side takes.
      edge[i*4+3]=-sign*Math.cos(run*Math.PI*2)
    }
    g.setAttribute('curtainEdge',new T.BufferAttribute(edge,4))
    g.computeVertexNormals()
    const sheer=add(g,linen)
    sheer.name='Sheer linen · ripple fold'
    // A faint, soft contact line on the floor under the floating hem.
    room.shade(sign*(outer-drawn*.5),floor,plane,drawn*1.06,.2,.2)
    // The slim track runs from the low side to near the apex, about 40 mm
    // below the lining, with two small fixing blocks up into the lining.
    const from=outer+.035,to=.09
    const A=new T.Vector3(sign*from,trackAt(from),plane),B=new T.Vector3(sign*to,trackAt(to),plane)
    const track=add(new T.BoxGeometry(A.distanceTo(B),.016,.026),frame,...A.clone().lerp(B,.5).toArray())
    track.rotation.z=Math.atan2(B.y-A.y,B.x-A.x)
    track.castShadow=false
    for(const x of [from-.03,outer*.62,outer*.3,to+.03]){
      const y=trackAt(x)+.008
      const lining=heightAt(plane)*(1-x/radius(plane))-.114
      const gap=lining-y+.012
      if(gap>.004&&gap<.12){
        const block=add(new T.BoxGeometry(.022,gap,.02),frame,sign*x,y+gap/2,plane)
        block.castShadow=false
      }
    }
  }
}
