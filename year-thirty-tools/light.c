// light.c  follows light and rain about the house and its trees. gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC light.c -o light.so -lm
#include "bvh.h"
static const float*AL;static const uint8_t*LF;static float SL[3],SD[3];static const float*SKY;static int SW,SH;static float GR[3]={.075f,.080f,.045f};
void scene(const float*al,const uint8_t*lf,const float*sl,const float*sd,const float*sky,int sw,int sh){AL=al;LF=lf;memcpy(SL,sl,12);memcpy(SD,sd,12);SKY=sky;SW=sw;SH=sh;}
static inline uint32_t rnd(uint32_t*s){uint32_t x=*s;x^=x<<13;x^=x>>17;x^=x<<5;return*s=x;}static inline float fr(uint32_t*s){return(rnd(s)>>8)*(1.f/16777216.f);}
static inline void frame(const float*n,float*a,float*b){float s=n[2]>=0?1:-1,q=-1/(s+n[2]),r=n[0]*n[1]*q;a[0]=1+s*n[0]*n[0]*q;a[1]=s*r;a[2]=-s*n[0];b[0]=r;b[1]=s+n[1]*n[1]*q;b[2]=-n[1];}
static inline void sky(const float*d,float*o){if(d[1]<=.0f){for(int k=0;k<3;k++)o[k]=GR[k]*3.f;return;}float u=atan2f(d[0],-d[2])*(1/6.2831853f);u-=floorf(u);float v=1-asinf(d[1]>1?1:d[1])*(2/3.14159265f);int i=(int)(u*SW)%SW,j=(int)(v*SH);j=j<0?0:j>=SH?SH-1:j;const float*q=SKY+3*(j*SW+i);o[0]=q[0];o[1]=q[1];o[2]=q[2];}
static inline void cosdir(const float*n,float u,float v,float*d){float a[3],b[3];frame(n,a,b);float r=sqrtf(u),f=6.2831853f*v,x=r*cosf(f),y=r*sinf(f),z=sqrtf(1-u);for(int k=0;k<3;k++)d[k]=a[k]*x+b[k]*y+n[k]*z;}
static inline int lit(const float*p,uint32_t*s){float a[3],b[3],d[3];frame(SD,a,b);float r=.0085f*sqrtf(fr(s)),f=6.2831853f*fr(s);for(int k=0;k<3;k++)d[k]=SD[k]+(a[k]*cosf(f)+b[k]*sinf(f))*r;Hit h;return !cast(p,d,400,0,1,&h);}
// what comes along a ray, by up to four more meetings
static void along(const float*o0,const float*d0,uint32_t*s,float*L){
 float o[3]={o0[0],o0[1],o0[2]},d[3]={d0[0],d0[1],d0[2]},T[3]={1,1,1};L[0]=L[1]=L[2]=0;
 for(int b=0;b<5;b++){Hit h;h.t=1e9f;if(!cast(o,d,2000,0,0,&h)){float q[3];sky(d,q);for(int k=0;k<3;k++)L[k]+=T[k]*q[k];return;}
  float n[3]={nrm[h.k][0],nrm[h.k][1],nrm[h.k][2]},c=n[0]*d[0]+n[1]*d[1]+n[2]*d[2];if(c>0){n[0]=-n[0];n[1]=-n[1];n[2]=-n[2];}
  float a[3]={AL[3*h.k],AL[3*h.k+1],AL[3*h.k+2]};float p[3];for(int k=0;k<3;k++)p[k]=o[k]+d[k]*h.t;float nl=n[0]*SD[0]+n[1]*SD[1]+n[2]*SD[2];int leaf=LF[h.k];
  if(leaf||nl>0){float q[3];float sg=nl>0?1:-1;for(int k=0;k<3;k++)q[k]=p[k]+n[k]*.003f*sg;if(lit(q,s)){for(int k=0;k<3;k++)L[k]+=T[k]*SL[k]*(leaf?a[k]*(nl>0?.60f*nl:-.55f*nl*(k==1?1.12f:k==0?1.0f:.5f)):a[k]*nl);}}
  int thr=leaf&&fr(s)<.42f;if(thr){n[0]=-n[0];n[1]=-n[1];n[2]=-n[2];}
  for(int k=0;k<3;k++)T[k]*=a[k]*(leaf?(thr&&k==2?.7f:1.05f):1);float m=fmaxf(T[0],fmaxf(T[1],T[2]));if(b>1){float g=m<.05f?.05f:m>.95f?.95f:m;g=fminf(1,g*3);if(fr(s)>g)return;for(int k=0;k<3;k++)T[k]/=g;}
  cosdir(n,fr(s),fr(s),d);for(int k=0;k<3;k++)o[k]=p[k]+n[k]*.003f;}
}
// light arriving on places that face one way, over pi
void faces(const float*P,const float*N_,int n,int m,float clampto,float*E,int seed){
#pragma omp parallel for schedule(dynamic,256)
 for(int i=0;i<n;i++){uint32_t s=(uint32_t)(i*2654435761u+seed*40503u)|1;rnd(&s);rnd(&s);float j0=fr(&s),j1=fr(&s),e[3]={0,0,0};const float*nn=N_+3*i;for(int q=0;q<m;q++){float u=(q+j0)/m,v=j1+q*.6180339887f;v-=floorf(v);float d[3],L[3];cosdir(nn,u,v,d);along(P+3*i,d,&s,L);for(int k=0;k<3;k++)e[k]+=fminf(L[k],clampto);}for(int k=0;k<3;k++)E[3*i+k]=e[k]/m;}}
// light at places in the air: how much from all round, and from which side
void round_(const float*P,int n,int m,float clampto,float*A,float*B,int seed){
#pragma omp parallel for schedule(dynamic,64)
 for(int i=0;i<n;i++){uint32_t s=(uint32_t)(i*2654435761u+seed*9973u)|1;rnd(&s);rnd(&s);float j0=fr(&s),j1=fr(&s),e[3]={0,0,0},g[3]={0,0,0};for(int q=0;q<m;q++){float z=1-2*(q+j0)/m,v=j1+q*.6180339887f,r=sqrtf(fmaxf(0,1-z*z));v-=floorf(v);float d[3]={r*cosf(6.2831853f*v),z,r*sinf(6.2831853f*v)},L[3];along(P+3*i,d,&s,L);for(int k=0;k<3;k++){L[k]=fminf(L[k],clampto);e[k]+=L[k];}float l=.2126f*L[0]+.7152f*L[1]+.0722f*L[2];for(int k=0;k<3;k++)g[k]+=l*d[k];}
  float l=.2126f*e[0]+.7152f*e[1]+.0722f*e[2]+1e-6f;for(int k=0;k<3;k++){A[3*i+k]=e[k]/m;B[3*i+k]=2*g[k]/l;}}}
// how much of the sun gets into each box of air
void shafts(const float*P,int n,int m,float half,uint8_t*O,int seed){
#pragma omp parallel for schedule(dynamic,512)
 for(int i=0;i<n;i++){uint32_t s=(uint32_t)(i*2654435761u+seed*3571u)|1;rnd(&s);rnd(&s);int c=0;for(int q=0;q<m;q++){float p[3];for(int k=0;k<3;k++)p[k]=P[3*i+k]+(fr(&s)*2-1)*half;c+=lit(p,&s);}O[i]=(uint8_t)(c*255/m);}}
// what is seen from a place along a way, softly
void gaze(const float*P,const float*D,int n,int m,float spread,float clampto,float*O,float*V,int seed){
#pragma omp parallel for schedule(dynamic,256)
 for(int i=0;i<n;i++){uint32_t s=(uint32_t)(i*2654435761u+seed*6151u)|1;rnd(&s);rnd(&s);float a[3],b[3],e[3]={0,0,0},v=0;const float*c=D+3*i;frame(c,a,b);for(int q=0;q<m;q++){float r=spread*sqrtf(fr(&s)),f=6.2831853f*fr(&s),d[3],L[3];for(int k=0;k<3;k++)d[k]=c[k]+(a[k]*cosf(f)+b[k]*sinf(f))*r;float l=1/sqrtf(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]);for(int k=0;k<3;k++)d[k]*=l;Hit h;h.t=1e9f;if(!cast(P+3*i,d,2000,0,0,&h)&&d[1]>0){v+=1;continue;}along(P+3*i,d,&s,L);for(int k=0;k<3;k++)e[k]+=fminf(L[k],clampto);}for(int k=0;k<3;k++)O[3*i+k]=e[k]/m;V[i]=v/m;}}
// how much of a set of beams reaches each place: D the way each beam comes from, w how strong. flow 1: rain, which counts by how much of it is swept up
void beams(const float*P,const float*N_,int n,const float*D,const float*w,int nb,int jitter,float*O,int seed){
#pragma omp parallel for schedule(dynamic,256)
 for(int i=0;i<n;i++){uint32_t s=(uint32_t)(i*2654435761u+seed*7919u)|1;rnd(&s);rnd(&s);float t=0;const float*nn=N_+3*i;for(int b=0;b<nb;b++){const float*c=D+3*b;float d[3];float a[3],e[3];frame(c,a,e);float r=jitter*.0175f*sqrtf(fr(&s)),f=6.2831853f*fr(&s);for(int k=0;k<3;k++)d[k]=c[k]+(a[k]*cosf(f)+e[k]*sinf(f))*r;float l=1/sqrtf(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]);for(int k=0;k<3;k++)d[k]*=l;float q=d[0]*nn[0]+d[1]*nn[1]+d[2]*nn[2];if(q<=0)continue;Hit h;if(!cast(P+3*i,d,300,0,1,&h))t+=q*w[b];}O[i]=t;}}
// which triangles can be seen from any of these places
void seen(const float*E_,int n,int rays,const float*C,uint8_t*S){
#pragma omp parallel for schedule(dynamic,1)
 for(int i=0;i<n;i++){uint32_t s=(uint32_t)(i*2654435761u)|1;rnd(&s);rnd(&s);const float*e=E_+3*i,*c=C+5*i;float f[3]={c[0],c[1],c[2]},r[3]={f[2]*-1,0,f[0]},l=1/sqrtf(r[0]*r[0]+r[2]*r[2]);r[0]*=l;r[2]*=l;float u[3]={-(r[1]*f[2]-r[2]*f[1]),-(r[2]*f[0]-r[0]*f[2]),-(r[0]*f[1]-r[1]*f[0])};if(u[1]<0){u[0]=-u[0];u[1]=-u[1];u[2]=-u[2];}
  for(int q=0;q<rays;q++){float x=(fr(&s)*2-1)*c[3],y=(fr(&s)*2-1)*c[4],d[3];for(int k=0;k<3;k++)d[k]=f[k]+r[k]*x+u[k]*y;float m=1/sqrtf(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]);for(int k=0;k<3;k++)d[k]*=m;Hit h;h.t=1e9f;if(cast(e,d,400,0,0,&h))S[h.k]=1;}}}
void drop(void){free(ord);free(bl);free(bh);free(mid);free(nrm);}
