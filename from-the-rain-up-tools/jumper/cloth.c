// cloth.c  hangs the jumper on its hanger. positions in mm. gcc -O3 -march=native -ffast-math cloth.c -o cloth -lm
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef float f;typedef struct{int a,b;f l,k;}E;
static int n,ne,nh,ns;static f*X,*P,*V,*W;static E*e;static f hg[64][5]; // hanger: x y z r, 0
static f fr=.35f;
static void rd(const char*p,void**b,size_t*s){FILE*q=fopen(p,"rb");fseek(q,0,SEEK_END);*s=ftell(q);rewind(q);*b=malloc(*s);if(!fread(*b,1,*s,q))exit(1);fclose(q);}
int main(int c,char**v){size_t s;rd("x.bin",(void**)&X,&s);n=s/12;rd("e.bin",(void**)&e,&s);ne=s/16;f*w;rd("w.bin",(void**)&w,&s);W=w;void*h;rd("h.bin",&h,&s);nh=s/16;f*hh=h;for(int i=0;i<nh;i++)for(int k=0;k<4;k++)hg[i][k]=hh[i*4+k];
  int frames=atoi(v[1]);f th=atof(v[2]);int sub=16;P=malloc(12*n);V=calloc(n,12);f dt=1/60.f/sub,g=-9810;
  // which points are near neighbours in the cloth itself and so may lie close
  f cell=th*1.6f;int HS=1<<16;int*head=malloc(4*HS),*next=malloc(4*n);f*R0=malloc(12*n);memcpy(R0,X,12*n);f*U;rd("u.bin",(void**)&U,&s); // flat places, x y side
  srand(4);
  for(int fr_=0;fr_<frames;fr_++){f T=fr_/60.f,damp=T<1.2f?.6f:T<4?1.5f:4.5f;
    // near pairs, found once a frame
    static int*pa=0;static int np=0,cap=0;for(int i=0;i<HS;i++)head[i]=-1;
    #define KEY(a,b,c_) (((unsigned)((a)*73856093)^(unsigned)((b)*19349663)^(unsigned)((c_)*83492791))&(HS-1))
    f cl=th*2.2f;for(int i=0;i<n;i++){unsigned k=KEY((int)floorf(X[i*3]/cl),(int)floorf(X[i*3+1]/cl),(int)floorf(X[i*3+2]/cl));next[i]=head[k];head[k]=i;}
    np=0;for(int i=0;i<n;i++){int A=floorf(X[i*3]/cl),B=floorf(X[i*3+1]/cl),C=floorf(X[i*3+2]/cl);for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int d=-1;d<=1;d++)for(int j=head[KEY(A+a,B+b,C+d)];j>=0;j=next[j])if(j<i){f x=X[i*3]-X[j*3],y=X[i*3+1]-X[j*3+1],z=X[i*3+2]-X[j*3+2];if(x*x+y*y+z*z>cl*cl)continue;
        f p=U[i*3]-U[j*3],q=U[i*3+1]-U[j*3+1];if(U[i*3+2]*U[j*3+2]>=0&&p*p+q*q<th*th*3.4f)continue;if(np==cap){cap=cap?cap*2:1<<18;pa=realloc(pa,8*cap);}pa[np*2]=i;pa[np*2+1]=j;np++;}}
    for(int q=0;q<sub;q++){
      for(int i=0;i<n;i++){if(W[i]==0){for(int d=0;d<3;d++){P[i*3+d]=X[i*3+d];V[i*3+d]=0;}continue;}f k=expf(-damp*dt);V[i*3]*=k;V[i*3+1]*=k;V[i*3+2]*=k;V[i*3+1]+=g*dt;for(int d=0;d<3;d++){P[i*3+d]=X[i*3+d];X[i*3+d]+=V[i*3+d]*dt;}}
      for(int it=0;it<2;it++){for(int k=0;k<ne;k++){E*q_=&e[k];f*a=X+q_->a*3,*b=X+q_->b*3;f x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],l=sqrtf(x*x+y*y+z*z)+1e-6f,al=q_->k/(dt*dt),wa=W[q_->a],wb=W[q_->b],dl=(l-q_->l)/(wa+wb+al)/l;if(q_->k>1e-6f&&l<q_->l&&q_->k<3e-6f)dl*=.35f;a[0]+=x*dl*wa;a[1]+=y*dl*wa;a[2]+=z*dl*wa;b[0]-=x*dl*wb;b[1]-=y*dl*wb;b[2]-=z*dl*wb;}
        // cloth against cloth
        for(int k=0;k<np;k++){f*a=X+pa[k*2]*3,*b=X+pa[k*2+1]*3;f x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],l2=x*x+y*y+z*z;if(l2>=th*th||l2<1e-8f)continue;f l=sqrtf(l2),d=(th-l)*.5f/l,da=d*W[pa[k*2]],db=d*W[pa[k*2+1]];a[0]-=x*da;a[1]-=y*da;a[2]-=z*da;b[0]+=x*db;b[1]+=y*db;b[2]+=z*db;if(da==0||db==0)continue;
          f*pa_=P+pa[k*2]*3,*pb=P+pa[k*2+1]*3;for(int m=0;m<3;m++){f rv=(b[m]-pb[m])-(a[m]-pa_[m]);a[m]+=rv*.12f;b[m]-=rv*.12f;}}
        // cloth against the hanger
        for(int i=0;i<n;i++){f*x=X+i*3;if(x[1]<-120||W[i]==0)continue;f best=1e9,bn[3]={0,1,0};for(int k=0;k<nh-1;k++){f*a=hg[k],*b=hg[k+1];if(a[3]<0||b[3]<0)continue;f d[3]={b[0]-a[0],b[1]-a[1],b[2]-a[2]},t=((x[0]-a[0])*d[0]+(x[1]-a[1])*d[1]+(x[2]-a[2])*d[2])/(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]);t=t<0?0:t>1?1:t;f p[3]={x[0]-a[0]-d[0]*t,x[1]-a[1]-d[1]*t,x[2]-a[2]-d[2]*t},l=sqrtf(p[0]*p[0]+p[1]*p[1]+p[2]*p[2])+1e-6f,r=a[3]+(b[3]-a[3])*t+1.6f;if(l-r<best){best=l-r;for(int m=0;m<3;m++)bn[m]=p[m]/l;}}
          if(best<0){for(int m=0;m<3;m++)x[m]-=bn[m]*best;f*p=P+i*3;f dv[3],dn=0;for(int m=0;m<3;m++){dv[m]=x[m]-p[m];dn+=dv[m]*bn[m];}for(int m=0;m<3;m++)x[m]-=(dv[m]-dn*bn[m])*.995f;}}}
      for(int i=0;i<n*3;i++)V[i]=(X[i]-P[i])/dt;for(int i=0;i<n;i++){f*u=V+i*3,l=sqrtf(u[0]*u[0]+u[1]*u[1]+u[2]*u[2]);if(l>2500){f k=2500/l;u[0]*=k;u[1]*=k;u[2]*=k;}}}
    if(fr_%60==59){f m=0,lo=1e9;for(int i=0;i<n;i++){f*u=V+i*3;m+=sqrtf(u[0]*u[0]+u[1]*u[1]+u[2]*u[2]);if(X[i*3+1]<lo)lo=X[i*3+1];}fprintf(stderr,"%d s, speed %.1f, lowest %.0f, pairs %d\n",fr_/60+1,m/n,lo,np);}
  }
  FILE*o=fopen("out.bin","wb");fwrite(X,12,n,o);fclose(o);}
