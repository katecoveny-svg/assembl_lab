# bush.py  kānuka: thin leaning stems, bare for the lower half where they stand together, and flat clouds of fine leaves held up to the light. One metre tall here; the survey says how tall each really is
import numpy as np,math
from scipy.spatial import cKDTree
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def tree(seed,R=.215,clouds=11,cards=330,stems=3,low=.42,D=.028,size=.066):
    r=np.random.default_rng(seed);C=[];K=[]
    for i in range(clouds):
        u=(i+.5)/clouds;z=low+(1-low)*(1-u**1.25*.98)-.045;rr=R*(.18+.82*math.sqrt(max(0,1-((z-low-.12)/(1-low-.10))**2 if z>low+.12 else 1)))*(.75+.4*r.random())*(i>0);a=i*2.39996+r.normal(0,.35);C.append([rr*math.cos(a),rr*math.sin(a),z]);K.append(R*(.42+.20*r.random())*(1. if i else .85))
    C=np.array(C);K=np.array(K);k=r.choice(clouds,cards*4,p=K**2/(K**2).sum());q=unit(r.normal(size=(cards*4,3)));q[:,2]=np.where(q[:,2]<-.25,-q[:,2],q[:,2]);p=C[k]+q*K[k][:,None]*(.55+.45*r.random((cards*4,1))**.6)*[1,1,.50];d=np.linalg.norm((p[:,None]-C[None])/[1,1,.5],axis=2)/K[None];keep=np.nonzero((d<.62).sum(1)==0)[0][:cards];A=p[keep];AK=k[keep]
    X=[];par=[];plen=[]
    def put(p,q):X.append(np.asarray(p,float));par.append(q);plen.append(0. if q<0 else plen[q]+float(np.linalg.norm(X[-1]-X[q])));return len(X)-1
    a0=r.random()*6.28
    for s in range(stems):
        a=a0+s*6.283/stems+r.normal(0,.4);lean=.05+.10*r.random();h=low+.06+.12*r.random();q=-1;ph=r.random()*6.28;m=int(h/D)
        for j in range(m+1):t=j/m;q=put([math.cos(a)*(.008+lean*t**1.2)+.012*math.sin(t*6+ph),math.sin(a)*(.008+lean*t**1.2)+.012*math.cos(t*5+ph),-.03+(h+.03)*t],q)
    order=np.argsort(A[:,2]+r.normal(0,.05,len(A)));tips=np.empty(len(A),int)
    for i in order:
        a=A[i];P=np.array(X);d=np.linalg.norm(P-a,axis=1);c=d+.22*np.array(plen)+np.where(P[:,2]>a[2]+.01,.7*d,0)+np.where(P[:,2]<low*.8,.5,0);q0=int(c.argmin());v=a-P[q0];L=np.linalg.norm(v);n=max(1,int(round(L/D)));q=q0
        for k_ in range(1,n+1):s=k_/n;q=put(P[q0]+v*s+np.array([0,0,1.])*L*.12*4*s*(1-s)*.5+r.normal(0,.0022,3)*(k_<n),q)
        tips[i]=q
    X=np.array(X);par=np.array(par);w=np.zeros(len(X));np.add.at(w,tips,1.)
    for i in range(len(X)-1,-1,-1):
        if par[i]>=0:w[par[i]]+=w[i]
    rad=.00092*np.maximum(w,.6)**.44;kids=[[] for _ in X]
    for i in range(len(X)):
        if par[i]>=0:kids[par[i]].append(i)
    out=[];todo=[i for i in range(len(X)) if par[i]<0]
    while todo:
        i=todo.pop();l=[] if par[i]<0 else [par[i]];l.append(i)
        while kids[i]:
            k_=sorted(kids[i],key=lambda q:-w[q]);todo+=k_[1:];i=k_[0];l.append(i)
        out.append(l)
    # a card for each shoot: it runs outward and up from the cloud it is in, and lies mostly flat
    o=unit((A-C[AK])/[1,1,.5]);dr=unit(o*[1,1,.35]+np.array([0,0,.18])+r.normal(0,.50,A.shape));up=unit(np.array([0,0,1.])*.9+o*.55+r.normal(0,.30,A.shape));side=unit(np.cross(dr,up));up=np.cross(side,dr);S=size*(.8+.45*r.random(len(A)))
    return dict(X=X,rad=rad,limbs=[l for l in out if rad[l[min(1,len(l)-1)]]>=.0019 and len(l)>2],card=dict(at=A-dr*S[:,None]*.35,d=dr,up=up,s=S,pic=r.integers(0,4,len(A)),out=o),C=C,K=K)
if __name__=='__main__':
    for s in range(3):t=tree(s);print(len(t['X']),len(t['limbs']),sum(map(len,t['limbs'])),t['rad'].max())
