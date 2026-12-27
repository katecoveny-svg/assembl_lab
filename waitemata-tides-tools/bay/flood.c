// how high water stands in every hollow once the tide has gone: the lowest rim it would have to run over to reach the sea
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
typedef struct{float h;int i;}Q;static Q*q;static int n;
static void push(float h,int i){int k=n++;while(k&&q[(k-1)/2].h>h){q[k]=q[(k-1)/2];k=(k-1)/2;}q[k].h=h;q[k].i=i;}
static Q pop(void){Q r=q[0],l=q[--n];int k=0;for(;;){int c=2*k+1;if(c>=n)break;if(c+1<n&&q[c+1].h<q[c].h)c++;if(q[c].h>=l.h)break;q[k]=q[c];k=c;}q[k]=l;return r;}
int main(int a,char**v){int W=atoi(v[2]),H=atoi(v[3]);float sea=atof(v[4]);long N=(long)W*H;float*h=malloc(N*4),*f=malloc(N*4);char*d=calloc(N,1);q=malloc(N*sizeof(Q));FILE*p=fopen(v[1],"rb");if(fread(h,4,N,p)!=(size_t)N)return 1;fclose(p);
 for(long i=0;i<N;i++)if(h[i]<=sea){f[i]=h[i];d[i]=1;push(sea,i);}
 while(n){Q c=pop();int x=c.i%W,y=c.i/W;for(int b=-1;b<2;b++)for(int e=-1;e<2;e++){int X=x+e,Y=y+b;if(X<0||Y<0||X>=W||Y>=H)continue;long k=(long)Y*W+X;if(d[k])continue;d[k]=1;f[k]=fmaxf(h[k],c.h);push(f[k],k);}}
 p=fopen(v[5],"wb");fwrite(f,4,N,p);fclose(p);return 0;}
