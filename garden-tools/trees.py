# trees.py  the trees you can put in, grown from the size they come in to sixteen years on. Each stands at 0,0,0 on the lawn. y up, metres, years since planting
import sys,math,time;sys.path.insert(0,'/home/claude/thirty/make')
import numpy as np,nz,grow
unit=nz._u;Z2Y=np.array([[1.,0,0],[0,0,1],[0,-1,0]]);SPAN=16.
def quat(m):
    m=np.asarray(m,float).reshape(-1,3,3);t=np.trace(m,axis1=1,axis2=2);K=np.empty((len(m),4,4));a=m
    K[:,0,0]=a[:,0,0]-a[:,1,1]-a[:,2,2];K[:,1,1]=a[:,1,1]-a[:,0,0]-a[:,2,2];K[:,2,2]=a[:,2,2]-a[:,0,0]-a[:,1,1];K[:,3,3]=t;K[:,0,1]=K[:,1,0]=a[:,0,1]+a[:,1,0];K[:,0,2]=K[:,2,0]=a[:,0,2]+a[:,2,0];K[:,1,2]=K[:,2,1]=a[:,1,2]+a[:,2,1];K[:,0,3]=K[:,3,0]=a[:,2,1]-a[:,1,2];K[:,1,3]=K[:,3,1]=a[:,0,2]-a[:,2,0];K[:,2,3]=K[:,3,2]=a[:,1,0]-a[:,0,1]
    w,v=np.linalg.eigh(K/3.);q=v[:,:,3];return q*np.sign(q[:,3:4]+1e-12)
class Tree:
    def __init__(s):s.I={};s.R=[]
    # p0 where it sits, how it is turned, how far it is carried up as the stem rises, born, gone, size at first and at last, how fast, and the year it starts to rise
    def put(s,k,p0,rot,dp=(0,0,0),b=0.,d=99.,s0=.1,s1=1.,tau=0.,lag=0.):s.I.setdefault(k,[]).append([*p0,*quat(rot)[0],*dp,b,d,s0,s1,tau,lag])
    def stem(s,pts,rad,b0,b1,bark):
        pts=np.asarray(pts,float);n=len(pts);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))];s.R.append((pts,np.broadcast_to(rad,(n,)).astype(float),b0+(b1-b0)*L/L[-1],bark))
def spreading(kind,flower,seed,full,height,spread,foot,domes,rng,first=5.,size=(1.02,.34),back=0.,life=4.6,most=.80,D=.17):
    # a tree of many shoots, grown season by season
    keep=(grow.height,grow.spread,grow.foot,grow.YEARS,grow.LIFE);grow.height,grow.spread,grow.foot,grow.YEARS,grow.LIFE=height,spread,foot,SPAN+.6,life;T=grow.grow(seed,full=full,DOMES=domes,D=D);
    # a shoot with nothing much round it is a stray: it goes, and so does any branch that only led to strays
    from scipy.spatial import cKDTree
    S0=T['S'];tp=T['X'][S0[:,0].astype(int)];near=cKDTree(tp).query_ball_point(tp,.36);ok=np.array([sum(1 for j in q if S0[j,1]<S0[i,1]+S0[i,2] and S0[j,1]+S0[j,2]>S0[i,1])>=5 for i,q in enumerate(near)]);T['S']=S0[ok];kept=np.zeros(len(T['X']),bool);kept[T['S'][:,0].astype(int)]=True
    for i in range(len(kept)-1,-1,-1):
        if kept[i] and T['par'][i]>=0:kept[T['par'][i]]=True
    LM=[]
    for l in grow.limbs(T,.0085):
        l=[q for q in l if kept[q]]
        if len(l)>2:LM.append(l)
    print('strays',(~ok).sum(),end=' ');grow.height,grow.spread,grow.foot,grow.YEARS,grow.LIFE=keep;t=Tree();X=T['X']@Z2Y.T
    for l in LM:
        p=X[l];r=T['rad'][l].copy();y=T['birth'][l]
        if len(l)>1 and T['par'][l[1]]==l[0]:r[0]=min(r[0],r[1]*1.2);y=y.copy();y[0]=max(y[0],y[1]-.3)
        k=max(3,int((r>=.0050).sum()));p,r,y=p[:k],r[:k],y[:k];st=3 if k>14 else 2 if k>6 else 1;ix=np.unique(np.r_[0:k:st,k-1]);t.R.append((p[ix],r[ix],y[ix],0))
    S=T['S'];tip=S[:,0].astype(int);par=T['par'];o=S[:,3:6];d=unit(unit(T['X'][tip]-T['X'][par[tip]])*.5+o*.8+np.array([0,0,.35])+rng.normal(0,.28,o.shape));up=unit(np.array([0,0,1.])*.7+o*.6+rng.normal(0,.33,o.shape));up=unit(up-d*(up*d).sum(1)[:,None]);sd=np.cross(d,up);R=np.einsum('ij,njk->nik',Z2Y,np.stack([sd,d,up],2));at=X[tip]-(d@Z2Y.T)*.03;Q=quat(R);n=len(S);pick=rng.random(n)<.5;young=np.clip(S[:,1]/6+.78,.70,1.);z=np.zeros((n,3));one=np.ones((n,1))
    SP=np.concatenate([at,Q,z,S[:,1:2],(S[:,1]+S[:,2])[:,None],one*.12,(young*(size[0]+size[1]*rng.random(n)))[:,None],one*.32,one*0],1)
    if flower=='fl':
        t.I['po_0']=SP[pick].tolist();t.I['po_1']=SP[~pick].tolist();fl=(S[:,5]>-.12)&(rng.random(n)<most)&(S[:,1]>first);ff=unit(d*.75+up*.55+o*.4);fu=np.cross(ff,sd);B=np.einsum('ij,njk->nik',Z2Y,np.stack([np.cross(fu,ff),fu,ff],2));fa=X[tip]+(d@Z2Y.T)*.125;F=np.concatenate([fa,quat(B),z,(S[:,1]+.9)[:,None],(S[:,1]+S[:,2]-.2)[:,None],one*.3,(1.25+.55*rng.random(n))[:,None],one*.2,one*0],1);t.I['fl']=F[fl].tolist()
    else:t.I[kind+'_0']=SP[pick].tolist();t.I[kind+'_1']=SP[~pick].tolist()
    return t
def pohutukawa(seed=9):
    r=np.random.default_rng(8);return spreading('po','fl',seed,9400,grow.height,grow.spread,grow.foot,46,r)
def kowhai(seed=21):
    # planted at about a metre from a 4 litre bag; three and a half metres in ten years (assumed)
    r=np.random.default_rng(18);h=lambda t:1.05+4.6*(1-np.exp(-.105*np.maximum(np.asarray(t,float),0)))**1.15-.12*np.clip(-np.asarray(t,float),0,2);return spreading('kw',None,seed,2600,h,lambda t:.36*h(t),lambda t:h(t)*.24,30,r,size=(.92,.30),life=6.,D=.15)
def crown(t,kind,top,n,fr,H,b,s0,s1,tau,lag,scale=1.):
    base=np.array(top)-[0,H,0]
    for f in fr:R=np.array(f)[:3,:3];sc=np.linalg.norm(R[:,1]);t.put(kind,base+Z2Y@np.array(f)[:3,3],Z2Y@(R/sc),(0,H,0),b,99,s0,s1*sc*scale,tau,lag)
def mamaku(seed=40,H=4.3):
    # the black tree fern. sits at the ground for two years, then lifts its crown a hand or so each season (assumed)
    t=Tree();st,FR,DE,KO,BU=nz.tree_pf((0,0,0),H,seed);tr=np.asarray(st[0][0])@Z2Y.T;tr[:,1]=np.clip(tr[:,1],-.2,H);t.stem(tr,np.linspace(.105,.150,len(tr)),2.0,SPAN,1);o=np.asarray(st[0][0])[-1];lean=(tr[-1]-tr[0])*[1,0,1]
    for f in FR:R=f[:3,:3];sc=np.linalg.norm(R[:,1]);t.put('pf',Z2Y@(f[:3,3]-o),Z2Y@(R/sc),(lean[0],H,lean[2]),-.9,99,.30,sc*1.08,3.4,1.8)
    for f in DE:R=f[:3,:3];sc=np.linalg.norm(R[:,1]);t.put('pfd',Z2Y@(f[:3,3]-o),Z2Y@(R/sc),(lean[0],H,lean[2]),7.5,99,.1,sc*.8,4.,1.8)
    return t
def nikau(seed=70):
    # slow: ten years of great feathers from the ground before there is any trunk to speak of (assumed)
    t=Tree();_,_,FR,_=nz.tree_nk((0,0,0),1.,seed);tp=np.mean([f[:3,3] for f in FR],0)
    for f in FR[:15]:R=f[:3,:3];sc=np.linalg.norm(R[:,1]);t.put('nk',np.array([0,.06,0])+Z2Y@(f[:3,3]-tp),Z2Y@(R/sc),(0,1.05,0),-.9,99,.30,sc*.98,7.,5.)
    t.stem([[0,-.2,0],[0,.35,0],[0,.75,0],[0,1.12,0]],[.13,.175,.165,.11],5.,SPAN,2);return t
def tikouka(seed=20,H=5.6):
    # one stem and one head for seven years, then it forks where it has flowered (assumed)
    t=Tree();r=np.random.default_rng(seed);st,heads=nz.tree_tk((0,0,0),H,seed,.86);P=[np.asarray(s[0])@Z2Y.T for s in st];t1,t2=7.,12.
    def yaw(a):c,s=math.cos(a),math.sin(a);return np.array([[c,0,s],[0,1,0],[-s,0,c]])@Z2Y
    t.stem(P[0],np.linspace(st[0][1],st[0][2],len(P[0]))*.72,-1.5,t1,2);t.put('tk',P[0][0]+[0,.45,0],yaw(r.random()*6),P[0][-1]-P[0][0]-[0,.45,0],-.9,t1+.6,.50,1.05,2.6,.4)
    t.rise=t1
    for s,p in zip(st[1:],P[1:]):
        first=s[1]>.09;a,b=(t1,t2) if first else (t2,SPAN)
        t.stem(p,np.linspace(s[1],s[2],len(p))*.72,a-.2,b,2);ends=not any(np.linalg.norm(p[-1]-q[0])<.25 for q in P[1:] if q is not p) or not first;t.put('tk',p[0],yaw(r.random()*6),p[-1]-p[0],a-.3,b+.6 if not ends else 99,.45,.98+.14*r.random(),1.6,a)
    return t
def kowhaisprig(seed=1,flowers=6):
    # a kōwhai twig: fine ladders of small leaves, and gold flowers hanging in a bunch
    r=np.random.default_rng(seed);s=nz.S();A=np.array;nz.tube(s,[[0,0,0],[0,.09,.004],[0,.19,-.008]],[.0030,.0024,.0014],(.21,.17,.095),3)
    for i in range(5):
        a=i*2.39996+r.normal(0,.2);p=A([0,.03+.035*i,0]);d=nz._u(A([math.cos(a),.55,math.sin(a)*.9+.12]));L=.115*(.85+.3*r.random());ax=lambda t:p+d*L*t-A([0,0,1.])*L*.42*t*t;sd=nz._u(np.cross(d,[0,0,1.])+1e-6);P=[];N=[];C=[];T=[];g=.82+.36*r.random()
        for j in range(11):
            t=.14+.86*(j+.5)/11;c=ax(t);q=nz._u(ax(min(1,t+.05))-ax(t-.05));up=nz._u(np.cross(sd,q));up=up if up[2]>0 else -up;l=.0155*(1-.35*abs(t-.5))
            for e in(-1,1):v=nz._u(sd*e*.90+q*.42+up*.12);k=len(P);w=q*l*.26;P+=[c+v*l*.08,c+v*l*.55-w,c+v*l,c+v*l*.55+w];N+=[up]*4;cc=A([.082,.132,.050])*g*(.88+.24*r.random());C+=[[*(cc*.85),.7],[*cc,.9],[*(cc*1.2),1.],[*cc,.9]];T+=[[k,k+1,k+2],[k,k+2,k+3]]
        s.add(P,N,C,T);nz.tube(s,[ax(0),ax(.5),ax(1.)],[.0009,.0008,.0005],(.12,.16,.06),3)
    for i in range(flowers):
        a=i*2.39996;o=A([0,.075+.02*i,-.004]);d=nz._u(A([math.cos(a)*.55,.25+math.sin(a)*.3,-1.]));q=o+d*.030;nz.tube(s,[o,q],[.0011,.0010],(.20,.17,.07),3);e1=nz._u(np.cross(d,[.13,.9,.2]));e2=np.cross(d,e1);l=.036*(.88+.24*r.random());nz.tube(s,[q-d*.002,q+d*.004,q+d*.011],[.003,.0058,.0056],(.27,.20,.07),5);P=[];N=[];C=[];T=[];g=A([.80,.47,.028])*(.88+.2*r.random())
        for m in range(5):w=m*1.2566+i;x=e1*math.cos(w)+e2*math.sin(w);y=np.cross(d,x);k=len(P);b=q+d*.007;P+=[b+x*.0042-y*.0042,b+x*.0042+y*.0042,b+d*l*.62+x*.0098+y*.0070,b+d*l+x*.0085,b+d*l*.62+x*.0098-y*.0070];N+=[nz._u(x*.9-d*.2)]*5;C+=[[*(g*.80),.9],[*(g*.80),.9],[*g,1.],[*(g*1.06),1.],[*g,1.]];T+=[[k,k+1,k+2],[k,k+2,k+4],[k+4,k+2,k+3]]
        s.add(P,N,C,T)
    return s.done()
def all_():
    t0=time.time();O=dict(pohutukawa=pohutukawa(),kowhai=kowhai(),mamaku=mamaku(),nikau=nikau(),tikouka=tikouka());print('trees',{k:{q:len(v) for q,v in t.I.items()}|{'rings':sum(len(r[0]) for r in t.R)} for k,t in O.items()},round(time.time()-t0,1),'s');return O
if __name__=='__main__':all_()
