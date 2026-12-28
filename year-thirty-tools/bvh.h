// bvh.h  finds what a ray meets first, eight boxes and eight triangles at a time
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
