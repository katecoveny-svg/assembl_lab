# houses.py  the houses beyond the example's own street: LINZ's outlines (tmp/outlines.json, fetched by houses.mjs) under roofs with as few faces as the laser
# heights will allow, packed small
import json,struct,numpy as np
from scipy.spatial import Delaunay
from scipy.ndimage import median_filter,map_coordinates
g=json.load(open('tmp/big.json'));n=g['n'];S=np.fromfile('tmp/dsm_1m.f32','<f4').reshape(n,n);D=np.fromfile('tmp/dem_1m.f32','<f4').reshape(n,n);D=np.nan_to_num(D,nan=-1);S=np.where(np.isnan(S),D,S);S=median_filter(S,3)
p=json.load(open('point.json'));L='/home/claude/wt/thirty/roof-solar/light/';home={b['id'] for b in json.load(open(L+'home.json'))['buildings']};B=json.load(open('tmp/outlines.json'));at=lambda A,e,q:map_coordinates(A,[g['originN']-np.asarray(q),np.asarray(e)-g['originE']],order=1,mode='nearest');oz=float(at(D,[p['e']],[p['n']])[0])
def inside(P,R):
    x,y=P[:,0],P[:,1];c=np.zeros(len(P),bool);a=R;b=np.roll(R,-1,0)
    for (x1,y1),(x2,y2) in zip(a,b):
        k=(y1>y)!=(y2>y);t=np.where(k,(x2-x1)*(y-y1)/((y2-y1) if y2!=y1 else 1)+x1,0);c^=k&(x<t)
    return c
def simp(R,t):
    R=[tuple(q) for q in R]
    while len(R)>4:
        best=None
        for i in range(len(R)):
            a,b,c=np.array(R[i-1]),np.array(R[i]),np.array(R[(i+1)%len(R)]);l=np.hypot(*(c-a));d=abs((c[0]-a[0])*(a[1]-b[1])-(a[0]-b[0])*(c[1]-a[1]))/max(l,1e-6)
            if d<t and (best is None or d<best[0]):best=(d,i)
        if best is None:break
        R.pop(best[1])
    return np.array(R)
out=[];N=0;T=0;rings=[]
for b in B:
    if b['id'] in home or b['areaM2']<30:continue
    R=np.array(b['rings'][0])[:-1];cx,cz=R[:,0].mean()-p['e'],p['n']-R[:,1].mean();m=max(abs(cx),abs(cz))
    if m>628 or m<117:continue
    R=simp(R,.45 if m<300 else .7);Q=[]
    for a,c in zip(R,np.roll(R,-1,0)):
        k=max(1,int(np.ceil(np.hypot(*(c-a))/6)));Q+= [a+(c-a)*i/k for i in range(k)]
    Q=np.array(Q);x0,y0=R.min(0);x1,y1=R.max(0);gx,gy=np.meshgrid(np.arange(x0+.7,x1,1.),np.arange(y0+.7,y1,1.));G=np.c_[gx.ravel(),gy.ravel()];G=G[inside(G,R)]
    if len(G)<8:continue
    # stay a little off the edge, where the laser half misses
    ed=np.min([np.abs((c[0]-a[0])*(a[1]-G[:,1])-(a[0]-G[:,0])*(c[1]-a[1]))/max(np.hypot(*(c-a)),1e-6)+1e3*(((G-a)@(c-a)<-1)|((G-c)@(a-c)<-1)) for a,c in zip(R,np.roll(R,-1,0))],0);I=G[ed>.8];I=I if len(I)>=6 else G
    zi=at(S,I[:,0],I[:,1]);base=float(at(D,R[:,0],R[:,1]).min())-.3;top=np.percentile(zi,88)+1.0;zi=np.clip(zi,base+2.2,top);k=[np.argsort(np.hypot(I[:,0]-q[0],I[:,1]-q[1]))[:5] for q in Q]
    # an eave carries on the slope beside it
    zq=[]
    for q,j in zip(Q,k):
        near=np.argsort(np.hypot(I[:,0]-q[0],I[:,1]-q[1]))[:14];A=np.c_[I[near]-q,np.ones(len(near))];w=np.linalg.lstsq(A,zi[near],rcond=None)[0];zq.append(float(np.clip(w[2],zi[j].min()-.7,zi[j].max()+.2)))
    P=[tuple(q) for q in Q];Z=list(zq);lim=.38 if m<300 else .55;most=11 if m<300 else 7;used=np.zeros(len(I),bool)
    for it in range(most+1):
        A=np.array(P);tri=Delaunay(A+np.random.default_rng(it).normal(0,1e-4,A.shape)).simplices;c=A[tri].mean(1);tri=tri[inside(c,R)]
        if it==most:break
        err=np.zeros(len(I))
        for t in tri:
            a,bb,cc=A[t];M=np.array([[bb[0]-a[0],cc[0]-a[0]],[bb[1]-a[1],cc[1]-a[1]]]);dt=np.linalg.det(M)
            if abs(dt)<1e-6:continue
            uv=np.linalg.solve(M,(I-a).T);k_=(uv[0]>=0)&(uv[1]>=0)&(uv.sum(0)<=1);z=Z[t[0]]+uv[0]*(Z[t[1]]-Z[t[0]])+uv[1]*(Z[t[2]]-Z[t[0]]);err[k_]=np.abs(zi-z)[k_]
        err[used]=0;j=int(err.argmax())
        if err[j]<lim:break
        used[j]=True;P.append(tuple(I[j]));Z.append(float(zi[j]))
    A=np.array(P);q16=lambda v:int(np.clip(round(v*20),-32767,32767));rows=[(q16(e-p['e']),q16(z-oz),q16(p['n']-q)) for (e,q),z in zip(A,Z)]
    if len(rows)>250:continue
    # every face looking up
    F=[]
    for t in tri:
        a,bb,cc=[A[i] for i in t];s=(bb[0]-a[0])*(cc[1]-a[1])-(bb[1]-a[1])*(cc[0]-a[0])
        if abs(s)<.02:continue
        F+=[int(t[0]),int(t[1]),int(t[2])] if s>0 else [int(t[0]),int(t[2]),int(t[1])]
    out.append(struct.pack('<BBBBh',len(rows),len(Q),len(F)//3,0,q16(base-oz))+b''.join(struct.pack('<hhh',*r) for r in rows)+bytes(F)+(b'\0' if len(F)%2 else b''));N+=1;T+=len(F)//3
open(L+'houses.bin','wb').write(struct.pack('<HH',N,0)+b''.join(out));print(N,'houses',T,'roof faces',sum(map(len,out)))
