// tree points into small cubes: where the middle of what the laser hit is, and how many times it hit
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
long vox(const double*X,const double*Y,const double*Z,const uint8_t*c,long n,const float*gd,int W,int H,double W0,double N0,double x0,double y0,int nx,int ny,int nz,double s,float*out,long cap){
 float*a=calloc((size_t)nx*ny*nz*4,4);for(long i=0;i<n;i++){if(c[i]<3||c[i]>5)continue;double x=X[i]-W0,y=N0-Y[i];int u=(int)(x*2),v=(int)(y*2);if(u<0||v<0||u>=W||v>=H)continue;float g=gd[(size_t)v*W+u],h=Z[i]-g;if(h<1.3f||h>48)continue;int p=(int)floor((x-x0)/s),q=(int)floor((y-y0)/s),r=(int)(h/s);if(p<0||q<0||p>=nx||q>=ny||r>=nz)continue;float*t=a+(((size_t)q*nx+p)*nz+r)*4;t[0]+=x-x0;t[1]+=y-y0;t[2]+=Z[i];t[3]++;}
 long k=0;for(int q=0;q<ny;q++)for(int p=0;p<nx;p++)for(int r=0;r<nz;r++){float*t=a+(((size_t)q*nx+p)*nz+r)*4;if(!t[3])continue;
  // only what can be seen from outside: something open above or beside it
  int open=r==nz-1||t[4+3]==0;if(!open){int d[4][2]={{1,0},{-1,0},{0,1},{0,-1}};for(int e=0;e<4&&!open;e++){int P=p+d[e][0],Q=q+d[e][1];if(P<0||Q<0||P>=nx||Q>=ny||a[(((size_t)Q*nx+P)*nz+r)*4+3]==0)open=1;}}
  if(!open||k>=cap)continue;float*o=out+k*5;o[0]=x0+t[0]/t[3];o[1]=y0+t[1]/t[3];o[2]=t[2]/t[3];o[3]=t[3];o[4]=(r+.5)*s;k++;}
 free(a);return k;}
