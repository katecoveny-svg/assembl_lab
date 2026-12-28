# the outside of a fleece: blocks of staple tips with cracks between, over broad lumps. works on any points
import numpy as np
from scipy.spatial import cKDTree
def worley(p,s,seed,jit=.9):
    q=p/s;lo=np.floor(q.min(0)).astype(int)-2;hi=np.ceil(q.max(0)).astype(int)+2
    # only cells near the points
    c=np.unique(np.floor(q).astype(int),axis=0);o=np.stack(np.meshgrid(*[[-1,0,1]]*3,indexing='ij'),-1).reshape(-1,3);c=np.unique((c[:,None]+o[None]).reshape(-1,3),axis=0)
    h=(c[:,0]*73856093^c[:,1]*19349663^c[:,2]*83492791^seed*2654435761)&0xffffffff
    def rnd(k):
        x=(h*np.uint64(2654435761)+np.uint64(k*7919)).astype(np.uint64)&np.uint64(0xffffffff);x^=x>>np.uint64(15);x=(x*np.uint64(2246822519))&np.uint64(0xffffffff);x^=x>>np.uint64(13);x=(x*np.uint64(3266489917))&np.uint64(0xffffffff);x^=x>>np.uint64(16);return x/2**32
    h=h.astype(np.uint64);f=c+.5+jit*(np.stack([rnd(1),rnd(2),rnd(3)],1)-.5);t=cKDTree(f);d,i=t.query(q,k=2);return d[:,0],d[:,1],rnd(9)[i[:,0]]
def coat(v,n,wool,seed=0,fine=True):
    # returns how far out each point is pushed (metres), and how deep in a crack it lies (0 open, 1 deep)
    a1,a2,ar=worley(v*np.array([1.15,.62,1.15]),.115,seed);b1,b2,br=worley(v*np.array([1.1,.8,1.1]),.027,seed+5);w=(a2-a1);u=(b2-b1)
    big=np.clip(w/.42,0,1)**.6*.0085-.005+(ar-.5)*.005;mid=np.clip(u/.36,0,1)**.7*.0040+(br-.5)*.0024;crack=(1-np.clip(u/.22,0,1))*.8+(1-np.clip(w/.09,0,1))*.55;d=big+mid
    if fine:c1,c2,cr=worley(v,.0115,seed+9);q=c2-c1;d=d+np.clip(q/.4,0,1)**.8*.0022+(cr-.5)*.0016;crack=crack+(1-np.clip(q/.22,0,1))*.35
    return d*wool,np.clip(crack,0,1.4)*wool
def normals(v,t):
    f=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]);n=np.zeros_like(v);[np.add.at(n,t[:,k],f) for k in range(3)];return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
