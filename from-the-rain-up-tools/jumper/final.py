# the hung jumper, finer, cut into the pieces it is knitted in, with a neckband. -> jumper.npz: v,n,uv(stitches),rib,t  (mm, y up, front +z)
import numpy as np
from scipy.sparse import coo_matrix
d=np.load('flat.npz');X=np.load('h4.npy').astype(float);Vf,T,z=d['V'],d['T'],d['z'];ax,px,M=d['d'],d['p'],d['M'];nf=int(d['nf']);side=np.r_[np.ones(nf),-np.ones(len(T)-nf)]
def loops(T,n):
    e=np.sort(np.r_[T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]],1);u,c=np.unique(e,axis=0,return_counts=True);b=u[c==1];nb={};
    for a,q in b:nb.setdefault(a,[]).append(q);nb.setdefault(q,[]).append(a)
    seen=set();out=[]
    for s in nb:
        if s in seen:continue
        L=[s];seen.add(s);p=s
        while True:
            q=[k for k in nb[p] if k not in seen]
            if not q:break
            p=q[0];L.append(p);seen.add(p)
        out.append(np.array(L))
    return out
rims=loops(T,len(X));neck=max([l for l in rims if X[l,1].mean()>-130],key=len);print('rims',[(len(l),X[l].mean(0).round()) for l in rims])
# neckband: carry the cloth on past its edge, up and a little in
e=np.r_[T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]];A=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(len(X),)*2).tocsr();A.data[:]=1;rim=np.zeros(len(X),bool);rim[neck]=True
def vnorm(V,T):
    f=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);n=np.zeros_like(V);[np.add.at(n,T[:,k],f) for k in range(3)];return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
N=vnorm(X,T);N0=N
out=[]
for i in neck:
    q=A[i].indices;q=q[~rim[q]];out.append(X[i]-X[q].mean(0))
out=np.array(out);out/=np.linalg.norm(out,axis=1,keepdims=True)
for _ in range(14):out=(np.roll(out,1,0)+out*2+np.roll(out,-1,0))/4
out/=np.linalg.norm(out,axis=1,keepdims=True);up=out*.62+np.array([0,1,0])*.62;up/=np.linalg.norm(up,axis=1,keepdims=True)
P=X[neck].copy()
for _ in range(6):P=(np.roll(P,1,0)+P*2+np.roll(P,-1,0))/4
s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[P,P[:1]],axis=0),axis=1))];print('neckline',s[-1].round(),'mm round')
H=19.;rows=6;BV=[];BU=[]
# out over the shoulder a touch, up, then rolled over and down inside
prof=[(0,0),(.25,1.6),(.55,2.1),(.85,1.7),(1.0,.2),(.92,-1.6),(.5,-2.2)]
nrm=N[neck];nrm=nrm/np.linalg.norm(nrm,axis=1,keepdims=True)
for _ in range(10):nrm=(np.roll(nrm,1,0)+nrm*2+np.roll(nrm,-1,0))/4
for j,(a,o) in enumerate(prof):
    BV.append(P+up*a*H+nrm*o*1.0);BU.append(np.c_[s[:-1],np.full(len(neck),j*4.)])
m=len(neck);bv=np.concatenate(BV);bu=np.concatenate(BU);bt=[]
for j in range(len(prof)-1):
    for i in range(m):a=j*m+i;b=j*m+(i+1)%m;bt+=[(a,b,a+m),(b,b+m,a+m)]
bt=np.array(bt);fn=np.cross(bv[bt[0,1]]-bv[bt[0,0]],bv[bt[0,2]]-bv[bt[0,0]])
if fn@nrm[0]<0:bt=bt[:,[0,2,1]]
# one round of smooth subdivision on the body
import trimesh
def sub(V,F,W): # loop-style, carrying flat places W along
    e=np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1);u,inv,cnt=np.unique(e,axis=0,return_inverse=True,return_counts=True);n=len(V);opp=np.zeros((len(u),3));o=np.r_[F[:,2],F[:,0],F[:,1]];np.add.at(opp,inv,V[o]);mid=np.where((cnt==2)[:,None],(V[u[:,0]]+V[u[:,1]])*3/8+opp/8,(V[u[:,0]]+V[u[:,1]])/2)
    bd=np.zeros(n,bool);bd[u[cnt==1].ravel()]=True;deg=np.zeros(n);s_=np.zeros_like(V);np.add.at(s_,u[:,0],V[u[:,1]]);np.add.at(s_,u[:,1],V[u[:,0]]);np.add.at(deg,u.ravel(),1);be=(5/8-(3/8+np.cos(2*np.pi/deg)/4)**2)/deg;V2=np.where(bd[:,None],V,V*(1-deg*be)[:,None]+s_*be[:,None]);nF=len(F);a,b,c=n+inv[:nF],n+inv[nF:2*nF],n+inv[2*nF:];G=np.concatenate([np.stack([F[:,0],a,c],1),np.stack([a,F[:,1],b],1),np.stack([c,b,F[:,2]],1),np.stack([a,b,c],1)]);return np.r_[V2,mid],G,np.r_[W,(W[u[:,0]]+W[u[:,1]])/2],np.tile(np.arange(nF),4)
V2,T2,W2,par=sub(X,T,np.c_[Vf]);sd=side[par];N2=vnorm(V2,T2)
# which piece each triangle belongs to
c=W2[T2].mean(1);r=np.stack([np.abs(c[:,0]),c[:,1]],1);al=(r-M)@ax;x0=np.interp(-r[:,1],[44,252],[222,247]);slv=(r[:,0]>x0)&(al>-120);reg=np.where(slv,np.where(c[:,0]>0,2,3),0)+(sd<0)*4
V=[];Nn=[];U=[];R=[];F=[];n=0
for g in np.unique(reg):
    f=T2[reg==g];u,i=np.unique(f,return_inverse=True);w=W2[u];q=np.stack([np.abs(w[:,0]),w[:,1]],1)
    if g%4:a=(q-M)@ax;b=(q-M)@px*np.sign(w[:,0].mean());uv=np.c_[b/1.62,-a/1.17];rb=np.clip((a-(534-61))/3,0,1)
    else:uv=np.c_[w[:,0]/1.62,w[:,1]/1.17];rb=np.clip((-w[:,1]-(644-61))/3,0,1)
    V.append(V2[u]);Nn.append(N2[u]);U.append(uv);R.append(rb);F.append(i.reshape(-1,3)+n);n+=len(u)
bn=vnorm(bv,bt);V.append(bv);Nn.append(bn);U.append(np.c_[bu[:,0]/1.62,bu[:,1]/1.17]);R.append(np.ones(len(bv)));F.append(bt+n)
V,Nn,U,R,F=map(np.concatenate,(V,Nn,U,R,F));print('jumper',len(V),len(F),V.min(0).round(),V.max(0).round())
# the front of it, level with the middle of the chest: where the knitting comes out
k=(z>0)&(np.abs(Vf[:,0]+6)<16)&(np.abs(Vf[:,1]+215)<16);print('chest',X[k].mean(0),'faces',N0[k].mean(0),'spread',X[k][:,2].std())
np.savez('jumper.npz',v=V.astype(np.float32),n=Nn.astype(np.float32),uv=U.astype(np.float32),rib=R.astype(np.float32),t=F.astype(np.int32),chest=X[k].mean(0),cn=N0[k].mean(0),cf=np.array([Vf[k][:,0].mean(),Vf[k][:,1].mean()]))
