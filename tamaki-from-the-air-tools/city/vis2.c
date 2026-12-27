// how much of the sky each corner of the city, and each two metres of ground, can see
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
typedef float F;
#define W 8640
#define H 8080
#define LV 8
static F*Z[LV];static int zw[LV],zh[LV];static void*rd(const char*p,size_t n){FILE*f=fopen(p,"rb");void*b=malloc(n);if(!f||fread(b,1,n,f)!=n){fprintf(stderr,"%s\n",p);exit(1);}fclose(f);return b;}
static uint32_t hsh(uint32_t a){a^=a>>16;a*=0x7feb352d;a^=a>>15;a*=0x846ca68b;a^=a>>16;return a;}static inline F r01(uint32_t*s){*s^=*s<<13;*s^=*s>>17;*s^=*s<<5;return(*s>>8)*(1.f/16777216.f);}
static int hit(F X0,F Y0,F z,F dx,F dy,F dz,F tmax){const F k=2;F x=X0*k,y=Y0*k;dx*=k;dy*=k;F t=0;int l=3;for(int it=0;it<1500;it++){F X=x+dx*t,Y=y+dy*t,q=z+dz*t;if(X<0||Y<0||X>=W||Y>=H||t>tmax||q>345)return 0;int s=1<<l,i=(int)X>>l,j=(int)Y>>l;F M=Z[l][(size_t)j*zw[l]+i],tx=dx>0?((i+1)*s-X)/dx:dx<0?(i*s-X)/dx:1e9f,ty=dy>0?((j+1)*s-Y)/dy:dy<0?(j*s-Y)/dy:1e9f,te=fminf(tx,ty);if(fminf(q,q+dz*te)>M){t+=te+4e-4f/(fabsf(dx)+fabsf(dy)+1e-3f)+t*2e-7f;if(l<LV-1)l++;}else if(l)l--;else return 1;}return 0;}
static F see(F x,F y,F z,F nx,F ny,F nz,int N,uint32_t s){int c=0;for(int i=0;i<N;i++){F a=2*M_PI*(i+r01(&s))/N,u=2*r01(&s)-1,r=sqrtf(fmaxf(0,1-u*u));F dx=nx+r*cosf(a),dy=ny+r*sinf(a),dz=nz+u,l=sqrtf(dx*dx+dy*dy+dz*dz);if(l<1e-5f)continue;dx/=l;dy/=l;dz/=l;if(dz<=.01f)continue;if(!hit(x,y,z,dx,dy,dz,900))c++;}return (F)c/N;}
int main(int n,char**a){Z[0]=rd("T2.f32",4L*W*H);zw[0]=W;zh[0]=H;for(int l=1;l<LV;l++){zw[l]=(zw[l-1]+1)/2;zh[l]=(zh[l-1]+1)/2;Z[l]=malloc(4L*zw[l]*zh[l]);for(int j=0;j<zh[l];j++)for(int i=0;i<zw[l];i++){F m=-1e9;for(int y=2*j;y<2*j+2&&y<zh[l-1];y++)for(int x=2*i;x<2*i+2&&x<zw[l-1];x++)m=fmaxf(m,Z[l-1][(size_t)y*zw[l-1]+x]);Z[l][(size_t)j*zw[l]+i]=m;}}
 int nv=atoi(a[1]);F*p=rd("pos.f32",12L*nv),*q=rd("nrm.f32",12L*nv);uint8_t*o=malloc(nv);
#pragma omp parallel for schedule(dynamic,2048)
 for(int i=0;i<nv;i++){F x=p[i*3]+1980,y=p[i*3+2]+1660,z=p[i*3+1],nx=q[i*3],nz=q[i*3+1],ny=q[i*3+2];int k=nz>.5f;F b=-1;
  if(!k){ // a wall: step out from it until there is air
   for(int d=1;d<=3&&b<0;d++){F X=x+nx*.8f*d,Y=y+ny*.8f*d,Zz=z+.5f;int i_=(int)(X*2),j_=(int)(Y*2);if(i_<0||j_<0||i_>=W||j_>=H){b=1;break;}F t0=Z[0][(size_t)j_*W+i_];if(t0<z+1.9f)b=see(X,Y,fmaxf(Zz,t0+.35f),nx,ny,nz,96,hsh(i+1)|1)*2;}
   o[i]=b<0?0:(uint8_t)(1+254*fminf(1,b)+.5f);continue;}
  F m=0;for(int d=0;d<5;d++){F X=x+(d==1)*1.3f-(d==2)*1.3f,Y=y+(d==3)*1.3f-(d==4)*1.3f;m=fmaxf(m,see(X,Y,z+.6f,0,0,1,40,hsh(i*5+d)|1));}o[i]=(uint8_t)(1+254*fminf(1,m)+.5f);}
 FILE*f=fopen("vis.u8","wb");fwrite(o,1,nv,f);fclose(f);
 for(int S=0;S<2;S++){char nm[40];sprintf(nm,"crown%c.f32",'A'+S);FILE*q=fopen(nm,"rb");fseek(q,0,2);long c=ftell(q)/24;fclose(q);F*c_=rd(nm,24*c);uint8_t*v=malloc(c);
#pragma omp parallel for schedule(dynamic,2048)
  for(long i=0;i<c;i++){F x=c_[i*6],y=c_[i*6+1],z=c_[i*6+2],s_=c_[i*6+3];int i_=(int)(x*2),j_=(int)(y*2);F t=(i_<0||j_<0||i_>=W||j_>=H)?z:Z[0][(size_t)j_*W+i_];F a=see(x,y,fmaxf(z,t)+.7f,0,0,1,32,hsh(i+3)|1),under=fmaxf(0,t-z);v[i]=(uint8_t)(255*fminf(1,a)*(.42f+.58f*expf(-under/3.2f))+.5f);}
  sprintf(nm,"crown%c.vis",'A'+S);q=fopen(nm,"wb");fwrite(v,1,c,q);fclose(q);}
 F*G=rd("G.f32",4L*W*H);uint8_t*C=rd("C.u8",(size_t)W*H);int w=W/4,h=H/4;uint8_t*g=calloc(w*h,1);
#pragma omp parallel for schedule(dynamic,8)
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){F s=0;int c=0;for(int k=0;k<4;k++){int x=i*4+(k&1)*2+1,y=j*4+(k>>1)*2+1;size_t q=(size_t)y*W+x;if(C[q]==1||C[q]==3)continue;s+=see((x+.5f)*.5f,(y+.5f)*.5f,G[q]+.35f+(C[q]==2?0:0),0,0,1,14,hsh(q+3)|1);c++;}g[j*w+i]=c?(uint8_t)(1+254*s/c):0;}
 f=fopen("gvis.u8","wb");fwrite(g,1,w*h,f);fclose(f);return 0;}
