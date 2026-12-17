// The first moving layer is independent of the larger journey. Positions are
// metres in a camera-facing grotto. A nodal camera, beads, pendulous strands
// and their reflected light share a single small WebGL2 draw buffer. The
// geological background is the existing still from the same cave.
const vertex=`#version 300 es
precision highp float;
in vec3 site;
in vec4 silk;
uniform float time,aspect,advance,density;
out float strength,thread,reflected;
void main(){
  vec3 p=site;
  float seed=silk.z,depth=p.z;
  float sway=.032*sin(.64*time+seed*55.)+.016*sin(time*.35+depth*1.7);
  p.x+=sway*silk.y;
  p.y-=silk.y;
  p.z-=2.3*advance+.094*sin(time*.38);
  p.x-=.073*sin(.56*time);
  p.y-=.034*sin(.43*time);
  // Reflected paths split with the small ripples in the inlet.
  reflected=silk.w<0.?1.:0.;
  float facet=1.;
  if(silk.w<0.){
    // Two crossing wave trains break the reflected clusters into short
    // glints. Nearby points share phase through their world coordinates.
    float swell=sin(3.6*p.x+2.1*depth-1.33*time);
    float chop=sin(11.8*p.x-7.2*depth+2.42*time);
    p.y=-p.y-1.94+.044*swell+.019*chop;
    p.x+=.039*swell-.018*chop;
    facet=.36+1.34*smoothstep(-.83,.94,chop-.42*swell);
  }
  float z=max(.18,p.z);
  vec2 q=p.xy/z;
  float roll=.004*sin(.39*time);
  q+=vec2(q.y,-q.x)*roll;
  float pulse=.62+.2*sin(time*(.56+seed*.52)+seed*22.)+.17*sin(time*.43+depth*1.86);
  strength=silk.x*pulse*facet*smoothstep(.2,1.5,p.z);
  thread=abs(silk.w);
  gl_Position=vec4((q+vec2(.035,-.16))*vec2(1.68/aspect,1.68),.1,1.);
  gl_PointSize=density*clamp((1.4+8.5/z)*(.7+.8*seed)*thread,1.,21.);
}`
const fragment=`#version 300 es
precision highp float;
in float strength,thread,reflected;
out vec4 rgba;
void main(){
  vec2 a=thread<.1 ? vec2(0.) : gl_PointCoord*2.-1.;
  a.y*=1.+2.65*reflected;
  float d=dot(a,a);
  float halo=exp(-4.7*d),core=exp(-26.*d);
  float light=thread<.1?.155:(.40*halo+1.04*core);
  vec3 glow=mix(vec3(.11,.75,.87),vec3(.81,.98,1.),core);
  rgba=vec4(glow*strength*light,min(1.,strength*light));
}`
function createProgram(gl){
  const program=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,src);gl.compileShader(shader)
    gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  return program
}
// Check for repeated misses or a long synchronous WebGL setup followed by
// another slow frame. An isolated layout delay on a fast page is harmless.
export function slowOpening(gaps,setupMs=0){
  const missed=gaps.filter(dt=>dt>=42).length
  return gaps.some(dt=>dt>=220) || (setupMs>=50 && missed>0) || gaps.filter(dt=>dt>=55).length>=2 || missed>=5
}
export function opening(canvas,progress){
  const started=performance.now()
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,powerPreference:'low-power',depth:false,stencil:false})
  if(!gl)return null
  // Some cloud and compatibility renderers expose WebGL2 but lack a GPU.
  // The local choice is deliberately discarded. It is never sent or stored.
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const software=info&&/swiftshader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  // The opening house completely covers this canvas. Retain the small
  // capability probe, but allocate the buffers and link on first approach.
  let layer=null
  let id=0,last=-100,t0=performance.now(),frames=0,disposed=false,pausedAt=0
  function size(){
    if(!layer)return
    const scale=Math.min(devicePixelRatio||1,software?1.6:2,Math.sqrt((software?420000:1550000)/Math.max(1,innerWidth*innerHeight)))
    canvas.width=Math.max(1,Math.round(innerWidth*scale));canvas.height=Math.max(1,Math.round(innerHeight*scale))
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.uniform1f(layer.attrs.aspect,innerWidth/Math.max(innerHeight,1))
    gl.uniform1f(layer.attrs.density,Math.max(.81,scale))
  }
  function tick(now){
    id=0
    if(disposed||document.hidden)return
    const p=progress()
    if(p>.15){canvas.hidden=true;return}
    if(!layer){
      try{layer=makeLayer(gl);size()}
      catch(e){console.warn('showcase: cave lights',e);end();return}
    }
    const {attrs,points,lines}=layer
    canvas.hidden=false
    if(!pausedAt)id=requestAnimationFrame(tick)
    if(!pausedAt&&now-last<32)return
    last=now
    canvas.style.opacity=String(Math.max(0,Math.min(1,(.15-p)/.03)))
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(attrs.time,((pausedAt||now)-t0)/1000);gl.uniform1f(attrs.advance,Math.min(1,p/.15))
    gl.drawArrays(gl.POINTS,0,points)
    gl.drawArrays(gl.LINES,points,lines)
    if(frames<2)performance.mark('assembl-cave-draw-'+(++frames))
  }
  const wake=()=>{if(!id&&!disposed&&!document.hidden)id=requestAnimationFrame(tick)}
  const resize=()=>{size();wake()}
  const end=()=>{
    if(disposed)return
    disposed=true;cancelAnimationFrame(id);canvas.hidden=true
    removeEventListener('resize',resize);removeEventListener('scroll',wake)
    document.removeEventListener('visibilitychange',wake)
    if(layer){gl.deleteBuffer(layer.buffer);gl.deleteProgram(layer.program);layer=null}
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
  wake()
  addEventListener('resize',resize);addEventListener('scroll',wake,{passive:true})
  document.addEventListener('visibilitychange',wake)
  function pause(){
    const now=performance.now()
    if(pausedAt){t0+=now-pausedAt;pausedAt=0;wake()}
    else{pausedAt=now;cancelAnimationFrame(id);id=0}
    return !!pausedAt
  }
  return {software,end,pause,setupMs:performance.now()-started}
}

function makeLayer(gl){
  const program=createProgram(gl),points=[],lines=[]
  let seed=200861
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<425;i++){
    const depth=4+Math.pow(rng(),1.25)*32
    const theta=.17+rng()*2.8,dx=(4.35+.84*Math.cos(.92*depth))*Math.cos(theta)
    const dy=(2.52+.43*Math.sin(depth*.68))*Math.sin(theta)
    const slope=(rng()-.5)*.53
    for(let j=0,k=3+rng()*18;j<k;j++){
      const x=dx+.071*j+.105*rng(),y=dy+slope*.09*j+.087*Math.sin(x*3.2)
      const z=depth+.42*rng()+.14*j,a=rng(),b=.31+.69*rng(),length=.12+.55*rng()
      points.push(x,y,z,b,0,a,1.52)
      if(j%2===0)points.push(x,y,z,.50*b,0,a,-2.65)
      if(rng()>.9&&z<14){
        lines.push(x,y,z,b*.65,0,a,.01,x,y,z,b*.07,length,a,.01)
        for(let n=.03;n<length;n+=.037+rng()*.033)points.push(x,y,z,b*.45,n,a,.7)
      }
    }
  }
  const buffer=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points.concat(lines)),gl.STATIC_DRAW)
  for(const [name,size,offset] of [['site',3,0],['silk',4,12]]){
    const loc=gl.getAttribLocation(program,name)
    gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,28,offset)
  }
  const attrs={}
  for(const key of ['time','advance','aspect','density'])attrs[key]=gl.getUniformLocation(program,key)
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
  // Keep only draw counts after upload, not two JS arrays of vertices.
  return {program,buffer,attrs,points:points.length/7,lines:lines.length/7}
}
