// Reflections on a horizontal plane, camera height 1.1 m. Registration and
// shoreline are in native plate pixels. The alpine artwork stays in the DOM.
const vertex = `
attribute vec2 a;
varying vec2 uv;
void main(){uv=vec2(.5 + a.x*.5, .5 - a.y*.5); gl_Position=vec4(a,0.,1.);}`;
const fragment = `
precision highp float;
varying vec2 uv;
uniform vec2 span;
uniform float centerX;
uniform sampler2D shore;
uniform float clock;
uniform vec3 hits[5];

vec2 onWater(vec2 px){
  return vec2(px.x-836.,930.)*(1.1/(px.y-269.));
}

// Gradient of a dispersing wave packet from a point impulse.
vec2 swell(vec2 d,float t,float power) {
  float radius=length(d);
  float offset=radius-.52*t;
  float width=.035+.031*t;
  float envelope=1.-smoothstep(0.,width*2.,abs(offset));
  float strength=power*envelope*smoothstep(0.,.12,t)*(1.-smoothstep(.16,1.95,t));
  return d/max(radius,.012)*(strength*sin(116.*offset));
}
void main(){
  vec2 px=vec2(centerX,470.5)+(uv-.5)*span;
  float coverage=texture2D(shore,px/vec2(1672.,941.)).a;
  if(coverage<.01) discard;
  vec2 p=onWater(px);
  float t=clock;
  // Superpose small gravity and capillary waves with different phase velocities.
  vec2 slope=vec2(.013,-.041)*cos(dot(p,vec2(5.4,-17.))-13.2*t);
  slope+=vec2(-.022,-.022)*cos(dot(p,vec2(-16.,-16.))-14.9*t);
  slope+=vec2(.002,.032)*cos(dot(p,vec2(2.,34.))-18.3*t);
  slope+=vec2(-.019,.016)*cos(dot(p,vec2(-42.,35.))-23.2*t);
  slope+=vec2(.005,.018)*cos(dot(p,vec2(19.,72.))-27.7*t);
  slope+=vec2(.009,-.011)*cos(dot(p,vec2(89.,-111.))-37.5*t);
  vec2 spill=p-onWater(vec2(497.,597.));
  slope+=swell(spill,mod(t,1.83),.092);
  slope+=swell(spill+vec2(.45,.09),mod(t+.5,1.33),.086);
  slope+=swell(spill-vec2(.18,.07),mod(t+1.2,1.74),.075);
  float spark=0.;
  vec2 current=slope;
  for(int i=0;i<5;i++){
    float age=t-hits[i].z;
    if(age<1.95){
      vec2 ring=swell(p+.034*current-hits[i].xy,age,.24);
      slope+=ring;
      spark+=max(0.,dot(ring,vec2(.48,.86)))+.12*length(ring);
    }
  }
  vec3 incident=normalize(vec3(p.x,-1.1,p.y));
  vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
  vec3 reflected=reflect(incident,normal);
  float grazing=1.-max(0.,-dot(incident,normal));
  float fresnel=.0204+.9796*pow(grazing,5.);
  // Shadowed canopy at the left, open sky from the right bank.
  float sky=smoothstep(-.18,.53,reflected.x+.24*reflected.y);
  float light=smoothstep(-.1,.13,slope.y+.17*slope.x);
  vec3 radiance=mix(vec3(.036,.13,.093),vec3(.73,.86,.95),sky);
  float amount=(.043+.66*fresnel)*(.33+.67*light);
  float glint=max(0.,dot(reflected,normalize(vec3(.294,.278,1.))));
  float sun=pow(glint,1060.)*.45+pow(glint,165.)*.075;
  float drop=smoothstep(.026,.21,spark)*(.23+1.25*current.y);
  float foam=(1.-smoothstep(.09,.82,length(spill)))*smoothstep(.042,.114,slope.y)*.34;
  float gleam=clamp(sun+foam+drop,0.,.92);
  amount+=.05*(1.-light);
  vec3 colour=mix(vec3(.01,.058,.052),radiance,light);
  vec3 rgb=colour*amount+vec3(1.,.953,.805)*gleam;
  float alpha=amount+gleam;
  gl_FragColor=vec4(rgb/max(alpha,1.)*coverage,min(1.,alpha)*coverage);
}`;

function shoreline(){
  const m=document.createElement('canvas');
  m.width=836; m.height=471;
  const c=m.getContext('2d',{willReadFrequently:true});
  c.scale(.5,.5);
  c.fillStyle='white';
  c.shadowColor='white'; c.shadowBlur=4;
  c.fill(new Path2D(`M249 672 Q388 609 493 599 L609 587 783 577
    Q900 570 987 559 L1170 548 L1220 534 L1399 532 1453 547
    Q1354 557 1336 601 Q1366 575 1470 582 L1486 609
    Q1414 623 1376 677 L1470 627 1494 647 1447 695 1417 751
    L1451 713 1441 744 1389 795 1337 850 1295 916 1262 945
    L657 945 580 899 492 881 539 859 609 878 542 837 448 792
    L510 802 387 751 293 739 328 680Z`));
  return m;
}

// Shared bee mesh, model units are mm. +X is forward, +Y is up. Each wing
// rotates about the thorax. Orthographic projection at this scale.
const beeVS=`
attribute vec3 p,n;
attribute vec4 coat;
attribute float side;
uniform vec3 pose;
uniform vec4 flight;
uniform vec2 field;
varying vec4 tint;
mat2 rotate(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
  vec3 pos=p,normal=n;
  if(side!=0.){
    pos.xy-=vec2(2.,1.7);
    pos.yz=rotate(-side*flight.w)*pos.yz;
    pos.xy+=vec2(2.,1.7);
  }
  mat2 pitch=rotate(flight.y),roll=rotate(flight.z),yaw=rotate(flight.x);
  pos.yz=roll*pos.yz;pos.xy=pitch*pos.xy;pos.xz=yaw*pos.xz;
  normal.yz=roll*normal.yz;normal.xy=pitch*normal.xy;normal.xz=yaw*normal.xz;
  vec3 sun=normalize(vec3(.37,.78,-.2));
  float diffuse=max(0.,dot(normal,sun));
  float rim=pow(1.-max(0.,normal.z),2.)*smoothstep(-.35,.75,normal.y);
  vec3 hair=vec3(1.,.83,.46)*rim*.58;
  vec3 lit=coat.rgb*(.55+.74*diffuse)+hair;
  float a=coat.a;
  if(side!=0.){
    lit=coat.rgb;
    a*=.43+.57*abs(sin(flight.w));
  }
  tint=vec4(lit*a,a);
  gl_Position=vec4(2.*(vec2(pose.x,-pose.y)+pos.xy*pose.z)/field,-pos.z*.045,1.);
}`;
const beeFS=`
precision mediump float;
varying vec4 tint;
void main(){gl_FragColor=tint;}`;

function pollinators(gl){
  const program=link(gl,beeVS,beeFS);
  if(!program)return null;
  const mesh=[], {sin,cos,PI}=Math;
  // A lathed profile with separate tergites and narrow bands of pale hair.
  const dark=[.115,.071,.039,1],honey=[.77,.405,.115,1],gold=[.99,.72,.32,1];
  function body(x,y,z,rx,ry,rz,base,abdomen=false){
    const count=abdomen?18:8;
    const point=(i,j,paint)=>{
      const a=i/count*PI,b=j*.2*PI;
      const k=abdomen?.86+.19*cos(a):1;
      const u=cos(a),v=sin(a)*cos(b),w=sin(a)*sin(b);
      return [x+rx*u,y+ry*v*k,z+rz*w*k,u,v,w,...paint,0];
    };
    for(let i=0;i<count;i++){
      const paint=abdomen?[dark,dark,honey,honey,honey,dark,dark,gold,honey,dark,dark,gold,honey,dark,dark,honey,dark,dark][i]:base;
      for(let j=0;j<10;j++){
        const a=point(i,j,paint),b=point(i+1,j,paint),c=point(i+1,j+1,paint),d=point(i,j+1,paint);
        mesh.push(...a,...b,...c,...a,...c,...d);
      }
    }
  }
  body(-3.85,-.58,0,5.35,2.96,2.92,dark,true);
  body(2,.2,0,3.15,2.85,2.73,honey);
  body(5.93,-.09,0,2.12,2.1,2.19,dark);
  function ribbon(a,b,w){
    const v=(p,s)=>[p[0]+s*w,p[1],p[2],0,0,1,...dark,0];
    mesh.push(...v(a,-1),...v(b,-1),...v(b,1),...v(a,-1),...v(b,1),...v(a,1));
  }
  for(const k of [-1,1]){
    body(6.53,.36,k*1.57,1.1,1.39,.77,[.025,.022,.023,1]);
    ribbon([7,.5,k],[8.3,2,k*1.54],.23);
    ribbon([8.3,2,k*1.54],[9.87,2.56,k*1.7],.2);
    for(let j=0;j<3;j++){
      const foot=[j*4-5.1,-5+Math.abs(j-1)*.6,k*2.42],knee=[j*2.9-2,-3.2,k*2.45];
      ribbon([j*1.7,-1,k],knee,.36); ribbon(knee,foot,.3);
    }
  }
  const solid=mesh.length/11;
  for(const k of [-1,1]){
    const v=(x,z,alpha)=>[2+x,1.7,z*k,0,1,0,1,.99,.88,alpha,k];
    const edge=[[0,.5],[-.4,6.3],[-2.1,10],[-3.7,10.5],[-5.4,9],[-5.7,7],[-4.6,4]];
    for(let j=0;j<edge.length;j++){
      mesh.push(...v(-3,6,.12),...v(...edge[j],.55),...v(...edge[(j+1)%edge.length],.55));
    }
    mesh.push(...v(-1,1,.35),...v(-3,9.8,.5),...v(-3.4,9.8,.3));
  }
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.STATIC_DRAW);
  const attrs=['p','n','coat','side'].map(key=>gl.getAttribLocation(program,key));
  const [pose,flight,field]=['pose','flight','field'].map(key=>gl.getUniformLocation(program,key));
  const paths=[
    [[819,335],[717,258],[625,303],[747,359],[853,301]],
    [[982,373],[917,410],[861,351],[1006,375],[1105,428],[1018,432]]
  ];
  function fly(id,time,center){
    const path=paths[id],s=time/(id?3.88:3.3)+(id?.48:.31);
    const i=Math.floor(s)%path.length,a=path[i],b=path[(i+1)%path.length];
    const v=Math.min(1,(s%1)*1.38),u=v*v*(3-2*v);
    const arc=sin(PI*u),phase=time*4.13+id*34;
    const x=a[0]+(b[0]-a[0])*u+1.36*sin(phase*1.79);
    const y=a[1]+(b[1]-a[1])*u-arc*(id?46:58)+1.8*sin(phase)+.78*cos(phase*2.9);
    const facing=Math.cos(PI*Math.min(1,(s%1)*6));
    const dir=Math.sign(b[0]-a[0]);
    const prev=Math.sign(a[0]-path[(i+path.length-1)%path.length][0]);
    const heading=dir===prev?(dir<0?PI:0):PI*(1+dir*facing)/2;
    gl.uniform3f(pose,x-center,y-470.5,(id?1.09:1.26)+arc*.22);
    gl.uniform4f(flight,heading+.22*sin(phase*.53),-.35+.44*arc+.06*cos(phase),.22*cos(phase*.75),.65+.43*sin(time*(id?74:89)+sin(phase)*2));
    gl.drawArrays(gl.TRIANGLES,0,solid);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES,solid,mesh.length/11-solid);
    gl.depthMask(true);
  }
  return {
    draw(t,x,y,center){
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      for(let j=0;j<4;j++){
        gl.enableVertexAttribArray(attrs[j]);
        gl.vertexAttribPointer(attrs[j],[3,3,4,1][j],gl.FLOAT,false,44,[0,12,24,40][j]);
      }
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2f(field,x,y);
      fly(0,t,center); fly(1,t,center);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      for(const attr of attrs)gl.disableVertexAttribArray(attr);
    },
    dispose(){gl.deleteBuffer(buffer);gl.deleteProgram(program);}
  };
}

function link(gl,vertex,fragment){
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src); gl.compileShader(shader);
    gl.attachShader(program,shader); gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    console.warn('Garden animation unavailable',gl.getProgramInfoLog(program));
    gl.deleteProgram(program); return null;
  }
  return program;
}

export function spring(canvas,photo){
  const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:true,stencil:false,powerPreference:'low-power'});
  const program=gl&&link(gl,vertex,fragment);
  if(!program)return {active:false,setRunning(){},dispose(){}};
  const bees=pollinators(gl);
  gl.useProgram(program);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(program,'a');

  const mask=shoreline(), tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,mask);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const loc=name=>gl.getUniformLocation(program,name);
  const cx=loc('centerX'),span=loc('span'),clock=loc('clock'),hits=loc('hits[0]');
  const impulses=new Float32Array(15).fill(-99);
  let pixelBudget=1050000, sampleStart=0, samples=0;
  let slot=0, running=false, dead=false, raf=0, last=0, time=0, sx=0, sy=0,center=836;
  function align(){
    const fraction=parseFloat(getComputedStyle(photo).objectPosition)/100;
    center=(1672-sx)*fraction+sx/2;
    gl.useProgram(program);gl.uniform1f(cx,center);
    if(!running)gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h) return;
    const device=Math.min(window.devicePixelRatio||1,1.65,Math.sqrt(pixelBudget/(w*h)));
    canvas.width=Math.round(w*device); canvas.height=Math.round(h*device);
    const scale=Math.max(w/1672,h/941);
    sx=w/scale; sy=h/scale; align();
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.useProgram(program); gl.uniform2f(span,sx,sy);
  }
  function frame(now){
    raf=requestAnimationFrame(frame);
    if(last && now-last<1000/60-2.5) return;
    // Only the transparent effects pass can shrink. Keep the underlying
    // photographic detail and all HTML at native resolution.
    if(!sampleStart){sampleStart=now;samples=0}
    if(now-sampleStart>1700){
      const fps=1000*samples/(now-sampleStart);
      if(fps<56 && pixelBudget>156000){
        pixelBudget=Math.max(156000,pixelBudget*.52);resize();
      }
      sampleStart=now;samples=0;
    }
    samples++;
    time+=last ? Math.min(.065,(now-last)/1000) : 0;
    last=now;
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0,0,canvas.width,Math.ceil(canvas.height*.5));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0); gl.enableVertexAttribArray(a);
    gl.uniform1f(clock,time); gl.uniform3fv(hits,impulses);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.disable(gl.SCISSOR_TEST); gl.disableVertexAttribArray(a);
    bees?.draw(time,sx,sy,center);
  }
  function refresh(){
    cancelAnimationFrame(raf); last=0; sampleStart=0;
    if(!dead&&running&&!document.hidden) raf=requestAnimationFrame(frame);
  }
  function touch(e){
    if(!running||e.button!==0||e.target.closest?.('button,a,input,select,textarea,[role="button"]')) return;
    const b=canvas.getBoundingClientRect();
    if(!b.width||!b.height) return;
    const x=center+((e.clientX-b.left)/b.width-.5)*sx,y=470.5+((e.clientY-b.top)/b.height-.5)*sy;
    if(y<475||!mask.getContext('2d',{willReadFrequently:true}).getImageData(x/2,y/2,1,1).data[3]) return;
    const depth=1.1/(y-269);
    impulses.set([(x-836)*depth,930*depth,time],slot);
    slot=(slot+3)%15;
  }
  const observer=new ResizeObserver(resize); observer.observe(canvas);
  resize();
  window.addEventListener('pointerdown',touch,{passive:true});
  document.addEventListener('visibilitychange',refresh);
  return {
    active:true,align,
    setRunning(on){running=!!on; refresh();},
    dispose(){
      dead=true; refresh(); observer.disconnect();
      window.removeEventListener('pointerdown',touch);
      document.removeEventListener('visibilitychange',refresh);
      bees?.dispose();
      gl.deleteBuffer(buffer); gl.deleteTexture(tex); gl.deleteProgram(program);
      gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT);
    }
  };
}
