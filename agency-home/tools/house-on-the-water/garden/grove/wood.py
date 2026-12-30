"""Trunks and limbs. A tube round every limb, never quite round and never quite even, with the coordinates its bark is laid on by."""
import numpy as np,math
U=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def wave(P,seed,size=.42):
    # a soft unevenness that belongs to the place, not the limb, so one limb runs into the next without a step
    r=np.random.default_rng(seed);o=0
    for f,a in((1,1.),(2.1,.62),(4.3,.40),(8.7,.22)):
        for _ in range(3):k=r.normal(size=3);k[2]*=.45;k/=np.linalg.norm(k);o=o+a*np.sin((P@k)*f*2*math.pi/size/2+r.random()*6.28)/3
    return o
def tube(limb,sides,step,tile=(.62,.62),lumps=.07,seed=0,flare=0.,ground=None,cap=True):
    P0,r0=limb['P'],limb['r'];s0=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P0,axis=0),axis=1))]);n=max(3,int(round(s0[-1]/step))+1);s=np.linspace(0,s0[-1],n);P=np.stack([np.interp(s,s0,P0[:,k]) for k in range(3)],1);R=np.interp(s,s0,r0)
    D=U(np.gradient(P,axis=0));a=np.zeros((n,3));v=np.array([1.,0,0]) if abs(D[0,0])<.8 else np.array([0,1.,0])
    for i in range(n):v=v-D[i]*np.dot(v,D[i]);v=v/np.linalg.norm(v);a[i]=v
    b=np.cross(D,a);w=np.arange(sides+1)/sides*2*math.pi;rep=max(1,round(2*math.pi*float(np.percentile(R,80))/tile[0]));c,q=np.cos(w),np.sin(w);out=a[:,None]*c[None,:,None]+b[:,None]*q[None,:,None]
    w_=np.where(np.arange(sides+1)==sides,0,w);k=1+lumps*wave(P[:,None]+out*R[:,None,None],seed)
    if flare:z=np.maximum(P[:,2]-P[0,2]-.25,0);k=k+flare*np.exp(-z/.16)[:,None]*(np.maximum(0,np.cos(2.5*w_+seed)**2*np.cos(1.5*w_+seed*2.1)**2)*1.5)[None]
    V=P[:,None]+out*(R[:,None]*k)[:,:,None]
    # the true lie of the surface, lumps and all
    ds=np.gradient(V,axis=0);dw=np.empty_like(V);dw[:,1:-1]=V[:,2:]-V[:,:-2];dw[:,0]=dw[:,-1]=V[:,1]-V[:,-2];N=U(np.cross(dw,ds));N=np.where((N*out).sum(2,keepdims=True)<0,-N,N)
    # the bark is laid on evenly both ways, so it grows finer as a limb grows thinner
    scale=np.maximum(2*math.pi*R/rep/tile[0],.34);v=np.concatenate([[0],np.cumsum(np.diff(s)/(tile[1]*(scale[1:]+scale[:-1])/2))]);uv=np.stack([np.repeat((w/(2*math.pi)*rep)[None],n,0)+seed*.37%1,np.repeat(v[:,None],sides+1,1)+seed*.61%1],2);T=[]
    for i in range(n-1):
        for j in range(sides):A=i*(sides+1)+j;B=A+sides+1;T+=[[A,A+1,B+1],[A,B+1,B]]
    return V.reshape(-1,3),N.reshape(-1,3),uv.reshape(-1,2),np.array(T),np.repeat(D,sides+1,0)
def wood(limbs,tile=(.62,.62),lumps=.13,seed=0,flare=.45,fine=1.,thin=0):
    """every limb of a tree as one mesh: P, N, uv, T, and which way the limb runs at each corner"""
    o=[[],[],[],[],[]];k=0
    for i,l in enumerate(limbs):
        r=float(np.percentile(l['r'],70));sides=int(np.clip(round((9+r*62)*fine),7,30)) if not thin else int(np.clip(round(4+r*78),4,28));step=(np.clip(.075+r*.20,.08,.125) if not thin else np.clip(.16-r*.2,.11,.15))/fine;V,N,uv,T,R=tube(l,sides,step,tile,lumps,seed,flare if l['level']==0 else 0.)
        # which way round is outward?
        t=T[len(T)//2];g=np.cross(V[t[1]]-V[t[0]],V[t[2]]-V[t[0]]);T=T if np.dot(g,N[t[0]])>0 else T[:,[0,2,1]]
        for a,b in zip(o,(V,N,uv,T+k,R)):a.append(b)
        k+=len(V)
    return [np.concatenate(a) for a in o]
