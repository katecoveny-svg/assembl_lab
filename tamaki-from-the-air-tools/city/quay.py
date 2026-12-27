# the ground's corners, the shore, the pontoons and the boats, small
import numpy as np,pickle,gzip,json,math,shapely
from scipy.spatial import Delaunay,cKDTree
from shapely.geometry import Polygon
t=np.load('tin.npz');P,z,rings=t['p'],t['z'],t['rings'];gd=np.load('ground.npy');h,w=gd.shape
def hil(x,y,n=1024):
    d=np.zeros(len(x),np.int64);x=x.copy();y=y.copy();s=n//2
    while s:
        rx=(x&s)>0;ry=(y&s)>0;d+=s*s*((3*rx.astype(int))^ry.astype(int));f=~ry;g=f&rx;x[g]=n-1-x[g];y[g]=n-1-y[g];x[f],y[f]=y[f],x[f].copy();s//=2
    return d
R=[]
for a,n in rings:R.append([np.round(P[a:a+n]*10)/10,z[a:a+n]])
inner=np.ones(len(P),bool)
for a,n in rings:inner[a:a+n]=False
Q=np.round(P[inner]*10)/10;qz=z[inner]
# split a shore edge until the browser's own triangulation is bound to keep it
for it in range(12):
    pts=np.vstack([r[0] for r in R]+[Q]);D=Delaunay(pts);T=D.simplices;E=set();
    for a,b in ((0,1),(1,2),(2,0)):E|=set(map(tuple,np.sort(T[:,[a,b]],1).tolist()))
    n0=0;bad=0;N=[]
    for c,zz in R:
        n=len(c);o=[];oz=[]
        for i in range(n):
            j=(i+1)%n;o.append(c[i]);oz.append(zz[i]);e=(min(n0+i,n0+j),max(n0+i,n0+j))
            if e not in E and np.hypot(*(c[j]-c[i]))>.35:o.append(np.round((c[i]+c[j])*5)/10);oz.append((zz[i]+zz[j])/2);bad+=1
        N.append([np.array(o),np.array(oz)]);n0+=n
    R=N
    if not bad:break
print('shore',sum(len(r[0]) for r in R),'corners after',it,'rounds, ground',len(Q))
# the edge of a wharf stands at the height of its deck a little way in
o=np.argsort(hil(np.clip(Q[:,0]/4320*1023,0,1023).astype(int),np.clip(Q[:,1]/4320*1023,0,1023).astype(int)));Q=Q[o];qz=qz[o]
X=pickle.load(open('extras.pkl','rb'));pn=[]
for p in X['pont']:
    q=p.buffer(-.35).buffer(.35).simplify(1.0);
    for g in ([q] if q.geom_type=='Polygon' else list(getattr(q,'geoms',[]))):
        if g.geom_type=='Polygon' and g.area>14:pn.append(Polygon(g.exterior))
pn.sort(key=lambda p:p.centroid.x)
print('pontoons',len(pn),sum(len(p.exterior.coords)-1 for p in pn))
# boats: a poor fit takes its heading from the good ones beside it, and no two share a place
B=np.load('boats.npy');med=np.load('afl.npy');good=(B[:,4]/B[:,5]>2.3)&(B[:,8]>.55);kt=cKDTree(B[good,:2]);G=B[good];C=[]
for b in B[np.argsort(-B[:,4]*good)]:
    b=b.copy();r=b[4]/b[5]
    if r<2.1:
        d,i=kt.query(b[:2],4);
        if d[0]<40:
            a=G[i[0],2:4]*np.sign(G[i[0],2:4]@b[2:4] or 1);c=abs(a@b[2:4])
            if c<.75:b[4],b[5]=max(b[4]*c+b[5]*(1-c),b[5]*2.6 if b[5]<4.6 else b[4]),min(b[5],4.4)
            b[2:4]=a
    b[5]=min(b[5],b[4]/2.35);b[5]=max(b[5],b[4]/4.9);C.append(b)
C=np.array(C);boat=lambda b:shapely.affinity.translate(shapely.affinity.rotate(shapely.box(-b[4]/2,-b[5]*.42,b[4]/2,b[5]*.42),math.degrees(math.atan2(b[3],b[2])),origin=(0,0)),b[0],b[1]);S=[boat(b) for b in C];tree=shapely.STRtree(S);dead=np.zeros(len(C),bool)
for i,s in enumerate(S):
    if dead[i]:continue
    for j in tree.query(s):
        if j>i and not dead[j] and s.intersection(S[j]).area>.22*min(s.area,S[j].area):dead[j]=True
C=C[~dead];print('boats',len(C),'dropped',dead.sum(),'masts',(C[:,10]>0).sum())
def z16(a):
    a=np.asarray(a,np.int64).ravel().astype(np.int32);assert np.abs(a).max()<32768,np.abs(a).max();u=((a<<1)^(a>>31)).astype(np.uint16);return (u&255).astype(np.uint8).tobytes()+(u>>8).astype(np.uint8).tobytes()
dl=lambda a,s:np.diff(np.round(np.asarray(a)*s).astype(np.int64),prepend=0)
sx=np.concatenate([r[0][:,0] for r in R]);sy=np.concatenate([r[0][:,1] for r in R]);sz=np.concatenate([r[1] for r in R]);px=np.concatenate([np.array(p.exterior.coords)[:-1,0] for p in pn]);py=np.concatenate([np.array(p.exterior.coords)[:-1,1] for p in pn])
C=C[np.argsort(hil(np.clip(C[:,0]/4320*1023,0,1023).astype(int),np.clip(C[:,1]/4320*1023,0,1023).astype(int)))]
kind=np.where(C[:,10]>0,1,np.where(C[:,4]>21,2,0))
parts=[('sn',z16([len(r[0]) for r in R])),('sx',z16(dl(sx,10))),('sz',z16(dl(sy,10))),('sy',z16(dl(sz,10))),('gx',z16(dl(Q[:,0],10))),('gz',z16(dl(Q[:,1],10))),('gy',z16(dl(qz,10))),('pn',z16([len(p.exterior.coords)-1 for p in pn])),('px',z16(dl(px,10))),('pz',z16(dl(py,10))),('bx',z16(dl(C[:,0],10))),('bz',z16(dl(C[:,1],10))),('ba',((np.arctan2(C[:,3],C[:,2])/(2*np.pi)%1)*256).astype(int).astype(np.uint8).tobytes()),('bl',np.clip(C[:,4]*4,0,255).astype(np.uint8).tobytes()),('bw',np.clip(C[:,5]*10,0,255).astype(np.uint8).tobytes()),('bh',np.clip(C[:,6]*10,0,255).astype(np.uint8).tobytes()),('bk',kind.astype(np.uint8).tobytes())]
j=json.dumps(dict(parts=[[k,len(b)] for k,b in parts]),separators=(',',':')).encode();raw=len(j).to_bytes(4,'little')+j+b''.join(b for _,b in parts);g=gzip.compress(raw,9,mtime=0);open('out/quay.bin','wb').write(g);print(len(g)//1024,'KB',{k:len(gzip.compress(b,9))//1024 for k,b in parts})
