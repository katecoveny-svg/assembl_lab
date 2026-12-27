// The land across the water, as it is seen from the ridge. For every bearing, walk out over LINZ's measured surface, tree tops and all, and
// paint what shows: its colour from the aerial photo, lit by the page's own two suns and the sky, with the shadows hills and trees throw.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct{float*z,*b;unsigned char*p;int n;double x0,y0,c;int pw,ph;double px0,py0,pc;}G;
static void*rd(const char*f,long n){void*p=malloc(n);FILE*q=fopen(f,"rb");if(!q||fread(p,1,n,q)!=(size_t)n){printf("cannot read %s\n",f);exit(1);}fclose(q);return p;}
static inline float at(const G*g,const float*D,double e,double n){double x=(e-g->x0)/g->c-.5,y=(g->y0-n)/g->c-.5;int i=(int)floor(x),j=(int)floor(y);if(i<0||j<0||i>=g->n-1||j>=g->n-1)return NAN;const float*q=D+(long)j*g->n+i;float a=q[0],b=q[1],c=q[g->n],d=q[g->n+1];if(isnan(a))a=-1;if(isnan(b))b=-1;if(isnan(c))c=-1;if(isnan(d))d=-1;float u=x-i,v=y-j;return(a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v;}
static G g[3];static int NG;
static inline int pick(double e,double n,float*z){for(int k=0;k<NG;k++){float h=at(&g[k],g[k].z,e,n);if(!isnan(h)){*z=h;return k;}}return -1;}
static float LIN[256];
static int photo(const G*G_,double e,double n,float*o){if(!G_->p)return 0;double x=(e-G_->px0)/G_->pc-.5,y=(G_->py0-n)/G_->pc-.5;int i=(int)floor(x),j=(int)floor(y);if(i<0||j<0||i>=G_->pw-1||j>=G_->ph-1)return 0;float u=x-i,v=y-j;const unsigned char*q=G_->p+3*((long)j*G_->pw+i),*r=q+3*G_->pw;for(int k=0;k<3;k++)o[k]=(LIN[q[k]]*(1-u)+LIN[q[k+3]]*u)*(1-v)+(LIN[r[k]]*(1-u)+LIN[r[k+3]]*u)*v;return o[0]+o[1]+o[2]>0;}
// how much of a sun of half a degree clears whatever stands between
static float clear_(double e,double n,float z,const double*s,float el,double far){float k=1;double t=1.6;while(t<far){float h;if(pick(e+s[0]*t,n+s[1]*t,&h)<0)break;float over=(z+t*el-h)/(t*.012+.12);if(over<k){k=over;if(k<=-1)return 0;}t+=t<60?1.:t*.017;}return k>=1?1:.5f*(k+1);}
// lumps the size of a branch, so the side of a tree is not one smear of the colour of its top
static inline float hash3(int x,int y,int z){unsigned h=x*374761393u+y*668265263u+z*2147483647u;h=(h^(h>>13))*1274126177u;return((h^(h>>16))&0xffffff)/16777215.f;}
static float lump(double x,double y,double z){int i=(int)floor(x),j=(int)floor(y),k=(int)floor(z);float u=x-i,v=y-j,w=z-k;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);float s=0;for(int a=0;a<8;a++)s+=hash3(i+(a&1),j+(a>>1&1),k+(a>>2))*((a&1)?u:1-u)*((a>>1&1)?v:1-v)*((a>>2)?w:1-w);return s;}
int main(int c,char**A){ // W H bearing span elTop elSpan eyeE eyeN eyeZ sunBearing elDay elDusk out  then for each grid: heights blurred n x0 y0 cell photo pw ph px0 py0 pcell
 int W=atoi(A[1]),H=atoi(A[2]),S=3;double D0=getenv("FROM")?atof(getenv("FROM")):110;   // FROM: leave out land nearer than this
double B=atof(A[3]),SP=atof(A[4]),T=atof(A[5]),ES=atof(A[6]),E=atof(A[7]),N=atof(A[8]),Z=atof(A[9]),SB=atof(A[10])*M_PI/180;float e1=tan(atof(A[11])*M_PI/180),e2=tan(atof(A[12])*M_PI/180);
 for(int i=0;i<256;i++){float v=i/255.f;LIN[i]=v<=.04045f?v/12.92f:powf((v+.055f)/1.055f,2.4f);}
 for(int a=14;a+12<=c;a+=12){G*q=&g[NG++];q->n=atoi(A[a+2]);q->x0=atof(A[a+3]);q->y0=atof(A[a+4]);q->c=atof(A[a+5]);long n=(long)q->n*q->n;q->z=rd(A[a],n*4);q->b=rd(A[a+1],n*4);q->pw=atoi(A[a+7]);q->ph=atoi(A[a+8]);q->px0=atof(A[a+9]);q->py0=atof(A[a+10]);q->pc=atof(A[a+11]);q->p=q->pw?rd(A[a+6],(long)q->pw*q->ph*3):0;}
 double sun[2]={sin(SB),cos(SB)};float D1[3],D2[3];{float k=1/sqrtf(1+e1*e1);D1[0]=sun[0]*k;D1[1]=sun[1]*k;D1[2]=e1*k;k=1/sqrtf(1+e2*e2);D2[0]=sun[0]*k;D2[1]=sun[1]*k;D2[2]=e2*k;}
 float*o=calloc((long)W*H*8,4);const double R=6371000,kr=.13;
 #pragma omp parallel for schedule(dynamic,4)
 for(int i=0;i<W;i++){float*col=calloc(H*8,4);
  for(int s=0;s<S;s++){double az=(B+((i+(s+.5)/S)/W-.5)*SP)*M_PI/180,sx=sin(az),cy=cos(az);int top=H*S,wet=1;
   for(double d=D0;d<48000&&top>0;d+=d<2600?.8:d<7500?2.6:d*.0009){
    double e=E+d*sx,n=N+d*cy;float z;int k=pick(e,n,&z);if(k<0||z<.42){wet=1;continue;}const G*q=&g[k];
    if(wet){double es=atan((-.1-Z-d*d*(1-kr)/(2*R))/d)*180/M_PI;int rs=(int)ceil((T-es)/ES*H*S-.5);if(rs<top)top=rs;wet=0;if(top<=0)break;}
    double el=atan((z-Z-d*d*(1-kr)/(2*R))/d)*180/M_PI;int r=(int)ceil((T-el)/ES*H*S-.5);if(r<0)r=0;if(r>=top)continue;
    double h=q->c*(k==0?1.05:1.);float a=at(q,q->z,e+h,n),b=at(q,q->z,e-h,n),u=at(q,q->z,e,n+h),v=at(q,q->z,e,n-h);if(isnan(a))a=z;if(isnan(b))b=z;if(isnan(u))u=z;if(isnan(v))v=z;
    float gx=(a-b)/(2*h),gy=(u-v)/(2*h),l=1/sqrtf(1+gx*gx+gy*gy),m[3]={-gx*l,-gy*l,l},C[3]={.030f,.040f,.020f};int got=photo(q,e,n,C);if(!got&&k<NG-1)photo(&g[k+1],e,n,C);
    float ex=e-E,ny=n-N;if(k<2){double qx=ex,qy=ny;float A1=lump(qx*.62,qy*.62,z*.75),A2=lump(qx*1.7,qy*1.7,z*1.9),A3=lump(qx*.21,qy*.21,z*.25),steep=1-m[2];float wood=C[1]>.9f*C[0]?1:.35f,t=.62f+.5f*A1+.42f*(A2-.5f)*(d<1500?1:.4f)+.25f*(A3-.5f);t=1+(t-1)*(.45f+.55f*steep)*wood;if(t<.25f)t=.25f;for(int x=0;x<3;x++)C[x]*=t;
      float bx=lump(qx*.9+7,qy*.9,z)-.5f,by=lump(qx*.9,qy*.9+31,z)-.5f,bz=lump(qx*.9,qy*.9,z*.9+17)-.5f,am=1.15f*(.35f+.65f*steep)*wood;m[0]+=bx*am;m[1]+=by*am;m[2]+=bz*am*.8f;float q_=1/sqrtf(m[0]*m[0]+m[1]*m[1]+m[2]*m[2]);m[0]*=q_;m[1]*=q_;m[2]*=q_;}
    float zb=at(q,q->b,e,n),high=isnan(zb)?0:z-zb,open_=.80f+.075f*high;if(open_<.30f)open_=.30f;if(open_>1.1f)open_=1.1f;   // the tops of trees see the whole sky, the gaps between them very little of it
    float L1=m[0]*D1[0]+m[1]*D1[1]+m[2]*D1[2],L2=m[0]*D2[0]+m[1]*D2[1]+m[2]*D2[2];float green=C[1]>C[0]&&high>-1e8?1:0,wrap=green?.22f:.04f;L1=(L1+wrap)/(1+wrap);L2=(L2+wrap)/(1+wrap);
    float V1=L1>0?clear_(e,n,z+.25f,sun,e1,420):0,V2=L2>0?clear_(e,n,z+.25f,sun,e2,2600):0;if(L1<0)L1=0;if(L2<0)L2=0;float sky=(.55f+.45f*m[2])*open_;
    // what comes through the leaves when the sun is behind them
    float dir[3]={(float)sx,(float)cy,0},back=green?fmaxf(0,dir[0]*D1[0]+dir[1]*D1[1])*.10f*open_:0;
    float w1=L1*V1+back*V1,w2=L2*V2+back*.8f*V2;
    int tall=top-r>2&&k<2;for(int y=r;y<top;y++){float*p=col+(y/S)*8,f=1;
     // the side of a tree or a bluff: branches in light and shade, darker towards the ground
     if(tall){double zr=Z+d*tan((T-(y+.5)/(H*S)*ES)*M_PI/180)+d*d*(1-kr)/(2*R);float A1=lump(ex*.8,ny*.8,zr*.9),A2=lump(ex*2.1,ny*2.1,zr*2.3),down=(z-zr)/9;if(down<0)down=0;if(down>1)down=1;f=(.52f+.70f*A1+.55f*(A2-.5f))*(1-.42f*down);if(f<.18f)f=.18f;}
     static const float S1[3]={1.496f,1.300f,1.000f},K1[3]={.235f,.325f,.455f},S2[3]={.62f,.31f,.145f},K2[3]={.135f,.168f,.225f};
     for(int x=0;x<3;x++){p[x]+=f*C[x]*(S1[x]*w1+K1[x]*sky);p[3+x]+=f*C[x]*(S2[x]*w2+K2[x]*sky);}p[6]+=1;p[7]+=logf(d);}
    top=r;}
  }
  for(int y=0;y<H;y++)for(int u=0;u<8;u++)o[((long)y*W+i)*8+u]=col[y*8+u]/(S*S);free(col);}
 FILE*f=fopen(A[13],"wb");fwrite(o,4,(long)W*H*8,f);fclose(f);return 0;}
