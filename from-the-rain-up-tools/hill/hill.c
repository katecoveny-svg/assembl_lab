// hill.c  a picture of the real hills: gcc -O3 -march=native -ffast-math -fopenmp hill.c -o hill -lm
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef float f;static f*Z,*F;static unsigned char*C;enum{N=7000,M=1500};static const double W0=1329000,N0=5069000,FW=1280000,FN=5120000;
static f bil(const f*a,int n,f x,f y){int i=(int)floorf(x),j=(int)floorf(y);f u=x-i,v=y-j;i=i<0?0:i>n-2?n-2:i;j=j<0?0:j>n-2?n-2:j;const f*p=a+(size_t)j*n+i;return (p[0]*(1-u)+p[1]*u)*(1-v)+(p[n]*(1-u)+p[n+1]*u)*v;}
static int in(f x,f y){return x>4&&y>4&&x<13996&&y<13996;}
static f hz(f x,f y){ // x east from W0, y south from N0, metres
  if(in(x,y))return bil(Z,N,x/2-.5f,y/2-.5f);return bil(F,M,(x+(f)(W0-FW))/80-.5f,(y+(f)(FN-N0))/80-.5f);}
static void nor(f x,f y,f e,f*n){f a=hz(x+e,y)-hz(x-e,y),b=hz(x,y+e)-hz(x,y-e);n[0]=-a;n[1]=-b;n[2]=2*e;f l=1/sqrtf(a*a+b*b+4*e*e);n[0]*=l;n[1]*=l;n[2]*=l;}
static f march(f x,f y,f z,f dx,f dy,f dz,f far){f t=2;for(int i=0;i<1400&&t<far;i++){f px=x+dx*t,py=y+dy*t,pz=z+dz*t;if(pz>2900&&dz>0)return -1;f h=pz-hz(px,py);if(h<.0008f*t+.02f){ // refine
      f a=t*.98f,b=t;for(int k=0;k<8;k++){f m=.5f*(a+b);if(z+dz*m-hz(x+dx*m,y+dy*m)<0)b=m;else a=m;}return b;}f s=h*.45f;f m=.4f+t*.0012f;t+=s>m?s:m;}return -1;}
static f lin(int v){f c=v/255.f;return c<=.04045f?c/12.92f:powf((c+.055f)/1.055f,2.4f);}
int main(int c,char**v){
  // out w h  ex ey ez(above ground)  az el(deg, view)  fov  sunaz sunel exposure
  int w=atoi(v[2]),h=atoi(v[3]);double E=atof(v[4]),Nn=atof(v[5]);f up=atof(v[6]),az=atof(v[7])*M_PI/180,el=atof(v[8])*M_PI/180,fov=atof(v[9])*M_PI/180,sa=atof(v[10])*M_PI/180,se=atof(v[11])*M_PI/180,ex=c>12?atof(v[12]):1;
  Z=malloc((size_t)N*N*4);F=malloc(M*M*4);C=malloc((size_t)N*N*3);FILE*q=fopen("data/z2.f32","rb");if(fread(Z,4,(size_t)N*N,q)<1)return 1;fclose(q);q=fopen("data/far80.f32","rb");if(fread(F,4,M*M,q)<1)return 1;fclose(q);q=fopen("data/n2.rgb","rb");if(fread(C,3,(size_t)N*N,q)<1)return 1;fclose(q);
  f x0=E-W0,y0=N0-Nn,z0=hz(x0,y0)+up;f S[3]={sinf(sa)*cosf(se),-cosf(sa)*cosf(se),sinf(se)};fprintf(stderr,"ground %.1f\n",z0-up);
  f fw[3]={sinf(az)*cosf(el),-cosf(az)*cosf(el),sinf(el)},rt[3]={cosf(az),sinf(az),0},upv[3]={-sinf(az)*sinf(el),cosf(az)*sinf(el),cosf(el)};unsigned char*o=malloc(w*h*3);f th=tanf(fov/2);
#pragma omp parallel for schedule(dynamic,4)
  for(int j=0;j<h;j++)for(int i=0;i<w;i++){f a=(2*(i+.5f)/w-1)*th*w/h,b=(1-2*(j+.5f)/h)*th,d[3];for(int k=0;k<3;k++)d[k]=fw[k]+a*rt[k]+b*upv[k];f l=1/sqrtf(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]);for(int k=0;k<3;k++)d[k]*=l;
    f sky=fmaxf(d[2],0),g=d[0]*S[0]+d[1]*S[1]+d[2]*S[2];f col[3]={.42f*powf(1-sky,3)+.16f,.55f*powf(1-sky,3)+.27f,.72f*powf(1-sky,2)+.42f};
    f t=march(x0,y0,z0,d[0],d[1],d[2],70000);if(t>0){f x=x0+d[0]*t,y=y0+d[1]*t,z=z0+d[2]*t,n[3];f e=fmaxf(2,t*.0012f);nor(x,y,e,n);f al[3];
      if(in(x,y)){int I=x/2,J=y/2;const unsigned char*p=C+((size_t)J*N+I)*3;for(int k=0;k<3;k++)al[k]=lin(p[k]);}else{f s=z>1500&&n[2]>.75f?1:0;f br=.5f+.5f*n[2];al[0]=.16f*br+s*.5f;al[1]=.125f*br+s*.5f;al[2]=.075f*br+s*.55f;}
      f nl=n[0]*S[0]+n[1]*S[1]+n[2]*S[2],vis=0;if(nl>0)vis=march(x+n[0]*2,y+n[1]*2,z+n[2]*2+.5f,S[0],S[1],S[2],9000)<0;f am=.5f+.5f*n[2];
      f sun[3]={9.f,8.3f,7.0f},am3[3]={1.5f,1.9f,2.5f};f fg=1-expf(-t/42000.f),fc[3]={.50f,.62f,.78f};for(int k=0;k<3;k++){f r=al[k]*(sun[k]*fmaxf(nl,0)*vis+am3[k]*am)*.55f;col[k]=r*(1-fg)+fc[k]*fg;}}
    for(int k=0;k<3;k++){f r=col[k]*ex;r=r*(2.51f*r+.03f)/(r*(2.43f*r+.59f)+.14f);r=r<0?0:r>1?1:r;r=r<=.0031308f?r*12.92f:1.055f*powf(r,1/2.4f)-.055f;o[(j*w+i)*3+k]=r*255+.5f;}}
  q=fopen(v[1],"wb");fprintf(q,"P6 %d %d 255\n",w,h);fwrite(o,3,w*h,q);fclose(q);}
