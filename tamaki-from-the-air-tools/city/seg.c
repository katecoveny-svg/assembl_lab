// each roof into its levels: neighbours that step less than about half a metre belong together, scraps go to whoever is nearest in height
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <stdint.h>
#include <string.h>
#define W 8640
#define H 8080
static int*par;static int fd(int i){while(par[i]!=i){par[i]=par[par[i]];i=par[i];}return i;}
typedef struct{int a,b,n;}E;static int ce(const void*p,const void*q){const E*a=p,*b=q;return a->a!=b->a?(a->a<b->a?-1:1):a->b!=b->b?(a->b<b->b?-1:1):0;}
static double*sm;static int*ar;static int cs(const void*p,const void*q){int a=ar[*(int*)p],b=ar[*(int*)q];return a<b?-1:a>b;}
int main(){size_t N=(size_t)W*H;float*h=malloc(4*N);int*id=malloc(4*N);FILE*f=fopen("hs.f32","rb");if(fread(h,4,N,f)!=N)return 1;fclose(f);f=fopen("id.i32","rb");if(fread(id,4,N,f)!=N)return 1;fclose(f);
 par=malloc(4*N);for(size_t i=0;i<N;i++)par[i]=i;const float S=.55f;
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){size_t q=(size_t)y*W+x;if(!id[q])continue;if(x+1<W&&id[q+1]==id[q]&&fabsf(h[q]-h[q+1])<S){int a=fd(q),b=fd(q+1);if(a!=b)par[a]=b;}if(y+1<H&&id[q+W]==id[q]&&fabsf(h[q]-h[q+W])<S){int a=fd(q),b=fd(q+W);if(a!=b)par[a]=b;}}
 int*lab=malloc(4*N),n=0;int*root=malloc(4*N);for(size_t i=0;i<N;i++)root[i]=-1;for(size_t i=0;i<N;i++){lab[i]=-1;if(id[i]){int r=fd(i);if(root[r]<0)root[r]=n++;lab[i]=root[r];}}free(root);
 fprintf(stderr,"%d pieces\n",n);sm=calloc(n,8);ar=calloc(n,4);for(size_t i=0;i<N;i++)if(lab[i]>=0){sm[lab[i]]+=h[i];ar[lab[i]]++;}
 par=realloc(par,4L*n);for(int i=0;i<n;i++)par[i]=i;
 for(int pass=0;pass<7;pass++){
  size_t m=0,cap=1<<22;E*e=malloc(cap*sizeof(E));for(int y=0;y<H;y++)for(int x=0;x<W;x++){size_t q=(size_t)y*W+x;if(lab[q]<0)continue;for(int k=0;k<2;k++){if(k?y+1>=H:x+1>=W)continue;size_t r=k?q+W:q+1;if(lab[r]<0||id[r]!=id[q])continue;int a=fd(lab[q]),b=fd(lab[r]);if(a==b)continue;if(m==cap){cap*=2;e=realloc(e,cap*sizeof(E));}e[m++]=(E){a,b,1};if(m==cap){cap*=2;e=realloc(e,cap*sizeof(E));}e[m++]=(E){b,a,1};}}
  qsort(e,m,sizeof(E),ce);size_t u=0;for(size_t i=0;i<m;i++){if(u&&e[u-1].a==e[i].a&&e[u-1].b==e[i].b)e[u-1].n++;else e[u++]=e[i];}
  int*st=calloc(n+1,4);for(size_t i=0;i<u;i++)st[e[i].a+1]++;for(int i=0;i<n;i++)st[i+1]+=st[i];
  int*o=malloc(4L*n),c=0;for(int i=0;i<n;i++)if(fd(i)==i)o[c++]=i;qsort(o,c,4,cs);int merged=0;
  for(int i=0;i<c;i++){int a=fd(o[i]);if(a!=o[i])continue;double ha=sm[a]/ar[a];int best=-1,higher=1,len=0;double bs=-1;for(int k=st[o[i]];k<st[o[i]+1];k++){int b=fd(e[k].b);if(b==a)continue;double d=fabs(ha-sm[b]/ar[b]);double s=e[k].n/(.35+d);len+=e[k].n;if(ha-sm[b]/ar[b]<1.7)higher=0;if(s>bs){bs=s;best=b;}}
   if(best<0)continue;double d=fabs(ha-sm[best]/ar[best]);int small=ar[a]<(higher?34:pass<3?24:72),like=d<.75&&pass>2;if(small||like){par[a]=best;sm[best]+=sm[a];ar[best]+=ar[a];merged++;}}
  free(e);free(st);free(o);fprintf(stderr,"pass %d: %d joined\n",pass,merged);if(!merged)break;}
 for(size_t i=0;i<N;i++)if(lab[i]>=0)lab[i]=fd(lab[i])+1;else lab[i]=0;f=fopen("lab.i32","wb");fwrite(lab,4,N,f);fclose(f);int c=0;for(int i=0;i<n;i++)c+=fd(i)==i;fprintf(stderr,"%d levels\n",c);return 0;}
