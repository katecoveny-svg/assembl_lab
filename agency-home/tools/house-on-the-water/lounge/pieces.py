# What every room set is made with: a piece of furniture that knows how it will hold its light, cushions from the cloth simulation,
# and pillows. The same tools as the boat's saloon (../boat-saloon/saloon.py).
import sys,os,math,numpy as np
sys.path[:0]=['/home/claude/boat','/home/claude/house']
import kit
from kit import parts,out,rot,box,soft,tube,lathe,curve
import stuffed
mid=lambda r,g,b:np.array([r,g,b],float)/.5
PIECES=[]
def _mark():return {k:len(p.v) for k,p in parts.items() if p}
def _taken(a):
    T=[]
    for k,p in list(parts.items()):
        if not p:continue
        n=a.get(k,0)
        if len(p.v)>n:
            base=sum(len(v) for v in p.v[:n])
            for v,f,c in zip(p.v[n:],p.f[n:],p.c[n:]):T.append((k,v,[tuple(i-base for i in q) for q in f],c));base+=len(v)
            del p.v[n:],p.f[n:],p.c[n:],p.r[n:];p.count=sum(len(v) for v in p.v)
    return T
class piece:
    # hold: 'chart' (a light picture, d pixels to the metre) or 'corner'. only: which way the charted faces look. turn: how the piece is turned.
    def __init__(s,name,hold='corner',d=150,only=None,turn=0,at=(0,0,0),lean=0,roll=0,sheet=None,div=.09,whole=False):s.__dict__.update(whole=whole or only is not None,div=div,name=name,hold=hold,d=d,only=only,turn=turn,at=np.array(at,float),lean=lean,roll=roll,sheet=sheet,high=None,group=None,rest=None)
    def frame(s):
        M=np.eye(3)
        for ang,ax in((s.lean,'x'),(s.roll,'y'),(s.turn,'z')):
            if ang:M=rot(M,ang,(0,0,0),ax)
        return M     # rows are the piece's own axes, in the room
    def __enter__(s):s.a=_mark();return s
    def fine(s):s.b=_taken(s.a);return s        # what was made so far is only traced, not drawn
    def __exit__(s,*e):
        s.low=_taken(s.a);s.high=getattr(s,'b',None);M=s.frame()
        for L in(s.low,s.high or []):
            for i,(k,v,f,c) in enumerate(L):L[i]=(k,np.asarray(v,float)@M+s.at,f,c)
        PIECES.append(s)
def raw(mat,V,F,tone=1.0):out(mat,V,[tuple(int(i) for i in q) for q in F],tone)
def skin(P,G,drop=()):
    # the plain cover, and which of its six panels each face belongs to, so that its picture of the light is cut where the cover is sewn
    v,f=stuffed.coarse(P,G);N=G.max(0)//2;two=G[:,2].min()<0
    n=[(N[0]*N[1],(2,1)),(N[0]*N[1],(2,-1))] if two else [(N[0]*N[1],(2,-1)),(N[0]*N[1],(2,1)),(N[0]*N[2],(1,-1)),(N[0]*N[2],(1,1)),(N[1]*N[2],(0,-1)),(N[1]*N[2],(0,1))]
    g=np.concatenate([np.tile(b,(a,1)) for a,b in n]);assert len(g)==len(f),(len(g),len(f))
    name={(2,-1):'under',(2,1):'over',(1,-1):'front',(1,1):'back',(0,-1):'left',(0,1):'right'};k=np.array([name[tuple(q)] not in drop for q in g.tolist()]);f,g=f[k],g[k];u,q=np.unique(f,return_inverse=True);return v[u],q.reshape(f.shape),g
NAMES={(2,-1):'under',(2,1):'over',(1,-1):'front',(1,1):'back',(0,-1):'left',(0,1):'right'}
def covered(p,mat,P,Fc,G,tone=1.0,drop=(),plain=True):
    # A cushion as two skins cut the same way: the fine one, which the light is traced on, and a plainer one through every second point, which
    # is what the page draws. Each panel of the cover is laid out flat, as it was cut, so the picture of the light never stretches round an edge.
    # With plain off the page draws the fine one too, for things whose folds and corners are looked at closely.
    P,Fc,G=np.asarray(P,float),np.asarray(Fc,int),np.asarray(G,int);raw(mat,P,Fc,np.ones((len(P),3))*tone);E=np.concatenate([Fc[:,[i,(i+1)%4]] for i in range(4)]);dg,l=np.abs(G[E[:,0]]-G[E[:,1]]),np.linalg.norm(P[E[:,0]]-P[E[:,1]],axis=1)
    step=np.array([l[(dg[:,a]==1)&(dg.sum(1)==1)].mean() if ((dg[:,a]==1)&(dg.sum(1)==1)).any() else 0. for a in range(3)]);N=G.max(0);two=G[:,2].min()<0;q=G[Fc];g=np.zeros((len(Fc),2),int)
    if two:step[2]=0;g[:,0]=2;g[:,1]=np.where(q[:,:,2].sum(1)>0,1,-1)
    else:
        for a in(0,1,2):
            for e,sg in((0,-1),(N[a],1)):g[(q[:,:,a]==e).all(1)]=(a,sg)
        assert (np.abs(g[:,1])==1).all()
    if not plain:p.group=[g];p.rest=[G*step];return
    p.fine();at={tuple(k):i for i,k in enumerate(np.round(P,7).tolist())};v,f,k=skin(P,G,drop);raw(mat,v,f,np.ones((len(v),3))*tone);p.group=[k];rest=G*step
    p.rest=[rest[[at[tuple(x)] for x in np.round(v,7).tolist()]]];p.fine_rest=[rest];p.fine_group=[g];p.fine_keep=[np.array([NAMES[tuple(x)] not in drop for x in g.tolist()])]
def cushion(name,c,w,d,h,turn=0,lean=0,roll=0,mat='s_sofa',tone=1.0,dn=230,seed=1,sat=0.,drop=(),piped=(1,),**k):
    P,F,S,G=stuffed.box_cushion(w,d,h,seed=seed,sat=sat,**k)
    with piece(name,'chart',dn,turn=turn,lean=lean,roll=roll,at=c,whole=True) as p:
        covered(p,mat,P,F,G,tone,drop)
    if piped:
        with piece(name+'-piping','corner',div=.2,whole=True,turn=turn,lean=lean,roll=roll,at=c):
            for L in stuffed.seams(P,G,piped):tube(mat,L[::2] if len(L)%2 else np.concatenate([L[::2],L[-1:]]),.0046,4,np.ones(3)*tone*.97,False)
def pillow(name,c,w,h,mat,tone,turn,lean,roll=0,seed=1,stripe=None,**k):
    P,F,S,G=stuffed.scatter(w,h,seed=seed,**k)
    with piece(name,'chart',300,turn=turn,lean=lean,roll=roll,at=c,whole=True) as p:covered(p,mat,P,F,G,tone)
