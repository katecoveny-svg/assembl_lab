"""Long leaves. Each is a curve through three points (where it leaves the stem, which way it sets off, where its tip hangs), a flat side that may
turn along the way, a width and a keel. The browser makes its triangles from exactly these numbers (grove.js), and so does the light tracer here."""
import numpy as np
U=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
G=np.array([0,0,-1.])
# how wide a leaf is along its length: share of full width at the foot, where it is widest, how it runs out to the tip
PROFILE=np.array([[.50,.40,1.9],     # 0 tī kōuka: narrow at the foot, widest before the middle, a long point
                  [.42,.30,1.5],     # 1 the same leaf, dead and curled
                  [.45,.22,2.6],     # 2 nīkau leaflet
                  [.80,.30,2.6],     # 3 harakeke
                  [.55,.45,2.0],     # 4 rengarenga
                  [.85,.10,1.3],     # 5 grass, sedge, rush
                  [1.0,.02,.42]])    # 6 the rib of a frond: thick at the foot, thinning all the way
CARD=10                 # from here on a leaf is a piece cut from the sheet (atlas.py): kind less ten is which one, and it is as wide at its tip as at its foot
def width(kind,t):
    if np.ndim(kind) and (np.asarray(kind)>=CARD).any():return np.where(kind>=CARD,1.,width(np.where(kind>=CARD,0,kind),t))
    a,m,p=PROFILE[kind].T if np.ndim(kind) else PROFILE[kind];x=np.clip(t/m,0,1);up=a+(1-a)*x*x*(3-2*x);d=np.clip((t-m)/(1-m),0,1);return up*np.maximum(1-d**p,.0)
FIELDS=('B','C','T','S0','S1','w','keel','kind','hue','tone','dry')
class Leaves:
    """a growing list of leaves"""
    def __init__(s):s.d={k:[] for k in FIELDS}
    def add(s,B,d,L,w,droop,power=1.35,roll=0.,twist=0.,keel=.25,kind=0,hue=0.,tone=1.,dry=0.,floor=None,across=None):
        # sets off along d and is pulled over by its own weight, more and more towards the tip
        d=U(np.asarray(d,float));B=np.asarray(B,float);n=14;t=(np.arange(n)+.5)/n;q=U(d+G*(droop*t**power)[:,None]);P=np.vstack([B,B+np.cumsum(q,0)*L/n])
        if floor is not None:
            for i in range(1,n+1):P[i]=floor(P[i],P[i-1],L/n)
        M,T=P[n//2],P[-1];C=2*M-.5*(B+T);side=np.cross(d,[0,0,1.]) if across is None else np.asarray(across,float)-d*np.dot(across,d);side=np.array([1.,0,0]) if np.linalg.norm(side)<.05 else U(side)
        def turn(v,k,a):return v*np.cos(a)+np.cross(k,v)*np.sin(a)
        e=U(T-C);S0=turn(side,d,roll);S1=turn(U(side-e*np.dot(side,e)),e,roll+twist)
        for k,v in zip(FIELDS,(B,C,T,S0,S1,w,keel,kind,hue,tone,dry)):s.d[k].append(v)
    def part(s,i):
        # leaves that lie together may share the light that was traced for them
        s.d.setdefault('part',[]);s.d['part']+=[i]*(len(s.d['B'])-len(s.d['part']))
    def done(s):
        o={k:np.array(v,np.float32 if k not in('kind','part') else np.int32) for k,v in s.d.items()};o.setdefault('part',np.arange(len(o['B']),dtype=np.int32));return o
def join(l):
    o={k:np.concatenate([a[k] for a in l]) for k in FIELDS};n=0;p=[]
    for a in l:p.append(a['part']+n);n+=int(a['part'].max())+1
    o['part']=np.concatenate(p);return o
def moved(b,R,p,sc=1.):
    """the same leaves turned by R, scaled and set down at p"""
    o=dict(b);R=np.asarray(R,np.float32)
    for k in('B','C','T'):o[k]=(b[k]@R.T)*sc+np.asarray(p,np.float32)
    for k in('S0','S1'):o[k]=b[k]@R.T
    o['w']=b['w']*sc;return o
def along(b,t):
    """points, directions, flat sides and widths of every leaf at t (one number, or one for each leaf)"""
    t=np.broadcast_to(np.asarray(t,np.float32),(len(b['B']),))[:,None];P=(1-t)**2*b['B']+2*t*(1-t)*b['C']+t*t*b['T'];D=U(2*(1-t)*(b['C']-b['B'])+2*t*(b['T']-b['C']));S=b['S0']*(1-t)+b['S1']*t;S=U(S-D*(S*D).sum(1,keepdims=True));N=np.cross(S,D)
    return P,D,S,N,b['w']*width(b['kind'],t[:,0])
def mesh(b,seg=5,columns=3):
    """triangles: P, N (the upper face), t, s (-1 to 1 across), leaf number, T (wound so the upper face is the front)"""
    n=len(b['B']);P=[];N=[];tt=[];ss=[]
    for j in range(seg+1):
        t=j/seg;p,d,s,nn,w=along(b,t)
        for c in range(columns):
            x=-1+2*c/(columns-1);k=b['keel']*w;P.append(p+s*(w*x)[:,None]+nn*(k*(abs(x)-.5))[:,None]);N.append(U(nn-s*(x*b['keel']*1.4)[:,None]));tt.append(np.full(n,t));ss.append(np.full(n,x))
    P,N=np.stack(P,1),np.stack(N,1);tt,ss=np.stack(tt,1),np.stack(ss,1);k=P.shape[1];F=[]
    for j in range(seg):
        for c in range(columns-1):
            a=j*columns+c;q=a+columns;F+=[[a,a+1,q+1],[a,q+1,q]] if j<seg-1 or columns>2 else [[a,a+1,q]]
    F=np.array(F);T=(F[None]+np.arange(n)[:,None,None]*k).reshape(-1,3)
    # which way round is the upper face?
    a,b_,c=P.reshape(-1,3)[T[:len(F)]].transpose(1,0,2) if len(T) else (0,0,0)
    if len(T) and ((np.cross(b_-a,c-a)*N.reshape(-1,3)[T[:len(F),0]]).sum(1)).sum()<0:T=T[:,[0,2,1]]
    return P.reshape(-1,3),N.reshape(-1,3),tt.ravel(),ss.ravel(),np.repeat(np.arange(n),k),T
