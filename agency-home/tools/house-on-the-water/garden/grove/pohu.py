# A pōhutukawa grown from nothing: several leaning trunks, limbs that reach for the light until they have filled the crown, and the
# crown itself built the way the real tree holds it, as a crowd of rounded domes. Metres, z up.
import numpy as np,math,sys
sys.path.insert(0,'/home/claude/gdn/make')
from scipy.spatial import cKDTree
import frames as nz
_u=nz._u
def crown(r,R,H,base,domes,n):
    # where the leaves want to be: on the outside of many small domes that together make the big one
    C=[];K=[]
    for i in range(domes):
        z=1-(i+.5)/domes*1.16;a=i*2.39996+r.normal(0,.22);s=math.sqrt(max(0,1-z*z)) if z>0 else 1.;w=1+.13*math.sin(2*a+.7)+.08*math.sin(3*a+2.1);C.append([R*s*w*math.cos(a),R*.92*s*w*math.sin(a),base+H*max(z,-.06)-(.35*r.random() if z<.12 else 0)]);K.append((.245+.095*r.random())*R)
    C=np.array(C);K=np.array(K);P=[]
    for c,k in zip(C,K):
        m=int(n*(k**2)/(K**2).sum())*3;q=_u(r.normal(size=(m,3)));q=q[q[:,2]>-.42];p=c+q*k*(.70+.30*r.random((len(q),1))**.5)*[1,1,.86]
        d=np.linalg.norm((p[:,None]-C[None])/[1,1,.86],axis=2)/K[None];p=p[(d<.68).sum(1)==0];P.append(p[:int(n*(k**2)/(K**2).sum())])
    return np.concatenate(P),C,K
def grow(seed=3,R=5.6,H=3.7,base=2.5,domes=40,n=8200,stems=6,D=.16):
    r=np.random.default_rng(seed);A,C,K=crown(r,R,H,base,domes,n);X=[];par=[]
    def put(p,q):X.append(np.asarray(p,float));par.append(q);return len(X)-1
    a0=r.random()*6.28
    for k in range(stems):
        a=a0+k*6.283/stems+r.normal(0,.25);le=.45+.55*r.random();o=np.array([math.cos(a),math.sin(a),0]);q=-1;h=1.5+.9*r.random();m=int(h*1.25/D)
        for j in range(m+1):
            t=j/m;p=o*(.10+le*1.25*t**1.35)+np.array([0,0,-.25+(h+.25)*t])+np.array([math.sin(t*5+k),math.cos(t*4+k*2),0])*.055*t;q=put(p,q)
    reach=9.
    for it in range(240):
        T=cKDTree(np.array(X));d,j=T.query(A);ok=d<reach
        if not ok.any():break
        J=j[ok];V=_u(A[ok]-np.array(X)[J]);S=np.zeros((len(X),3));np.add.at(S,J,V);g=np.unique(J);dv=_u(_u(S[g])+[0,0,.10]+r.normal(0,.07,(len(g),3)));N=np.array(X)[g]+dv*D;dd,_=T.query(N);keep=dd>D*.55
        if not keep.any():
            reach*=.8
            if reach<.5:break
            continue
        for p,q in zip(N[keep],g[keep]):put(p,int(q))
        d2,_=cKDTree(N[keep]).query(A);A=A[d2>.235]
        if it>26:reach=2.4
        if not len(A):break
    X=np.array(X);par=np.array(par);n_=len(X);rad=np.zeros(n_);kids=[[] for _ in range(n_)]
    for i in range(n_-1,-1,-1):
        rad[i]=max(rad[i]**(1/1.98),.0062)
        if par[i]>=0:rad[par[i]]+=rad[i]**1.98;kids[par[i]].append(i)
    # settle the kinks, then let the heavy limbs wander a little, as old ones do
    for _ in range(3):
        Y=X.copy()
        for i in range(n_):
            if par[i]>=0 and len(kids[i])==1:Y[i]=X[i]*.5+(X[par[i]]+X[kids[i][0]])*.25
        X=Y
    w=np.clip(rad/.05,0,1)[:,None]*np.clip((X[:,2:3]-.2)/1.2,0,1);X=X+w*.11*np.stack([np.sin(X[:,2]*2.7+X[:,1]*1.9),np.sin(X[:,0]*2.3+X[:,2]*2.1+1),.5*np.sin(X[:,0]*2.9+X[:,1]*2.6+2)],1)
    rad=np.minimum(rad*1.05,.36)
    limbs=[];todo=[i for i in range(n_) if par[i]<0]
    while todo:
        i=todo.pop();line=[] if par[i]<0 else [par[i]];line.append(i)
        while kids[i]:
            k=sorted(kids[i],key=lambda q:-rad[q]);todo+=k[1:];i=k[0];line.append(i)
        limbs.append(line)
    return dict(X=X,par=par,rad=rad,kids=kids,limbs=limbs,C=C,K=K)
def skeleton(t,least=.0165):
    # the limbs worth drawing, as paths and thicknesses
    o=[]
    for l in t['limbs']:
        p=t['X'][l];q=t['rad'][l].copy()
        if len(l)>1 and t['par'][l[1]]==l[0]:q[0]=min(q[0],q[1]*1.25)
        k=int((q>=least).sum())
        if k<3:continue
        p,q=p[:k+1],q[:k+1];step=2 if len(p)>7 else 1;i=np.unique(np.r_[0:len(p):step,len(p)-1]);o.append((p[i],q[i]))
    return o
def sprigs(t,seed=4,side=.80,thick=.026):
    # one at the end of every twig and more along it, turned out of the dome it belongs to and up to the light
    r=np.random.default_rng(seed);X,par,rad,kids=t['X'],t['par'],t['rad'],t['kids'];M=[];O=[];near=cKDTree(t['C']).query(X)[1]
    for i in range(len(X)):
        if par[i]<0 or rad[i]>thick or (kids[i] and r.random()>side):continue
        out=_u(X[i]-t['C'][near[i]]);d=_u(_u(X[i]-X[par[i]])*.55+out*.75+np.array([0,0,.35])+r.normal(0,.30,3));z=_u(np.array([0,0,1.])*.7+out*.6+r.normal(0,.35,3));M.append(nz.frame(X[i]-d*.03,d,z,.86+.34*r.random()));O.append(out[2])
    return np.array(M),np.array(O)
def leafy(seed=5,pairs=8,L=.066,wide=.235,end=4):
    # a pōhutukawa twig: leathery leaves in pairs, each pair turned from the last, dark above and white-felted below
    r=np.random.default_rng(seed);P=[];N=[];C=[];T=[]
    def leaf(p,d,up,l,c,ao):
        d=_u(d);sd=_u(np.cross(d,up));up=_u(np.cross(sd,d));k=len(P);w=l*wide*(.9+.25*r.random());m=p+d*l*.46;bend=-.10*l;P.extend([p,m-sd*w+up*l*.055,p+d*l+up*bend,m+sd*w+up*l*.055]);N.extend([up,_u(up+sd*.42),_u(up+d*.25),_u(up-sd*.42)]);C.extend([[*(c*.8),ao*.72],[*c,ao],[*(c*1.12),min(1,ao*1.08)],[*c,ao]]);T.extend([[k,k+3,k+2],[k,k+2,k+1]])
    tw=.150
    for i in range(pairs):
        t=(i+.35)/pairs;p=np.array([0,tw*t,.008*math.sin(t*3)]);a=i*1.5708+r.normal(0,.16);young=max(0,(t-.62)/.38);c=np.array([.058,.086,.040])*(.78+.44*r.random())*(1-young)+np.array([.150,.178,.120])*(.85+.3*r.random())*young
        for g in(0,math.pi):
            v=np.array([math.cos(a+g),0,math.sin(a+g)]);d=v*(.92-.25*t)+np.array([0,.46+.50*t,0])+np.array([0,0,.10])+r.normal(0,.09,3);leaf(p+v*.003,d,np.array([0,.75,.0])-v*.35+np.array([0,0,.55])+r.normal(0,.16,3),L*(.80+.38*r.random())*(1-.30*young),c,.55+.45*t)
    for i in range(end):a=i*1.5708+.6;v=np.array([math.cos(a),0,math.sin(a)]);leaf(np.array([0,tw,0]),v*.42+np.array([0,1.,0])+r.normal(0,.10,3),np.array([0,.2,.8])-v*.5,L*.62*(.8+.4*r.random()),np.array([.175,.205,.145])*(.85+.3*r.random()),1.)
    return np.array(P),np.array(N),np.array(C),np.array(T)
if __name__=='__main__':
    import time;t0=time.time();t=grow();s=skeleton(t);M,O=sprigs(t);print('nodes',len(t['X']),'limbs',len(s),'sprigs',len(M),'trunk',t['rad'].max().round(3),round(time.time()-t0,1),'s')
