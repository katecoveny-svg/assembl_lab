// Offline ambient and single-bounce daylight bake for the fixed example room.
// Input from export.py. The browser receives only a deflated RGBA8 volume.
// Every scene coordinate is a metre. No camera or pre-rendered frames enter
// this calculation. Direct shadows and adjustable finishes remain dynamic.
#include <algorithm>
#include <array>
#include <cfloat>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <vector>
#include <zlib.h>

using std::max;
using std::min;
struct V {
    float x, y, z;
    float get(int i) const { return i==0?x:i==1?y:z; }
    V operator+(V b) const {return {x+b.x,y+b.y,z+b.z};}
    V operator-(V b) const {return {x-b.x,y-b.y,z-b.z};}
    V operator*(float s) const {return {x*s,y*s,z*s};}
    V operator*(V b) const {return {x*b.x,y*b.y,z*b.z};}
    V inv() const {
        return {1.f/(x==0.f?1.e-14f:x),1.f/(y==0.f?1.e-14f:y),1.f/(z==0.f?1.e-14f:z)};
    }
};
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
V norm(V a){return a*(1.f/std::sqrt(dot(a,a)));}
V lo(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
V hi(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
struct Face {V p,u,v,normal,centre;float albedo;};
struct Box {
    V a{FLT_MAX,FLT_MAX,FLT_MAX},b{-FLT_MAX,-FLT_MAX,-FLT_MAX};
    int left=-1,right=-1,first=0,end=0,axis=0;
    void extend(V v){a=lo(v,a);b=hi(v,b);}
    bool hit(V p,V inv,float t) const {
        V ap=(a-p)*inv,bp=(b-p)*inv;
        V e=lo(ap,bp),x=hi(ap,bp);
        return max(max(e.x,e.y),max(e.z,0.f))<=min(min(x.x,x.y),min(x.z,t));
    }
};
struct Result {float t=35.f;int index=-1;};
std::vector<Face> faces;
std::vector<Box> nodes;
int split(int first,int end){
    Box n;int ix=nodes.size();nodes.push_back(n);
    for(int i=first;i<end;i++){
        const Face &f=faces[i];
        n.extend(f.p);n.extend(f.p+f.u);n.extend(f.p+f.v);
    }
    if(end-first<=6){n.first=first;n.end=end;}
    else{
        V d=n.b-n.a;
        int axis=n.axis=d.x>max(d.y,d.z)?0:d.z>d.y?2:1;
        int mid=first+(end-first)/2;
        std::nth_element(faces.begin()+first,faces.begin()+mid,faces.begin()+end,
            [axis](const Face &a,const Face &b){return a.centre.get(axis)<b.centre.get(axis);});
        n.left=split(first,mid);n.right=split(mid,end);
    }
    nodes[ix]=n;
    return ix;
}
template<bool shadow>
bool visit(int ix,V origin,V direction,V inv,Result &r){
    const Box &b=nodes[ix];
    if(!b.hit(origin,inv,r.t))return false;
    if(b.left<0){
        for(int i=b.first;i<b.end;i++){
            const Face &f=faces[i];V d=cross(direction,f.v);
            float den=dot(f.u,d);
            if(std::fabs(den)<1.e-11f)continue;
            V s=origin-f.p;
            float u=dot(s,d)/den;
            if(u<0.f||u>1.f)continue;
            V q=cross(s,f.u);
            float v=dot(direction,q)/den;
            if(v<0.f||v+u>1.f)continue;
            float t=dot(f.v,q)/den;
            if(t>.0003f&&t<r.t){
                r.t=t;r.index=i;
                if(shadow)return true;
            }
        }
        return false;
    }
    bool neg=direction.get(b.axis)<0;
    if(visit<shadow>(neg?b.right:b.left,origin,direction,inv,r))return true;
    return visit<shadow>(neg?b.left:b.right,origin,direction,inv,r);
}

constexpr int X=128,Y=32,Z=80,N=160;
constexpr float pi=3.14159265358979f;
unsigned char encode(float x){return static_cast<unsigned char>(std::round(255.f*std::clamp(x,0.f,1.f)));}
int main(int argc,char **argv){
    if(argc!=3){std::fprintf(stderr,"Usage: daylight room.tri light.bin\n");return 2;}
    std::ifstream input(argv[1],std::ios::binary);
    struct Record{V a,b,c;float albedo;} t;
    static_assert(sizeof(Record)==40);
    while(input.read(reinterpret_cast<char*>(&t),sizeof(t))){
        V u=t.b-t.a,v=t.c-t.a,n=cross(u,v);
        if(dot(n,n)<1.e-15f)continue;
        faces.push_back({t.a,u,v,norm(n),(t.a+t.b+t.c)*(1.f/3),t.albedo});
    }
    if(!input.eof() || input.gcount()!=0 || faces.size()<10000)return 3;
    split(0,faces.size());
    std::fprintf(stderr,"%zu faces, %zu nodes, %d primary rays\n",faces.size(),nodes.size(),X*Y*Z*N);
    std::array<V,N> rays;
    for(int i=0;i<N;++i){
        float up=2.f*(i+.5f)/N-1.f;
        float a=2*pi*.618033989f*i,r=std::sqrt(1-up*up);
        rays[i]={r*std::cos(a),up,r*std::sin(a)};
    }
    // Match room.mjs. Bounce is integrated from the first surface hit and
    // includes only sun-facing patches with unobstructed light to the sun.
    const V suns[2]={norm({.19f,.465f,1.f}),norm({.435f,.093f,1.f})};
    std::vector<unsigned char> raw(X*Y*Z*4);
    #pragma omp parallel for schedule(dynamic,32)
    for(int i=0;i<X*Y*Z;++i){
        int x=i%X,y=(i/X)%Y,z=i/(X*Y);
        V p{-7.f+14.f*(x+.5f)/X,3.f*(y+.5f)/Y,-8.f+8.f*(z+.5f)/Z};
        float proximity=0,window=0,bounce[2]={0,0};
        for(const auto &d:rays){
            Result r;
            visit<false>(0,p,d,d.inv(),r);
            proximity+=r.t/(r.t+.35f);
            if(r.index<0){
                if(d.z>0.f){
                    V at=p+d*(-p.z/d.z);
                    if(std::fabs(at.x)<6.91f&&at.y>=0.f&&at.y<=2.92f)
                        window+=.68f+.32f*d.y;
                }
                continue;
            }
            const auto &f=faces[r.index];
            V n=dot(d,f.normal)<0.f?f.normal:f.normal*(-1.f);
            V origin=p+d*r.t+n*.0016f;
            for(int k=0;k<2;k++){
                V sun=suns[k];
                float facing=dot(n,sun);
                if(facing<=0)continue;
                Result hit;
                if(!visit<true>(0,origin,sun,sun.inv(),hit))bounce[k]+=facing*f.albedo;
            }
        }
        raw[i*4]=encode(proximity/N);
        raw[i*4+1]=encode(window*(3.f/N));
        raw[i*4+2]=encode(bounce[0]*(6.f/N));
        raw[i*4+3]=encode(bounce[1]*(6.f/N));
    }
    // Mildly smooth angular noise within adjacent probes. Preserve contact
    // contrast near the upholstery and limit the network representation to
    // roughly five bits per channel. Spatial filtering remains trilinear.
    auto next=raw;
    for(const int stride:{1,X,X*Y}){
        const int dim=stride==1?X:stride==X?Y:Z;
        for(int i=0;i<X*Y*Z;i++){
            const int q=(i/stride)%dim;
            const int a=q?i-stride:i,b=q==dim-1?i:i+stride;
            for(int c=0;c<4;c++)next[4*i+c]=(4*raw[4*i+c]+raw[4*a+c]+raw[4*b+c]+3)/6;
        }
        raw.swap(next);
    }
    for(auto &v:raw)v=std::min(255,((int(v)+4)/8)*8);
    uLongf count=compressBound(raw.size());
    std::vector<unsigned char> compressed(count);
    if(compress2(compressed.data(),&count,raw.data(),raw.size(),9)!=Z_OK)return 4;
    std::ofstream out(argv[2],std::ios::binary);
    out.write(reinterpret_cast<char*>(compressed.data()),count);out.close();
    if(!out)return 5;
    std::fprintf(stderr,"Wrote %lu bytes to %s\n",count,argv[2]);
    return 0;
}
