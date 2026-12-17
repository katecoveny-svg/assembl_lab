// A transparent water-light pass. Coordinates belong to the complete photograph.
// Optional quad describes a rectangle on the water plane, clockwise from far left.
// width and depth give its size in metres, glint is the light's horizontal position.
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const TAU = 2 * Math.PI;
const cos = Float32Array.from({length:4096}, (_,i) => Math.cos(i * TAU / 4096));

// Invert the homography from a horizontal patch to its image on the sensor.
function projector([[x,y],[p,q],[r,s],[u,v]], width, depth) {
  const ax = p-r, ay = q-s, bx = u-r, by = v-s;
  const tx = x-p+r-u, ty = y-q+s-v, det = ax*by-ay*bx;
  const g = (tx*by-ty*bx)/det, h = (ax*ty-ay*tx)/det;
  const a = p-x+g*p, b = u-x+h*u, c = q-y+g*q, d = v-y+h*v;
  return (X,Y) => {
    const i = a-X*g, j = b-X*h, k = c-Y*g, l = d-Y*h;
    const div = i*l-j*k;
    return [width*((X-x)*l-(Y-y)*j)/div, depth*((Y-y)*i-(X-x)*k)/div];
  };
}

// Even-odd clipping handles an irregular shoreline and cut-outs around steps.
function edge(points,x,y,sx,sy) {
  let inside = false, min = Infinity;
  for(let i=0,j=points.length-1;i<points.length;j=i++) {
    const [ax,ay] = points[j], [bx,by] = points[i];
    if ((ay>y)!==(by>y) && x<ax+(y-ay)*(bx-ax)/(by-ay)) inside = !inside;
    const dx=(bx-ax)*sx, dy=(by-ay)*sy, X=(x-ax)*sx, Y=(y-ay)*sy;
    const t=clamp((X*dx+Y*dy)/(dx*dx+dy*dy || 1));
    min = Math.min(min,(X-t*dx)**2+(Y-t*dy)**2);
  }
  return inside ? Math.sqrt(min) : 0;
}

export function mountPool(host, points, config={}) {
  const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
  const left=Math.min(...xs), top=Math.min(...ys);
  const w=Math.max(...xs)-left, h=Math.max(...ys)-top;
  if(points.length<3 || !(w>0 && h>0)) return {dispose(){},ripple(){}};
  const quad=config.quad || [[left+w*.18,top],[left+w*.82,top],[left+w,top+h],[left,top+h]];
  const width=config.width || 11, depth=config.depth || 7;
  const project=projector(quad,width,depth);
  const strength=clamp(config.strength ?? 1,0,3), glint=config.glint ?? .4;
  const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d',{alpha:true});
  if(!ctx) return {dispose(){},ripple(){}};
  canvas.setAttribute('aria-hidden','true');
  const clip=points.map(([x,y])=>((x-left)/w*100)+'% '+((y-top)/h*100)+'%').join(',');
  Object.assign(canvas.style,{position:'absolute',left:left*100+'%',top:top*100+'%',
    width:w*100+'%',height:h*100+'%',pointerEvents:'none',background:'transparent',maxWidth:'none',clipPath:'polygon('+clip+')'});
  host.appendChild(canvas);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let visible=false, disposed=false, timer=0, time=0, last=0, touch=null;
  let image, samples, count=0, waves, impacts=[];
  // Wind spectrum: wavelength, direction across the pool, peak slope.
  const spectrum=[[1.32,1.17,.013],[.77,1.9,.020],[.51,.78,.017],[.34,1.43,.023],
    [.21,2.16,.017],[.146,1.03,.019],[.095,1.72,.014],[.066,2.39,.011]];
  function resize() {
    if(disposed || !visible || document.hidden) return;
    const W=host.clientWidth, H=host.clientHeight;
    if(!W || !H) return;
    // The reflected sky resolves into narrow bands. Spend more samples vertically.
    const scale=Math.min(1,Math.sqrt(56000/(W*H*w*h)));
    const ny=Math.ceil(H*h*Math.min(1,scale*1.46));
    const nx=Math.min(Math.ceil(W*w),Math.max(1,Math.floor(56000/ny)));
    if(image && nx===canvas.width && ny===canvas.height) return;
    canvas.width=nx; canvas.height=ny;
    image=ctx.createImageData(nx,ny);
    const total=nx*ny;
    count=0;
    samples=new Float32Array(total*5);
    waves=spectrum.map(([length,angle,slope],i)=>{
      const k=TAU/length;
      return {phase:new Uint16Array(total),amp:new Float32Array(total),
        dx:Math.cos(angle),dz:Math.sin(angle),k,slope,seed:i*2367,
        rate:Math.sqrt((9.81*k+.000074*k*k*k)*Math.tanh(.75*k))*4096/TAU};
    });
    for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){
      const x=left+(i+.5)*w/nx, y=top+(j+.5)*h/ny;
      const border=edge(points,x,y,W,H);
      if(!border) continue;
      const [X,Z]=project(x,y), [u,v]=project(x+w/nx,y), [p,q]=project(x,y+h/ny);
      if(!Number.isFinite(X+Z+u+v+p+q)) continue;
      const a=5*count;
      samples[a]=(j*nx+i)*4;
      samples[a+1]=X; samples[a+2]=Z;
      samples[a+3]=clamp(border/Math.max(2,1.5/scale))*strength;
      samples[a+4]=.015+.09*(X/width-glint);
      for(const wave of waves){
        const {dx,dz,k}=wave;
        const fx=(u-X)*dx+(v-Z)*dz, fy=(p-X)*dx+(q-Z)*dz;
        // Integrate over the pixel footprint, especially towards the far edge.
        wave.amp[count]=wave.slope*Math.exp(-.115*k*k*(fx*fx+fy*fy));
        wave.phase[count]=(X*dx+Z*dz)*k*4096/TAU+wave.seed;
      }
      count++;
    }
    draw();
  }
  function draw(){
    const data=image.data;
    impacts=impacts.filter(hit=>time-hit.t<3.2);
    for(const wave of waves) wave.offset=Math.floor(time*wave.rate);
    for(let n=0;n<count;n++){
      const a=n*5, pixel=samples[a], X=samples[a+1], Z=samples[a+2];
      let dx=0,dz=0,crest=0;
      for(let j=0;j<waves.length;j++){
        const w=waves[j], slope=w.amp[n]*cos[(w.phase[n]-w.offset)&4095];
        dx+=slope*w.dx; dz+=slope*w.dz;
      }
      for(let j=0;j<impacts.length;j++){
        const hit=impacts[j], age=time-hit.t, x=X-hit.x,z=Z-hit.z;
        const radius=Math.sqrt(x*x+z*z+.0001), d=radius-1.12*age;
        if(Math.abs(d)>.48) continue;
        const envelope=Math.exp(-d*d*32-age*1.28);
        const slope=.17*Math.sin(d*26)*envelope/radius;
        crest+=.14*envelope*Math.cos(26*d);
        dx+=x*slope; dz+=z*slope;
      }
      // A narrow specular lobe with broader cool skylight on the back slopes.
      const sx=dx-samples[a+4], sz=dz-.054-.017*Z/depth;
      const gloss=1/(1+1600*sx*sx+2850*sz*sz);
      const light=gloss*gloss*.55+clamp(dz*1.24,-.10,.085)+crest;
      const warm=clamp(gloss*1.7);
      data[pixel]=light>0 ? 165+90*warm : 5;
      data[pixel+1]=light>0 ? 209+36*warm : 34;
      data[pixel+2]=light>0 ? 229-10*warm : 44;
      data[pixel+3]=Math.abs(light)*samples[a+3]*255;
    }
    ctx.putImageData(image,0,0);
  }
  function frame(){
    if(disposed || !visible || document.hidden || reduced.matches || !image) return;
    const now=performance.now();
    time+=Math.min(.09,(now-last)/1000); last=now;
    draw();
    timer=setTimeout(frame,Math.max(6,1000/24-(performance.now()-now)));
  }
  function sync(){
    clearTimeout(timer);
    if(disposed || !visible || document.hidden) return;
    resize();
    if(reduced.matches){impacts=[]; if(image) draw(); return;}
    last=performance.now();
    timer=setTimeout(frame,1000/24);
  }
  function ripple(x,y){
    if(disposed || reduced.matches || document.hidden || !edge(points,x,y,1,1)) return;
    const [X,Z]=project(x,y);
    if(!Number.isFinite(X+Z)) return;
    if(impacts.length===3) impacts.shift();
    impacts.push({x:X,z:Z,t:time});
  }
  function start(e){if(e.isPrimary && e.button===0) touch=[e.pointerId,e.clientX,e.clientY];}
  function end(e){
    const down=touch; touch=null;
    if(!down || down[0]!==e.pointerId || Math.hypot(e.clientX-down[1],e.clientY-down[2])>9) return;
    const rect=host.getBoundingClientRect();
    ripple((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height);
  }
  const ro=new ResizeObserver(sync);
  const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()});
  ro.observe(host); io.observe(canvas);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  host.addEventListener('pointerdown',start,{passive:true});
  host.addEventListener('pointerup',end,{passive:true});
  return {ripple,dispose(){
    disposed=true; clearTimeout(timer);
    ro.disconnect(); io.disconnect();
    document.removeEventListener('visibilitychange',sync);
    reduced.removeEventListener('change',sync);
    host.removeEventListener('pointerdown',start);
    host.removeEventListener('pointerup',end);
    canvas.remove();
    image=samples=waves=touch=null;
  }};
}
