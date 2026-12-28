// bake.c  follows the light over the real hills and writes it out as pictures the page can wrap round them
// gcc -O3 -march=native -ffast-math -fopenmp bake.c -o bake -lm
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <stdint.h>
typedef float f;typedef unsigned char u8;
typedef struct{int n,c;double w,no;f cell;void*p;}G; // square grid, west edge, north edge
static G z1={2400,1,0,0,1},z2={7000,1,1329000,5069000,2},z40={3000,1,1250000,5150000,40},aN={2400,3,0,0,.25},aM={8000,3,0,0,.75},aW={7000,3,1329000,5069000,2},aF={3000,3,1250000,5150000,40};
static f LUT[256];static double Le,Ln;static f*SKY;static f SUN[3]={3.05f,2.72f,2.16f},S[3];static f SKYK=1.0f;
static void*rd(const char*p,size_t b){FILE*q=fopen(p,"rb");if(!q){perror(p);exit(1);}void*m=malloc(b);if(fread(m,1,b,q)!=b){fprintf(stderr,"short %s\n",p);exit(1);}fclose(q);return m;}
// everything is in metres from the landing place, x east, y north
static inline int smp(const G*g,f x,f y,f*o){f u=(f)(x+(Le-g->w))/g->cell-.5f,v=(f)((g->no-Ln)-y)/g->cell-.5f;if(u<1||v<1||u>g->n-3||v>g->n-3)return 0;int i=(int)u,j=(int)v;f a=u-i,b=v-j;size_t k=((size_t)j*g->n+i)*g->c;
  if(g->c==1){const f*p=(const f*)g->p+k;*o=(p[0]*(1-a)+p[1]*a)*(1-b)+(p[g->n]*(1-a)+p[g->n+1]*a)*b;return 1;}
  const u8*p=(const u8*)g->p+k,*q=p+(size_t)g->n*3;f w00=(1-a)*(1-b),w10=a*(1-b),w01=(1-a)*b,w11=a*b;for(int c=0;c<3;c++)o[c]=LUT[p[c]]*w00+LUT[p[c+3]]*w10+LUT[q[c]]*w01+LUT[q[c+3]]*w11;return 1;}
static inline f fade(const G*g,f x,f y,f m){f u=(f)(x+(Le-g->w)),v=(f)((g->no-Ln)-y),s=g->n*g->cell;f d=fminf(fminf(u,v),fminf(s-u,s-v));d=d/m;return d<0?0:d>1?1:d*d*(3-2*d);}
static f hz(f x,f y){f a,b,w=fade(&z1,x,y,60);if(w>=1){smp(&z1,x,y,&a);return a;}f w2=fade(&z2,x,y,300);if(w2>=1){smp(&z2,x,y,&b);if(w<=0||!smp(&z1,x,y,&a))return b;return b+(a-b)*w;}
  f c;if(!smp(&z40,x,y,&c))return 0;if(w2<=0||!smp(&z2,x,y,&b))return c;return c+(b-c)*w2;}
static f hc(f x,f y){f b;if(fade(&z2,x,y,300)>=1){smp(&z2,x,y,&b);return b;}return hz(x,y);} // coarse, for long rays
static void nor(f x,f y,f e,f*n){f a=hz(x+e,y)-hz(x-e,y),b=hz(x,y+e)-hz(x,y-e),l=1/sqrtf(a*a+b*b+4*e*e);n[0]=-a*l;n[1]=-b*l;n[2]=2*e*l;}
static void alb(f x,f y,f*o){f a[3],b[3],w=fade(&aN,x,y,40);if(w>=1){smp(&aN,x,y,o);return;}f w2=fade(&aM,x,y,250);f have=0;if(w>0&&smp(&aN,x,y,a)){memcpy(o,a,12);have=w;}
  if(w2>0&&smp(&aM,x,y,b)){if(have>0){for(int c=0;c<3;c++)o[c]=b[c]+(o[c]-b[c])*have;}else memcpy(o,b,12);if(w2>=1)return;}
  f w3=fade(&aW,x,y,500),d[3]={.2f,.15f,.09f},e[3];smp(&aF,x,y,d);if(w3>0&&smp(&aW,x,y,e))for(int c=0;c<3;c++)d[c]+=(e[c]-d[c])*w3;if(w2>0)for(int c=0;c<3;c++)o[c]=d[c]+(o[c]-d[c])*w2;else memcpy(o,d,12);}
static f march(f x,f y,f z,const f*d,f t,f far,f k){for(int i=0;i<900&&t<far;i++){f pz=z+d[2]*t;if(pz>3030&&d[2]>0)return -1;f h=pz-hc(x+d[0]*t,y+d[1]*t);if(h<0)return t;f m=k+t*.004f,s=h*.7f;t+=s>m?s:m;}return -1;}
static inline uint32_t rn(uint32_t*s){uint32_t x=*s;x^=x<<13;x^=x>>17;x^=x<<5;return *s=x;}static inline f rf(uint32_t*s){return (rn(s)>>8)*(1/16777216.f);}
static void sky(const f*d,f*o){f az=atan2f(d[0],d[1])/(2*M_PI);if(az<0)az+=1;f el=asinf(d[2]<-1?-1:d[2]>1?1:d[2])/M_PI;int i=(int)(az*1024)&1023,j=(int)((.5f-el)*512);j=j<0?0:j>511?511:j;memcpy(o,SKY+(j*1024+i)*3,12);}
static f sunvis(f x,f y,f z,const f*n,uint32_t*s,f far){f d[3],r=.0052f*sqrtf(rf(s)),a=6.2832f*rf(s);f u[3]={S[1],-S[0],0},l=1/sqrtf(u[0]*u[0]+u[1]*u[1]);u[0]*=l;u[1]*=l;f v[3]={-S[2]*u[1],S[2]*u[0],S[0]*u[1]-S[1]*u[0]};for(int c=0;c<3;c++)d[c]=S[c]+r*(cosf(a)*u[c]+sinf(a)*v[c]);
  return march(x+n[0]*.6f,y+n[1]*.6f,z+n[2]*.6f+.25f,d,2,far,1.2f)<0;}
// light from the sky and from other hillsides arriving at a point
static void around(f x,f y,f z,const f*n,int N,uint32_t*s,f*E){E[0]=E[1]=E[2]=0;f t[3]={n[2],0,-n[0]},l=1/sqrtf(t[0]*t[0]+t[2]*t[2]+1e-9f);t[0]*=l;t[2]*=l;f b[3]={n[1]*t[2]-n[2]*t[1],n[2]*t[0]-n[0]*t[2],n[0]*t[1]-n[1]*t[0]};int q=(int)sqrtf(N);f j0=rf(s),j1=rf(s);
  for(int i=0;i<q*q;i++){f u=((i%q)+fmodf(j0+rf(s)*.5f,1))/q,v=((i/q)+fmodf(j1+rf(s)*.5f,1))/q,r=sqrtf(u),a=6.2832f*v,cx=r*cosf(a),cy=r*sinf(a),cz=sqrtf(1-u),d[3];for(int c=0;c<3;c++)d[c]=cx*t[c]+cy*b[c]+cz*n[c];
    f h=march(x+n[0]*1.5f,y+n[1]*1.5f,z+n[2]*1.5f,d,3,30000,2);f L[3];if(h<0){sky(d,L);for(int c=0;c<3;c++)E[c]+=L[c]*SKYK;}
    else{f X=x+d[0]*h,Y=y+d[1]*h,Z=hc(X,Y),m[3],A[3];nor(X,Y,fmaxf(3,h*.02f),m);alb(X,Y,A);f nl=m[0]*S[0]+m[1]*S[1]+m[2]*S[2];f vs=nl>0?sunvis(X,Y,Z,m,s,6000):0;for(int c=0;c<3;c++)E[c]+=A[c]/M_PI*(SUN[c]*nl*vs*(nl>0)+(c==0?.25f:c==1?.36f:.59f)*(.5f+.5f*m[2]));}}
  for(int c=0;c<3;c++)E[c]*=M_PI/(q*q);}
static f enc(f v){v=v<0?0:v;return v<=.0031308f?v*12.92f:1.055f*powf(v,1/2.4f)-.055f;}
// polar map: across = turn from the way we face, down = how far out
#define A0 308.0f
enum{DN=4096};static f DEG[DN+1],RAD[DN+1];
static void maps(void){static f w[20001],c[20001];/* turn */ double s=0;c[0]=0;for(int i=0;i<=20000;i++){f d=fabsf(-180+360*i/20000.f),q=d<52?1:d>95?.085f:1+(.085f-1)*powf((d-52)/43,.55f);w[i]=q;}for(int i=1;i<=20000;i++){s+=.5*(w[i]+w[i-1]);c[i]=s;}for(int k=0,i=0;k<=DN;k++){f t=s*k/DN;while(i<19999&&c[i+1]<t)i++;DEG[k]=-180+360*(i+(t-c[i])/fmaxf(c[i+1]-c[i],1e-9f))/20000;}
  /* out */ s=0;double r0=log(120),r1=log(90000);for(int i=0;i<=20000;i++){f r=expf(r0+(r1-r0)*i/20000);f a=0;for(int h=60;h<=300;h+=40){f q=(h+.42f*r)*r/(r*r+(f)h*h);if(q>a)a=q;}f far=r>9000?powf(9000/r,.35f):1;w[i]=a*far;}for(int i=1;i<=20000;i++){s+=.5*(w[i]+w[i-1]);c[i]=s;}for(int k=0,i=0;k<=DN;k++){f t=s*k/DN;while(i<19999&&c[i+1]<t)i++;RAD[k]=exp(r0+(r1-r0)*(i+(t-c[i])/fmaxf(c[i+1]-c[i],1e-9f))/20000);}}
static f at(const f*m,f k){k=k<0?0:k>DN?DN:k;int i=(int)k;if(i>=DN)i=DN-1;return m[i]+(m[i+1]-m[i])*(k-i);}
static void put(const char*n,const void*p,size_t b){FILE*q=fopen(n,"wb");fwrite(p,1,b,q);fclose(q);}
int main(int c,char**v){
  const char*mode=v[1];double*Lp=(double*)0;(void)Lp;Le=1335144;Ln=5063170;z1.w=Le-1200;z1.no=Ln+1200;aN.w=Le-300;aN.no=Ln+300;aM.w=Le-3000;aM.no=Ln+3000;for(int i=0;i<256;i++){f q=i/255.f;LUT[i]=q<=.04045f?q/12.92f:powf((q+.055f)/1.055f,2.4f);}
  z1.p=rd("data/z1.f32",4ul*z1.n*z1.n);z2.p=rd("data/z2.f32",4ul*z2.n*z2.n);z40.p=rd("data/far40.f32",4ul*z40.n*z40.n);aN.p=rd("data/near.alb",3ul*aN.n*aN.n);aM.p=rd("data/mid.alb",3ul*aM.n*aM.n);aW.p=rd("data/wide.alb",3ul*aW.n*aW.n);aF.p=rd("data/far.alb",3ul*aF.n*aF.n);SKY=rd("data/sky.f32",1024*512*12);
  f sa=67*M_PI/180,se=17.1*M_PI/180;S[0]=sinf(sa)*cosf(se);S[1]=cosf(sa)*cosf(se);S[2]=sinf(se);maps();f z0=hz(0,0);fprintf(stderr,"landing %.2f\n",z0);
  if(!strcmp(mode,"polar")||!strcmp(mode,"near")){int P=!strcmp(mode,"polar"),W=atoi(v[2]),H=atoi(v[3]),spp=atoi(v[4]),R=atoi(v[5]);const char*out=v[6];f half=c>7?atof(v[7]):200;
    int w=W/4,h=H/4;f*E=malloc(12ul*w*h);
    // where a texel is and how big it is
    #define WHERE(U,V,x,y,px) f x,y,px;if(P){f a=(A0+at(DEG,(U)*DN))*M_PI/180,r=at(RAD,(V)*DN),r2=at(RAD,(V)*DN+DN/(f)H);x=sinf(a)*r;y=cosf(a)*r;px=fmaxf((r2-r)*.5f,r*.0006f);}else{f a_=((U)*2-1)*half,b_=(1-(V)*2)*half,A_=A0*M_PI/180;x=a_*cosf(A_)+b_*sinf(A_);y=-a_*sinf(A_)+b_*cosf(A_);px=2*half/W;}
#pragma omp parallel for schedule(dynamic,4)
    for(int j=0;j<h;j++){uint32_t s=(j+1)*2654435761u|1;for(int i=0;i<w;i++){rn(&s);WHERE((i+.5f)/w,(j+.5f)/h,x,y,px);f n[3];nor(x,y,fmaxf(2,px*2),n);around(x,y,hz(x,y),n,R,&s,E+((size_t)j*w+i)*3);}}
    f*T=malloc(12ul*w*h);memcpy(T,E,12ul*w*h); // a light smoothing takes out the last of the grain
    for(int j=0;j<h;j++)for(int i=0;i<w;i++)for(int k=0;k<3;k++){f a=0,b=0;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){int I=P?(i+x+w)%w:i+x,J=j+y;if(J<0||J>=h||I<0||I>=w)continue;f g=(x?1:2)*(y?1:2);a+=T[((size_t)J*w+I)*3+k]*g;b+=g;}E[((size_t)j*w+i)*3+k]=a/b;}
    fprintf(stderr,"round light done\n");u8*o=malloc(3ul*W*H),*g=malloc((size_t)W*H);f ex=c>8?atof(v[8]):.30f;
#pragma omp parallel for schedule(dynamic,4)
    for(int j=0;j<H;j++){uint32_t s=(j+77)*2246822519u|1;for(int i=0;i<W;i++){f C[3]={0,0,0},sf=0;rn(&s);
      for(int q=0;q<spp;q++){f U=(i+(spp>1?((q%2)+rf(&s))/2:.5f))/W,V=(j+(spp>1?((q/2%2)+rf(&s))/2:.5f))/H;WHERE(U,V,x,y,px);f n[3],A[3];nor(x,y,fmaxf(P?.8f:.7f,px),n);alb(x,y,A);f nl=n[0]*S[0]+n[1]*S[1]+n[2]*S[2],vs=0;if(nl>0)vs=sunvis(x,y,hz(x,y),n,&s,9000);nl=fmaxf(nl,0)*vs;
        f a=U*w-.5f,b=V*h-.5f;int I=floorf(a),J=floorf(b);a-=I;b-=J;for(int k=0;k<3;k++){f e=0;for(int t=0;t<4;t++){int X=I+(t&1),Y=J+(t>>1);X=P?(X+w)%w:X<0?0:X>=w?w-1:X;Y=Y<0?0:Y>=h?h-1:Y;e+=E[((size_t)Y*w+X)*3+k]*((t&1)?a:1-a)*((t>>1)?b:1-b);}f su=SUN[k]*nl,t=su+e;C[k]+=A[k]/M_PI*t;if(k==1)sf+=su/fmaxf(t,1e-6f);}}
      size_t k=(size_t)j*W+i;for(int q=0;q<3;q++){f e=enc(C[q]/spp*ex);o[k*3+q]=e>=1?255:(u8)(e*255+.5f);}g[k]=(u8)(sf/spp*255+.5f);}}
    char nm[256];sprintf(nm,"%s.rgb",out);put(nm,o,3ul*W*H);sprintf(nm,"%s.sun",out);put(nm,g,(size_t)W*H);fprintf(stderr,"done %s\n",out);}
  if(!strcmp(mode,"mesh")){ // heights on the same polar map, and the two maps themselves
    int W=atoi(v[2]),H=atoi(v[3]);f*o=malloc(4ul*(W+1)*(H+1));for(int j=0;j<=H;j++)for(int i=0;i<=W;i++){f a=(A0+at(DEG,(f)i/W*DN))*M_PI/180,r=at(RAD,(f)j/H*DN);o[(size_t)j*(W+1)+i]=hz(sinf(a)*r,cosf(a)*r)-z0;}put(v[4],o,4ul*(W+1)*(H+1));put("data/deg.f32",DEG,sizeof DEG);put("data/rad.f32",RAD,sizeof RAD);}
  if(!strcmp(mode,"grid")){int n=atoi(v[2]);f half=atof(v[3]);f*o=malloc(4ul*n*n);for(int j=0;j<n;j++)for(int i=0;i<n;i++){f x=-half+2*half*i/(n-1),y=half-2*half*j/(n-1),a=0;
      // the page's axes: right and towards us, not east and north
      f A=A0*M_PI/180,rx=x,ry=y;x=rx*cosf(A)+ry*sinf(A);y=-rx*sinf(A)+ry*cosf(A);for(int q=-1;q<=1;q++)for(int p=-1;p<=1;p++)a+=hz(x+p*.6f,y+q*.6f)*(p?1:2)*(q?1:2);o[j*n+i]=a/16-z0;}put(v[4],o,4ul*n*n);}
  return 0;}
