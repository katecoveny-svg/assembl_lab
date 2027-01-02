// pour.mjs  What makes the ad worth touching: wet paint that runs over the product from under a finger, the product standing a little out of its own
// picture, and water that answers. It is written into the ad as it stands (ad.mjs), so it may use nothing but what a browser has, and no address.
//
// Three drawings go in beside the photos, all found by the page from the photos themselves (shape.mjs):
//   shape   red: where the colour is different between photos, which is where paint can go. green: the whole product. blue: water, if there is any
//   plate   the picture as it would be without the product, for the few points beside it that show when it moves
// How the paint moves: every point is told when the paint will reach it (a path over the product, quicker downhill, held back here and there), and
// everything seen is worked out from how long ago that was.
export function pour (c) {
  const box = document.getElementById('p'), pics = [...box.querySelectorAll('img')].slice(0, c.n), side = n => box.querySelector('img[data-' + n + ']'), cv = document.createElement('canvas')
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!gl) return null
  const W = 128, H = Math.max(40, Math.round(W * c.tall)), N = W * H
  // ---- the pictures, as the graphics card wants them
  const tex = (unit, src, mips) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mips) gl.generateMipmap(gl.TEXTURE_2D); return t }
  const photo = pics.map(p => tex(0, p, true)); tex(2, side('plate') || pics[0], true); tex(3, side('shape'), true)
  const grid = (unit, kind) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, W, H); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); for (const k of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); return t }
  const when = new Float32Array(N).fill(1e4), high = new Float32Array(N), was = new Float32Array(N); grid(4, gl.R16F); grid(5, gl.R16F)
  let base = 0; const edge = new Float32Array(N), sendWhen = () => { for (let i = 0; i < N; i++) edge[i] = when[i] > 9e3 ? 99 : Math.min(99, when[i] - base + lag[i]); send(4, edge) }
  const send = (unit, a) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RED, gl.FLOAT, a) }
  // Where paint may go and where there is water, on the same coarse grid.
  const s = document.createElement('canvas'); s.width = W; s.height = H; const g = s.getContext('2d', { willReadFrequently: true }); g.drawImage(side('shape'), 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data, can = new Uint8Array(N), wet = new Uint8Array(N), slow = new Float32Array(N), lag = new Float32Array(N); let any = 0, sea = 0
  const rnd = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v) }, soft = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, e = t => t * t * (3 - 2 * t), l = (p, q, t) => p + (q - p) * t; return l(l(rnd(a, b), rnd(a + 1, b), e(u)), l(rnd(a, b + 1), rnd(a + 1, b + 1), e(u)), e(v)) }
  for (let i = 0; i < N; i++) { can[i] = d[i * 4] > 46 ? 1 : 0; wet[i] = d[i * 4 + 2] > 120 ? 1 : 0; any += can[i]; sea += wet[i]; const x = i % W, y = i / W | 0; slow[i] = (.55 + 1.3 * soft(x * .11, y * .02 + 3) ** 1.5 + .5 * soft(x * .3 + 9, y * .07) ** 2) * (can[i] ? 1 : 1.12); lag[i] = c.pace * (6.2 * soft(x * .115 + 31, y * .075) + 2.6 * soft(x * .27 + 5, y * .15 + 8)) }
  // ---- what draws it
  const build = (kind, text) => { const o = gl.createShader(kind); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + text); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o }
  const prog = gl.createProgram(); gl.attachShader(prog, build(gl.VERTEX_SHADER, 'void main(){vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.;gl_Position=vec4(p,0,1);}'))
  gl.attachShader(prog, build(gl.FRAGMENT_SHADER, `
uniform sampler2D A,B,P,S,T,R;uniform vec2 size,tilt,lay;uniform vec4 pane,fit;uniform vec3 dye;uniform vec4 bead;uniform float rest;uniform float now,pop,round_,dpr,still,sun,keep;out vec4 o;
const vec3 cream=vec3(.976,.965,.949);
// where a point of the ad lies in the photo. fit: how large the photo is and where its corner is
vec2 on(vec2 p){return (p-fit.zw)/fit.xy;}
float inside(vec2 q){vec2 a=step(vec2(0),q)*step(q,vec2(1));return a.x*a.y;}
float ago(vec2 q){return now-texture(T,q).r;}
// the same, read smoothly between the points of the grid (a cubic spline in four looks), so the light along the lip doesn't break into dots
float ease(vec2 q){vec2 g=vec2(lay.x,lay.x*lay.y),p=q*g-.5,i=floor(p),f=p-i,a=f*f*f/6.,d=(1.-f)*(1.-f)*(1.-f)/6.,b=2./3.-.5*(1.-f)*(1.-f)*(1.+f),c=2./3.-.5*f*f*(2.-f);vec2 l=d+c,r=a+b,x=(i-.5+c/l)/g,y=(i+1.5+a/r)/g;return now-mix(mix(texture(T,vec2(y.x,y.y)).r,texture(T,vec2(x.x,y.y)).r,l.x),mix(texture(T,vec2(y.x,x.y)).r,texture(T,vec2(x.x,x.y)).r,l.x),l.y);}
float ns(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec4 k=fract(sin(vec4(0,1,57,58)+dot(i,vec2(1,57)))*43758.5453);return mix(mix(k.x,k.y,f.x),mix(k.z,k.w,f.x),f.y);}
vec3 wave(vec2 q){vec2 e=vec2(1,1./lay.y)/lay.x;float a=texture(R,q-vec2(e.x,0)).r,b=texture(R,q+vec2(e.x,0)).r,c=texture(R,q-vec2(0,e.y)).r,d=texture(R,q+vec2(0,e.y)).r;return vec3(a-b,c-d,texture(R,q).r);}
// light off something wet: the sun, and the sky of this very photo
vec3 gloss(vec3 n){vec3 l=normalize(vec3(-.42-tilt.x*.5,-.72-tilt.y*.4,.60)),k=normalize(l+vec3(0,0,1));float f=.035+.75*pow(1.-max(n.z,0.),2.2);return texture(P,vec2(.5+n.x*.42,.30+n.y*.26),4.5).rgb*f*1.5+vec3(1.,.95,.87)*(pow(max(dot(n,k),0.),130.)*1.5+pow(max(dot(n,k),0.),18.)*.12);}
vec3 painted(vec2 q,float body){
 vec2 e=vec2(1,1./lay.y)/lay.x;float s=ago(q),can=smoothstep(.10,.42,texture(S,q).r);vec3 old=mix(texture(A,q).rgb,texture(B,q).rgb,rest*(1.-can));
 if(s<-40.||can<.001)return old;if(body<.5)return mix(old,texture(B,q).rgb,smoothstep(0.,.02,s)*can);s=ease(q);
 // how far behind the edge of the paint this is, in points of the screen, and which way the edge is going
 vec2 g=vec2(ease(q-vec2(e.x,0))-ease(q+vec2(e.x,0)),ease(q-vec2(0,e.y))-ease(q+vec2(0,e.y)))*lay.x*.5;float steep=max(length(g),.12),d=s/steep*fit.x,r=clamp(fit.x*.017,4.,15.),x=d/r;vec2 dir=g/steep;
 // a rounded lip, then a thinner skin that is still moving, then dry
 float fresh=exp(-max(s,0.)*1.25),up=x<1.?(1.-x)/sqrt(max(.05,1.-(1.-x)*(1.-x))):-.34*exp(-(x-1.)*.55);
 vec2 f=vec2(q.x,q.y*lay.y),a=f*vec2(21.,11.)-vec2(0,now*1.1),b=f*vec2(47.,26.)-vec2(0,now*1.9);vec2 rip=vec2(ns(a+vec2(.3,0))-ns(a-vec2(.3,0)),ns(a+vec2(0,.3))-ns(a-vec2(0,.3)))*.85+vec2(ns(b+vec2(.3,0))-ns(b-vec2(.3,0)),ns(b+vec2(0,.3))-ns(b-vec2(0,.3)))*.22;
 vec2 lean=(dir*clamp(up,-.5,2.4)*.62*step(0.,x)*smoothstep(9.,2.,x)+rip*fresh*smoothstep(.4,2.5,x))*can;
 float over=smoothstep(-.3,1.1,d)*can,shade=smoothstep(-r*1.5,0.,d)*(1.-step(0.,d))*can*body*(.7+.3*dir.y);
 vec3 dry=old*(1.-.42*shade*shade),w=texture(B,q-lean*.010).rgb,n=normalize(vec3(lean,1.));
 w+=(dye*(.10+.16*max(-n.y,0.))*fresh+gloss(n)*min(1.,fresh*1.5)*smoothstep(0.,2.,d)-gloss(vec3(0,0,1))*fresh)*body*can;w*=1.-.30*smoothstep(1.,0.,x)*max(0.,dir.y)*body;
 return mix(dry,w,over);
}
void main(){
 if(keep>0.){vec2 k=gl_FragCoord.xy/size;float c=smoothstep(.10,.42,texture(S,k).r);o=vec4(mix(texture(A,k).rgb,texture(B,k).rgb,mix(rest,step(0.,ago(k)),c)),1);return;}
 vec2 p=vec2(gl_FragCoord.x,size.y*dpr-gl_FragCoord.y)/dpr;
 // the product leans out towards whoever is looking; its picture leans away
 vec2 far=tilt*-5.*pop,near=tilt*vec2(9.,6.)*pop;
 vec2 q=on(p-far),f=on(p-near);f=(f-.5)/(1.+.012*pop)+.5;
 float body=0.,cut=0.;if(inside(f)>.5){cut=smoothstep(.12,.88,texture(S,f).g)*step(.001,pop);}
 // the picture itself, in its frame
 vec2 c=abs(p-(pane.xy+pane.zw)*.5)-(pane.zw-pane.xy)*.5+round_;float edge=length(max(c,0.))+min(max(c.x,c.y),0.)-round_,frame=smoothstep(.6,-.6,edge);
 vec3 col=cream;
 float fall=textureLod(S,on(p-near-vec2(5.,13.)),3.6).g*inside(on(p-near-vec2(5.,13.)));
 col*=1.-.42*fall*pop*vec3(.86,.96,1.);col*=1.-.10*exp(-max(edge,0.)*.28)*(1.-frame)*vec3(.9,1.,1.);
 if(frame>0.){
  vec3 w=wave(q);float sea=smoothstep(.4,.8,texture(S,q).b);vec2 r=q+w.xy*sea*vec2(.018,.030);
  vec3 pic=painted(r,0.);
  // beside the product, what is behind it
  float hide=smoothstep(.02,.22,textureLod(S,q,2.).g)*step(.001,pop);pic=mix(pic,texture(P,r).rgb,hide);
  pic+=sea*(pow(max(0.,w.y*1.6+w.x*.7),1.4)*.30-max(0.,-w.y)*.08)*vec3(1.,.86,.74);
  pic*=1.-.30*textureLod(S,on(p-near-vec2(2.,5.)),2.6).g*pop*(1.-sea*.5);
  col=mix(col,pic,frame);
 }
 if(cut>0.){
  vec3 b=painted(f,1.);float can=smoothstep(.2,.6,texture(S,f).r);
  // light that slides over it as it turns
  float band=dot(f-vec2(.5),normalize(vec2(1.,-.55)))-tilt.x*.62-sun;float sheen=exp(-band*band*90.)+.45*exp(-pow(band+.13,2.)*420.);
  b+=sheen*can*(.13+.22*dot(b,vec3(.33)))*vec3(1.,.95,.88)*still;
  col=mix(col,b,cut);
 }else if(pop<.001&&inside(q)>.5)col=mix(col,painted(q,1.),frame);
 // the drop that falls from her. bead: where, how big, how far drawn out
 if(bead.z>0.){vec2 k=p-bead.xy;float y=clamp(-k.y/max(bead.w,.01),0.,1.),r=bead.z*mix(1.,.30,smoothstep(0.,1.,y)),d=length(vec2(k.x,k.y>0.?k.y:min(0.,k.y+bead.w)))-r;if(d<1.){vec3 n=vec3(k.x/r,k.y>0.?k.y/r:k.y/r*.25,0);n.z=sqrt(max(.02,1.-min(.98,dot(n.xy,n.xy))));n=normalize(n);col=mix(col,dye*(.55+.5*max(0.,dot(n,normalize(vec3(-.4,-.7,.6)))))+gloss(n),smoothstep(.6,-.6,d));}}
 o=vec4(col,1.);
}`)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog)); gl.useProgram(prog)
  const at = n => gl.getUniformLocation(prog, n), u = {}; for (const n of ['size', 'tilt', 'lay', 'pane', 'fit', 'dye', 'now', 'pop', 'round_', 'dpr', 'still', 'sun', 'keep', 'bead', 'rest']) u[n] = at(n); ['A', 'B', 'P', 'S', 'T', 'R'].forEach((n, i) => gl.uniform1i(at(n), i))
  // ---- how it is laid out: the product as wide as the ad, its foot over the bottom of the picture
  let w = 0, h = 0, dpr = 1, pane = [0, 0, 1, 1], fit = [1, 1, 0, 0]; const pop = c.pop ? 1 : 0, [x0, y0, x1, y1] = c.bounds, m = c.margin
  function size () {
    w = box.clientWidth; h = box.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, 2); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); gl.viewport(0, 0, cv.width, cv.height)
    const floor = h - c.foot, over = pop ? Math.min(34, (floor - m) * .10) : 0, R = Math.max(m + 40, floor - over)
    if (pop) {
      // as wide as the ad if it is long and low, most of the picture's height if it is tall, and always with photo right up to the frame
      const out = over - 3, cx = (x0 + x1) / 2, cover = Math.max((w / 2 - m) / Math.min(cx, 1 - cx), (R + out - m) / (y1 * c.tall)), W_ = Math.max(cover, Math.min((w - 14) / (x1 - x0), .80 * (R - m) / ((y1 - y0) * c.tall))), H_ = W_ * c.tall; pane = [m, m, w - m, R]; fit = [W_, H_, w / 2 - cx * W_, R + out - y1 * H_]
    } else { const k = Math.max((w - 2 * m) / 1, (R - m) / c.tall); pane = [m, m, w - m, R]; fit = [k, k * c.tall, w / 2 - k / 2, m + (R - m) / 2 - k * c.tall / 2] }
  }
  // ---- pouring
  const now = () => (performance.now() - t0) / 1000
  let a = 0, b = 0, t0 = performance.now(), clock = 0, full = 0, tx = 0, ty = 0, gx = 0, gy = 0, idle = 1, busy = 1, raf = 0, stir = false, last = t0
  const kw = Math.min(900, pics[0].naturalWidth), kh = Math.round(kw * c.tall), kept = [0, 1].map(() => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(kw, kh))), gl.RGBA8, kw, kh); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t }), fb = gl.createFramebuffer(); let turn = 0
  function keep () { const t = kept[turn ^= 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, kw, kh); gl.uniform1f(u.keep, 1); gl.uniform2f(u.size, kw, kh); gl.uniform1f(u.now, now() - base); gl.uniform1f(u.rest, settled()); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.uniform1f(u.keep, 0); gl.viewport(0, 0, cv.width, cv.height); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t) }
  /* whatever else is a little different between two photos, the light on a wall say, changes over gently behind the paint */
  const settled = () => { const k = b === a ? 0 : Math.max(0, Math.min(1, (now() - base) / 1.6)); return k * k * (3 - 2 * k) }
  const cell = (x, y) => { const X = Math.round((x - fit[2]) / fit[0] * W - .5), Y = Math.round((y - fit[3]) / fit[1] * H - .5); return [Math.max(0, Math.min(W - 1, X)), Math.max(0, Math.min(H - 1, Y))] }
  /* the nearest place paint can go */
  const landed = (X, Y) => { let best = -1, far = 1e9; for (let i = 0; i < N; i++) if (can[i]) { const e = (i % W - X) ** 2 + ((i / W | 0) - Y) ** 2; if (e < far) { far = e; best = i } } return best }
  const heap = []; const push = (k, i) => { let n = heap.push([k, i]) - 1; while (n) { const p = n - 1 >> 1; if (heap[p][0] <= heap[n][0]) break; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p } }, pull = () => { const r = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let n = 0; for (;;) { let k = n * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[n][0] <= heap[k][0]) break; [heap[n], heap[k]] = [heap[k], heap[n]]; n = k } } return r }
  // How the edge travels: each point works out its time from the two neighbours it is reached from, so the front stays round (a fast marching method).
  // Downhill is quicker than sideways, and uphill slower. box: no further than the product reaches.
  const EAST = .92, UP = 1.45, DOWN = .62; let bx0 = W, by0 = H, bx1 = 0, by1 = 0; for (let i = 0; i < N; i++) if (can[i] || d[i * 4] > 8 || (any && d[i * 4 + 1] > 30)) { const x = i % W, y = i / W | 0; bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y) } bx0 = Math.max(0, bx0 - 2); by0 = Math.max(0, by0 - 2); bx1 = Math.min(W - 1, bx1 + 2); by1 = Math.min(H - 1, by1 + 2)
  /* from: when it starts. soon: a finger still moving only brings so much, and it slows as it spreads. wait: paint already lying there goes on from now */
  function spread (from, soon = 0, wait = -1) {
    const t = (x, y) => x < bx0 || y < by0 || x > bx1 || y > by1 ? 1e4 : Math.max(when[y * W + x], wait)
    while (heap.length) {
      const [k, j] = pull(); if (k > Math.max(when[j], wait) + 1e-6) continue; const jx = j % W, jy = j / W | 0
      for (let n = 0; n < 4; n++) {
        const x = jx + (n === 0) - (n === 1), y = jy + (n === 2) - (n === 3); if (x < bx0 || y < by0 || x > bx1 || y > by1) continue; const i = y * W + x; if (when[i] <= k) continue
        const late = soon ? 1 + 9 * Math.max(0, (k - from) / soon - .55) ** 2 : 1, c0 = slow[i] * c.pace * late, p = Math.min(t(x - 1, y), t(x + 1, y)), above = t(x, y - 1), below = t(x, y + 1), q = Math.min(above + c0 * DOWN, below + c0 * UP), g = above + c0 * DOWN <= below + c0 * UP ? c0 * DOWN : c0 * UP, v = q - g, a = 1 / (c0 * EAST) ** 2, b = 1 / (g * g)
        let when_ = Math.min(p + c0 * EAST, q); if (p < 9e3 && v < 9e3) { const B = a * p + b * v, D = B * B - (a + b) * (a * p * p + b * v * v - 1); if (D >= 0) { const z = (B + Math.sqrt(D)) / (a + b); if (z >= Math.max(p, v)) when_ = Math.min(when_, z) } }
        if (when_ < when[i] - 1e-6) { when[i] = when_; push(when_, i) }
      }
    }
    full = 0; for (let j = 0; j < N; j++) if (can[j] && when[j] < 9e3) full = Math.max(full, when[j] + lag[j]); sendWhen()
  }
  const start = (i, t) => { if (i >= 0 && t < when[i]) { when[i] = t; push(t, i) } }
  function begin (i) { if (b !== a) { if (now() < full + .2) keep(); else finish() } b = i; a = -1; base = now(); when.fill(1e4); sendWhen(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, photo[b]); gl.uniform3fv(u.dye, c.dyes[b]); wake() }
  function finish () { a = b; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, photo[a]); when.fill(1e4); full = 0; sendWhen() }
  // ---- the drop that falls off her and dyes the button
  let bead = null, was_ = null
  function dripTo () {
    bead = null; const e = c.target && c.target(); if (!e) return; const X = cell(e[0], 0)[0]; let best = -1, far = 1e9; for (let x = bx0; x <= bx1; x++) for (let y = by1; y >= by0; y--) { const i = y * W + x; if (can[i] && !wet[i]) { if (Math.abs(x - X) < far) { far = Math.abs(x - X); best = i } break } } if (best < 0) return
    const x = e[0], y = Math.min(pop ? h : pane[3], (Math.floor(best / W) + 1) / H * fit[1] + fit[3]); bead = { x, y, to: e[1], t: Math.max(when[best], base) + .12, i: b, r: Math.max(3.2, Math.min(8, w * .014)) }
  }
  function falling (t) {
    if (!bead) return gl.uniform4f(u.bead, 0, 0, 0, 0); const s = t - bead.t; if (s < 0) return gl.uniform4f(u.bead, 0, 0, 0, 0)
    // it gathers, hangs, lets go
    const hang = .42, g = Math.min(1, s / hang), swell = g * g * (3 - 2 * g), f = Math.max(0, s - hang), y = bead.y + bead.r * (swell * 1.5 - .5) + f * f * 1100
    if (y > bead.to) { const k = bead.i; bead = null; c.land && c.land(k); return gl.uniform4f(u.bead, 0, 0, 0, 0) }
    gl.uniform4f(u.bead, bead.x, y, bead.r * (.1 + .9 * swell), f ? Math.min(bead.r * 2.6, bead.r * 1.3 + f * 26) : bead.r * 1.5 * swell)
  }
  /* water: how high each point stands, and how high it stood */
  const drop = (X, Y, k, r = 2) => { if (!sea) return; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const p = X + x, q = Y + y; if (p < 1 || q < 1 || p > W - 2 || q > H - 2) continue; const n = q * W + p; if (wet[n]) { high[n] -= k * Math.exp(-(x * x + y * y) / (r * .9)); stir = true } } }
  function ripple () { let most = 0; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!wet[i]) { was[i] = 0; continue } const v = (high[i - 1] + high[i + 1] + high[i - W] + high[i + W]) * .5 - was[i]; was[i] = v * .972; most = Math.max(most, Math.abs(was[i])) } for (let i = 0; i < N; i++) { const t = high[i]; high[i] = was[i]; was[i] = t } stir = most > .002 }
  let drips = []
  function dripping () { drips = []; if (!sea) return; for (let x = 2; x < W - 2; x += 1) for (let y = H - 2; y > 1; y--) { const i = y * W + x; if (can[i] && !wet[i] && wet[i + W]) { if (rnd(x, y + b) > .78 && when[i] < 9e3) drips.push([when[i] + .05 + rnd(y, x) * .5, x, y + 2]); break } } }
  // ---- each picture
  function draw (t) {
    raf = 0; const dt = Math.min(.05, (t - last) / 1000); last = t; clock = (t - t0) / 1000
    // It breathes by itself until it has been on show for half a minute, then only when somebody is there.
    const sway = c.calm ? 0 : Math.max(0, Math.min(1, (29 - clock) / 3)) * idle, wx = gx + Math.sin(clock * .9) * .55 * sway, wy = gy + Math.sin(clock * .63 + 1) * .4 * sway; tx += (wx - tx) * Math.min(1, dt * 5); ty += (wy - ty) * Math.min(1, dt * 5)
    for (const e of drips) if (e[0] && clock > e[0]) { drop(e[1], e[2], .32, 1); e[0] = 0 }
    if (stir) { ripple(); send(5, high) }
    if (b !== a && full && clock > full + 2.2 && !c.held) finish()
    gl.uniform2f(u.size, w, h); gl.uniform2f(u.tilt, tx, ty); gl.uniform2f(u.lay, W, c.tall); gl.uniform4fv(u.pane, pane); gl.uniform4fv(u.fit, fit); gl.uniform1f(u.now, clock - base); gl.uniform1f(u.pop, pop); gl.uniform1f(u.round_, c.round); gl.uniform1f(u.dpr, dpr); gl.uniform1f(u.rest, settled()); gl.uniform1f(u.still, c.calm ? 0 : 1); gl.uniform1f(u.sun, c.calm ? 9 : Math.sin(clock * .5) * .30 * sway)
    falling(clock); gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (!c.calm && (bead || clock < 30 || stir || b !== a || Math.abs(wx - tx) + Math.abs(wy - ty) > .002 || c.held)) wake()
  }
  function wake () { if (!raf) { raf = requestAnimationFrame(draw) } }
  for (let i = 0; i < 2; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, photo[0]) } gl.uniform3fv(u.dye, c.dyes[0]); sendWhen(); send(5, high)
  addEventListener('resize', () => { size(); wake() }); cv.addEventListener('webglcontextlost', () => { document.body.classList.remove('gl'); cv.remove() }); box.append(cv); document.body.classList.add('gl'); size(); wake()
  return {
    get at () { return b }, get busy () { return b !== a }, layout: () => ({ pane, fit, w, h }),
    /* all of it at once, from one place */
    to (i, x, y) { if (i === b) return; begin(i); if (c.calm) { finish(); c.land && c.land(i); return wake() } start(landed(...cell(x, y)), now() + .02); spread(now()); dripping(); dripTo(); wake() },
    /* a finger that pours as it goes */
    touch (x, y) { const [X, Y] = cell(x, y), i = Y * W + X; if (can[i] || !wet[i]) { if (c.held) { const t = now(), [px, py] = was_ || [X, Y], n = Math.max(1, Math.ceil(Math.hypot(X - px, Y - py) / 2)); for (let k = 1; k <= n; k++) start(landed(Math.round(px + (X - px) * k / n), Math.round(py + (Y - py) * k / n)), t); was_ = [X, Y]; spread(t, .17) } } else drop(X, Y, 1.1, 2); wake() },
    water (x, y) { const [X, Y] = cell(x, y), i = Y * W + X; return !can[i] && !!wet[i] },
    hold (i) { begin(i); c.held = 1; was_ = null }, let_go () { if (!c.held) return; c.held = 0; const t = now(); for (let j = 0; j < N; j++) if (when[j] <= t) push(t, j); else when[j] = 1e4; spread(t, 0, t); dripping(); dripTo(); wake() },
    lean (x, y) { gx = Math.max(-1, Math.min(1, x)); gy = Math.max(-1, Math.min(1, y)); idle = 0; wake() }, rest () { gx = gy = 0; idle = 1; wake() }
  }
}
