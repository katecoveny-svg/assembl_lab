import{$ as e,$n as t,B as n,Cr as r,Ct as i,D as a,Et as o,G as s,H as c,Kn as l,Mt as u,P as d,Pt as f,Sr as p,Tt as m,Z as h,_ as g,c as _,d as v,er as y,h as b,jt as x,l as S,ot as C,qt as w,sr as ee,tn as T,wr as E,z as D}from"./three.core-CNMQb0cp.js";import{t as O}from"./BufferGeometryUtils-rHtXEACi.js";var k=.47,A=.8;function j(e){let t=e.length,n=e.map(e=>e[0]),r=e.map(e=>e[1]),i=[];for(let e=0;e<t-1;e++)i.push((r[e+1]-r[e])/(n[e+1]-n[e]));let a=[i[0]];for(let e=1;e<t-1;e++)a.push(i[e-1]*i[e]<=0?0:(i[e-1]+i[e])/2);a.push(i[t-2]);for(let e=0;e<t-1;e++){if(i[e]===0){a[e]=a[e+1]=0;continue}let t=a[e]/i[e],n=a[e+1]/i[e],r=t*t+n*n;if(r>9){let o=3/Math.sqrt(r);a[e]=o*t*i[e],a[e+1]=o*n*i[e]}}return e=>{if(e<=n[0])return r[0]+a[0]*(e-n[0]);if(e>=n[t-1])return r[t-1]+a[t-1]*(e-n[t-1]);let i=0;for(;e>n[i+1];)i++;let o=n[i+1]-n[i],s=(e-n[i])/o,c=s*s,l=c*s;return(2*l-3*c+1)*r[i]+(l-2*c+s)*o*a[i]+(-2*l+3*c)*r[i+1]+(l-c)*o*a[i+1]}}var M=-.004,N=j([[0,M],[.003,.0065],[.008,.0145],[.016,.0235],[.03,.0335],[.05,.0425],[.075,.0505],[.1,.0575],[.14,.0675],[.2,.0795],[.28,.0925],[.36,.1015],[.42,.1035],[.48,.0995],[.56,.0875],[.64,.068],[.7,.0525],[.75,.043],[.785,.0385],[.8,.037]]),P=j([[0,M],[.003,-.0115],[.008,-.0175],[.016,-.0245],[.03,-.0335],[.05,-.0435],[.075,-.0525],[.1,-.0605],[.14,-.0715],[.2,-.0855],[.28,-.0995],[.36,-.1085],[.42,-.1105],[.5,-.106],[.58,-.091],[.65,-.071],[.7,-.056],[.75,-.0445],[.785,-.038],[.8,-.0365]]),te=j([[0,0],[.003,.0062],[.008,.0105],[.016,.0148],[.03,.0198],[.05,.0245],[.08,.0292],[.11,.0328],[.16,.038],[.23,.0425],[.31,.0455],[.39,.0455],[.47,.0425],[.55,.0365],[.63,.028],[.7,.0195],[.74,.0138],[.765,.0095],[.78,.0064],[.79,.0039],[.796,.0018],[.8,0]]),ne=j([[0,.5],[.1,.5],[.25,.44],[.5,.42],[.8,.46]]),F=j([[0,.8],[.15,.85],[.4,.95],[.8,.95]]),I=j([[0,.75],[.15,.62],[.4,.6],[.8,.75]]),L={corner:.03,joint:[.064,-.029],throat:.062},R=j([[0,M],[.008,-.0062],[.018,-.0088],[.03,-.0112]]),z={d:.084,y:.0095,r:.0335},B=[[.126,.044],[.128,.026],[.124,.006],[.115,-.016],[.102,-.034],[.088,-.045],[.075,-.05]],V=[[.139,.047],[.163,.032],[.177,.01],[.181,-.015],[.175,-.04],[.158,-.058],[.12,-.063]];function H(e){return{top:N(e),bot:P(e),hw:Math.max(0,te(e)),t0:ne(e),pt:F(e),pb:I(e)}}function re(e,t){let n=H(e),r=t<n.t0?.5*t/n.t0:.5+.5*(t-n.t0)/(1-n.t0),a=t<n.t0?n.pb:n.pt;return n.hw*Math.max(0,Math.sin(Math.PI*i.clamp(r,0,1)))**+a}function ie(e,t){if(e<=0||e>=A)return 0;let n=H(e),r=(t-n.bot)/Math.max(1e-6,n.top-n.bot);return r<=0||r>=1?0:re(e,r)}var U=e=>k-e;function W(e,t,n){let r=Math.min(1,Math.max(0,(e-t)/(n-t)));return r*r*(3-2*r)}function ae(e){let t=H(e),n=Math.max(1e-6,t.top-t.bot),r=L.corner,[a,o]=L.joint,s;if(e<=r)s=R(e);else if(e<=a)s=i.lerp(R(r),o,(e-r)/(a-r));else{let t=(o-P(a))/(N(a)-P(a)),n=W(e,a,a+.1);return i.lerp(t,.42,n)}return i.clamp((s-t.bot)/n,.05,.95)}function oe(e,t,n){let r=L.corner,a=L.joint[0];if(e<r){let a=n||t>0?W(e,r,r-.012):0;return t>.25?1:i.lerp(a,1,t/.25)}return W(t,0,.3)*(1-W(e,a-.004,a+.03))*(e<a?1:.6+.4*(1-t))}function se(e,t,n){let r=!1;for(let i=0,a=e.length-1;i<e.length;a=i++){let[o,s]=e[i],[c,l]=e[a];s>n!=l>n&&t<(c-o)*(n-s)/(l-s)+o&&(r=!r)}return r}var ce=[...B,...[...V].reverse()],le=(()=>{let e=(e,t)=>[e[0]+(t[0]-e[0])*.12,e[1]+(t[1]-e[1])*.12],t=[.15,-.01];return ce.map(n=>e(n,t))})(),G={d0:-.012,d1:.812,y0:-.126,y1:.126},ue=(e,t)=>[(e-G.d0)/(G.d1-G.d0),(t-G.y0)/(G.y1-G.y0)],de=.788,K={d0:-.02,d1:1,y0:-.21,y1:.23},fe=(e,t)=>[(e-K.d0)/(K.d1-K.d0),(t-K.y0)/(K.y1-K.y0)];function pe(e,t,n,r){let i=[];for(let e=1;e<=n;e++)i.push(.1*(e/n)**2);for(let e=.1+r;e<.799999;e+=r)i.push(e);i.push(A);for(let e of[L.corner,L.joint[0]])i.some(t=>Math.abs(t-e)<1e-4)||i.push(e);i.sort((e,t)=>e-t);let a=[],o=[],s=[],c=[],l=[],u=(e,t,n,r,i)=>(a.push(e,t,n),o.push(...ue(Math.min(r,de),t)),s.push(i),c.push(+!!se(le,r,t)),a.length/3-1),d=e+t,f=[],p=u(k,M,0,0,0),m=u(k,M,0,0,1),h=[];for(let n of i){let r=H(n),i=ae(n),a=n<L.corner-1e-6,o=[[],[]],s=[[],[]];for(let c=0;c<2;c++){let l=c===0?1:-1;for(let f=0;f<=d;f++){if(c===1&&(f===0||f===d)){f===0?o[1][0]=o[0][0]:s[1][f-e]=s[0][f-e];continue}let p;p=f<=e?i+(1-i)*Math.sin(Math.PI/2*(1-f/e)):i*(1-Math.sin(Math.PI/2*((f-e)/t)));let m=r.bot+p*(r.top-r.bot),g=l*re(n,p),_=Math.abs(f-e),v=1-W(n,L.corner,L.corner+.02);_<=1&&(g*=1-v*(_===0?.08:.025));let y=U(n);f<e?o[c][f]=u(y,m,g,n,0):f>e?s[c][f-e]=u(y,m,g,n,oe(n,(f-e)/t,!0)):(o[c][f]=u(y,m,g,n,0),s[c][0]=a?u(y,m,g,n,oe(n,0,!0)):o[c][f],c===0&&n<=L.throat+1e-6&&h.push({d:n,y:m,z:Math.abs(g)}))}}f.push({up:o,lo:s})}let g=(e,t,n,r)=>l.push(e,t,n,e,n,r),_=f[0];for(let n=0;n<2;n++){let r=n===0;for(let t=0;t<e;t++){let e=_.up[n][t],i=_.up[n][t+1];r?l.push(p,e,i):l.push(p,i,e)}for(let e=0;e<t;e++){let t=_.lo[n][e],i=_.lo[n][e+1];r?l.push(m,t,i):l.push(m,i,t)}}for(let e=0;e<f.length-1;e++){let t=f[e],n=f[e+1];for(let e=0;e<2;e++){let r=e===0,i=(e,t)=>{for(let n=0;n<e.length-1;n++)r?g(e[n],t[n],t[n+1],e[n+1]):g(e[n],e[n+1],t[n+1],t[n])};i(t.up[e],n.up[e]),i(t.lo[e],n.lo[e])}}let v=f[f.length-1],y=[...v.up[0],...v.lo[0].slice(1),...[...v.lo[1]].reverse().slice(1),...[...v.up[1]].reverse().slice(1,-1)],b=u(U(A),(N(A)+P(A))/2,0,A,0);for(let e=0;e<y.length;e++)l.push(b,y[(e+1)%y.length],y[e]);let x=new S;x.setAttribute(`position`,new D(a,3)),x.setAttribute(`uv`,new D(o,2)),x.setAttribute(`aJaw`,new D(s,1)),x.setAttribute(`aGill`,new D(c,1)),x.setAttribute(`aPart`,new D(Array(a.length/3).fill(0),1)),x.setIndex(l),x.computeVertexNormals();{let e=x.getAttribute(`normal`),t=x.getAttribute(`position`);for(let n=0;n<e.count;n++){let r=W(k-t.getX(n),.72,A);if(r<=0)continue;let i=e.getX(n)*(1-r),a=e.getY(n)*(1-.6*r),o=e.getZ(n),s=Math.hypot(i,a,o)||1;e.setXYZ(n,i/s,a/s,o/s)}}return{body:x,mouth:me(h),gill:he()}}function me(e){let t=[],n=[],r=[],i=[],a=e.filter(e=>e.d<=L.corner+1e-6).slice(-1)[0],o=[{d:0,y:M,z:0},...e.filter(e=>e.d<=L.corner+1e-6)];for(let e=1;e<=5;e++){let t=e/5,n=L.corner+(L.throat-L.corner)*t;o.push({d:n,y:a.y+.003*t,z:a.z*Math.sqrt(1-t)*.85})}for(let e of o){let r=H(Math.max(e.d,1e-4)),a=e.d>L.corner+1e-6?(e.d-L.corner)/(L.throat-L.corner):0,o=W(e.d,0,.012),s=Math.min(.55*(r.top-e.y),.011)*o*(1-a*.6),c=Math.min(.55*(e.y-r.bot),.011)*o*(1-a*.6),l=[];for(let r=0;r<2;r++){let i=r===0;for(let r=0;r<=10;r++){let a=Math.PI*r/10,o=i?Math.cos(a):-Math.cos(a),u=e.z*o*(r===0||r===10?1:.94),d=i?e.y+s*Math.sin(a):e.y-c*Math.sin(a);t.push(U(e.d),d,u),n.push(i?0:oe(Math.max(e.d,1e-4),.6*Math.sin(a),!0)),l.push(t.length/3-1)}}i.push(l)}for(let e=0;e<i.length-1;e++){let t=i[e],n=i[e+1];for(let e=0;e<21;e++)e!==10&&r.push(t[e],n[e],n[e+1],t[e],n[e+1],t[e+1])}let s=i[i.length-1],c=o[o.length-1];t.push(U(c.d)-.003,c.y,0),n.push(0);let l=t.length/3-1;for(let e=0;e<21;e++)e!==10&&r.push(s[e],l,s[e+1]);let u=new S;return u.setAttribute(`position`,new D(t,3)),u.setAttribute(`aJaw`,new D(n,1)),u.setAttribute(`aPart`,new D(Array(t.length/3).fill(3),1)),u.setIndex(r),u.computeVertexNormals(),u}function he(){let e=(e,t)=>{let n=t*(e.length-1),r=Math.min(e.length-2,Math.floor(n)),i=n-r,a=e[Math.max(0,r-1)],o=e[r],s=e[r+1],c=e[Math.min(e.length-1,r+2)],l=(e,t,n,r)=>.5*(2*t+(-e+n)*i+(2*e-5*t+4*n-r)*i*i+(-e+3*t-3*n+r)*i*i*i);return[l(a[0],o[0],s[0],c[0]),l(a[1],o[1],s[1],c[1])]},t=[],n=[],r=[],a=[];for(let o=0;o<2;o++){let s=o===0?1:-1,c=t.length/3;for(let a=0;a<=16;a++){let o=a/16,c=e(B,o),l=e(V,o),u=Math.hypot(l[0]-c[0],l[1]-c[1]);for(let e=0;e<=10;e++){let a=e===10,o=a?1:e/9,d=c[0]+(l[0]-c[0])*o,f=c[1]+(l[1]-c[1])*o,p=H(d);f=i.clamp(f,p.bot+.006,p.top-.004);let m=ie(d,f),h=a?2e-4:5e-4+.0014*o**.7;t.push(U(d),f,s*(m+h)),n.push(...ue(d,f)),r.push(u*o)}}for(let e=0;e<16;e++)for(let t=0;t<10;t++){let n=c+e*11+t,r=n+1,i=n+11+1,o=n+11;s>0?a.push(n,r,i,n,i,o):a.push(n,i,r,n,o,i)}}let o=new S;return o.setAttribute(`position`,new D(t,3)),o.setAttribute(`uv`,new D(n,2)),o.setAttribute(`aFw`,new D(r,1)),o.setAttribute(`aPart`,new D(Array(t.length/3).fill(7),1)),o.setAttribute(`aGill`,new D(Array(t.length/3).fill(0),1)),o.setIndex(a),o.computeVertexNormals(),o}var q=(e=0,t=0,n=0)=>new r(e,t,n),ge=.22,_e=class{o;geo=new S;n;seg;P;normal;bulge=null;rest=null;pos;info;constructor(e){this.o=e,this.n=e.rays.length,this.seg=e.seg,this.P=e.rays.map(()=>Array.from({length:e.seg+1},()=>q())),this.normal=Array.from({length:this.n},()=>q(0,0,1));let n=2*this.n-1,r=e.seg+1;this.pos=new Float32Array(n*r*3),this.info=new Float32Array(n*r*4);let i=new Float32Array(n*r*4),a=[];for(let t=0;t<n;t++)for(let n=0;n<=e.seg;n++){let a=t*r+n;i[a*4]=t/2,i[a*4+1]=n/e.seg,i[a*4+2]=e.noRays?-1:e.branched[0],i[a*4+3]=e.branched[1]}for(let t=0;t<n-1;t++)for(let n=0;n<e.seg;n++){let e=t*r+n,i=(t+1)*r+n;a.push(e,i,i+1,e,i+1,e+1)}this.geo.setAttribute(`position`,new _(this.pos,3).setUsage(d)),this.geo.setAttribute(`aFin`,new _(i,4)),this.geo.setAttribute(`aFinGap`,new _(this.info,4).setUsage(d)),this.geo.setAttribute(`aPart`,new D(Array(n*r).fill(1),1)),this.geo.setIndex(a),this.geo.computeVertexNormals(),this.geo.boundingSphere=new t(q(0,0,0),1)}commit(e=!1){let{n:t,seg:n}=this,r=n+1;if(e||!this.rest){this.rest=[];for(let e=0;e<t-1;e++)this.rest.push(this.P[e].map((t,n)=>t.distanceTo(this.P[e+1][n])))}let i=q(),a=q(),o=(e,t,n,i,a)=>{let o=e*r+t;this.pos[o*3]=n.x,this.pos[o*3+1]=n.y,this.pos[o*3+2]=n.z,this.info[o*4]=i,this.info[o*4+1]=a};for(let e=0;e<t;e++){for(let r=0;r<=n;r++){let n=e>0?this.P[e][r].distanceTo(this.P[e-1][r]):1/0,i=e<t-1?this.P[e][r].distanceTo(this.P[e+1][r]):1/0;o(2*e,r,this.P[e][r],Math.min(n,i),0)}if(e===t-1)break;for(let t=0;t<=n;t++){let r=t/n,s=this.P[e][t],c=this.P[e+1][t],l=s.distanceTo(c);if(i.copy(s).add(c).multiplyScalar(.5),t===n){let t=this.P[e][n-1],r=this.P[e+1][n-1],a=q().copy(t).add(r).multiplyScalar(.5);i.lerp(a,Math.min(1,this.o.notch*n))}let u=this.rest[e][t],d=Math.sqrt(Math.max(0,u*u-l*l))*.5,f=e%2==0?1:-1;if(a.copy(this.normal[e]).add(this.normal[e+1]).normalize(),i.addScaledVector(a,f*d*ge*Math.min(1,r*4)),this.bulge){let n=.35*l;i.addScaledVector(a,Math.max(-n,Math.min(n,this.bulge[e][t])))}o(2*e+1,t,i,l,u>1e-6?d/(u*.5):0)}}this.geo.getAttribute(`position`).needsUpdate=!0,this.geo.getAttribute(`aFinGap`).needsUpdate=!0,this.gridNormals()}gridNormals(){let e=this.geo.getAttribute(`normal`),t=e.array,n=this.pos,r=2*this.n-1,i=this.seg+1;for(let e=0;e<r;e++){let a=Math.max(0,e-1)*i,o=Math.min(r-1,e+1)*i;for(let r=0;r<i;r++){let s=Math.max(0,r-1),c=Math.min(i-1,r+1),l=(e*i+r)*3,u=(o+r)*3,d=(a+r)*3,f=(e*i+c)*3,p=(e*i+s)*3,m=n[u]-n[d],h=n[u+1]-n[d+1],g=n[u+2]-n[d+2],_=n[f]-n[p],v=n[f+1]-n[p+1],y=n[f+2]-n[p+2],b=h*y-g*v,x=g*_-m*y,S=m*v-h*_,C=Math.hypot(b,x,S)||1;b/=C,x/=C,S/=C,t[l]=b,t[l+1]=x,t[l+2]=S}}e.needsUpdate=!0}},J=i.degToRad,Y=i.lerp,X=i.clamp;function ve(e,t,n,r,i,a,o,s){let c=i.length,l=i.map((e,t)=>n+(r-n)*t/(c-1));return{fin:new _e({name:e,rays:i.map((e,n)=>{let r=t>0?N(l[n]):P(l[n]);return{base:q(U(l[n]),r-t*.0025,0),len:e}}),seg:s,branched:o,notch:.06}),dir:t,open:a.map(J),d:l}}function Z(e,t,n,r,i){let{fin:a,dir:o}=e,s=a.n,c=a.seg,l=o>0?N:P,u=W(t,.45,1);for(let d=0;d<s;d++){let f=a.o.rays[d],p=f.base,m=(t,n)=>{let r=e.d[d]+f.len*t*.985,i=.0012+.0026*(1-d/(s-1))*Math.min(1,t*3),a=r<A?l(r):l(A)+(r-A)*(o>0?-.05:.05);n.set(U(r),a+o*i,0)},h=q();m(1,h);let g=Math.atan2(o*(h.y-p.y),p.x-h.x),_=X(t*1.15-.15*(d/(s-1)),0,1),v=Y(e.open[d],g,_),y=Math.cos(v),b=Math.sin(v),x=q();for(let e=0;e<=c;e++){let t=e/c,l=.12*t*t,h=Math.cos(v-l),g=Math.sin(v-l),S=f.len*t;if(x.set(p.x-S*(e===0?y:h),p.y+o*S*(e===0?b:g),0),u>0){let e=q();m(t,e),x.lerp(e,u*W(_,.5,1))}let C=(x.y-p.y)*o,w=i*t**1.5*(.4+.6*(d/(s-1)))*Math.sin(r*7-d*.45-t*2.2),ee=C*Math.sin(n)+w*(1-.8*u);x.y=p.y+o*C*Math.cos(n),x.z=ee,a.P[d][e].copy(x)}a.normal[d].set(0,-Math.sin(n)*o,Math.cos(n))}}function ye(e=14){let t=[],n=[],r=[],i=[],a=(N(A)+P(A))/2;[.758,.768,.777].forEach((e,a)=>{t.push({base:q(U(e),N(e)-.0015,0),len:.03+a*.012}),n.push(J(9+a*4)),r.push(N(e)-.0015),i.push(!0)});for(let e=0;e<19;e++){let o=1-2*e/18,s=.082+.123*Math.abs(o)**1.55,c=a+o*.029;t.push({base:q(U(.786),c,0),len:s}),n.push(J(31)*o+J(2)),r.push(c),i.push(!1)}return[.777,.768,.758].forEach((e,a)=>{t.push({base:q(U(e),P(e)+.0015,0),len:.054-a*.012}),n.push(-J(17-a*4)),r.push(P(e)+.0015),i.push(!0)}),{fin:new _e({name:`caudal`,rays:t,seg:e,branched:[4,20],notch:.04}),ang:n,baseY:r,procurrent:i}}function be(e,t,n,r){let{fin:i}=e,a=i.n,o=i.seg,s=(N(A)+P(A))/2;for(let c=0;c<a;c++){let l=i.o.rays[c],u=e.procurrent[c],d=X(t*1.1-.1*Math.abs(c-(a-1)/2)/((a-1)/2),0,1),f=u?e.ang[c]*(1-.45*d):e.ang[c]*(1-.88*d),p=u?e.baseY[c]:s+(e.baseY[c]-s)*(1-.35*d),m=l.base.x;for(let t=0;t<=o;t++){let a=t/o,u=l.len*a,h=.06*((e.baseY[c]-s)/.03)*a*a*(1-.7*d),g=m-u*Math.cos(f+h),_=p+u*Math.sin(f+h),v=r*a*a*Math.sin(n*6-a*2.4-c*.12);i.P[c][t].set(g,_,v)}i.normal[c].set(0,0,1)}}function xe(e,t,n){let r=H(e),i=r.bot+t*(r.top-r.bot),a=n*re(e,t),o=.001,s=q(U(e),i,a),c=q(U(e+o),H(e+o).bot+t*(H(e+o).top-H(e+o).bot),n*re(e+o,t)),l=Math.min(1,t+o*4),u=q(U(e),r.bot+l*(r.top-r.bot),n*re(e,l)),d=c.sub(s),f=u.sub(s),p=q().crossVectors(d,f).normalize();return p.z*n<0&&p.negate(),{p:s,n:p}}function Se(e,t,n,r,i,a,o,s,c,l,u){let d=i.length,f=xe(n[0],n[1],t),p=xe(r[0],r[1],t),m=i.map((e,i)=>{let a=i/(d-1),o=xe(Y(n[0],r[0],a),Y(n[1],r[1],a),t);return{base:o.p.addScaledVector(o.n,-.0012),len:e}}),h=f.n.clone().add(p.n).normalize(),g=p.p.clone().sub(f.p).normalize(),_=q(-1,0,0),v=_.addScaledVector(h,-_.dot(h)).normalize(),y=g.clone().addScaledVector(v,-g.dot(v)).normalize(),b=new _e({name:e,rays:m,seg:u,branched:[1,d-1],notch:.05}),x=q().crossVectors(g,v).dot(h)>=0?1:-1;return{fin:b,side:t,axis:g,u:v,v:y,nrm:h,psiC:a.map(J),psiO:o.map(J),betaC:J(s),betaO:J(c),lag:l,sgn:x}}function Ce(e,t,n){let r=ie(k-e.x,e.y);r<=0||e.z*t<r+n&&(e.z=t*(r+n))}function we(e,t,n,r,i,a){let{fin:o}=e,s=o.n,c=o.seg,l=new w,u=q(),d=q(),f=q();for(let p=0;p<s;p++){let m=o.o.rays[p],h=X((t-e.lag*(p/(s-1)))/(1-e.lag),0,1),g=h*h*(3-2*h),_=Y(e.psiC[p],e.psiO[p],g),v=Math.max(0,Y(e.betaC,e.betaO,t)+n*(.6+.4*g)*(1-.3*p/(s-1)));l.setFromAxisAngle(e.axis,e.sgn*v),u.copy(e.u).multiplyScalar(Math.cos(_)).addScaledVector(e.v,Math.sin(_)).applyQuaternion(l),f.crossVectors(u,e.axis).normalize(),f.dot(e.nrm)<0&&f.negate(),o.normal[p].copy(f);for(let t=0;t<=c;t++){let n=t/c,l=m.len*n;d.copy(m.base).addScaledVector(u,l).addScaledVector(f,-.05*m.len*n*n*(.3+.7*g));let h=i*n*n*Math.sin(r*8+a-n*2-p*.35);d.addScaledVector(f,h),Ce(d,e.side,.0012+8e-4*(1-p/(s-1))),o.P[p][t].copy(d)}}}function Te(){let e=[];for(let t=0;t<7;t++){let n=t/6,r=Y(.655,.703,n),i=.0195*Math.sin(Math.PI*n**.75)**.7+.001;e.push({base:q(U(r),N(r)-.0015,0),len:i})}return new _e({name:`adipose`,rays:e,seg:5,branched:[99,-1],noRays:!0,notch:0})}function Ee(e,t,n){for(let r=0;r<e.n;r++){let i=e.o.rays[r];for(let a=0;a<=e.seg;a++){let o=a/e.seg,s=.35*o,c=i.len*o;e.P[r][a].set(i.base.x-c*Math.sin(s)-.01*o*o*(r/(e.n-1)),i.base.y+c*Math.cos(s),n*.6*o*o*Math.sin(t*6-r*.5))}e.normal[r].set(0,0,1)}}function De(e,n=40,r=28){let a=new y(1,n,r),o=a.getAttribute(`position`),s=ie(z.d,z.y),c=q(U(z.d),z.y,e*(s-.26*z.r)),l=new Float32Array(o.count*3),u=new Float32Array(o.count*3),f=new Float32Array(o.count*4);for(let t=0;t<o.count;t++){let n=o.getX(t),r=o.getY(t),a=o.getZ(t),s=n*z.r,d=a*z.r,p=r*z.r*.46;u[t*3]=s,u[t*3+1]=d,u[t*3+2]=p*e,f[t*4]=Math.acos(i.clamp(r,-1,1))/Math.PI,f[t*4+1]=Math.atan2(a,n),f[t*4+2]=.5-n*.5,f[t*4+3]=.5+a*.5,l[t*3]=c.x+s,l[t*3+1]=c.y+d,l[t*3+2]=c.z+p*e}let p=new S;p.setAttribute(`position`,new _(l,3).setUsage(d)),p.setAttribute(`aEye`,new _(f,4)),p.setAttribute(`aPart`,new D(Array(o.count).fill(6),1));let m=a.getIndex(),h=Array.from(m.array);if(e>0)for(let e=0;e<h.length;e+=3)[h[e+1],h[e+2]]=[h[e+2],h[e+1]];return p.setIndex(h),p.computeVertexNormals(),p.boundingSphere=new t(q(0,0,0),1),a.dispose(),{geo:p,local:u,localN:Float32Array.from(p.getAttribute(`normal`).array),center:c,side:e}}var Oe=j([[.006,.004],[.02,.017],[.045,.033],[.068,.0435],[.084,.0475],[.1,.0465],[.12,.0415],[.145,.035],[.2,.0275],[.3,.0225],[.45,.0195],[.6,.0175],[.7,.0155],[.77,.013]]),ke=j([[.006,.0015],[.03,.0045],[.07,.005],[.1,.0055],[.15,.0085],[.25,.0115],[.45,.0125],[.6,.0115],[.7,.0085],[.76,.0045],[.785,.0012]]);function Ae(e,t){let n=document.createElement(`canvas`);n.width=e,n.height=t;let r=document.createElement(`canvas`);r.width=e,r.height=t;let i=document.createElement(`canvas`);i.width=e,i.height=t;let a=n.getContext(`2d`),o=r.getContext(`2d`),s=i.getContext(`2d`),c=a.createImageData(e,t),l=o.createImageData(e,t),u=s.createImageData(e,t),d=12345,f=()=>(d=d*16807%2147483647)/2147483647,p=(e,t)=>{let n=Math.sin(e*127.1+t*311.7)*43758.5453;return n-Math.floor(n)},m=[];for(let e=0;e<2600;e++)m.push([f(),f(),f()]);let h=.0205,g=.0145;for(let n=0;n<t;n++){let r=G.y1-(n+.5)/t*(G.y1-G.y0);for(let t=0;t<e;t++){let i=G.d0+(t+.5)/e*(G.d1-G.d0),a=X(i,0,A),o=N(a),s=P(a),d=o-s,f=X((r-s)/Math.max(d,1e-4),0,1),m=Oe(a),_=ke(a),v=(r-m)/Math.max(_,1e-4),y=Math.floor((r-m)/g+100),b=(i+y%2*h*.5)/h,x=b-Math.floor(b),S=(r-m)/g+100-y,C=Math.hypot((1-x)*1.1,(S-.5)*1.25),w=W(Math.abs(C-.62),.12,0)*(i>.13?1:.25),ee=.9+.1*W(C,.75,.2),T,E,D,O=W(f,.6,1);T=Y(.6,.38,O),E=Y(.55,.35,O),D=Y(.36,.22,O),T*=1-.28*w,E*=1-.26*w,D*=1-.22*w;let k=W(v,-1,-1.6),j=W(i,.095,.17),M=k*j,te=.86*ee+.08*p(t*.37,n*.53);T=Y(T,te,M),E=Y(E,.06+.04*w,M),D=Y(D,.07+.03*w,M);let ne=W(i,.14,.2)*(1-W(i,.42,.5)),F=W(f,.17,.05)*ne;T=Y(T,.86,F),E=Y(E,.82,F),D=Y(D,.8,F);let I=k*(1-j),L=W(i,.06,.14)*W(f,.55,.2);T=Y(T,Y(.74,.86,L),I),E=Y(E,Y(.72,.45,L),I),D=Y(D,Y(.68,.45,L),I);let R=1-W(i,0,.035);T=Y(T,.66,R*.7),E=Y(E,.64,R*.7),D=Y(D,.6,R*.7);let z=W(Math.abs(v),1.15,.75)*W(i,0,.006);T=Y(T,.04,z),E=Y(E,.32,z),D=Y(D,.55,z);let B=W(Math.abs(v-1.25),.35,0)*W(i,.15,.25)*.35;T*=1-B,E*=1-B,D*=1-B;let V=(n*e+t)*4;c.data[V]=X(T,0,1)*255,c.data[V+1]=X(E,0,1)*255,c.data[V+2]=X(D,0,1)*255,c.data[V+3]=255,l.data[V]=z*255,l.data[V+1]=Math.max(F,I*.6)*255,l.data[V+2]=M*255,l.data[V+3]=255;let H=.5+.5*(ee-.9)*8-.25*w;u.data[V]=u.data[V+1]=u.data[V+2]=X(H,0,1)*255,u.data[V+3]=255}}for(let[n,r,i]of m){let a=Math.floor(n*e),o=Math.floor(r*t),s=G.y1-o/t*(G.y1-G.y0),l=X(G.d0+a/e*(G.d1-G.d0),0,A),u=(s-P(l))/(N(l)-P(l));if(u<.45||u>1)continue;let d=(o*e+a)*4,f=.35+.4*i;for(let t of[0,4,e*4])d+t+2>=c.data.length||(c.data[d+t]*=1-f,c.data[d+t+1]*=1-f,c.data[d+t+2]*=1-f*.8)}return a.putImageData(c,0,0),o.putImageData(l,0,0),s.putImageData(u,0,0),{col:n,msk:r,bmp:i}}var je=`
varying vec3 vObjN;
#ifdef T_INST
// 群れをまとめて描くとき（TetraBatch）：1 匹ずつの値は、uniform ではなく 1 匹ごとの属性で受け取る
uniform float uTime, uLam;
attribute vec4 iSwim, iNeck, iA;
#define uSwim iSwim
#define uNeck iNeck
#define uPower iSwim.w
#define uMouth iA.x
#define uGill iA.y
#define uFloor iA.z
#define uHead iA.w
#else
uniform float uTime, uMouth, uGill, uFloor, uHead, uPower, uLam;
uniform vec4 uSwim, uNeck;
#endif
#ifdef T_FINRED
attribute float aRed;
varying float vRed;
#endif
#ifdef T_FINLIB
// ひれの形の作り置き（finLibrary）：position = (点の番号, ひれの種類, 骨の付け根の高さ)。1 匹ごとの値 iF0〜iF2 で、近い形を混ぜる
uniform sampler2D tFinLib;
uniform vec4 uFinLibK[5];
attribute vec4 iF0, iF1, iF2;
void finLibAt(int vid, int pose, out vec4 a, out vec4 b) {
  a = texelFetch(tFinLib, ivec2(pose * 2, vid), 0);
  b = texelFetch(tFinLib, ivec2(pose * 2 + 1, vid), 0);
}
void finLib(out vec3 P, out vec3 N, out vec2 G) {
  int vid = int(position.x + 0.5);
  int kind = int(position.y + 0.5);
  float by = position.z;
  float pa = 0.0, pb = 0.0, tilt = 0.0, dir = 1.0;
  if (kind == 0) { pa = iF0.x; tilt = iF0.y; }
  else if (kind == 1) { pa = iF0.z; tilt = iF0.w; dir = -1.0; }
  else if (kind == 2) { pa = iF1.x; pb = iF1.y; }
  else if (kind == 3) { pa = iF1.z; pb = iF1.w; }
  else { pa = iF2.x; }
  vec4 K = uFinLibK[kind];
  int ka = int(K.x);
  int kb = int(K.y);
  float fa = clamp(pa, 0.0, 1.0) * (K.x - 1.0);
  float fb = clamp(pb, 0.0, 1.0) * max(K.y - 1.0, 0.0);
  int a0 = min(int(floor(fa)), ka - 1);
  int a1 = min(a0 + 1, ka - 1);
  int b0 = min(int(floor(fb)), kb - 1);
  int b1 = min(b0 + 1, kb - 1);
  float wa = fa - float(a0);
  float wb = fb - float(b0);
  vec4 x00, y00, x10, y10, x01, y01, x11, y11;
  finLibAt(vid, b0 * ka + a0, x00, y00);
  finLibAt(vid, b0 * ka + a1, x10, y10);
  finLibAt(vid, b1 * ka + a0, x01, y01);
  finLibAt(vid, b1 * ka + a1, x11, y11);
  vec4 X = mix(mix(x00, x10, wa), mix(x01, x11, wa), wb);
  vec4 Y = mix(mix(y00, y10, wa), mix(y01, y11, wa), wb);
  P = X.xyz;
  N = normalize(Y.xyz);
  G = vec2(X.w, Y.w);
  // 背びれ・しりびれの横への傾き：骨の付け根のまわりに回す（poseMedian の tilt と同じ）
  if (kind <= 1) {
    float c = cos(tilt), s = sin(tilt);
    float h = (P.y - by) * dir;
    float z = P.z;
    P.y = by + dir * (h * c - z * s);
    P.z = h * s + z * c;
    float nh = N.y * dir;
    float nz = N.z;
    N.y = dir * (nh * c - nz * s);
    N.z = nh * s + nz * c;
  }
}
#endif
uniform vec3 uEnv;
uniform vec2 uJaw;
attribute float aPart;
#ifdef T_JAW
attribute float aJaw;
#endif
#ifdef T_GILL
attribute float aFw;
#endif
#ifdef T_BODY
attribute float aGill;
varying float vGill;
#endif
#ifdef T_FIN
attribute vec4 aFin;
#ifndef T_FINLIB
// （作り置きのひれは、膜の幅をテクスチャから取る。属性の数の上限 16 に収めるため、この属性は持たない）
attribute vec4 aFinGap;
#endif
varying vec4 vFin;
varying vec4 vFinGap;
#endif
#ifdef T_EYE
attribute vec4 aEye;
varying vec4 vEye;
#endif
varying vec3 vModel;
float fishH(float s, float cyc, float amp) {
  float tip = uEnv.x + uEnv.y + uEnv.z;
  float A0 = uEnv.x * uHead + uEnv.y * s + uEnv.z * s * s;
  float A1 = tip * (0.25 + 0.75 * pow(max(s, 0.0), 1.6));
  float A = mix(A0, A1, clamp(uPower, 0.0, 1.0));
  return amp * A / tip * sin(6.2831853 * (s / uLam - cyc));
}
float lieH(float s, float cyc, float amp) {
  float h = fishH(s, cyc, amp);
  if (uFloor == 0.0) return h;
  float k = sign(uFloor), e = 0.004;
  float up = 0.5 * (h * k + sqrt(h * h + e * e)) - 0.5 * e;
  return mix(h, k * up, abs(uFloor));
}
float neckInt(float s, float a, float b) {
  if (s <= a) return 0.0;
  float w = b - a;
  if (s >= b) return 0.5 * w + (s - b);
  float u = (s - a) / w;
  return w * (u * u * u - 0.5 * u * u * u * u);
}
`,Me=`
#ifdef T_FINLIB
vec3 fishP;
vec3 objectNormal;
vec2 finLibGap;
finLib(fishP, objectNormal, finLibGap);
#else
vec3 fishP = position;
vec3 objectNormal = normal;
#endif
vModel = fishP;
vObjN = objectNormal;
#ifdef T_BODY
vGill = aGill;
#endif
#ifdef T_FIN
vFin = aFin;
#ifdef T_FINLIB
vFinGap = vec4(finLibGap, 0.0, 0.0);
#else
vFinGap = aFinGap;
#endif
#endif
#ifdef T_FINRED
vRed = aRed;
#endif
#ifdef T_EYE
vEye = aEye;
#endif
#ifdef T_JAW
// 下あご：関節のまわりに下へ回す（上あごは動かさない）
if (aJaw > 0.0) {
  float ja = -uMouth * aJaw;
  vec2 hp = fishP.xy - uJaw;
  float jc = cos(ja), js = sin(ja);
  fishP.xy = uJaw + vec2(hp.x * jc - hp.y * js, hp.x * js + hp.y * jc);
  objectNormal.xy = vec2(objectNormal.x * jc - objectNormal.y * js, objectNormal.x * js + objectNormal.y * jc);
}
#endif
#ifdef T_GILL
// えらぶた：前の縁を軸に、後ろの縁ほど外へ開く
{
  float sd = sign(fishP.z);
  float fw = aFw;
  fishP.z += sd * fw * sin(uGill);
  fishP.x += fw * (1.0 - cos(uGill)) * 0.5;
  float ga = sd * uGill * clamp(fw / 0.02, 0.0, 1.0);
  float gc = cos(ga), gs = sin(ga);
  objectNormal = vec3(objectNormal.x * gc + objectNormal.z * gs, objectNormal.y, -objectNormal.x * gs + objectNormal.z * gc);
}
#endif
float cyc = uSwim.x, amp = uSwim.y, bend = uSwim.z;
float fs = ${k.toFixed(3)} - fishP.x;
if (uNeck.x != 0.0) {
  float psi = -uNeck.x * smoothstep(uNeck.y, uNeck.z, fs);
  float S = neckInt(fs, uNeck.y, uNeck.z);
  float nc = cos(psi), ns = sin(psi);
  fishP.x += 0.5 * uNeck.x * uNeck.x * S + fishP.z * ns;
  fishP.z = -uNeck.x * S + fishP.z * nc;
  objectNormal = vec3(objectNormal.x * nc + objectNormal.z * ns, objectNormal.y, -objectNormal.x * ns + objectNormal.z * nc);
}
float fd = (lieH(fs + 0.002, cyc, amp) - lieH(fs - 0.002, cyc, amp)) / 0.004 * (-1.0);
float bx = fs - 0.35;
fishP.z += lieH(fs, cyc, amp) + 0.5 * bend * bx * bx;
fd += bend * bx * (-1.0);
float sx = 0.35;
fishP.z += 0.5 * uNeck.w * (bx * bx - sx * sx);
fd -= uNeck.w * bx;
objectNormal = normalize(vec3(objectNormal.x - fd * objectNormal.z, objectNormal.y, objectNormal.z));
`;function Ne(){return{uTime:{value:0},uMouth:{value:0},uGill:{value:0},uFloor:{value:0},uHead:{value:1},uPower:{value:0},uLam:{value:.95},uSwim:{value:new E},uNeck:{value:new E},uEnv:{value:new r(.02,-.08,.16)},uJaw:{value:new p(U(L.joint[0]),L.joint[1])}}}function Pe(e,t,n,r,i){e.onBeforeCompile=e=>{Object.assign(e.uniforms,t,r);let a=n.map(e=>`#define ${e}\n`).join(``);e.vertexShader=a+je+e.vertexShader.replace(`#include <beginnormal_vertex>`,Me).replace(`#include <begin_vertex>`,`vec3 transformed = fishP;`),e.fragmentShader=a+i(e.fragmentShader)},e.customProgramCacheKey=()=>`tetra-`+n.join(`-`)}var Fe={value:2.5};function Ie(e,t,n,r=[]){let i=new x({map:t.col,bumpMap:t.bmp,bumpScale:.35,roughness:.42,metalness:0,clearcoat:.55,clearcoatRoughness:.22,sheen:.15,sheenColor:new g(.7,.75,.8),sheenRoughness:.5}),a=n===`body`&&!!$?.fins,o={uMask:{value:t.msk},uStripe:Fe,uFinTex:{value:a?$.fins:null}};return Pe(i,e,[...n===`body`?[`T_BODY`,`T_JAW`]:[`T_GILL`],...a?[`T_TAILFADE`]:[],...r],o,e=>`uniform sampler2D uMask;
uniform float uStripe;
uniform sampler2D uFinTex;
varying vec3 vModel;
varying vec3 vObjN;
#ifdef T_BODY
varying float vGill;
#endif
`+e.replace(`#include <map_fragment>`,`
// 背中・お腹の真上は、横から写した絵がのびて筋になるので、ぼかして読む
float topK = smoothstep(0.55, 0.95, abs(normalize(vObjN).y));
vec4 sampledDiffuseColor = texture2D(map, vMapUv, topK * 3.5);
diffuseColor *= sampledDiffuseColor;
vec4 tMask = texture2D(uMask, vMapUv, topK * 3.5);
#ifdef T_TAILFADE
// 尾の付け根の最後（全長の 3%）は、ひれの写真の、尾びれの付け根のすぐ後ろ（体の端から 0.3%）の色へなだらかに寄せ、青い線の光も消していく。
// 尾びれの付け根はその写真の色で不透明なので（finMaterial の tailRoot）、体の端で色と光り方がそろい、うろこの体 → 尾びれの付け根の赤 → 骨と
// 一続きになる（そろえないと、体の端に縦の線が見えた。体の写真の端の列を後ろへのばして付け根に貼ると、横の筋とぼけた四角に見えた）
{
  float dd = ${k.toFixed(4)} - vModel.x;
  float tk = smoothstep(${.77.toFixed(4)}, ${.798.toFixed(4)}, dd);
  if (tk > 0.0) {
    vec2 fuv = vec2((max(dd, ${.803.toFixed(4)}) - ${K.d0.toFixed(4)}) / ${(K.d1-K.d0).toFixed(4)}, (vModel.y - ${K.y0.toFixed(4)}) / ${(K.y1-K.y0).toFixed(4)});
    diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uFinTex, fuv, 1.5).rgb, tk);
    tMask *= 1.0 - tk;
  }
}
#endif
// 青い線の所は、色を見る角度で決める（写真の色は少し抑える）
diffuseColor.rgb *= 1.0 - 0.35 * tMask.r;
// 赤は、少し青みのある深紅（動画の赤 RGB 196・62・81。写真の赤は 170・7・5 と純粋な赤すぎて、白い照明では橙寄りに見えた）
diffuseColor.rgb += tMask.b * vec3(0.0, 0.025, 0.05);
#ifdef T_BODY
// えらぶたの下：赤いえら（細い櫛の筋）と暗いすき間
if (vGill > 0.02) {
  float fil = 0.5 + 0.5 * sin(vModel.y * 900.0 + sin(vModel.x * 300.0) * 2.0);
  vec3 gill = mix(vec3(0.32, 0.02, 0.03), vec3(0.75, 0.08, 0.08), fil);
  diffuseColor.rgb = mix(diffuseColor.rgb, gill, smoothstep(0.02, 0.6, vGill));
}
#endif
`).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
{
  // 見る向きと面の向き（ビュー空間）
  vec3 V = normalize(vViewPosition);
  float nv = clamp(dot(normal, V), 0.0, 1.0);
  float g = 1.0 - nv;
  // 青い線の、光が当たらない所でも少しだけ見える分（水に散った光を映す）。光を跳ね返して光る本体は、光の計算のあと（下の aomap の所）
  totalEmissiveRadiance += tMask.r * vec3(0.03, 0.12, 0.16);
  // 銀：まわりの明るさを映す（ふちほど強く）
  totalEmissiveRadiance += tMask.g * vec3(0.55, 0.6, 0.66) * (0.06 + 0.3 * g * g);
  // 赤は小さな魚の体を少し透ける光（後ろからの光でも暗くなりすぎない）
  totalEmissiveRadiance += tMask.b * vec3(0.14, 0.008, 0.006) * (0.6 + 0.4 * g);
}
`).replace(`#include <aomap_fragment>`,`#include <aomap_fragment>
{
  // 青い線（虹色素胞）：当たった光を強く跳ね返して光る。動画では、線の明るさは赤い所のおよそ 2 倍で、白っぽい空色にとぶほど明るい
  // （小さく映った子でも線がいちばん目立つ）。前は光と関係ない決まった明るさで光らせていて、遠くからは暗い筋にしか見えなかった
  // 当たっている光の強さ：光の計算の結果を、地の色で割って取り出す
  vec3 E = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / max(diffuseColor.rgb, vec3(0.04));
  float e = dot(E, vec3(0.2126, 0.7152, 0.0722));
  vec3 V = normalize(vViewPosition);
  float nv = clamp(dot(normal, V), 0.0, 1.0);
  // 色：正面から見ると青緑、斜めほど深い青から紫へ（細かい板の干渉の色）。斜めほど少し暗い
  vec3 iriA = vec3(0.3, 0.85, 1.0);
  vec3 iriB = vec3(0.1, 0.5, 1.0);
  vec3 iriC = vec3(0.3, 0.14, 0.8);
  vec3 iri = nv > 0.55 ? mix(iriB, iriA, (nv - 0.55) / 0.45) : mix(iriC, iriB, nv / 0.55);
  // 線のふちは濃い青（動画でも、線の芯は明るい空色、上下のふちは濃い青）
  iri = mix(iri * vec3(0.35, 0.55, 1.15), iri, smoothstep(0.35, 0.85, tMask.r));
  // 芯は少し白っぽい（動画の線 RGB 150・189・222）
  iri = mix(iri, vec3(dot(iri, vec3(0.33))), 0.15);
  // うろこごとのきらめき：うろこ 1 枚ずつ（体長の 1.5%）板の向きが少し違い、見る角度で明るさが変わる（向きを変えるとちらちら光る。強いとざらついた）
  vec2 sc = floor(vModel.xy / 0.015);
  float o = fract(sin(dot(sc, vec2(12.9898, 78.233))) * 43758.5453);
  float glint = pow(max(0.0, cos(18.0 * (nv - 0.45 - 0.5 * o))), 6.0);
  float sparkle = 0.7 + 0.35 * clamp(dot(sampledDiffuseColor.rgb, vec3(0.3, 0.5, 0.2)), 0.0, 1.0) + 0.45 * glint;
  totalEmissiveRadiance += tMask.r * iri * (0.35 + 0.65 * pow(nv, 0.5)) * sparkle * e * uStripe;
}`)),i}function Le(e){let t=new u({color:new g(.3,.13,.14),roughness:.9,side:2});return Pe(t,e,[`T_JAW`],{},e=>`varying vec3 vModel;
`+e.replace(`#include <color_fragment>`,`#include <color_fragment>
diffuseColor.rgb *= mix(1.0, 0.25, smoothstep(0.004, ${(L.throat*.8).toFixed(3)}, ${k.toFixed(3)} - vModel.x));`)),t}function Re(e,t,n=[]){let r=new x({color:16777215,roughness:.3,clearcoat:1,clearcoatRoughness:.03,metalness:0});return Pe(r,e,[...t?[`T_EYE`,`T_EYEPHOTO`]:[`T_EYE`],...n],{uEyeTex:{value:t}},e=>`varying vec3 vModel;
varying vec4 vEye;
uniform sampler2D uEyeTex;
`+e.replace(`#include <color_fragment>`,`#include <color_fragment>
{
  float r = vEye.x;            // 0 = 目の外の端（瞳の真ん中）〜 1 = 内側
  float a = vEye.y;            // まわりの角度（上 = π/2 前後）
  float pupil = 0.205;
  float iris = 0.39;
  vec3 c;
  if (r < pupil) c = vec3(0.004);
  else if (r < iris) {
    float k = (r - pupil) / (iris - pupil);
    float rad = 0.5 + 0.5 * sin(a * 37.0 + sin(a * 11.0) * 2.0);
    vec3 silver = mix(vec3(0.62, 0.62, 0.58), vec3(0.85, 0.8, 0.62), rad);
    vec3 gold = vec3(0.7, 0.55, 0.28);
    c = mix(silver, gold, 0.35 * k + 0.2 * rad * k);
    // 上の縁は青緑
    float up = smoothstep(0.2, 0.9, sin(a));
    c = mix(c, vec3(0.15, 0.6, 0.7), up * smoothstep(0.35, 1.0, k) * 0.8);
    // 瞳のふちは暗く
    c *= mix(0.45, 1.0, smoothstep(0.0, 0.18, k));
    c *= mix(1.0, 0.55, smoothstep(0.8, 1.0, k));
  } else c = vec3(0.18, 0.17, 0.14);
#ifdef T_EYEPHOTO
  // 写真の目（外の半分だけ。内側は暗い）
  if (r < 0.5) c = texture2D(uEyeTex, vEye.zw).rgb;
#endif
  diffuseColor.rgb = c;
}
`)),r}function ze(e,t,n=0,r=[],i={}){let a=new x({color:t,roughness:.28,metalness:0,transparent:!0,side:2,depthWrite:!1,clearcoat:.3,clearcoatRoughness:.2}),o=$?.fins??null;o&&(a.map=o,a.color.setRGB(1,1,1),a.roughness=.42,a.clearcoat=.55,a.clearcoatRoughness=.22);let s=(N(A)+P(A))/2,c=(N(A)-P(A))/2;return Pe(a,e,[`T_FIN`,...o?[`FIN_PHOTO`]:[],...r],{uRedBase:{value:n},...i},e=>`#ifdef T_FINRED
varying float vRed;
#define uRedBase vRed
#else
uniform float uRedBase;
#endif
varying vec3 vModel;
varying vec4 vFin;
varying vec4 vFinGap;
`+e.replace(`#include <color_fragment>`,`#include <color_fragment>
#ifdef FIN_PHOTO
{
  // 写真のひれ：色と透け方（A）は写真のまま。半透明の所は少し濃く（暗い水槽で縁が背景を透かして薄く見えないように。ディスカス・オイカワと同じ）。
  // 斜めから見るほど・折れて重なった膜ほど、少しだけ濃く
  float s = vFin.y;
  vec4 tp = texture2D(map, vMapUv);
  vec3 V = normalize(vViewPosition);
  float fres = pow(1.0 - abs(dot(normalize(vNormal), V)), 2.0);
  float alpha = 1.0 - pow(1.0 - tp.a, 1.4);
  alpha = clamp(alpha * (1.0 + 0.35 * fres + 0.4 * vFinGap.y), 0.0, 1.0);
  diffuseColor.rgb = tp.rgb;
  diffuseColor.a = alpha;
  // 尾びれの付け根（体の後ろの端から全長の 2% ほど後ろまで、体の高さの中）は体の皮の続き：不透明（色はひれの写真のまま。
  // 体の最後の所もこの色へ寄せる：bodyMaterial の T_TAILFADE）。そこから先へなだらかに膜になる。
  // 付け根からすぐ半透明の膜だと、体の端との境目がくっきり縦の線に見えた（ディスカスの tailRoot と同じ）
  {
    float dd = ${k.toFixed(4)} - vModel.x;
    float tailRoot = uRedBase * (1.0 - smoothstep(${.804.toFixed(4)}, ${.8240000000000001.toFixed(4)}, dd));
    // 体の高さちょうどまで（上下の角のすぐ後ろが半透明だと、暗い水槽で背景が透けて、体と尾びれの間の切れ込みに見えた。
    // 体の高さより外まで不透明にすると、透けた白っぽい膜が白い板になって背中の縁の上に出た）
    tailRoot *= 1.0 - smoothstep(${(c*.95).toFixed(4)}, ${(c*1.03).toFixed(4)}, abs(vModel.y - ${s.toFixed(4)}));
    diffuseColor.a = mix(diffuseColor.a, 1.0, tailRoot);
  }
}
#else
{
  float rc = vFin.x, s = vFin.y;
  float gap = max(vFinGap.x, 1e-5);
  bool rays = vFin.z >= 0.0;
  float ri = floor(rc + 0.5);
  // 骨の太さ（模型の長さ。根元が太く、先は細い）
  float w = mix(0.0013, 0.0006, s);
  float line = 0.0;
  if (rays) {
    bool br = ri >= vFin.z && ri <= vFin.w;
    // 枝分かれ：先の 6 割は 2 本に分かれる（分かれた所から先ほど離れる）
    float sb = 0.42;
    float off = br && s > sb ? 0.16 * (s - sb) / (1.0 - sb) : 0.0;
    for (int k = -1; k <= 1; k += 2) {
      float dr = abs(rc - (ri + float(k) * off)) * gap;
      float aa = fwidth(rc) * gap + 1e-5;
      line = max(line, 1.0 - smoothstep(w * (off > 0.0 ? 0.75 : 1.0) - aa * 0.5, w + aa, dr));
    }
    // 節（骨の継ぎ目）：少し明るい点が並ぶ
    float seg = abs(fract(s * 15.0 + ri * 0.37) - 0.5);
    line *= 0.8 + 0.35 * smoothstep(0.42, 0.5, seg);
    // 遠くで細すぎる骨は、膜に溶ける（ちらつかない）
    line *= clamp(w * 2.0 / (fwidth(rc) * gap + 1e-6), 0.25, 1.0);
  }
  // 膜：ほとんど透明、ふちと斜めから見るほど見える。折れて重なった膜は少し濃い
  vec3 V = normalize(vViewPosition);
  float nv = abs(dot(normalize(vNormal), V));
  float fres = pow(1.0 - nv, 2.0);
  float memb = 0.15 + 0.12 * fres + 0.14 * vFinGap.y;
  // 付け根は少し濃く（体の色が透ける）
  memb += 0.08 * (1.0 - smoothstep(0.0, 0.15, s));
  float alpha = rays ? max(memb, 0.8 * line) : 0.3 + 0.25 * fres;
  diffuseColor.rgb = mix(diffuseColor.rgb * 0.8, vec3(1.0, 0.98, 0.92), line);
  // 尾びれの付け根は、体の赤が少し入る
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.12, 0.1), uRedBase * (1.0 - smoothstep(0.0, 0.16, s)) * 0.8);
  alpha = max(alpha, uRedBase * 0.55 * (1.0 - smoothstep(0.02, 0.18, s)));
  diffuseColor.a *= alpha;
}
#endif
`)),a}var Q=e=>{let t=Math.sin(e*12.9898+4.1414)*43758.5453;return t-Math.floor(t)};function Be(e,t){return Q(t*3.7+e*11)<.45?0:Y(-.6,1,Q(t*1.3+e*23+5))}function Ve(e,t){let n=t/(1.4+2.6*Q(e*17+.3))+Q(e*5+1.7)*9,r=Math.floor(n),i=Y(.12,.3,Q(e+r*.37));return Y(Be(e,r-1),Be(e,r),W(n-r,0,i))}function He(e,t,n){let r=n/t+Q(e+1)*7,i=Math.floor(r),a=[Q(i*1.7+e),Q(i*2.3+e+11)],o=[Q(i*1.7-1.7+e),Q(i*2.3-2.3+e+11)],s=W(r-i,0,.08/t);return[Y(o[0],a[0],s)-.5,Y(o[1],a[1],s)-.5]}var Ue=null,$=null;async function We(e){if($)return;let t=new ee,n=async(n,r)=>{let i=await t.loadAsync(e(n));return i.colorSpace=r?l:``,i.anisotropy=8,i.wrapS=i.wrapT=b,i};try{let[e,t,r,i,a]=await Promise.all([n(`cardinal_body.webp`,!0),n(`cardinal_mask.webp`,!1),n(`cardinal_bump.webp`,!1),n(`cardinal_eye.webp`,!0),n(`cardinal_fins.webp`,!0).catch(()=>void 0)]);$={col:e,msk:t,bmp:r,eye:i,fins:a}}catch{}}function Ge(){if($)return $;if(Ue)return Ue;let{col:e,msk:t,bmp:n}=Ae(2048,640),r=(e,t)=>{let n=new v(e);return n.colorSpace=t?l:``,n.anisotropy=8,n.wrapS=n.wrapT=b,n.flipY=!0,n};return Ue={col:r(e,!0),msk:r(t,!1),bmp:r(n,!1)},Ue}var Ke=null;function qe(){return Ke||={hi:pe(18,16,34,.0055),lo:pe(9,8,14,.014)},Ke}function Je(e,n){let r=new S,i=e.reduce((e,t)=>e+t.geo.getAttribute(`position`).count,0),a=new Float32Array(i*3),o=new Float32Array(i*3),s=new Float32Array(i*4),c=new Float32Array(i*4),l=new Float32Array(i).fill(1),u=new Float32Array(i),f=new Float32Array(i*2),p=[],m=0;for(let t of e){let e=t.geo.getAttribute(`position`).count;c.set(t.geo.getAttribute(`aFin`).array,m*4);let r=t.geo.getAttribute(`uv`);r&&f.set(r.array,m*2),t===n&&u.fill(1,m,m+e);let i=t.geo.getIndex().array;for(let e=0;e<i.length;e++)p.push(i[e]+m);m+=e}return r.setAttribute(`position`,new _(a,3).setUsage(d)),r.setAttribute(`normal`,new _(o,3).setUsage(d)),r.setAttribute(`aFinGap`,new _(s,4).setUsage(d)),r.setAttribute(`aFin`,new _(c,4)),r.setAttribute(`aPart`,new _(l,1)),r.setAttribute(`aRed`,new _(u,1)),r.setAttribute(`uv`,new _(f,2)),r.setIndex(p),r.boundingSphere=new t(q(0,0,0),1),{geo:r,sync:()=>{let t=0;for(let n of e){let e=n.geo.getAttribute(`position`).count;a.set(n.geo.getAttribute(`position`).array,t*3),o.set(n.geo.getAttribute(`normal`).array,t*3),s.set(n.geo.getAttribute(`aFinGap`).array,t*4),t+=e}for(let e of[`position`,`normal`,`aFinGap`])r.getAttribute(e).needsUpdate=!0}}}function Ye(e){let t=ve(`dorsal`,1,.392,.468,[.034,.122,.138,.136,.127,.116,.103,.09,.078,.068],[70,62,57,52,47,43,39,35,31,27],[2,9],e??14),n=[.02,.048,.094],r=[72,66,60];for(let e=3;e<20;e++){let t=(e-3)/16;n.push(.112-.075*t**.85),r.push(57-25*t)}let i=ve(`anal`,-1,.505,.735,n,r,[3,19],e??10),a=ye(e??14),o=Te(),s=[1,-1].map(t=>Se(`pectoral`,t,[.187,.36],[.192,.23],[.09,.096,.095,.091,.085,.079,.072,.065,.057,.049,.041],[-2,-1,0,1,2,3,4,5,6,7,8],[-14,-8,-2,4,9,14,19,24,29,34,39],2,58,.35,e??10)),c=[1,-1].map(t=>Se(`pelvic`,t,[.352,.075],[.36,.012],[.078,.083,.08,.075,.068,.061,.054,.047],[0,1,2,3,4,5,6,7],[-22,-14,-7,0,7,13,19,25],0,52,.4,e??9));Z(t,0,0,0,0),t.fin.commit(!0),Z(i,0,0,0,0),i.fin.commit(!0),be(a,0,0,0),a.fin.commit(!0),Ee(o,0,0),o.commit(!0);for(let e of[...s,...c])we(e,1,0,0,0,0),e.fin.commit(!0);for(let e of[t.fin,i.fin,a.fin,o])Xe(e);for(let e of s)Ze(e.fin,t.fin,2,18);for(let e of c)Ze(e.fin,i.fin,2,20);return{dorsal:t,anal:i,caudal:a,adipose:o,pect:s,pelv:c}}function Xe(e){let t=e.geo.getAttribute(`position`),n=new Float32Array(t.count*2);for(let e=0;e<t.count;e++){let[r,i]=fe(k-t.getX(e),t.getY(e));n[e*2]=r,n[e*2+1]=i}e.geo.setAttribute(`uv`,new _(n,2))}function Ze(e,t,n,r){let i=t.geo.getAttribute(`uv`),a=t.seg+1,o=e.seg+1,s=2*e.n-1,c=new Float32Array(s*o*2);for(let e=0;e<s;e++)for(let t=0;t<o;t++){let l=n+Math.round(e/(s-1)*(r-n)),u=Math.round(t/(o-1)*(a-1)),d=l*a+u;c[(e*o+t)*2]=i.getX(d),c[(e*o+t)*2+1]=i.getY(d)}e.geo.setAttribute(`uv`,new _(c,2))}var Qe=[[11,1],[11,1],[7,4],[7,4],[8,1]],$e=.3,et=null;function tt(){if(et)return et;let{dorsal:e,anal:r,caudal:i,pect:o}=Ye(),s=[e.fin,r.fin,o[0].fin,o[1].fin,i.fin],c=s.map(e=>e.geo.getAttribute(`position`).count),l=c.reduce((e,t)=>e+t,0),u=Math.max(...Qe.map(([e,t])=>e*t))*2,d=new Float32Array(u*l*4),p=(e,t)=>n=>{let r=s[e],i=r.geo.getAttribute(`position`).array,a=r.geo.getAttribute(`normal`).array,o=r.geo.getAttribute(`aFinGap`).array;for(let r=0;r<c[e];r++){let e=(t+r)*u*4+n*2*4;d[e]=i[r*3],d[e+1]=i[r*3+1],d[e+2]=i[r*3+2],d[e+3]=o[r*4],d[e+4]=a[r*3],d[e+5]=a[r*3+1],d[e+6]=a[r*3+2],d[e+7]=o[r*4+1]}},m=[];c.reduce((e,t)=>(m.push(e),e+t),0);for(let[t,n]of[[0,e],[1,r]]){let[e]=Qe[t],r=p(t,m[t]);for(let t=0;t<e;t++)Z(n,t/(e-1),0,0,0),n.fin.commit(),r(t)}for(let e=0;e<2;e++){let t=2+e,[n,r]=Qe[t],i=p(t,m[t]);for(let t=0;t<r;t++)for(let a=0;a<n;a++)we(o[e],a/(n-1),t/(r-1)*$e,0,0,0),o[e].fin.commit(),i(t*n+a)}{let[e]=Qe[4],t=p(4,m[4]);for(let n=0;n<e;n++)be(i,n/(e-1),0,0),i.fin.commit(),t(n)}let h=new a(d,u,l,T,n);h.minFilter=h.magFilter=f,h.generateMipmaps=!1,h.needsUpdate=!0;let g=new Float32Array(l*3),v=new Float32Array(l*4),y=new Float32Array(l),b=new Float32Array(l*2),x=[];s.forEach((e,t)=>{let n=m[t];b.set(e.geo.getAttribute(`uv`).array,n*2);let r=e.seg+1,i=2*e.n-1,a=t=>t%2==0?e.o.rays[t/2].base.y:(e.o.rays[(t-1)/2].base.y+e.o.rays[(t+1)/2].base.y)/2;for(let e=0;e<i;e++)for(let i=0;i<r;i++){let o=n+e*r+i;g[o*3]=o,g[o*3+1]=t,g[o*3+2]=a(e)}v.set(e.geo.getAttribute(`aFin`).array,n*4),t===4&&y.fill(1,n,n+c[t]);let o=e.geo.getIndex().array;for(let e=0;e<o.length;e++)x.push(o[e]+n)});let C=new S;return C.setAttribute(`position`,new _(g,3)),C.setAttribute(`normal`,new _(new Float32Array(l*3),3)),C.setAttribute(`aFin`,new _(v,4)),C.setAttribute(`aRed`,new _(y,1)),C.setAttribute(`uv`,new _(b,2)),C.setAttribute(`aPart`,new _(new Float32Array(l).fill(1),1)),C.setIndex(x),C.boundingSphere=new t(q(0,0,0),1),et={geo:C,tex:h,K:Qe.map(([e,t])=>new E(e,t,0,0))},et}var nt=class{meshes=[];iSwim;iNeck;iA;iF=[];fv;n=0;constructor(t,n,r,i=!1){let a=()=>new h(new Float32Array(t*4),4).setUsage(d);this.iSwim=a(),this.iNeck=a(),this.iA=a(),i&&this.iF.push(a(),a(),a()),this.fv=new Float32Array(12);for(let[i,a]of n){let n=new S;for(let[e,t]of Object.entries(i.attributes))n.setAttribute(e,t);n.setIndex(i.getIndex()),n.setAttribute(`iSwim`,this.iSwim),n.setAttribute(`iNeck`,this.iNeck),n.setAttribute(`iA`,this.iA),this.iF.forEach((e,t)=>n.setAttribute(`iF`+t,e));let o=new e(n,a,t);this.meshes.length?o.instanceMatrix=this.meshes[0].instanceMatrix:o.instanceMatrix.setUsage(d),o.frustumCulled=!1,o.count=0,a.transparent&&(o.renderOrder=1),this.meshes.push(o),r.add(o)}}put(e,t,n){let r=this.n++;if(this.iF.length&&n){n(this.fv);for(let e=0;e<3;e++)this.iF[e].array.set(this.fv.subarray(e*4,e*4+4),r*4)}e.toArray(this.meshes[0].instanceMatrix.array,r*16);let i=this.iSwim.array;i[r*4]=t.uSwim.value.x,i[r*4+1]=t.uSwim.value.y,i[r*4+2]=t.uSwim.value.z,i[r*4+3]=t.uPower.value,t.uNeck.value.toArray(this.iNeck.array,r*4);let a=this.iA.array;a[r*4]=t.uMouth.value,a[r*4+1]=t.uGill.value,a[r*4+2]=t.uFloor.value,a[r*4+3]=t.uHead.value}finish(){let e=this.n;for(let t of this.meshes)t.count=e;for(let t of[this.iSwim,this.iNeck,this.iA,...this.iF])t.clearUpdateRanges(),t.addUpdateRange(0,e*4),t.needsUpdate=!0;let t=this.meshes[0].instanceMatrix;t.clearUpdateRanges(),t.addUpdateRange(0,e*16),t.needsUpdate=!0}},rt=null;function it(){if(rt)return rt;let e=pe(5,4,5,.04),n=new S;for(let[t,r]of Object.entries(e.body.attributes))n.setAttribute(t,r);n.setIndex(e.body.getIndex());let r=e.body.getAttribute(`aGill`);r&&n.setAttribute(`aGill`,new D(new Float32Array(r.count),1)),n.boundingSphere=new t(q(0,0,0),1);let i=ve(`dorsal`,1,.392,.468,[.034,.122,.138,.136,.127,.116,.103,.09,.078,.068],[70,62,57,52,47,43,39,35,31,27],[2,9],2),a=[.02,.048,.094],o=[72,66,60];for(let e=3;e<20;e++){let t=(e-3)/16;a.push(.112-.075*t**.85),o.push(57-25*t)}let s=ve(`anal`,-1,.505,.735,a,o,[3,19],2),c=ye(2),l=[1,-1].map(e=>Se(`pectoral`,e,[.187,.36],[.192,.23],[.09,.096,.095,.091,.085,.079,.072,.065,.057,.049,.041],[-2,-1,0,1,2,3,4,5,6,7,8],[-14,-8,-2,4,9,14,19,24,29,34,39],2,58,.35,2));Z(i,0,0,0,0),i.fin.commit(!0),Z(s,0,0,0,0),s.fin.commit(!0),be(c,0,0,0),c.fin.commit(!0);for(let e of l)we(e,1,0,0,0,0),e.fin.commit(!0);for(let e of[i.fin,s.fin,c.fin])Xe(e);for(let e of l)Ze(e.fin,i.fin,2,18);Z(i,.35,0,0,0),i.fin.commit(),Z(s,.35,0,0,0),s.fin.commit();for(let e of l)we(e,.5,0,0,0,0),e.fin.commit();let u=Je([i.fin,s.fin,...l.map(e=>e.fin),c.fin],c.fin);u.sync();let d=[1,-1].map(e=>De(e,8,6).geo),f=O(d);return d.forEach(e=>e.dispose()),rt={body:n,fins:u.geo,eyes:f},rt}var at=class{max;group=new s;meshes=[];u=Ne();tiers;fish=[];frustum=new c;pv=new m;sph=new t;m=new m;inv=new m;constructor(e){this.max=e;let t=Ge(),{lo:n}=qe(),r=[1,-1].map(e=>De(e,12,8).geo),i=O(r);r.forEach(e=>e.dispose());let a=Re(this.u,$?.eye??null,[`T_INST`]),o=Ie(this.u,t,`body`,[`T_INST`]),s=it(),c=tt();this.tiers=[new nt(e,[[n.body,o],[n.gill,Ie(this.u,t,`gill`,[`T_INST`])],[i,a],[c.geo,ze(this.u,new g(.93,.95,.97),0,[`T_INST`,`T_FINRED`,`T_FINLIB`],{tFinLib:{value:c.tex},uFinLibK:{value:c.K}})]],this.group,!0),new nt(e,[[s.body,o],[s.eyes,a],[s.fins,ze(this.u,new g(.93,.95,.97),0,[`T_INST`,`T_FINRED`])]],this.group)];for(let e of this.tiers)this.meshes.push(...e.meshes)}add(e,t,n,r){this.fish.push({u:e,lod:t,len:n,finParams:r})}update(e){e.updateMatrixWorld(),this.frustum.setFromProjectionMatrix(this.pv.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse)),this.group.updateWorldMatrix(!0,!1),this.inv.copy(this.group.matrixWorld).invert();for(let e of this.tiers)e.n=0;for(let e of this.fish){let t=-1;for(let n=1;n<e.lod.levels.length&&n<=this.tiers.length;n++)e.lod.levels[n].object.visible&&(t=n-1);if(t<0)continue;let n=!0;for(let t=e.lod;t;t=t.parent)t.visible||(n=!1);n&&(e.lod.updateWorldMatrix(!0,!1),this.sph.center.setFromMatrixPosition(e.lod.matrixWorld),this.sph.radius=e.len*.7,this.frustum.intersectsSphere(this.sph)&&this.tiers[t].put(this.m.multiplyMatrices(this.inv,e.lod.matrixWorld),e.u,e.finParams))}this.fish.length&&(this.u.uTime.value=this.fish[0].u.uTime.value);for(let e of this.tiers)e.finish()}};function ot(e,t){let n=Ne(),r=Ge(),i=Ie(n,r,`body`),a=Ie(n,r,`gill`),c=Le(n),l=Re(n,$?.eye??null),u=ze(n,new g(.93,.95,.97)),d=ze(n,new g(.93,.95,.97),1),f=ze(n,new g(.7,.68,.55)),{dorsal:p,anal:h,caudal:_,adipose:v,pect:y,pelv:b}=Ye(),x=null,S=[],w=()=>{x||(x=[1,-1].map(e=>De(e)),S.forEach((e,t)=>e.geometry=x[t].geo))},ee=new s,T=new C;T.scale.setScalar(e),T.rotation.y=-Math.PI/2;let E=[1,-1].map(e=>De(e,12,8)),D=(e,n)=>{let r=new s;if(n&&t)return r;let m=new o(e.body,i);r.add(m),r.add(new o(e.gill,a)),n||r.add(new o(e.mouth,c));for(let e of E){let t=new o(e.geo,l);n||S.push(t),r.add(t)}for(let e of[p.fin,h.fin,...y.map(e=>e.fin),...n?[]:b.map(e=>e.fin)]){let t=new o(e.geo,u);t.renderOrder=1,r.add(t)}let g=new o(_.fin.geo,d);if(g.renderOrder=1,r.add(g),!n){let e=new o(v.geo,f);e.renderOrder=1,r.add(e)}return r.traverse(e=>e.frustumCulled=!1),m.onBeforeRender=(e,t,r)=>{n||w(),O.setFromMatrixPosition(r.matrixWorld),m.updateWorldMatrix(!0,!1),k.copy(O).applyMatrix4(A.copy(m.matrixWorld).invert())},r},O=q(),k=q(0,0,3),A=new m,{hi:j,lo:M}=qe();T.addLevel(D(j,!1),0);let N=2.5+e*8;T.addLevel(D(M,!0),N,.1),t&&(T.addLevel(new s,N*2),t.add(n,T,e,e=>z(e))),ee.add(T);let P={finClock:0,tilt:0,fold:.4,steer:0,wobble:0,pect:.15,whim:0,flut:0,flag:0,seed:Math.random(),look:0,slow:0,flap:0,lastCyc:0,every:1,tick:Math.floor(Math.random()*30),pectTurn:0,extFlap:!1},te=new m,ne=new m,F=e=>{let t=P.finClock,n=P.seed,r=Y(.2,.6,Q(e*9+n*13)),i=Math.PI*2*(r*t+Q(e*4+n*3)),a=P.fold+P.wobble*(.7*Math.sin(i)+.3*Math.sin(2.6*i+.8));return a+=P.whim*Ve(e+n*3.1,t),X(a,0,1)},I=(e,t)=>{let n=P.finClock,r=P.seed,i=Y(.35,.8,Q(e*5+r*11)),a=Math.PI*2*(i*n+Q(e*3+r*5));return t*(P.tilt*(Math.sin(a)+.5*Math.sin(2.3*a+1.1))+P.steer)},L=new Float32Array(12),R=(e=L)=>{let t=P.finClock,n=P.seed;e[0]=F(.11),e[1]=I(.11,1),e[2]=F(.37),e[3]=I(.37,-1);for(let r=0;r<2;r++){let i=r===0?1:-1,a=r===0?.31:.77,o=Y(.2,.5,Q(i*3.1+n*7)),s=P.pect+P.wobble*.36*Math.sin(Math.PI*2*(o*t+(r===0?.2:.7)));s-=P.whim*.45*Ve(a+n*3.1,t),s+=P.pectTurn*i,e[4+r*2]=X((s+.12)/.42,0,1),e[5+r*2]=P.slow*(.5-.5*Math.cos(Math.PI*2*P.flap+(r===0?0:.4)))}return e[8]=W(X(F(.63)*.6+P.fold*.4,0,1),.7,1),e[9]=e[10]=e[11]=0,e},z=e=>{R(e)},B=e=>{let t=T.levels[0].object.visible,n=P.finClock,r=P.seed,i=R(),a=P.flut*.6+P.flag*.18;if(Z(p,i[0],i[1],n+r*10,a),p.fin.commit(),Z(h,i[2],i[3],n*.9+r*7,a*.8),h.fin.commit(),be(_,i[8],n*1.1+r*5,a*.5),_.fin.commit(),Ee(v,n+r,a*.5),v.commit(),y.forEach((e,t)=>{we(e,i[4+t*2],i[5+t*2]*$e,n+r*3+t,a*.5,t*1.7),e.fin.commit()}),t&&b.forEach((t,i)=>{let o=1-F(i===0?.52:.88)*.9+P.slow*.25;o+=.08*Math.sin(e*2.2+i*2.1+r*9),we(t,X(o,0,1),.05*Math.sin(e*3.1+i),n+i*.8,a*.35,i*2.3),t.fin.commit()}),t&&x)for(let t of x){let n=r*7.13+(t.side>0?0:3.7),i=He(n,.35+.85*Q(n),e),a=He(n+5.3,.2+.3*Q(n+2),e),o=(i[0]+.3*a[0])*.55,s=(i[1]+.3*a[1])*.3;if(P.look>0){let e=k.clone().sub(t.center),n=e.z*t.side,r=Math.hypot(e.x,n),i=P.look*W(n/Math.max(e.length(),1e-4),0,.35);o=Y(o,X(Math.atan2(e.x,n),-.5,.5),i),s=Y(s,X(Math.atan2(e.y,r),-.35,.35),i)}let c=te.makeRotationY(t.side*-o).multiply(ne.makeRotationX(-t.side*s)).elements,l=t.geo.getAttribute(`position`),u=t.geo.getAttribute(`normal`),d=l.array,f=u.array,{local:p,localN:m,center:h}=t;for(let e=0;e<l.count*3;e+=3){let t=p[e],n=p[e+1],r=p[e+2];d[e]=c[0]*t+c[4]*n+c[8]*r+h.x,d[e+1]=c[1]*t+c[5]*n+c[9]*r+h.y,d[e+2]=c[2]*t+c[6]*n+c[10]*r+h.z;let i=m[e],a=m[e+1],o=m[e+2];f[e]=c[0]*i+c[4]*a+c[8]*o,f[e+1]=c[1]*i+c[5]*a+c[9]*o,f[e+2]=c[2]*i+c[6]*a+c[10]*o}l.needsUpdate=!0,u.needsUpdate=!0}};B(0);let V=.5;return{root:ee,shadows:[],detail(e){let t=T.levels[1];t&&(t.distance=e?N:0)},uniforms:n,shade(e){},swim(t,r,i=0,a=performance.now()/1e3){let o=t/(Math.PI*2),s=X(1-(r-.04)/.06,0,1);P.extFlap||(P.flap+=Math.max(0,o-P.lastCyc)*.8+.004,P.slow=s),P.lastCyc=o,n.uTime.value=a,n.uSwim.value.set(o,r,X(i*e,-2.5,2.5),0),++P.tick>=P.every&&(P.tick=0,B(a))},pectoral(e,t=0,n=0){P.extFlap=e!==null,e!==null&&(P.flap=e,P.slow=t),P.pectTurn=n},finEvery(e){P.every=Math.max(1,Math.round(e))},lieOnFloor(e){n.uFloor.value=e},lookAtViewer(e){P.look=e},air(e){},finMove(e,t,n,r,i=0,a=0,o=0){P.finClock=e,P.tilt=t,P.fold=n,P.steer=r,P.wobble=i,P.pect=a,P.whim=o},mouth(e){let t=X(e/V,0,1);n.uMouth.value=V*t**2.2},mouthMax:V,gill(e){let t=X(e/.35,0,1);n.uGill.value=.32*t**1.8},flutter(e,t,n=0,r=0){P.finClock=e,P.flut=t,P.flag=n},flex(t,r,i,a,o,s=0){n.uNeck.value.set(t,r,i,X(a,-6,6)*e),n.uHead.value=o,n.uPower.value=s}}}function st(){let{hi:e,lo:t}=qe(),n=e=>(e.index?e.index.count:e.attributes.position.count)/3,r=e=>n(e.body)+n(e.gill)+n(e.mouth);return{hi:r(e),lo:r(t),texture:`2048×640`}}export{ot as a,Q as c,We as d,W as f,je as i,Ve as l,at as n,j as o,st as p,Me as r,He as s,_e as t,se as u};