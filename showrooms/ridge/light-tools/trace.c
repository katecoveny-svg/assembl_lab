// Follows light through the house: sun and sky from outside, and its own lamps. gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC
#include <immintrin.h>
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <stdio.h>
#define W 8
typedef struct{float b[6][W];int32_t child[W],leaf[W];}__attribute__((aligned(32))) Node;
typedef struct{float v[9][W];int32_t id[W],mask[W];}__attribute__((aligned(32))) Tri8;
static Node*N;static int nN,cN;static Tri8*T;static int nT,cT;
static const float*P;static const int32_t*IX;static const int32_t*MK;static int nTri;
static float(*nrm)[3];
static int*ord;static float(*bl)[3],(*bh)[3],(*mid)[3];
typedef struct{float l[3],h[3];int s,c;}Box;
static void bound(Box*x){for(int a=0;a<3;a++){x->l[a]=1e9f;x->h[a]=-1e9f;}for(int i=x->s;i<x->s+x->c;i++){int t=ord[i];for(int a=0;a<3;a++){if(bl[t][a]<x->l[a])x->l[a]=bl[t][a];if(bh[t][a]>x->h[a])x->h[a]=bh[t][a];}}}
static float area(const float*l,const float*h){float x=h[0]-l[0],y=h[1]-l[1],z=h[2]-l[2];return x<0?0:x*y+y*z+z*x;}
static int split(const Box*x,Box*a,Box*b){
 if(x->c<=1)return 0;float ml[3]={1e9f,1e9f,1e9f},mh[3]={-1e9f,-1e9f,-1e9f};for(int i=x->s;i<x->s+x->c;i++)for(int k=0;k<3;k++){float m=mid[ord[i]][k];if(m<ml[k])ml[k]=m;if(m>mh[k])mh[k]=m;}
 float best=1e30f;int ba=-1,bc=0;enum{B=16};
 for(int k=0;k<3;k++){float w=mh[k]-ml[k];if(w<1e-6f)continue;int cnt[B]={0};float l[B][3],h[B][3];for(int i=0;i<B;i++)for(int a_=0;a_<3;a_++){l[i][a_]=1e9f;h[i][a_]=-1e9f;}
  float s=B*.9999f/w;for(int i=x->s;i<x->s+x->c;i++){int t=ord[i],q=(int)((mid[t][k]-ml[k])*s);cnt[q]++;for(int a_=0;a_<3;a_++){if(bl[t][a_]<l[q][a_])l[q][a_]=bl[t][a_];if(bh[t][a_]>h[q][a_])h[q][a_]=bh[t][a_];}}
  float ra[B];int rn[B];float L[3]={1e9f,1e9f,1e9f},H[3]={-1e9f,-1e9f,-1e9f};int n=0;for(int i=B-1;i>0;i--){n+=cnt[i];for(int a_=0;a_<3;a_++){if(l[i][a_]<L[a_])L[a_]=l[i][a_];if(h[i][a_]>H[a_])H[a_]=h[i][a_];}ra[i]=area(L,H);rn[i]=n;}
  for(int a_=0;a_<3;a_++){L[a_]=1e9f;H[a_]=-1e9f;}n=0;for(int i=0;i<B-1;i++){n+=cnt[i];for(int a_=0;a_<3;a_++){if(l[i][a_]<L[a_])L[a_]=l[i][a_];if(h[i][a_]>H[a_])H[a_]=h[i][a_];}if(!n||!rn[i+1])continue;float c=area(L,H)*((n+7)/8)+ra[i+1]*((rn[i+1]+7)/8);if(c<best){best=c;ba=k;bc=i;}}}
 int i=x->s,j=x->s+x->c-1;if(ba>=0){float s=B*.9999f/(mh[ba]-ml[ba]);while(i<=j){int t=ord[i];if((int)((mid[t][ba]-ml[ba])*s)<=bc)i++;else{ord[i]=ord[j];ord[j]=t;j--;}}}
 if(i==x->s||i==x->s+x->c)i=x->s+x->c/2;a->s=x->s;a->c=i-x->s;b->s=i;b->c=x->s+x->c-i;bound(a);bound(b);return 1;}
static int leaf(const Box*x){if(nT==cT){cT=cT?cT*2:4096;Tri8*q=aligned_alloc(32,sizeof(Tri8)*cT);memcpy(q,T,sizeof(Tri8)*nT);free(T);T=q;}Tri8*t=&T[nT];memset(t,0,sizeof*t);for(int i=0;i<W;i++){t->id[i]=-1;t->mask[i]=-1;}
 for(int i=0;i<x->c;i++){int k=ord[x->s+i];const float*a=P+3*IX[3*k],*b=P+3*IX[3*k+1],*c=P+3*IX[3*k+2];for(int e=0;e<3;e++){t->v[e][i]=a[e];t->v[3+e][i]=b[e]-a[e];t->v[6+e][i]=c[e]-a[e];}t->id[i]=k;t->mask[i]=MK[k];}return nT++;}
static int node(const Box*x){
 if(nN==cN){cN=cN?cN*2:4096;Node*q=aligned_alloc(32,sizeof(Node)*cN);memcpy(q,N,sizeof(Node)*nN);free(N);N=q;}int me=nN++;Box ch[W];int n=1;ch[0]=*x;
 while(n<W){int bi=-1;float ba=-1;for(int i=0;i<n;i++)if(ch[i].c>W){float a=area(ch[i].l,ch[i].h);if(a>ba){ba=a;bi=i;}}if(bi<0)break;Box a,b;if(!split(&ch[bi],&a,&b))break;ch[bi]=a;ch[n++]=b;}
 Node q;for(int i=0;i<W;i++){for(int a=0;a<3;a++){q.b[a][i]=i<n?ch[i].l[a]:1e9f;q.b[3+a][i]=i<n?ch[i].h[a]:-1e9f;}q.child[i]=-1;q.leaf[i]=0;}
 for(int i=0;i<n;i++){if(ch[i].c<=W){q.child[i]=leaf(&ch[i]);q.leaf[i]=1;}else q.child[i]=node(&ch[i]);}N[me]=q;return me;}
void build(const float*p,const int32_t*ix,const int32_t*mk,int n){P=p;IX=ix;MK=mk;nTri=n;ord=malloc(4*n);bl=malloc(12*n);bh=malloc(12*n);mid=malloc(12*n);nrm=malloc(12*n);
 for(int i=0;i<n;i++){ord[i]=i;const float*a=p+3*ix[3*i],*b=p+3*ix[3*i+1],*c=p+3*ix[3*i+2];float e[3],f[3];for(int k=0;k<3;k++){bl[i][k]=fminf(a[k],fminf(b[k],c[k]))-1e-5f;bh[i][k]=fmaxf(a[k],fmaxf(b[k],c[k]))+1e-5f;mid[i][k]=(bl[i][k]+bh[i][k])*.5f;e[k]=b[k]-a[k];f[k]=c[k]-a[k];}
  float x=e[1]*f[2]-e[2]*f[1],y=e[2]*f[0]-e[0]*f[2],z=e[0]*f[1]-e[1]*f[0],l=sqrtf(x*x+y*y+z*z)+1e-20f;nrm[i][0]=x/l;nrm[i][1]=y/l;nrm[i][2]=z/l;}
 Box r;r.s=0;r.c=n;bound(&r);nN=nT=0;node(&r);}
typedef struct{float t,u,v;int k;}Hit;
// skip: kinds of thing this ray goes straight through
static inline int cast(const float*o,const float*d,float far_,int skip,int any,Hit*h){
 float ix=1/(fabsf(d[0])>1e-9f?d[0]:1e-9f),iy=1/(fabsf(d[1])>1e-9f?d[1]:1e-9f),iz=1/(fabsf(d[2])>1e-9f?d[2]:1e-9f);int sx=ix<0?3:0,sy=iy<0?3:0,sz=iz<0?3:0;
 __m256 ox=_mm256_set1_ps(o[0]),oy=_mm256_set1_ps(o[1]),oz=_mm256_set1_ps(o[2]),IXv=_mm256_set1_ps(ix),IYv=_mm256_set1_ps(iy),IZv=_mm256_set1_ps(iz),dx=_mm256_set1_ps(d[0]),dy=_mm256_set1_ps(d[1]),dz=_mm256_set1_ps(d[2]);
 struct{int n;float t;}st[96];int sp=0;st[sp].n=0;st[sp++].t=0;float best=far_;h->k=-1;
 while(sp){sp--;if(st[sp].t>=best)continue;int e=st[sp].n;
  if(e<0){const Tri8*t=&T[~e];
   __m256 e1x=_mm256_load_ps(t->v[3]),e1y=_mm256_load_ps(t->v[4]),e1z=_mm256_load_ps(t->v[5]),e2x=_mm256_load_ps(t->v[6]),e2y=_mm256_load_ps(t->v[7]),e2z=_mm256_load_ps(t->v[8]);
   __m256 px=_mm256_fmsub_ps(dy,e2z,_mm256_mul_ps(dz,e2y)),py=_mm256_fmsub_ps(dz,e2x,_mm256_mul_ps(dx,e2z)),pz=_mm256_fmsub_ps(dx,e2y,_mm256_mul_ps(dy,e2x));
   __m256 det=_mm256_fmadd_ps(e1x,px,_mm256_fmadd_ps(e1y,py,_mm256_mul_ps(e1z,pz))),inv=_mm256_div_ps(_mm256_set1_ps(1),det);
   __m256 tx=_mm256_sub_ps(ox,_mm256_load_ps(t->v[0])),ty=_mm256_sub_ps(oy,_mm256_load_ps(t->v[1])),tz=_mm256_sub_ps(oz,_mm256_load_ps(t->v[2]));
   __m256 u=_mm256_mul_ps(_mm256_fmadd_ps(tx,px,_mm256_fmadd_ps(ty,py,_mm256_mul_ps(tz,pz))),inv);
   __m256 qx=_mm256_fmsub_ps(ty,e1z,_mm256_mul_ps(tz,e1y)),qy=_mm256_fmsub_ps(tz,e1x,_mm256_mul_ps(tx,e1z)),qz=_mm256_fmsub_ps(tx,e1y,_mm256_mul_ps(ty,e1x));
   __m256 v=_mm256_mul_ps(_mm256_fmadd_ps(dx,qx,_mm256_fmadd_ps(dy,qy,_mm256_mul_ps(dz,qz))),inv),tt=_mm256_mul_ps(_mm256_fmadd_ps(e2x,qx,_mm256_fmadd_ps(e2y,qy,_mm256_mul_ps(e2z,qz))),inv);
   __m256 z0=_mm256_setzero_ps(),m=_mm256_and_ps(_mm256_cmp_ps(u,z0,_CMP_GE_OQ),_mm256_cmp_ps(v,z0,_CMP_GE_OQ));m=_mm256_and_ps(m,_mm256_cmp_ps(_mm256_add_ps(u,v),_mm256_set1_ps(1),_CMP_LE_OQ));m=_mm256_and_ps(m,_mm256_and_ps(_mm256_cmp_ps(tt,_mm256_set1_ps(1e-4f),_CMP_GT_OQ),_mm256_cmp_ps(tt,_mm256_set1_ps(best),_CMP_LT_OQ)));
   __m256i mk=_mm256_and_si256(_mm256_load_si256((const __m256i*)t->mask),_mm256_set1_epi32(skip));m=_mm256_and_ps(m,_mm256_castsi256_ps(_mm256_cmpeq_epi32(mk,_mm256_setzero_si256())));
   int bits=_mm256_movemask_ps(m);if(!bits)continue;if(any){h->k=0;return 1;}
   float ta[8],ua[8],va[8];_mm256_storeu_ps(ta,tt);_mm256_storeu_ps(ua,u);_mm256_storeu_ps(va,v);while(bits){int i=__builtin_ctz(bits);bits&=bits-1;if(ta[i]<best){best=ta[i];h->t=best;h->u=ua[i];h->v=va[i];h->k=t->id[i];}}continue;}
  const Node*n=&N[e];
  __m256 t0=_mm256_max_ps(_mm256_max_ps(_mm256_mul_ps(_mm256_sub_ps(_mm256_load_ps(n->b[0+sx]),ox),IXv),_mm256_mul_ps(_mm256_sub_ps(_mm256_load_ps(n->b[1+sy]),oy),IYv)),_mm256_max_ps(_mm256_mul_ps(_mm256_sub_ps(_mm256_load_ps(n->b[2+sz]),oz),IZv),_mm256_setzero_ps()));
  __m256 t1=_mm256_min_ps(_mm256_min_ps(_mm256_mul_ps(_mm256_sub_ps(_mm256_load_ps(n->b[3-sx]),ox),IXv),_mm256_mul_ps(_mm256_sub_ps(_mm256_load_ps(n->b[4-sy]),oy),IYv)),_mm256_min_ps(_mm256_mul_ps(_mm256_sub_ps(_mm256_load_ps(n->b[5-sz]),oz),IZv),_mm256_set1_ps(best)));
  int bits=_mm256_movemask_ps(_mm256_cmp_ps(t0,t1,_CMP_LE_OQ));if(!bits)continue;float tn[8];_mm256_storeu_ps(tn,t0);int s0=sp;
  while(bits){int i=__builtin_ctz(bits);bits&=bits-1;int q=n->leaf[i]?~n->child[i]:n->child[i];float t=tn[i];int j=sp++;if(!any){while(j>s0&&st[j-1].t<t){st[j]=st[j-1];j--;}}st[j].n=q;st[j].t=t;}
 }
 return h->k>=0;}
// --- receivers and what they hold ------------------------------------------------------------------------------------------
// Every place light is kept: position, the way it faces (shading and flat). A triangle knows how to find the places at any point on it.
static const float*RP,*RN;static int nR;static const int32_t*TL;/* per triangle: kind of store (0 none, 1 picture, 2 corners), picture index */static const float*UV;/* per corner uv in pixels of its picture */static const int32_t*CR;/* per vertex: its place */
static int nPic;static const int32_t*PW,*PH;static const int32_t**PM;/* picture -> place, -1 none */static const float*VC;/* vertex colour */
void places(const float*rp,const float*rn,int n,const int32_t*tl,const float*uv,const int32_t*cr,const float*vc){RP=rp;RN=rn;nR=n;TL=tl;UV=uv;CR=cr;VC=vc;}
void pictures(int n,const int32_t*w,const int32_t*h,const int32_t**m){nPic=n;PW=w;PH=h;PM=m;}
static inline uint32_t rnd(uint32_t*s){uint32_t x=*s;x^=x<<13;x^=x>>17;x^=x<<5;return*s=x;}
static inline float fr(uint32_t*s){return(rnd(s)>>8)*(1.f/16777216.f);}
static inline void frame(const float*n,float*a,float*b){float s=n[2]>=0?1:-1,q=-1/(s+n[2]),r=n[0]*n[1]*q;a[0]=1+s*n[0]*n[0]*q;a[1]=s*r;a[2]=-s*n[0];b[0]=r;b[1]=s+n[1]*n[1]*q;b[2]=-n[1];}
// Three lights are followed at once, each with its own colour: the day, the last of the sun, and the lamps.
#define NL 3
#define LEAF 2
#define SEE 1
#define GLOW_ 4
// What there is to see from in front of the house and from behind it: day in front, day behind, dusk in front, dusk behind.
static const float*SKY[4];static int SW,SH;
void sky(int w,int h,const float**p){SW=w;SH=h;for(int i=0;i<4;i++)SKY[i]=p[i];}
static inline float step_(float a,float b,float x){x=(x-a)/(b-a);x=x<0?0:x>1?1:x;return x*x*(3-2*x);}
static inline void seen(const float*d,float*o){float u=(atan2f(d[0],d[2])+3.14159265f)*(.15915494f*SW),v=acosf(d[1]<-1?-1:d[1]>1?1:d[1])*(.31830989f*SH);int x=(int)u,y=(int)v;if(x<0)x=0;if(x>=SW)x=SW-1;if(y<0)y=0;if(y>=SH)y=SH-1;int k=3*(y*SW+x);float f=step_(-.25f,.25f,d[2]);for(int e=0;e<3;e++){o[e]+=SKY[0][k+e]*f+SKY[1][k+e]*(1-f);o[3+e]+=SKY[2][k+e]*f+SKY[3][k+e]*(1-f);}}
// How much of the sun comes through: walls stop it, leaves let some by, a different leaf each time.
static inline float through(const float*o,const float*d,int skip){Hit h;if(cast(o,d,400,skip|LEAF,1,&h))return 0;float k=1,p[3]={o[0],o[1],o[2]};for(int i=0;i<7;i++){if(!cast(p,d,400,skip|1|4|8,0,&h))return k;k*=.36f;if(k<.02f)return 0;for(int e=0;e<3;e++)p[e]+=d[e]*(h.t+.004f);}return k;}
// dir: which way the sun is, by day and at dusk. wide: half the angle it takes up, a little more than the real sun's so its edges stay soft in the picture
void suns(float*D,int m,int skip,const uint8_t*on,const float*dir,const float*wide){
#pragma omp parallel for schedule(dynamic,2048)
 for(int r=0;r<nR;r++){if(on&&!on[r])continue;uint32_t s=(uint32_t)(r*2654435761u)^77u;if(!s)s=1;for(int i=0;i<8;i++)rnd(&s);const float*p=RP+3*r,*n=RN+6*r,*f=n+3;
  for(int l=0;l<2;l++){const float*w=dir+3*l;float c=w[0]*n[0]+w[1]*n[1]+w[2]*n[2];if(c<=0||w[0]*f[0]+w[1]*f[1]+w[2]*f[2]<=0)continue;float a[3],b[3],o[3],sum=0;frame(w,a,b);for(int e=0;e<3;e++)o[e]=p[e]+f[e]*.004f;float j0=fr(&s),j1=fr(&s);
   for(int i=0;i<m;i++){float R=sqrtf((i+j0)/m)*wide[l],F=6.2831853f*(j1+i*.6180339887f),d[3];float x=R*cosf(F),y=R*sinf(F);for(int e=0;e<3;e++)d[e]=w[e]+x*a[e]+y*b[e];float q=1/sqrtf(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]);for(int e=0;e<3;e++)d[e]*=q;sum+=through(o,d,skip);if(i==5&&(sum==0||sum==6)){sum*=m/6.f;break;}}
   D[NL*r+l]+=c*sum/m;}}}
// lamps. kind 0: a small ball or a paper shade, light every way. 1: a light set in the ceiling, a cone of light downwards. 2: a strip along x, light down and forwards. 3: an upright tube
typedef struct{int kind;float c[3],r[3],i;}Lamp;
void lamps(float*D,int nl,const float*g,int m,int skip,const uint8_t*on){
 Lamp*L=malloc(sizeof(Lamp)*nl);for(int i=0;i<nl;i++){const float*q=g+8*i;L[i].kind=(int)q[0];for(int e=0;e<3;e++){L[i].c[e]=q[1+e];L[i].r[e]=q[4+e];}L[i].i=q[7];}
#pragma omp parallel for schedule(dynamic,1024)
 for(int r=0;r<nR;r++){if(on&&!on[r])continue;uint32_t s=(uint32_t)(r*2654435761u)^991u;if(!s)s=1;for(int i=0;i<8;i++)rnd(&s);const float*p=RP+3*r,*n=RN+6*r,*f=n+3;float o[3];for(int e=0;e<3;e++)o[e]=p[e]+f[e]*.004f;float all=0;
  for(int l=0;l<nl;l++){const Lamp*q=&L[l];float dx=fabsf(q->c[0]-p[0])-(q->kind==2?q->r[0]:0);if(dx<0)dx=0;float dy=q->c[1]-p[1],dz=q->c[2]-p[2],dd=dx*dx+dy*dy+dz*dz;if(q->kind==1){if(dy<=0)continue;float cd=dy/sqrtf(dd);if(q->i*(.10f*cd+step_(.70f,.93f,cd))/dd<.0035f)continue;}else if(q->i/fmaxf(dd,.02f)<.0035f)continue;
   int k=m;float h=0,ta=0,tb=0;if(q->kind==2){h=fmaxf(sqrtf(dy*dy+dz*dz),.05f);ta=atanf((q->c[0]-q->r[0]-p[0])/h);tb=atanf((q->c[0]+q->r[0]-p[0])/h);}float sum=0,j0=fr(&s),j1=fr(&s);
   for(int i=0;i<k;i++){float u=fminf(.999999f,(i+j0)/k),v=j1+i*.6180339887f;v-=floorf(v);float x[3];
    if(q->kind==0){float z=2*u-1,R=sqrtf(1-z*z),F=6.2831853f*v;x[0]=q->c[0]+q->r[0]*R*cosf(F)*.9f;x[1]=q->c[1]+q->r[1]*z*.9f;x[2]=q->c[2]+q->r[2]*R*sinf(F)*.9f;}
    else if(q->kind==1){float R=sqrtf(u)*q->r[0],F=6.2831853f*v;x[0]=q->c[0]+R*cosf(F);x[1]=q->c[1];x[2]=q->c[2]+R*sinf(F);}
    else if(q->kind==2){x[0]=p[0]+h*tanf(ta+(tb-ta)*u);/* even steps of angle: as many samples near the point as far along the strip */x[1]=q->c[1];x[2]=q->c[2]+q->r[2]*(2*v-1);}
    else{x[0]=q->c[0];x[1]=q->c[1]+q->r[1]*(2*u-1);x[2]=q->c[2];}
    float d[3]={x[0]-o[0],x[1]-o[1],x[2]-o[2]},t=sqrtf(d[0]*d[0]+d[1]*d[1]+d[2]*d[2])+1e-9f;for(int e=0;e<3;e++)d[e]/=t;float c=d[0]*n[0]+d[1]*n[1]+d[2]*n[2];if(c<=0)continue;float w=1;
    if(q->kind==1)w=.10f*d[1]+step_(.70f,.93f,d[1]);else if(q->kind==2)w=d[1]>0?d[1]*(.35f+.65f*step_(-.2f,.8f,-d[2])):0;if(w<=0)continue;
    Hit H;if(cast(o,d,t-.004f,skip|LEAF,1,&H))continue;sum+=q->kind==2?w*c*(tb-ta)/h:w*c/fmaxf(t*t,.0036f);}
   all+=q->i*sum/k;}
  D[NL*r+2]+=all;}
 free(L);}
// what leaves a point on a triangle, for every lamp: its colour times what lands there
static inline int place(int k,float u,float v){int t=TL[2*k];if(t==1){const int32_t*i=IX+3*k;int q=TL[2*k+1];float w=1-u-v,x=UV[2*i[0]]*w+UV[2*i[1]]*u+UV[2*i[2]]*v,y=UV[2*i[0]+1]*w+UV[2*i[1]+1]*u+UV[2*i[2]+1]*v;int a=(int)x,b=(int)y;if(a<0)a=0;if(b<0)b=0;if(a>=PW[q])a=PW[q]-1;if(b>=PH[q])b=PH[q]-1;return PM[q][b*PW[q]+a];}
 if(t==2){const int32_t*i=IX+3*k;int e=u>v?(u>1-u-v?1:0):(v>1-u-v?2:0);return CR[i[e]];}return-1;}
static inline void colour(int k,float u,float v,float*c){const int32_t*i=IX+3*k;float w=1-u-v;for(int e=0;e<3;e++)c[e]=VC[3*i[0]+e]*w+VC[3*i[1]+e]*u+VC[3*i[2]+e]*v;}
// one more bounce for every place: rays go out all round it, and bring back what leaves the things they meet. E: what lands (lamps x 3) at every place so far
void gather(const float*E,float*out,int m,int stuff,const uint8_t*on,int seed){
#pragma omp parallel for schedule(dynamic,512)
 for(int r=0;r<nR;r++){float*o=out+3*NL*r;for(int i=0;i<3*NL;i++)o[i]=0;if(on&&!on[r])continue;uint32_t s=(uint32_t)(r*2654435761u)^(seed*104729u+13);if(!s)s=1;for(int i=0;i<8;i++)rnd(&s);const float*p=RP+3*r,*n=RN+6*r,*f=n+3;float a[3],b[3];frame(n,a,b);float q[3];for(int e=0;e<3;e++)q[e]=p[e]+f[e]*.003f;float j0=fr(&s),j1=fr(&s);
  for(int i=0;i<m;i++){float u=fminf(.999999f,(i+j0)/m),v=j1+i*.6180339887f;v-=floorf(v);float R=sqrtf(u),F=6.2831853f*v,x=R*cosf(F),y=R*sinf(F),z=sqrtf(1-u),d[3];for(int e=0;e<3;e++)d[e]=x*a[e]+y*b[e]+z*n[e];
   if(d[0]*f[0]+d[1]*f[1]+d[2]*f[2]<=0)continue;Hit h;if(!cast(q,d,60,stuff,0,&h)){seen(d,o);continue;}int g=place(h.k,h.u,h.v);if(g<0)continue;const float*t=nrm[h.k];float c[3];colour(h.k,h.u,h.v,c);(void)t;const float*B=E+3*NL*g;for(int l=0;l<NL;l++)for(int e=0;e<3;e++)o[3*l+e]+=B[3*l+e]*c[e];}
  for(int i=0;i<3*NL;i++)o[i]/=m;}}
// for looking: what each pixel sees
void look(const float*eye,const float*dirs,int n,int stuff,int32_t*pl,float*c,float*t,int32_t*tri){
#pragma omp parallel for schedule(dynamic,1024)
 for(int i=0;i<n;i++){Hit h;pl[i]=-1;t[i]=0;tri[i]=-1;if(cast(eye,dirs+3*i,80,stuff,0,&h)){pl[i]=place(h.k,h.u,h.v);colour(h.k,h.u,h.v,c+3*i);t[i]=h.t;tri[i]=h.k;}}}
// a picture's pixels: the nearest point of the nearest triangle to the middle of each, within reach
void fill(int w,int h,const int32_t*tris,int n,const float*nrmv,float reach,float*pos,float*nor,float*best,int32_t*from){
 for(int i=0;i<w*h;i++)best[i]=1e9f;
 for(int q=0;q<n;q++){int k=tris[q];const int32_t*i=IX+3*k;float x[3],y[3];for(int e=0;e<3;e++){x[e]=UV[2*i[e]];y[e]=UV[2*i[e]+1];}
  int x0=(int)floorf(fminf(x[0],fminf(x[1],x[2]))-reach),x1=(int)ceilf(fmaxf(x[0],fmaxf(x[1],x[2]))+reach),y0=(int)floorf(fminf(y[0],fminf(y[1],y[2]))-reach),y1=(int)ceilf(fmaxf(y[0],fmaxf(y[1],y[2]))+reach);if(x0<0)x0=0;if(y0<0)y0=0;if(x1>w)x1=w;if(y1>h)y1=h;
  float ax=x[1]-x[0],ay=y[1]-y[0],bx=x[2]-x[0],by=y[2]-y[0],det=ax*by-ay*bx;
  for(int Y=y0;Y<y1;Y++)for(int X=x0;X<x1;X++){float px=X+.5f-x[0],py=Y+.5f-y[0],u=0,v=0,d2=1e9f;
   if(fabsf(det)>1e-12f){u=(px*by-py*bx)/det;v=(ax*py-ay*px)/det;if(u>=0&&v>=0&&u+v<=1)d2=0;}
   if(d2>0){for(int e=0;e<3;e++){int f=(e+1)%3;float ex=x[f]-x[e],ey=y[f]-y[e],l=ex*ex+ey*ey,s=l>1e-12f?((X+.5f-x[e])*ex+(Y+.5f-y[e])*ey)/l:0;s=s<0?0:s>1?1:s;float gx=x[e]+ex*s-X-.5f,gy=y[e]+ey*s-Y-.5f,g=gx*gx+gy*gy;if(g<d2){d2=g;float w_[3]={0,0,0};w_[e]=1-s;w_[f]=s;u=w_[1];v=w_[2];}}}
   if(d2>reach*reach||d2>=best[Y*w+X])continue;best[Y*w+X]=d2;from[Y*w+X]=k;float W0=1-u-v;for(int e=0;e<3;e++){pos[3*(Y*w+X)+e]=P[3*i[0]+e]*W0+P[3*i[1]+e]*u+P[3*i[2]+e]*v;nor[6*(Y*w+X)+e]=nrmv[3*i[0]+e]*W0+nrmv[3*i[1]+e]*u+nrmv[3*i[2]+e]*v;nor[6*(Y*w+X)+3+e]=nrm[k][e];}}}}
void flat(float*o){memcpy(o,nrm,12*(size_t)nTri);}

// takes the grain out of a picture of soft light: each place is averaged with those near it that lie on the same surface
void smooth_(int w,int h,const int32_t*map,float*v,int ch,float reach,int step,float*tmp){
#pragma omp parallel for schedule(dynamic,16)
 for(int y=0;y<h;y++)for(int x=0;x<w;x++){int r=map[y*w+x];if(r<0)continue;const float*p=RP+3*r,*n=RN+6*r;float s=0,a[24]={0};
  for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){int X=x+i*step,Y=y+j*step;if(X<0||Y<0||X>=w||Y>=h)continue;int q=map[Y*w+X];if(q<0)continue;const float*P2=RP+3*q,*N2=RN+6*q;float dx=P2[0]-p[0],dy=P2[1]-p[1],dz=P2[2]-p[2],c=n[0]*N2[0]+n[1]*N2[1]+n[2]*N2[2];if(c<.7f)continue;
   float d2=dx*dx+dy*dy+dz*dz,off=dx*n[0]+dy*n[1]+dz*n[2];float k=expf(-d2/(reach*reach)-off*off*900.f)*c*c*c*c*(i*i+j*j==0?1.f:(i*i+j*j<=2?.7f:.35f));s+=k;for(int e=0;e<ch;e++)a[e]+=k*v[ch*q+e];}
  for(int e=0;e<ch;e++)tmp[ch*r+e]=a[e]/s;}
#pragma omp parallel for
 for(int i=0;i<w*h;i++){int r=map[i];if(r>=0)for(int e=0;e<ch;e++)v[ch*r+e]=tmp[ch*r+e];}}
// places with something lying on them: nobody sees them, so their dark must not creep out from under it
void covered(uint8_t*o,float near_,int stuff){
#pragma omp parallel for schedule(dynamic,4096)
 for(int r=0;r<nR;r++){const float*p=RP+3*r,*f=RN+6*r+3;float q[3]={p[0]+f[0]*.0004f,p[1]+f[1]*.0004f,p[2]+f[2]*.0004f};Hit h;o[r]=cast(q,f,near_,stuff,0,&h);
  if(o[r])continue;
  // inside something solid: most ways out of it meet the back of a wall first
  uint32_t s=(uint32_t)(r*2654435761u)|1u;for(int i=0;i<8;i++)rnd(&s);float a[3],b[3];frame(f,a,b);int back=0;float j=fr(&s);
  for(int i=0;i<10;i++){float u=(i+.5f)/10,v=j+i*.6180339887f,R=sqrtf(u),F=6.2831853f*v,x=R*cosf(F),y=R*sinf(F),z=sqrtf(1-u),d[3];for(int e=0;e<3;e++)d[e]=x*a[e]+y*b[e]+z*f[e];if(cast(q,d,30,stuff,0,&h)){const float*t=nrm[h.k];back+=d[0]*t[0]+d[1]*t[1]+d[2]*t[2]>.02f;}}
  o[r]=back>=7;}}
// --- the garden ------------------------------------------------------------------------------------------------------------
// How much light passes through every point of the air outside, and from which side. A card of leaves is a card with holes: a ray meets it
// only as often as there is a leaf there. cover: how much of each triangle there is. send, let: what it sends back, and what comes through it.
static const float*COV,*SND,*LET,*CLEAR[2];static int CW,CH;static int GX,GY,GZ;static float G0[3],GS[3];static const float*GA;
void leaves(const float*cover,const float*send,const float*let,int w,int h,const float*day,const float*dusk){COV=cover;SND=send;LET=let;CW=w;CH=h;CLEAR[0]=day;CLEAR[1]=dusk;}
void grid(const int*n,const float*lo,const float*step,const float*a){GX=n[0];GY=n[1];GZ=n[2];for(int e=0;e<3;e++){G0[e]=lo[e];GS[e]=step[e];}GA=a;}
// what the air at p sends onto something facing n: for each light, red green blue
static inline void falls(const float*p,const float*n,float*o){float f[3];int i[3];const int m[3]={GX,GY,GZ};for(int e=0;e<3;e++){float x=(p[e]-G0[e])/GS[e];x=x<0?0:x>m[e]-1.001f?m[e]-1.001f:x;i[e]=(int)x;f[e]=x-i[e];}
 float a[12*NL]={0};for(int k=0;k<8;k++){float w=1;int q[3];for(int e=0;e<3;e++){int b=k>>e&1;w*=b?f[e]:1-f[e];q[e]=i[e]+b;}const float*g=GA+12*NL*(size_t)((q[2]*GY+q[1])*GX+q[0]);for(int e=0;e<12*NL;e++)a[e]+=w*g[e];}
 for(int c=0;c<3*NL;c++){const float*g=a+4*c;float v=g[0]+2*(g[1]*n[0]+g[2]*n[1]+g[3]*n[2]);o[c]=v>.04f*g[0]?v:.04f*g[0];}}
static float sunny(const float*o,const float*d){Hit h;float k=1,p[3]={o[0],o[1],o[2]};for(int i=0;i<9;i++){if(!cast(p,d,120,SEE|GLOW_,0,&h))return k;k*=1-COV[h.k];if(k<.03f)return 0;for(int e=0;e<3;e++)p[e]+=d[e]*(h.t+.003f);}return k*.5f;}
// n places p; m rays each. sun: day and dusk, rgb each. E: the light already kept in the house. a: mean light and its lean, 4 numbers for each colour of each light. s: how much of each sun gets there. in: how much of what it sees is the back of something
void air_(int n,const float*p_,int m,const float*dir,const float*sun,const float*E,int nl,const float*lamp,float*a,float*s_,float*in){
#pragma omp parallel for schedule(dynamic,64)
 for(int r=0;r<n;r++){uint32_t s=(uint32_t)(r*2654435761u)^4211u;if(!s)s=1;for(int i=0;i<8;i++)rnd(&s);const float*p=p_+3*r;float*A=a+12*NL*(size_t)r;memset(A,0,sizeof(float)*12*NL);float back=0,j0=fr(&s),j1=fr(&s);
  for(int i=0;i<m;i++){float z=1-2*(i+j0)/m,F=6.2831853f*(j1+i*.6180339887f),R=sqrtf(fmaxf(0,1-z*z)),d[3]={R*cosf(F),z,R*sinf(F)},o[3]={p[0],p[1],p[2]},c[3*NL]={0};
   for(int g=0;g<14;g++){Hit h;if(!cast(o,d,120,SEE|GLOW_,0,&h)){float u=(atan2f(d[0],d[2])+3.14159265f)*(.15915494f*CW),v=acosf(d[1]<-1?-1:d[1]>1?1:d[1])*(.31830989f*CH);int x=(int)u,y=(int)v;x=x<0?0:x>=CW?CW-1:x;y=y<0?0:y>=CH?CH-1:y;for(int l=0;l<2;l++)for(int e=0;e<3;e++)c[3*l+e]=CLEAR[l][3*(y*CW+x)+e];break;}
    const float*t=nrm[h.k];float x[3],f[3];float w=d[0]*t[0]+d[1]*t[1]+d[2]*t[2];int q=place(h.k,h.u,h.v);
    if(q>=0){if(w>.02f&&h.t<6)back+=1;float k[3];colour(h.k,h.u,h.v,k);for(int l=0;l<NL;l++)for(int e=0;e<3;e++)c[3*l+e]=E[3*NL*q+3*l+e]*k[e];break;}
    if(fr(&s)>COV[h.k]){for(int e=0;e<3;e++)o[e]+=d[e]*(h.t+.003f);continue;}
    for(int e=0;e<3;e++){f[e]=w>0?-t[e]:t[e];x[e]=o[e]+d[e]*h.t;}if(COV[h.k]>=1&&LET[3*h.k]==0&&w>.02f)back+=1;
    float near_[3*NL],far_[3*NL],y[3],b[3];for(int e=0;e<3;e++){y[e]=x[e]+f[e]*.05f;b[e]=-f[e];}falls(y,f,near_);falls(y,b,far_);
    for(int l=0;l<2;l++){const float*D=dir+3*l;float N_=D[0]*f[0]+D[1]*f[1]+D[2]*f[2],v[3];int same=N_>0;for(int e=0;e<3;e++)v[e]=x[e]+(same?f[e]:-f[e])*.004f;float k=fabsf(N_)*sunny(v,D);for(int e=0;e<3;e++)(same?near_:far_)[3*l+e]+=k*sun[3*l+e];}
    for(int l=0;l<NL;l++)for(int e=0;e<3;e++)c[3*l+e]=near_[3*l+e]*SND[3*h.k+e]+far_[3*l+e]*LET[3*h.k+e];break;}
   for(int k=0;k<3*NL;k++){A[4*k]+=c[k];for(int e=0;e<3;e++)A[4*k+1+e]+=c[k]*d[e];}}
  for(int k=0;k<12*NL;k++)A[k]/=m;in[r]=back/m;
  // the lamps themselves
  for(int l=0;l<nl;l++){const float*q=lamp+8*l;float d[3],t=0;for(int e=0;e<3;e++){float u=q[1+e]+(e==0?q[4]*(2*fr(&s)-1):0);d[e]=u-p[e];t+=d[e]*d[e];}t=sqrtf(t)+1e-6f;for(int e=0;e<3;e++)d[e]/=t;float v=q[7]*(q[0]==1?(d[1]>0?.10f*d[1]+step_(.70f,.93f,d[1]):0):q[0]==2?(d[1]>0?d[1]*2*q[4]*(.35f+.65f*step_(-.2f,.8f,-d[2])):0):1)/fmaxf(t*t,.25f);if(v<.0008f)continue;
   Hit h;float o[3]={p[0],p[1],p[2]},far_=t-.16f,k=1;for(int g=0;g<8&&k>0&&far_>0;g++){if(!cast(o,d,far_,SEE|GLOW_,0,&h))break;k*=1-COV[h.k];if(k<.03f)k=0;for(int e=0;e<3;e++)o[e]+=d[e]*(h.t+.003f);far_-=h.t+.003f;}
   v*=k*.25f;static const float W_[3]={1,.79f,.56f};for(int e=0;e<3;e++){float*g=A+4*(6+e);g[0]+=v*W_[e];for(int b=0;b<3;b++)g[1+b]+=v*W_[e]*d[b];}}
  // each sun
  for(int l=0;l<2;l++){float k=0,x[3],y[3];frame(dir+3*l,x,y);for(int i=0;i<12;i++){float R=sqrtf((i+.5f)/12),F=2.399963f*i,o[3];for(int e=0;e<3;e++)o[e]=p[e]+.45f*R*(cosf(F)*x[e]+sinf(F)*y[e]);k+=sunny(o,dir+3*l);}s_[2*r+l]=k/12;}}}
