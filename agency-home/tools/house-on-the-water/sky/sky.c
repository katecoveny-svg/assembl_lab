// A dusk made in code. Sunlight is scattered through real air (Rayleigh, haze, ozone, and light scattered more than once), and three
// sheets of cloud stand in it at their real heights: a mackerel sheet at 4.2 to 5 km, a sheet combed into streaks by the wind at 6.3 km,
// and threads of ice above 9 km. Each is lit by what is left of the sun after its long way through the air, and shades itself.
//   gcc -O3 -march=native -ffast-math -fopenmp sky.c -o sky -lm
//   ./sky W H out.f32 evening.txt [u0 u1 v0 v1]     light, three floats a point, over the page's own layout (see dusk.js):
//                                                   u is squeezed towards where the page looks, v is height. The last four: only a part.
// 6144 x 1536 takes about a quarter of an hour on two cores.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct{float x,y,z;}V;
#define PI 3.14159265f
static inline V v(float x,float y,float z){V a={x,y,z};return a;}
static inline V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);}
static inline V mul(V a,float s){return v(a.x*s,a.y*s,a.z*s);}
static inline V had(V a,V b){return v(a.x*b.x,a.y*b.y,a.z*b.z);}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V norm(V a){return mul(a,1/sqrtf(dot(a,a)));}
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;}
static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);}
static inline float mix(float a,float b,float t){return a+(b-a)*t;}
static inline V vexp(V a){return v(expf(a.x),expf(a.y),expf(a.z));}
static inline V vmix(V a,V b,float t){return add(mul(a,1-t),mul(b,t));}
// --- air ---
static const float RG=6360e3f,RT=6460e3f;
static V bR={5.802e-6f,13.558e-6f,33.1e-6f},bO={.650e-6f,1.881e-6f,.085e-6f};
static float bM=3.996e-6f,bMe=4.44e-6f,HM=1200,gM=.80f,HAZE=1.6f,OZ=1.f;
static float SUNEL=1.2f,SUNAZ=16.f;static V SUN,ESUN={1.0f,.955f,.90f};
static inline void air(float h,float*r,float*m,float*o){*r=expf(-h/8000);*m=HAZE*expf(-h/HM);*o=OZ*fmaxf(0,1-fabsf(h-25000)/15000);}
static inline float exitR(float r,float mu,float R){float d=r*r*(mu*mu-1)+R*R;return d<0?-1:-r*mu+sqrtf(d);}
static inline int hits(float r,float mu){return mu<0&&r*r*(mu*mu-1)+RG*RG>=0;}
#define TW 512
#define TH 96
static V TL[TH][TW];
static V transRaw(float r,float mu){
 float L=exitR(r,mu,RT);int n=80;float a=0,b=0,c=0;for(int i=0;i<n;i++){float t=(i+.5f)/n*L,ri=sqrtf(r*r+t*t+2*r*mu*t),R,M,O;air(ri-RG,&R,&M,&O);a+=R;b+=M;c+=O;}
 float d=L/n;return vexp(v(-(a*bR.x+b*bMe+c*bO.x)*d,-(a*bR.y+b*bMe+c*bO.y)*d,-(a*bR.z+b*bMe+c*bO.z)*d));}
static inline float mu2u(float mu){return mu<0?.5f-.5f*sqrtf(fminf(1,-mu/.25f)):.5f+.5f*powf(fminf(1,mu),.4f);}   // most of the table near the horizon
static inline float u2mu(float u){return u<.5f?-.25f*(1-2*u)*(1-2*u):powf(2*u-1,2.5f);}
static V trans(float r,float mu){
 if(mu<-.249f||hits(r,mu)){ // fade over the sun's own width at the edge of the earth
  float mh=-sqrtf(fmaxf(0,1-(RG/r)*(RG/r))),k=ss(-.0055f,.0f,mu-mh);if(k<=0)return v(0,0,0);V a=trans(r,mh+.0002f);return mul(a,k);}
 float x=mu2u(mu)*(TW-1),y=sqrtf(cl((r-RG)/(RT-RG),0,1))*(TH-1);int i=(int)x,j=(int)y;i=i>TW-2?TW-2:i;j=j>TH-2?TH-2:j;float fx=x-i,fy=y-j;
 return vmix(vmix(TL[j][i],TL[j][i+1],fx),vmix(TL[j+1][i],TL[j+1][i+1],fx),fy);}
#define MS 48
static V ML[MS][MS];
static inline float phR(float c){return 3/(16*PI)*(1+c*c);}
static inline float hg(float c,float g){float d=1+g*g-2*g*c;return (1-g*g)/(4*PI*d*sqrtf(d));}
static V multi(float h,float mus){float x=cl(mus*.5f+.5f,0,1)*(MS-1),y=sqrtf(cl(h/(RT-RG),0,1))*(MS-1);int i=(int)x,j=(int)y;i=i>MS-2?MS-2:i;j=j>MS-2?MS-2:j;float fx=x-i,fy=y-j;return vmix(vmix(ML[j][i],ML[j][i+1],fx),vmix(ML[j+1][i],ML[j+1][i+1],fx),fy);}
static void tables(void){
 #pragma omp parallel for schedule(dynamic)
 for(int j=0;j<TH;j++)for(int i=0;i<TW;i++){float q=(float)j/(TH-1),r=RG+q*q*(RT-RG)+1;TL[j][i]=transRaw(r,u2mu((float)i/(TW-1)));}
 #pragma omp parallel for schedule(dynamic)
 for(int j=0;j<MS;j++)for(int i=0;i<MS;i++){
  float q=(float)j/(MS-1),h=q*q*(RT-RG)+1,mus=(float)i/(MS-1)*2-1,r=RG+h;V s=v(sqrtf(fmaxf(0,1-mus*mus)),mus,0),L2=v(0,0,0),F=v(0,0,0);int n=64;
  for(int k=0;k<n;k++){
   float y=1-2*(k+.5f)/n,ph=k*2.3999632f,q_=sqrtf(1-y*y);V d=v(q_*cosf(ph),y,q_*sinf(ph));int g=hits(r,y);float L=g?-r*y-sqrtf(fmaxf(0,r*r*(y*y-1)+RG*RG)):exitR(r,y,RT);int m=24;V T=v(1,1,1);
   for(int a=0;a<m;a++){float t=(a+.5f)/m*L,dt=L/m,ri=sqrtf(r*r+t*t+2*r*y*t),R,M,O;air(ri-RG,&R,&M,&O);V sc=v(R*bR.x+M*bM,R*bR.y+M*bM,R*bR.z+M*bM),ex=v(R*bR.x+M*bMe+O*bO.x,R*bR.y+M*bMe+O*bO.y,R*bR.z+M*bMe+O*bO.z),st=vexp(mul(ex,-dt)),in=v((1-st.x)/fmaxf(ex.x,1e-12f),(1-st.y)/fmaxf(ex.y,1e-12f),(1-st.z)/fmaxf(ex.z,1e-12f));
    V P=add(v(0,r,0),mul(d,t));float ms=dot(P,s)/ri;V Ts=trans(ri,ms);L2=add(L2,had(had(T,in),mul(had(sc,Ts),1/(4*PI))));F=add(F,had(had(T,in),sc));T=had(T,st);}
   if(g){V P=add(v(0,r,0),mul(d,L));float ms=dot(P,s)/RG;L2=add(L2,mul(had(T,trans(RG+1,ms)),fmaxf(0,ms)*.06f/PI));}
  }
  L2=mul(L2,4*PI/n/(4*PI)*4*PI/(4*PI)*1.f);F=mul(F,1.f/n);ML[j][i]=v(L2.x*1/(1-F.x),L2.y/(1-F.y),L2.z/(1-F.z));
 }
}
// light scattered towards the eye along d from height h0, as far as tmax; also how much gets through
static V sky(V d,float h0,float tmax,V*Tout){
 float r=RG+h0,mu=d.y;int g=hits(r,mu);float L=g?-r*mu-sqrtf(fmaxf(0,r*r*(mu*mu-1)+RG*RG)):exitR(r,mu,RT);if(tmax>0&&tmax<L)L=tmax;float c=dot(d,SUN),pr=phR(c),pm=.82f*hg(c,gM)+.18f*hg(c,.3f)*1.f;int n=tmax>0?20:56;V T=v(1,1,1),S=v(0,0,0);float p=0;
 for(int a=0;a<n;a++){float u=(a+1.f)/n,t1=u*u*L,t=.5f*(p+t1),dt=t1-p;p=t1;float ri=sqrtf(r*r+t*t+2*r*mu*t),R,M,O;air(ri-RG,&R,&M,&O);V sr=mul(bR,R);float sm=M*bM;V ex=v(sr.x+M*bMe+O*bO.x,sr.y+M*bMe+O*bO.y,sr.z+M*bMe+O*bO.z),st=vexp(mul(ex,-dt)),in=v((1-st.x)/fmaxf(ex.x,1e-12f),(1-st.y)/fmaxf(ex.y,1e-12f),(1-st.z)/fmaxf(ex.z,1e-12f));
  V P=add(v(0,r,0),mul(d,t));float ms=dot(P,SUN)/ri;V Ts=trans(ri,ms),mm=multi(ri-RG,ms),j=add(had(add(mul(sr,pr),v(sm*pm,sm*pm,sm*pm)),Ts),had(add(sr,v(sm,sm,sm)),mm));S=add(S,had(had(T,in),j));T=had(T,st);}
 if(Tout)*Tout=T;return had(S,ESUN);}
// --- noise: one block of soft noise and one of cells, both repeating, read many times over ---
#define N 128
static float *PN,*WN;
static unsigned hsh(int x,int y,int z,int s){unsigned h=x*374761393u+y*668265263u+z*2147483647u+s*1274126177u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
static float grad(int x,int y,int z,int P,int s,float fx,float fy,float fz){unsigned h=hsh(((x%P)+P)%P,((y%P)+P)%P,((z%P)+P)%P,s);float a=(h&1023)/1023.f*2*PI,c=((h>>10)&1023)/1023.f*2-1,q=sqrtf(1-c*c);return cosf(a)*q*fx+sinf(a)*q*fy+c*fz;}
static float per(float x,float y,float z,int P,int s){int i=floorf(x),j=floorf(y),k=floorf(z);float fx=x-i,fy=y-j,fz=z-k,u=fx*fx*fx*(fx*(fx*6-15)+10),w=fy*fy*fy*(fy*(fy*6-15)+10),t=fz*fz*fz*(fz*(fz*6-15)+10);
 #define G(a,b,c) grad(i+a,j+b,k+c,P,s,fx-a,fy-b,fz-c)
 return mix(mix(mix(G(0,0,0),G(1,0,0),u),mix(G(0,1,0),G(1,1,0),u),w),mix(mix(G(0,0,1),G(1,0,1),u),mix(G(0,1,1),G(1,1,1),u),w),t);}
static float wor(float x,float y,float z,int P,int s){int i=floorf(x),j=floorf(y),k=floorf(z);float b=9;for(int c=-1;c<2;c++)for(int e=-1;e<2;e++)for(int a=-1;a<2;a++){int X=i+a,Y=j+e,Z=k+c;unsigned h=hsh(((X%P)+P)%P,((Y%P)+P)%P,((Z%P)+P)%P,s);float dx=X+(h&1023)/1023.f-x,dy=Y+((h>>10)&1023)/1023.f-y,dz=Z+((h>>20)&1023)/1023.f-z,d=dx*dx+dy*dy+dz*dz;if(d<b)b=d;}return sqrtf(b);}
static void noise(void){PN=malloc(N*N*N*4);WN=malloc(N*N*N*4);
 #pragma omp parallel for
 for(int k=0;k<N;k++)for(int j=0;j<N;j++)for(int i=0;i<N;i++){float x=(i+.5f)/N,y=(j+.5f)/N,z=(k+.5f)/N;PN[(k*N+j)*N+i]=per(x*8,y*8,z*8,8,1)*1.25f;
  WN[(k*N+j)*N+i]=1-wor(x*6,y*6,z*6,6,4)*1.15f;}}
static inline float tri(const float*A,float x,float y,float z){x*=N;y*=N;z*=N;int i=floorf(x),j=floorf(y),k=floorf(z);float fx=x-i,fy=y-j,fz=z-k;int a=i&(N-1),b=(i+1)&(N-1),c=(j&(N-1))*N,d=((j+1)&(N-1))*N,e=(k&(N-1))*N*N,f=((k+1)&(N-1))*N*N;
 return mix(mix(mix(A[e+c+a],A[e+c+b],fx),mix(A[e+d+a],A[e+d+b],fx),fy),mix(mix(A[f+c+a],A[f+c+b],fx),mix(A[f+d+a],A[f+d+b],fx),fy),fz);}
// several sizes of heap together
static inline float heap(float x,float y,float z,int n){float f=0,a=.60f,t=0;for(int i=0;i<n;i++){f+=a*tri(WN,x,y,z);t+=a;a*=.52f;x=x*2.07f+.31f;y=y*2.07f+.17f;z=z*2.07f+.53f;}return f/t;}
static inline float two(float x,float y,float z){return tri(PN,x,y,z)+.5f*tri(PN,x*2.1f+.3f,y*2.1f+.7f,z*2.1f+.1f);}
// --- clouds ---
typedef struct{float lo,hi,ext,g1,g2,mixg,amb;int steps;}Layer;
static Layer LY[3]={{4200,4900,.0105f,.72f,-.12f,.72f,1.0f,40},{9200,10200,.00055f,.80f,.05f,.80f,1.0f,18},{6300,7100,.0030f,.78f,-.06f,.76f,1.0f,26}};
static float COV0=.50f,COV1=.50f,COV2=.44f,WX=.0f,WZ=.0f,CS=1.f,VEIL=0.f,PIX=.002f,SOFTE=3.4f,DOME=1.f,WARP=260.f,CLEAR=.34f,N2=9000,TILT2=.30f,HV=2.4f,WS=.57f,WC=.82f,FAN=35.f,W2=.6f,C2=.8f,FAN2=36.f,F2=.60f,TILT=.30f,CELL=.55f;
// a wave shorter than the picture can show is left out
static inline float fits(float wave,float d){return ss(1.6f,4.f,wave/(d*PIX+1e-3f));}
// p in metres: x to the right of where the page looks, z towards it; h: height over the sea
static float dens(int L,float x,float z,float h,int fine){
 Layer*l=&LY[L];float D0=sqrtf(x*x+z*z+h*h);float q=(h-l->lo)/(l->hi-l->lo);if(q<=0||q>=1)return 0;x+=WX;z+=WZ;
 if(L==0){ // altocumulus: a wide sheet, torn and curdled, thin enough in most places for light to come through
  float big=two(x/61000+.13f,z/61000+.37f,.21f)*1.0f+two(x/23000+.4f,z/23000,.71f)*.55f,c=COV0+big*.60f;c+=TILT*(ss(-26000,22000,-x)-.5f)-CLEAR*ss(4000,26000,x)*ss(13000,30000,D0);if(c<.10f)return 0;
  float wx=two(x/11000,z/11000,.3f),wz=two(x/11000+.5f,z/11000+.2f,.6f),a=(x+wx*WARP)*.80f+(z+wz*WARP)*.60f,b=-(x+wx*WARP)*.60f+(z+wz*WARP)*.80f,hh=h*HV;
  // many sizes at once, each about half the one before, stretched a little along the wind
  float f=0,am=1,sum=0,la=2700*CS*8,lb=1500*CS*8;for(int o=0;o<(fine?7:4);o++){float k=fits(lb/14.f,D0);if(k<=0){sum+=am*.5f;break;}float n=two(a/la+o*.37f,b/lb+o*.61f,hh/lb+o*.17f);f+=am*k*n;sum+=am*.5f;am*=.60f;la*=.43f;lb*=.43f;}
  float cell=heap(a/(11000*CS),b/(7200*CS),hh/14000+.1f,3)*.60f+(fine?heap(a/(4300*CS),b/(3100*CS),hh/5200+.4f,3)*fits(3100*CS/14.f,D0)*.30f:.11f);
  // a heap is thickest in its middle and rounds off to nothing at its edges, above more than below
  float m=q<.30f?(.30f-q)/.30f:(q-.30f)/.70f,d=f*.62f+(cell-.42f)*CELL+c-.50f-(q<.30f?.16f:.34f)*DOME*powf(m,1.7f);return d<=0?0:cl(d*SOFTE*(.30f+d*2.4f),0,1.3f);}
 if(L==1){ // cirrus: ice falling out of the wind, drawn into long threads. Lower down it has been left further behind.
  float fall=(h-l->lo)*7.f;float wx=tri(PN,x/80000,z/80000,.15f)*2600,wz=tri(PN,x/80000+.3f,z/80000+.7f,.45f)*2600,a=(x+wx)*WS+(z+wz)*WC+fall,b=-(x+wx)*WC+(z+wz)*WS;
  float m=two(a/90000+.2f,b/38000+.6f,.35f)*1.0f+.5f*tri(PN,a/38000,b/15000,.9f),bend_=tri(PN,a/60000,b/60000,.62f)*600;b+=bend_;
  float f=tri(PN,a/52000,b/9000,.4f)*.8f+tri(PN,a/26000+.3f,b/4100,.7f)*.5f*fits(4100/8.f,D0)+tri(PN,a/13000,b/1900,.2f)*.32f*fits(1900/8.f,D0)+tri(PN,a/7000,b/900,.9f)*.20f*fits(900/8.f,D0)+tri(PN,a/3800,b/430,.55f)*.11f*fits(430/8.f,D0);
  float d=f*.80f+m*.70f+COV1-.52f;float w=ss(0,.3f,q)*ss(1,.5f,q);d*=w;return VEIL*(.75f+.5f*m)*w+(d<=0?0:cl(d*d*2.6f+d*.35f,0,1.4f));}
 if(COV2<=0)return 0;
 // long streaks: a middle sheet combed out by the wind until it is all fibres, running away to one point low over the water
 float dist=sqrtf(x*x+z*z),far=ss(N2,N2*2.2f,dist);if(far<=0)return 0;
 float X=x+tri(PN,x/90000+.1f,z/90000+.3f,.25f)*3000+tri(PN,x/26000+.6f,z/26000,.55f)*900,Z=z+tri(PN,x/90000+.5f,z/90000+.8f,.65f)*3000,a=X*W2+Z*C2+(h-l->lo)*5.f,b=-X*C2+Z*W2;
 float big=two(a/150000+.12f,b/52000+.55f,.35f)*1.1f+tri(PN,a/52000,b/17000,.15f)*.6f,c=COV2+big*.62f+TILT2*(ss(-30000,26000,x)-.5f);c*=far;if(c<.05f)return 0;
 float f=tri(PN,a/62000,b/9000,.4f)*.80f+tri(PN,a/34000+.3f,b/4300,.7f)*.56f*fits(4300/8.f,D0)+tri(PN,a/17000,b/2000,.2f)*.40f*fits(2000/8.f,D0)+tri(PN,a/8600,b/940,.9f)*.27f*fits(940/8.f,D0)+tri(PN,a/4300,b/440,.55f)*.17f*fits(440/8.f,D0)+tri(PN,a/2200,b/210,.05f)*.10f*fits(210/8.f,D0);
 float d=f*F2+c-.50f,w=ss(0,.35f,q)*ss(1,.45f,q);return d<=0?0:cl(d*(.35f+d*1.9f),0,1.2f)*w;}
static inline float hgt(V P){return sqrtf(P.x*P.x+(P.y+RG)*(P.y+RG)+P.z*P.z)-RG;}
static float shell(float h,float mu,float R){float r=RG+h,d=r*r*(mu*mu-1)+(RG+R)*(RG+R);return d<0?-1:-r*mu+sqrtf(d);}
static float MSC=1.f;
static void cloud(int L,V d,float jit,V*C,V*T_,float*far){
 // C: light from the cloud as it stands; T_: what gets past it; far: how far off it is
 Layer*l=&LY[L];float a=shell(2,d.y,l->lo),b=shell(2,d.y,l->hi);*C=v(0,0,0);*T_=v(1,1,1);*far=0;if(a<0||a>260000)return;float len=b-a;int n=l->steps;if(len>40000)len=40000;float dt=len/n,T=1,W=0,Dm=0;V S=v(0,0,0);
 float cs=dot(d,SUN);
 for(int i=0;i<n&&T>.004f;i++){
  float t=a+(i+jit)*dt;V P=mul(d,t);float h=hgt(P),x=P.x,z=-P.z;float D=dens(L,x,z,h,1);if(D<=0)continue;float se=D*l->ext,st=expf(-se*dt);
  // towards the sun, in lengthening steps
  float od=0,q=0;static const float SL[7]={60,130,260,520,1000,1900,3400};for(int k=0;k<7;k++){float u=q+SL[k]*.5f;q+=SL[k];V Q=add(P,mul(SUN,u));od+=dens(L,Q.x,-Q.z,hgt(Q),k<3)*SL[k];}od*=l->ext;
  float r=RG+h;V U=v(P.x/r,(P.y+RG)/r,P.z/r);float ms=dot(U,SUN);V Ts=trans(r,ms);
  // light that has bounced about inside the cloud goes further and forgets its direction
  float I=0,aa=1,bb=1,cc=1;for(int k=0;k<4;k++){float ph=l->mixg*hg(cs,l->g1*cc)+(1-l->mixg)*hg(cs,l->g2*cc);I+=aa*expf(-od*bb)*ph;aa*=.62f*MSC;bb*=.36f;cc*=.62f;}
  float pow_=1-.55f*expf(-se*170);V sun=mul(Ts,I*pow_*1.0f);
  // from the rest of the sky: cool from above, warm from the horizon under it
  float q_=(h-l->lo)/(l->hi-l->lo);V up=multi(h+1200,ms),dn=multi(400,dot(norm(add(U,mul(SUN,.6f))),SUN));float ao=.35f+.65f*q_;V am=add(mul(up,ao*l->amb*1.15f),mul(dn,(1-q_)*.55f*l->amb));
  V J=add(sun,am);S=add(S,mul(J,T*(1-st)));W+=T*(1-st);Dm+=T*(1-st)*t;T*=st;}
 if(W>1e-5f){*far=Dm/W;*C=had(S,ESUN);}*T_=v(T,T,T);}
int main(int c,char**A){
 int W=atoi(A[1]),H=atoi(A[2]);float ex=1;int only=-1;
 if(c>4){FILE*f=fopen(A[4],"r");char k[32];float x;while(f&&fscanf(f,"%31s %f",k,&x)==2){
  #define P(n,V_) if(!strcmp(k,n))V_=x;
  P("sunel",SUNEL)P("sunaz",SUNAZ)P("haze",HAZE)P("ozone",OZ)P("gm",gM)P("cov0",COV0)P("cov1",COV1)P("cov2",COV2)P("ext0",LY[0].ext)P("ext1",LY[1].ext)P("ext2",LY[2].ext)P("wx",WX)P("wz",WZ)P("ex",ex)P("msc",MSC)P("amb0",LY[0].amb)P("amb1",LY[1].amb)P("amb2",LY[2].amb)P("only",only)P("cs",CS)P("veil",VEIL)P("soft",SOFTE)P("warp",WARP)P("clear",CLEAR)P("steps0",LY[0].steps)P("near2",N2)P("tilt2",TILT2)P("lo2",LY[2].lo)P("hi2",LY[2].hi)P("dome",DOME)P("hv",HV)P("fan",FAN)P("fan2",FAN2)P("f2",F2)P("tilt",TILT)P("cell",CELL)P("lo0",LY[0].lo)P("hi0",LY[0].hi)P("sr",ESUN.x)P("sg",ESUN.y)P("sb",ESUN.z)
 }if(f)fclose(f);}
 WS=sinf(FAN*PI/180);WC=cosf(FAN*PI/180);W2=sinf(FAN2*PI/180);C2=cosf(FAN2*PI/180);PIX=2*PI*2.f/3.6269f/W*.5f*2;float az=SUNAZ*PI/180,el=SUNEL*PI/180;SUN=v(sinf(az)*cosf(el),sinf(el),-cosf(az)*cosf(el));tables();noise();
 float*o=calloc(W*H,12);int X0=0,X1=W,Y0=0,Y1=H;if(c>8){X0=atof(A[5])*W;X1=atof(A[6])*W;Y0=atof(A[7])*H;Y1=atof(A[8])*H;}const float K=2,SK=sinhf(2);
 #pragma omp parallel for schedule(dynamic,2)
 for(int j=Y0;j<Y1;j++)for(int i=X0;i<X1;i++){
  float s=(i+.5f)/W*2-1,phi=PI*sinhf(K*s)/SK,vv=1-(j+.5f)/H,e=(vv<.8f?vv/.8f*45:45+(vv-.8f)/.2f*45)*PI/180;V d=v(sinf(phi)*cosf(e),sinf(e),-cosf(phi)*cosf(e));
  V B=sky(d,2,0,0);
  float jit=((hsh(i,j,7,3)>>4)&1023)/1023.f;V R=B;
  int ord[3]={1,2,0};for(int q=0;q<3;q++){int L=ord[q];if(only>=0&&only!=L)continue;V C,T;float fd;cloud(L,d,jit,&C,&T,&fd);if(fd<=0)continue;V Ta,Sa=sky(d,2,fd,&Ta);V front=add(had(C,Ta),mul(Sa,1-T.x));R=add(front,mul(R,T.x));}
  float*p=o+(j*W+i)*3;p[0]=R.x*ex;p[1]=R.y*ex;p[2]=R.z*ex;}
 float*q=malloc(W*H*12);memcpy(q,o,W*H*12);
 #pragma omp parallel for
 for(int j=Y0+1;j<Y1-1;j++)for(int i=X0+1;i<X1-1;i++){float Y[9];int n=0,id[9];for(int b=-1;b<2;b++)for(int a=-1;a<2;a++){int k=(j+b)*W+i+a;Y[n]=q[k*3]+q[k*3+1]+q[k*3+2];id[n++]=k;}
  float me=Y[4];for(int a=1;a<9;a++){float y=Y[a];int d=id[a],b=a-1;while(b>=0&&Y[b]>y){Y[b+1]=Y[b];id[b+1]=id[b];b--;}Y[b+1]=y;id[b+1]=d;}
  float k=ss(.03f,.10f,fabsf(me-Y[4])/(Y[4]+1e-6f));if(k>0)for(int c_=0;c_<3;c_++)o[(j*W+i)*3+c_]=mix(q[(j*W+i)*3+c_],q[id[4]*3+c_],k);}
 FILE*f=fopen(A[3],"wb");fwrite(o,12,W*H,f);fclose(f);return 0;}
