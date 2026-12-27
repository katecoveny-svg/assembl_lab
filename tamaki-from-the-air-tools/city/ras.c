// laser points into grids, half a metre to the cell. Row 0 is the north edge.
#include <math.h>
#include <stdint.h>
void add(const double*X,const double*Y,const double*Z,const uint8_t*c,const uint8_t*rn,const uint8_t*nr,const uint16_t*in,long n,double W0,double N0,double px,int w,int h,float*g,float*gn,float*b,float*bl,uint16_t*bn,float*v,uint16_t*vn,float*o,float*inten){
 for(long i=0;i<n;i++){int k=c[i];if(k==7||k==18)continue;int x=(int)floor((X[i]-W0)/px),y=(int)floor((N0-Y[i])/px);if(x<0||y<0||x>=w||y>=h)continue;long q=(long)y*w+x;float z=Z[i];if(z>420||z<-8)continue;
  if(k==2||k==9){g[q]+=z;gn[q]+=1;inten[q]+=in[i];}
  else if(k==6){if(z>b[q])b[q]=z;if(z<bl[q])bl[q]=z;if(bn[q]<65535)bn[q]++;}
  else if(k>=3&&k<=5){if(z>v[q])v[q]=z;if(vn[q]<65535)vn[q]++;}
  else {if(z>o[q])o[q]=z;}}
}
