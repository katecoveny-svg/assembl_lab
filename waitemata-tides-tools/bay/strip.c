// The land across the water as you would see it from the beach: for every bearing, walk out over the measured surface and paint what shows.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static float*rd(const char*f,long n){float*p=malloc(n*4);FILE*q=fopen(f,"rb");if(!q||fread(p,4,n,q)!=(size_t)n){printf("bad %s\n",f);exit(1);}fclose(q);return p;}
typedef struct{float*d;int n;double x0,y0,c;}G;
static float at(G*g,double e,double n){double x=(e-g->x0)/g->c-.5,y=(g->y0-n)/g->c-.5;int i=floor(x),j=floor(y);if(i<0||j<0||i>=g->n-1||j>=g->n-1)return NAN;float a=g->d[j*g->n+i],b=g->d[j*g->n+i+1],c=g->d[(j+1)*g->n+i],d=g->d[(j+1)*g->n+i+1];a=isnan(a)?-1:a;b=isnan(b)?-1:b;c=isnan(c)?-1:c;d=isnan(d)?-1:d;float u=x-i,v=y-j;return (a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v;}
int main(int c,char**A){ // W H bearing span elTop elSpan eyeE eyeN eyeZ out
 int W=atoi(A[1]),H=atoi(A[2]),S=4;double B=atof(A[3]),SP=atof(A[4]),T=atof(A[5]),ES=atof(A[6]),E=atof(A[7]),N=atof(A[8]),Z=atof(A[9]);
 G a={rd("rangi4.f32",2600L*2600),2600,1766800-5200,5927600+5200,4},b={rd("far16.f32",5250L*5250),5250,1783000-42000,5937000+42000,16};
 unsigned char*ph=malloc(2600L*2600*4);FILE*q=fopen("rangi.rgba","rb");if(fread(ph,1,2600L*2600*4,q)!=2600L*2600*4)return 1;fclose(q);
 float*o=calloc((long)W*H*8,4);const double R=6371000,k=.13;
 #pragma omp parallel for schedule(dynamic,8)
 for(int i=0;i<W;i++){float*col=calloc(H*8,4);
  for(int s=0;s<S;s++){double az=(B+((i+(s+.5)/S)/W-.5)*SP)*M_PI/180,sx=sin(az),cy=cos(az);int top=H*S,wet=1; // rows still open, from the bottom up; wet: the last thing walked over was water
   for(double d=350;d<95000&&top>0;d+=fmax(2.,d*.00045)){
    double e=E+d*sx,n=N+d*cy;G*g=&a;float z=at(&a,e,n);if(isnan(z)){g=&b;z=at(&b,e,n);}if(isnan(z)||z<.45){wet=1;continue;}
    if(wet){double es=atan((-.1-Z-d*d*(1-k)/(2*R))/d)*180/M_PI;int rs=ceil((T-es)/ES*H*S-.5);if(rs<top)top=rs;wet=0;if(top<=0)break;}
    double el=atan((z-Z-d*d*(1-k)/(2*R))/d)*180/M_PI;int r=ceil((T-el)/ES*H*S-.5);if(r<0)r=0;if(r>=top)continue;
    double h=g->c*(g==&a?1.2:1.);float gx=(at(g,e+h,n)-at(g,e-h,n))/(2*h),gy=(at(g,e,n+h)-at(g,e,n-h))/(2*h);if(isnan(gx))gx=0;if(isnan(gy))gy=0;float l=1/sqrtf(1+gx*gx+gy*gy),nx=-gx*l,ny=-gy*l;
    float C[3]={.105f,.125f,.075f};if(g==&a){int px=(e-a.x0)/4,py=(a.y0-n)/4;unsigned char*p=ph+(py*2600L+px)*4;if(p[3])for(int u=0;u<3;u++){float v=p[u]/255.f;C[u]=v<=.04045f?v/12.92f:powf((v+.055f)/1.055f,2.4f);}}
    for(int y=r;y<top;y++){float*p=col+(y/S)*8;p[0]+=C[0];p[1]+=C[1];p[2]+=C[2];p[3]+=1;p[4]+=nx;p[5]+=ny;p[6]+=log(d);p[7]+=l;}
    top=r;}
  }
  // what stands below the lowest land is sea: it was only filled because rows are filled downwards from the first land met
  for(int y=0;y<H;y++)for(int u=0;u<8;u++)o[((long)y*W+i)*8+u]=col[y*8+u]/(S*S);free(col);}
 FILE*f=fopen(A[10],"wb");fwrite(o,4,(long)W*H*8,f);fclose(f);return 0;}
