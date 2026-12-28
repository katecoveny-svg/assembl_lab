# hard tussock (Festuca novae-zelandiae kind of plant): fine leaves out of one crown. each leaf is a line of points; width goes on when it is drawn
import numpy as np
def clump(n,seg,seed,tall=1.0,culms=5):
    r=np.random.default_rng(seed);P=[];K=[]
    for i in range(n):
        cul=i<culms;u=np.sqrt(r.random());a=r.uniform(0,2*np.pi);root=np.array([np.cos(a)*u*.075,0,np.sin(a)*u*.075]);out=a+r.normal(0,.55)
        L=(r.uniform(.24,.50)*(1-.12*u) if not cul else r.uniform(.48,.66))*tall;lean=(.10+.75*u**1.4+r.normal(0,.10)) if not cul else r.uniform(.04,.30);bend=(r.uniform(.9,3.1) if not cul else r.uniform(.1,.5));p=root.copy();pts=[p.copy()];th=max(0,lean);d=np.array([np.cos(out),np.sin(out)])
        for j in range(seg):
            s=(j+.5)/seg;q=min(th+bend*L*s*1.5,2.5);p=p+np.array([np.sin(q)*d[0],np.cos(q),np.sin(q)*d[1]])*L/seg;p[1]=max(p[1],.012*(j+1)*r.uniform(.3,1));pts.append(p.copy())
        P.append(pts);K.append((r.random(),1. if cul else 0.))
    return np.array(P,np.float32),np.array(K,np.float32)
def ribbon(P,w): # flat ribbons for the light tracer
    n,m,_=P.shape;T=np.gradient(P,axis=1);T/=np.linalg.norm(T,axis=2,keepdims=True)+1e-9;S=np.cross(T,np.array([0,1.,0])[None,None]);S/=np.linalg.norm(S,axis=2,keepdims=True)+1e-6;t=np.linspace(0,1,m)[None,:,None];W=w*(1-.75*t**2)
    V=np.stack([P-S*W/2,P+S*W/2],2).reshape(-1,3);F=[]
    for i in range(n):
        for j in range(m-1):a=(i*m+j)*2;F+=[(a,a+1,a+2),(a+1,a+3,a+2)]
    return V,np.array(F)
