# the outside of every crown, finer near where the page flies: the top of each column, and its sides where the next column is lower
import numpy as np,shapely
from shapely.geometry import LineString
W,H=4320,4040;PATH=LineString([(700,-600),(1250,250),(1750,1000),(2300,1700),(2760,2500),(2900,2950)]);ONE=(1758401.5-1755520,5921960-5919012.5)
def outside(s):
    a=np.load(f'vox_{s}.npy');p=np.floor(a[:,0]/s).astype(int);q=np.floor(a[:,1]/s).astype(int);nx=int(W/s)+3;ny=int(H/s)+3;key=q*nx+p;o=np.lexsort((-a[:,2],key));a=a[o];key=key[o];p=p[o];q=q[o]
    first=np.r_[True,key[1:]!=key[:-1]];t=np.full((ny+2,nx+2),-99.,np.float32);t[q[first]+1,p[first]+1]=a[first,2]
    N=np.stack([t[1+dy:ny+1+dy,1+dx:nx+1+dx] for dy in(-1,0,1) for dx in(-1,0,1) if dx or dy]);N=np.sort(N,0)[2];side=N[q,p] # the third lowest of the eight beside it
    top=t[1:-1,1:-1][q,p];keep=first|((a[:,2]>side+.8*s)&(a[:,2]<top-.7*s)&(a[:,4]>2.2));return a[keep],(top-a[:,2])[keep],first[keep]
def coarse(s,src=2.3):
    a=np.load(f'vox_{src}.npy');p=np.floor(a[:,0]/s).astype(np.int64);q=np.floor(a[:,1]/s).astype(np.int64);r=np.floor(a[:,4]/s).astype(np.int64);k=(q*4096+p)*64+r;u,i=np.unique(k,return_inverse=True);n=np.bincount(i,a[:,3]);o=np.stack([np.bincount(i,a[:,c]*a[:,3])/n for c in range(3)]+[n,np.bincount(i,a[:,4]*a[:,3])/n],1).astype(np.float32);np.save(f'vox_{s}.npy',o);print('coarse',s,len(o))
coarse(6.6)
def pick(rule):
    R=[]
    for s,lo,hi in rule:
        a,below,f=outside(s);d=shapely.distance(PATH,shapely.points(a[:,0],a[:,1]));e=np.hypot(a[:,0]-ONE[0],a[:,1]-ONE[1]);d=np.where(e<120,0,np.maximum(d,1));k=(d>=lo)&(d<hi);R.append(np.c_[a[k,:3],np.full(k.sum(),s),below[k],a[k,4]]);print(s,k.sum(),'tops',f[k].sum())
    return np.concatenate(R)
print('wide');A=pick([(1.0,0,.5),(2.3,.5,170),(3.3,170,560),(4.8,560,1300),(6.6,1300,1e9)]);print(len(A));print('small');B=pick([(1.0,0,.5),(3.3,.5,190),(4.8,190,650),(6.6,650,1e9)]);print(len(B));np.save('crownA.npy',A.astype(np.float32));np.save('crownB.npy',B.astype(np.float32))
