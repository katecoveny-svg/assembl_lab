// Follows light through the room: which way it goes, how strong it still is, and how far it has come. gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC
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
#define NL 5
// lamps: each a few glowing shapes. type 0 ball, 1 flat disc facing down, 2 upright egg, 3 box of flame
typedef struct{int lamp,type;float c[3],r[3];float i;int own;}Glow;
static Glow G[16];static int nG;static float col[NL][3];
void glows(int n,const float*g,const float*c){nG=n;for(int i=0;i<n;i++){const float*q=g+10*i;G[i].lamp=(int)q[0];G[i].type=(int)q[1];for(int k=0;k<3;k++){G[i].c[k]=q[2+k];G[i].r[k]=q[5+k];}G[i].i=q[8];G[i].own=(int)q[9];}memcpy(col,c,sizeof col);}
// what lands on a place straight from one glowing shape, by m samples; stuff: kinds nothing is stopped by
static float straight(const Glow*g,const float*p,const float*n,const float*off,int m,int stuff,uint32_t*s,float r0){
 if(g->lamp==0&&p[1]>g->c[1]-.02f)return 0;float sum=0;float o[3]={p[0]+off[0],p[1]+off[1],p[2]+off[2]},to[3]={g->c[0]-p[0],g->c[1]-p[1],g->c[2]-p[2]},dd=sqrtf(to[0]*to[0]+to[1]*to[1]+to[2]*to[2]);float w[3]={-to[0]/dd,-to[1]/dd,-to[2]/dd},a[3],b[3];frame(w,a,b);float j0=fr(s),j1=fr(s);
 for(int i=0;i<m;i++){float u=(i+j0)/m,v=j1+i*.6180339887f;v-=floorf(v);float q[3],k=1;
  if(g->type==0||g->type==2){float r=sqrtf(u)*.98f,f=6.2831853f*v,z=sqrtf(1-r*r),x=r*cosf(f),y=r*sinf(f);for(int e=0;e<3;e++)q[e]=g->c[e]+g->r[e]*(x*a[e]+y*b[e]+z*w[e]);}
  else if(g->type==1){float r=sqrtf(u)*g->r[0],f=6.2831853f*v;q[0]=g->c[0]+r*cosf(f);q[1]=g->c[1];q[2]=g->c[2]+r*sinf(f);}
  else{for(int e=0;e<3;e++)q[e]=g->c[e]+g->r[e]*(2*fr(s)-1);}
  float d[3]={q[0]-o[0],q[1]-o[1],q[2]-o[2]},l=sqrtf(d[0]*d[0]+d[1]*d[1]+d[2]*d[2])+1e-9f;for(int e=0;e<3;e++)d[e]/=l;float c=d[0]*n[0]+d[1]*n[1]+d[2]*n[2];if(c<=0)continue;
  if(g->type==1){k=4*d[1];if(k<=0)continue;}
  Hit h;float back=g->type==1?.004f:.002f;if(cast(o,d,l-back,stuff|g->own,1,&h))continue;float l2=l<r0?r0*r0:l*l;sum+=k*c/l2;}
 return sum*g->i/m;}
void direct(float*D,int m,int stuff,const uint8_t*on,int seed){
#pragma omp parallel for schedule(dynamic,2048)
 for(int r=0;r<nR;r++){float*o=D+NL*r;for(int l=0;l<NL;l++)o[l]=0;if(on&&!on[r])continue;uint32_t s=(uint32_t)(r*2654435761u)^(seed*7919u+77);if(!s)s=1;for(int i=0;i<8;i++)rnd(&s);const float*p=RP+3*r,*n=RN+6*r,*f=n+3;float off[3];for(int e=0;e<3;e++)off[e]=f[e]*.004f;
  for(int g=0;g<nG;g++)o[G[g].lamp]+=straight(&G[g],p,n,off,m,stuff,&s,.05f);}}
// what leaves a point on a triangle, for every lamp: its colour times what lands there
static inline int place(int k,float u,float v){int t=TL[2*k];if(t==1){const int32_t*i=IX+3*k;int q=TL[2*k+1];float w=1-u-v,x=UV[2*i[0]]*w+UV[2*i[1]]*u+UV[2*i[2]]*v,y=UV[2*i[0]+1]*w+UV[2*i[1]+1]*u+UV[2*i[2]+1]*v;int a=(int)x,b=(int)y;if(a<0)a=0;if(b<0)b=0;if(a>=PW[q])a=PW[q]-1;if(b>=PH[q])b=PH[q]-1;return PM[q][b*PW[q]+a];}
 if(t==2){const int32_t*i=IX+3*k;int e=u>v?(u>1-u-v?1:0):(v>1-u-v?2:0);return CR[i[e]];}return-1;}
static inline void colour(int k,float u,float v,float*c){const int32_t*i=IX+3*k;float w=1-u-v;for(int e=0;e<3;e++)c[e]=VC[3*i[0]+e]*w+VC[3*i[1]+e]*u+VC[3*i[2]+e]*v;}
// one more bounce for every place: rays go out all round it, and bring back what leaves the things they meet. E: what lands (lamps x 3) at every place so far
void gather(const float*E,float*out,int m,int stuff,const uint8_t*on,int seed){
#pragma omp parallel for schedule(dynamic,512)
 for(int r=0;r<nR;r++){float*o=out+3*NL*r;for(int i=0;i<3*NL;i++)o[i]=0;if(on&&!on[r])continue;uint32_t s=(uint32_t)(r*2654435761u)^(seed*104729u+13);if(!s)s=1;for(int i=0;i<8;i++)rnd(&s);const float*p=RP+3*r,*n=RN+6*r,*f=n+3;float a[3],b[3];frame(n,a,b);float q[3];for(int e=0;e<3;e++)q[e]=p[e]+f[e]*.003f;float j0=fr(&s),j1=fr(&s);
  for(int i=0;i<m;i++){float u=(i+j0)/m,v=j1+i*.6180339887f;v-=floorf(v);float R=sqrtf(u),F=6.2831853f*v,x=R*cosf(F),y=R*sinf(F),z=sqrtf(1-u),d[3];for(int e=0;e<3;e++)d[e]=x*a[e]+y*b[e]+z*n[e];
   if(d[0]*f[0]+d[1]*f[1]+d[2]*f[2]<=0)continue;Hit h;if(!cast(q,d,60,stuff,0,&h))continue;int g=place(h.k,h.u,h.v);if(g<0)continue;const float*t=nrm[h.k];float c[3];colour(h.k,h.u,h.v,c);(void)t;const float*B=E+3*NL*g;for(int l=0;l<NL;l++)for(int e=0;e<3;e++)o[3*l+e]+=B[3*l+e]*c[e];}
  for(int i=0;i<3*NL;i++)o[i]/=m;}}
// how far light had come by the time it reached points in the air: for each lamp, how much arrives in each step of distance. at: points; K steps of size ds
void journeys(const float*at,int n,const float*D,int paths,int stuff,int K,float ds,float*H){
#pragma omp parallel for schedule(dynamic,16)
 for(int i=0;i<n;i++){float*o=H+(size_t)i*NL*K;memset(o,0,sizeof(float)*NL*K);uint32_t s=(uint32_t)((i+1)*2654435761u)|1;for(int k=0;k<8;k++)rnd(&s);float j=fr(&s);
  for(int q=0;q<paths;q++){float y=1-(2*q+1.f)/paths,r=sqrtf(1-y*y),a=6.2831853f*(j+q*.6180339887f),d[3]={r*cosf(a),y,r*sinf(a)},p[3]={at[3*i],at[3*i+1],at[3*i+2]},w[3]={1,1,1},len=0;
   for(int b=0;b<9;b++){Hit h;if(!cast(p,d,60,stuff,0,&h))break;len+=h.t;int g=place(h.k,h.u,h.v);float c[3];colour(h.k,h.u,h.v,c);const float*t=nrm[h.k];float sd=t[0]*d[0]+t[1]*d[1]+t[2]*d[2]>0?-1:1,m[3]={t[0]*sd,t[1]*sd,t[2]*sd};for(int e=0;e<3;e++){p[e]+=d[e]*h.t+m[e]*.003f;w[e]*=c[e];}
    if(g>=0)for(int l=0;l<4;l++){float v=D[NL*g+l];if(v<=0)continue;float x=1e9f;for(int e=0;e<nG;e++)if(G[e].lamp==l&&G[e].type!=1){float X=p[0]-G[e].c[0],Y=p[1]-G[e].c[1],Z=p[2]-G[e].c[2],L=sqrtf(X*X+Y*Y+Z*Z);if(L<x)x=L;}int k=(int)((len+x)/ds);if(k>=K)k=K-1;o[l*K+k]+=v*(w[0]*col[l][0]*.3f+w[1]*col[l][1]*.6f+w[2]*col[l][2]*.1f);}
    float pr=fmaxf(w[0],fmaxf(w[1],w[2]));if(b>1){pr=fminf(.95f,pr*1.6f);if(fr(&s)>pr)break;for(int e=0;e<3;e++)w[e]/=pr;}
    float A[3],B[3];frame(m,A,B);float u=fr(&s),R=sqrtf(u),F=6.2831853f*fr(&s),x=R*cosf(F),yy=R*sinf(F),z=sqrtf(1-u);for(int e=0;e<3;e++)d[e]=x*A[e]+yy*B[e]+z*m[e];}}
  for(int k=0;k<NL*K;k++)o[k]/=paths;}}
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
 for(int y=0;y<h;y++)for(int x=0;x<w;x++){int r=map[y*w+x];if(r<0)continue;const float*p=RP+3*r,*n=RN+6*r;float s=0,a[16]={0};
  for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){int X=x+i*step,Y=y+j*step;if(X<0||Y<0||X>=w||Y>=h)continue;int q=map[Y*w+X];if(q<0)continue;const float*P2=RP+3*q,*N2=RN+6*q;float dx=P2[0]-p[0],dy=P2[1]-p[1],dz=P2[2]-p[2],c=n[0]*N2[0]+n[1]*N2[1]+n[2]*N2[2];if(c<.7f)continue;
   float d2=dx*dx+dy*dy+dz*dz,off=dx*n[0]+dy*n[1]+dz*n[2];float k=expf(-d2/(reach*reach)-off*off*900.f)*c*c*c*c*(i*i+j*j==0?1.f:(i*i+j*j<=2?.7f:.35f));s+=k;for(int e=0;e<ch;e++)a[e]+=k*v[ch*q+e];}
  for(int e=0;e<ch;e++)tmp[ch*r+e]=a[e]/s;}
#pragma omp parallel for
 for(int i=0;i<w*h;i++){int r=map[i];if(r>=0)for(int e=0;e<ch;e++)v[ch*r+e]=tmp[ch*r+e];}}
// how much of the way round a point in the air looks at the back of things: it stands inside something
void shut(const float*at,int n,int stuff,float*o,float*nearest){
#pragma omp parallel for
 for(int i=0;i<n;i++){int b=0,m=0;float dmin=99;for(int q=0;q<96;q++){float y=1-(2*q+1.f)/96,r=sqrtf(1-y*y),a=2.3999632f*q,d[3]={r*cosf(a),y,r*sinf(a)};Hit h;m++;if(!cast(at+3*i,d,60,stuff,0,&h))continue;const float*t=nrm[h.k];if(t[0]*d[0]+t[1]*d[1]+t[2]*d[2]>0)b++;if(h.t<dmin)dmin=h.t;}o[i]=b/(float)m;nearest[i]=dmin;}}

// places with something lying on them: nobody sees them, so their dark must not creep out from under it
void covered(uint8_t*o,float near_,int stuff){
#pragma omp parallel for schedule(dynamic,4096)
 for(int r=0;r<nR;r++){const float*p=RP+3*r,*f=RN+6*r+3;float q[3]={p[0]+f[0]*.0004f,p[1]+f[1]*.0004f,p[2]+f[2]*.0004f};Hit h;o[r]=cast(q,f,near_,stuff,0,&h);}}
