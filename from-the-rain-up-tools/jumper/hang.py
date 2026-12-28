import numpy as np,subprocess,sys
d=np.load('flat.npz');V,T,z,nf=d['V'],d['T'],d['z'],int(d['nf']);n=len(V);rng=np.random.default_rng(2)
nF=len(d['F'])
# edges, and across-the-edge pairs for stiffness
ed={}
for i,t in enumerate(T):
    for a,b,o in((t[0],t[1],t[2]),(t[1],t[2],t[0]),(t[2],t[0],t[1])):ed.setdefault((min(a,b),max(a,b)),[]).append(o)
def place(i,side):return V[i]
E=[];B=[]
S,ax,px=d['S'],d['d'],d['p'];A=d['A']
def grain(p): # which way the wales run here: down the body, along the sleeve
    q=np.array([abs(p[0]),p[1]]);x0=np.interp(-q[1],[44,252],[222,247]);return (np.array([ax[0]*np.sign(p[0]+1e-9),ax[1]]) if q[0]>x0+2 and q[1]>-620 and q[0]>222 else np.array([0,-1.]))
Mx=d['M']
def ribs(m): # hem, cuffs and neck are knitted in rib and pull in; how much, and which way is across
    q=np.array([abs(m[0]),m[1]]);a=(q-Mx)@ax
    if a>534-62 and q[0]>250:return .80,np.array([px[0]*np.sign(m[0]),px[1]])
    if m[1]<-644+62 and a<0:return .90,np.array([1.,0.])
    return 1.,np.array([1.,0.])
soft=float(sys.argv[2]) if len(sys.argv)>2 else 2.2e-4
for (a,b),o in ed.items():
    v=V[b]-V[a];l=np.linalg.norm(v);m=(V[a]+V[b])/2;g=grain(m);c=abs(v@g)/l # 1 along the wales
    k=(1.2e-6*c+2.4e-6*(1-c));cr,w=ribs(m);ac=v@w;L=np.sqrt(max(l*l-ac*ac,0)+(ac*cr)**2)
    E.append((a,b,L*(1.012 if c>.7 else 1.0),k*(.5 if cr<1 else 1)))
    if len(o)==2:
        p,q=o
        if not((z[p]*z[q])<0):
            v=V[p]-V[q];ac=v@w;l2=np.linalg.norm(v);B.append((p,q,np.sqrt(max(l2*l2-ac*ac,0)+(ac*cr)**2),soft*(.10 if cr<1 else 1)))
        else:
            # over a seam: lay the two triangles open
            h=lambda c_:abs((V[b]-V[a])[0]*(V[c_]-V[a])[1]-(V[b]-V[a])[1]*(V[c_]-V[a])[0])/l;B.append((p,q,(h(p)+h(q))*.80*cr,4e-4))
rng.shuffle(E);rng.shuffle(B);A_=np.zeros(len(E)+len(B),dtype=[('a','i4'),('b','i4'),('l','f4'),('k','f4')]);
for i,q in enumerate(list(E)+list(B)):A_[i]=(int(q[0]),int(q[1]),q[2],q[3])
A_.tofile('e.bin')
x0=np.zeros((n,3),np.float32);x0[:,:2]=V;x0[:,1]+=6;dist=np.minimum(1,np.abs(z));x0[:,2]=z*15+rng.normal(0,.6,n)+9*np.sin(V[:,0]*.021+1.3)*np.sin(V[:,1]*.006+.4)+5*np.sin(V[:,0]*.047+V[:,1]*.008)
# a little air inside to start with, and the sleeves a touch forward
x0[:,2]+=np.where(np.abs(V[:,0])>250,np.where(V[:,0]>0,26,18),0);x0.tofile('x.bin');w=np.ones(n,np.float32);arm=[(0,2,-4,8),(42,0,-3,8),(84,-7,0,9),(125,-20,5,10),(160,-33,10,12),(186,-48,15,13)]
# the shoulder seam lies along the top of the arm, each point as far out as the cloth is long
xs=np.linspace(60,184,400);a_=np.array(arm,float);yt=np.interp(xs,a_[:,0],a_[:,1]+a_[:,3]+2.0);k_=np.ones(41)/41;yt=np.convolve(np.pad(yt,20,mode='edge'),k_,'valid');zt=np.interp(xs,a_[:,0],a_[:,2]);le=np.concatenate([[0],np.cumsum(np.hypot(np.diff(xs),np.diff(yt)))]);l0=np.interp(90,xs,le)
for i in np.where(z==0)[0]:
    ax_=abs(V[i,0]);u=np.hypot(ax_-92,V[i,1])
    if V[i,1]<-46 or ax_<91:continue
    s_=l0+u
    if s_>le[-1]:continue
    x0[i]=(np.interp(s_,le,xs)*np.sign(V[i,0]),np.interp(s_,le,yt),np.interp(s_,le,zt));w[i]=0
print('held',int((w==0).sum()))
w.tofile('w.bin');x0.tofile('x.bin');np.stack([V[:,0],V[:,1],z],1).astype(np.float32).tofile('u.bin')
h=[(-x,y,zz,r) for x,y,zz,r in arm[::-1]]+arm[1:];np.array(h,np.float32).tofile('h.bin')
subprocess.run(['./cloth',sys.argv[1],'6.2'],check=True);X=np.fromfile('out.bin',np.float32).reshape(-1,3)
# iron out small ripples where the cloth is held, and a little everywhere
nb=[[] for _ in range(n)]
for (a,b) in ed:nb[a].append(b);nb[b].append(a)
top=np.clip((V[:,1]+78)/40,0,1)*np.clip((np.abs(V[:,0])-122)/24,0,1)
rim=np.zeros(n,bool)
for (a,b),o in ed.items():
    if len(o)==1:rim[a]=rim[b]=True
for it in range(60):
    Y=np.array([X[q].mean(0) for q in nb]);k=np.where(rim,0,np.maximum(top*.5,.35 if it<4 else 0))[:,None];X=X+(Y-X)*k
X=X.astype(np.float32);np.save('hung.npy',X);print(X.min(0),X.max(0))
