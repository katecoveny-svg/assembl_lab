# Every lamp in the house, found from its shape: where it is, how big, which way it shines and how strongly.
import numpy as np
from house import I,P,tn
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
def lamps():
    tri=I[tn=='lamp'];v,i=np.unique(tri,return_inverse=True);i=i.reshape(-1,3);_,w=np.unique(np.round(P[v]*2000).astype(int),axis=0,return_inverse=True);w=w.ravel();i=w[i];n=w.max()+1
    _,lab=connected_components(coo_matrix((np.ones(2*len(i)),(np.r_[i[:,0],i[:,1]],np.r_[i[:,1],i[:,2]])),shape=(n,n)),directed=False);out=[]
    for c in range(lab.max()+1):
        p=P[v[lab[w]==c]];a,b=p.min(0),p.max(0);x,y,z=(a+b)/2;sx,sy,sz=(b-a)/2
        if sx>.5:
            # a strip of light along a wall. One that climbs with the roof is taken in lengths.
            k=6 if sy>.05 else 1
            for q in range(k):
                f=(q+.5)/k;L=sx/k;rise=(b[1]-a[1])*f+a[1]
                if k>1:
                    left=p[p[:,0]<x][:,1].mean();right=p[p[:,0]>x][:,1].mean();rise=left+(right-left)*f
                out.append([2,a[0]+2*sx*f,rise-.004,z,L,0,.010,.20 if sx<2.6 and sy<.01 else .25])
        elif sy>.15 and sx<.05:out.append([3,x,y,z,sx,sy,sz,.30])                                      # upright tube by a mirror
        elif sy<.02:out.append([1,x,a[1]-.003,z,sx,0,sz,1.25 if sx<.04 else 2.3 if y<3 else 1.5])                      # set in a ceiling
        else:out.append([0,x,y,z,sx,sy,sz,{0:.40,1:.62,2:.85,3:1.9}[int(np.digitize(sx,[.1,.16,.3]))]])  # a ball, a table lamp, a floor lamp, the paper lantern
    return np.ascontiguousarray(np.array(out,np.float32))
if __name__=='__main__':
    for q in lamps():print(q.round(3).tolist())
