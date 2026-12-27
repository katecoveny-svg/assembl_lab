// where the sun was when each photo was taken: the shadows the city would throw, against the dark in the picture
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
typedef float F;
#define W 8640
#define H 8080
#define LV 8
static F*Z[LV];static int zw[LV],zh[LV];static void*rd(const char*p,size_t n){FILE*f=fopen(p,"rb");void*b=malloc(n);if(!f||fread(b,1,n,f)!=n){fprintf(stderr,"%s\n",p);exit(1);}fclose(f);return b;}
static int hit(F X0,F Y0,F z,F dx,F dy,F dz,F tmax){const F k=2;F x=X0*k,y=Y0*k;dx*=k;dy*=k;F t=0;int l=3;for(int it=0;it<1500;it++){F X=x+dx*t,Y=y+dy*t,q=z+dz*t;if(!(X>=0&&Y>=0&&X<W&&Y<H&&t<tmax&&q<345))return 0;int s=1<<l,i=(int)X>>l,j=(int)Y>>l;F M=Z[l][(size_t)j*zw[l]+i],tx=dx>0?((i+1)*s-X)/dx:dx<0?(i*s-X)/dx:1e9f,ty=dy>0?((j+1)*s-Y)/dy:dy<0?(j*s-Y)/dy:1e9f,te=fminf(tx,ty);if(fminf(q,q+dz*te)>M){t+=te+4e-4f/(fabsf(dx)+fabsf(dy)+1e-3f)+t*2e-7f;if(l<LV-1)l++;}else if(l)l--;else return 1;}return 0;}
int main(int n,char**a){ // mask out az el   or   fit lum.f32 mask.u8
 Z[0]=rd("T.f32",4L*W*H);zw[0]=W;zh[0]=H;for(int l=1;l<LV;l++){zw[l]=(zw[l-1]+1)/2;zh[l]=(zh[l-1]+1)/2;Z[l]=malloc(4L*zw[l]*zh[l]);for(int j=0;j<zh[l];j++)for(int i=0;i<zw[l];i++){F m=-1e9;for(int y=2*j;y<2*j+2&&y<zh[l-1];y++)for(int x=2*i;x<2*i+2&&x<zw[l-1];x++)m=fmaxf(m,Z[l-1][(size_t)y*zw[l-1]+x]);Z[l][(size_t)j*zw[l]+i]=m;}}
 if(a[1][0]=='m'){F az=atof(a[3])*M_PI/180,el=atof(a[4])*M_PI/180,dx=sinf(az)*cosf(el),dy=-cosf(az)*cosf(el),dz=sinf(el);uint8_t*o=malloc((size_t)W*H);
#pragma omp parallel for schedule(dynamic,32)
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){size_t q=(size_t)y*W+x;int s=0;for(int k=0;k<4;k++)s+=!hit((x+.25f+.5f*(k&1))*.5f,(y+.25f+.5f*(k>>1))*.5f,Z[0][q]+.12f,dx,dy,dz,900);o[q]=s*63;}
  FILE*f=fopen(a[2],"wb");fwrite(o,1,(size_t)W*H,f);fclose(f);return 0;}
 F*l=rd(a[2],4L*W*H);uint8_t*C=rd("C.u8",(size_t)W*H);F bs=-1;int e0=atoi(a[3]),e1=atoi(a[4]),es=atoi(a[5]),z0=atoi(a[6]),z1=atoi(a[7]),zs=atoi(a[8]);for(int e=e0;e<=e1;e+=es)for(int z=z0;z<=z1;z+=zs){F az=z*M_PI/180,el=e*M_PI/180,dx=sinf(az)*cosf(el),dy=-cosf(az)*cosf(el),dz=sinf(el);double s=0,l1=0,l0=0,ll=0;long c=0,c1=0;
#pragma omp parallel for reduction(+:s,l1,l0,ll,c,c1) schedule(dynamic,16)
  for(int y=1300;y<4300;y+=9)for(int x=2700;x<5600;x+=9){size_t q=(size_t)y*W+x;if(C[q]>1)continue;int h=!hit((x+.5f)*.5f,(y+.5f)*.5f,Z[0][q]+.15f,dx,dy,dz,900);F v=l[q];s+=v*h;ll+=v*v;l1+=v;c++;c1+=h;}
  double m=l1/c,p=(double)c1/c,cov=s/c-m*p,sd=sqrt((ll/c-m*m)*p*(1-p)+1e-9),r=cov/sd;if(r>bs){bs=r;printf("az %d el %d fits %.3f\n",z,e,r);}}
 return 0;}
