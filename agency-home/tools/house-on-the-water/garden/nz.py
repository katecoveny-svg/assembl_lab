# New Zealand plants, grown in code at real size: tī kōuka heads, nīkau and ponga fronds, harakeke. z is up. Every leaf is its own shape.
import numpy as np,math
def _u(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
class S:
    def __init__(s):s.p=[];s.n=[];s.c=[];s.t=[];s.k=0
    def add(s,P,N,C,T):
        P=np.asarray(P,float);s.p.append(P);s.n.append(_u(np.asarray(N,float)));s.c.append(np.asarray(C,float));s.t.append(np.asarray(T,int)+s.k);s.k+=len(P)
    def done(s):return np.concatenate(s.p),np.concatenate(s.n),np.concatenate(s.c),np.concatenate(s.t)
def blade(s,o,d,L,w,droop,col,tip,seg=4,fold=0.,ao=(.35,1.),twist=0.,r=None,prof=None):
    # a long leaf: sets off along d, bends over with its own weight, widest a third of the way up, comes to a point
    d=_u(np.asarray(d,float));g=np.array([0,0,-1.]);side=np.cross(d,[0,0,1.]);side=np.array([1.,0,0]) if np.linalg.norm(side)<1e-3 else _u(side)
    if twist:side=_u(side*math.cos(twist)+np.cross(d,side)*math.sin(twist))
    P=[];N=[];C=[];T=[]
    for j in range(seg+1):
        t=j/seg;p=o+d*L*t*(1-.18*droop*t)+g*L*droop*t*t;q=_u(d*(1-.36*droop*t)+g*2*droop*t);n=_u(np.cross(side,q));n=n if n[2]>=0 or abs(d[2])>.98 else -n
        k=prof(t) if prof else (.45+.55*min(1,t*3.2))*(1-max(0,(t-.34)/.66)**1.6);h=w*max(k,.02);a=ao[0]+(ao[1]-ao[0])*min(1,t*1.5);c=np.array(col)*(1-t*.75)+np.array(tip)*t*.75
        if fold:
            P+=[p-side*h+n*h*fold,p,p+side*h+n*h*fold];N+=[_u(n+side*fold),n,_u(n-side*fold)];C+=[[*c,a],[*(c*.86),a*.92],[*c,a]]
        else:P+=[p-side*h,p+side*h];N+=[_u(n-side*.25),_u(n+side*.25)];C+=[[*c,a],[*c,a]]
    m=3 if fold else 2
    for j in range(seg):
        for i in range(m-1):a=j*m+i;b=a+m;T+=[[a,a+1,b+1],[a,b+1,b]]
    s.add(P,N,C,T)
def tube(s,path,rad,col,sides=6,ao=1.):
    P=np.array(path,float);n=len(P);rad=np.full(n,rad) if np.isscalar(rad) else np.array(rad);V=[];N=[];C=[];T=[];prev=None
    for i in range(n):
        t=_u(P[min(i+1,n-1)]-P[max(i-1,0)]);a=np.cross(t,[0,0,1.]) if prev is None else prev-t*np.dot(prev,t)
        if np.linalg.norm(a)<1e-3:a=np.array([1.,0,0])
        a=_u(a);prev=a;b=np.cross(t,a)
        for j in range(sides):
            w=j/sides*2*math.pi;q=a*math.cos(w)+b*math.sin(w);V.append(P[i]+q*rad[i]);N.append(q);C.append([*col,ao])
    for i in range(n-1):
        for j in range(sides):k=(j+1)%sides;T+=[[i*sides+j,i*sides+k,(i+1)*sides+k],[i*sides+j,(i+1)*sides+k,(i+1)*sides+j]]
    s.add(V,N,C,T)
def tikouka(seed=1,n=150):
    # one head of a cabbage tree: a ball of narrow sword leaves, the oldest hanging brown underneath
    r=np.random.default_rng(seed);s=S()
    for i in range(n):
        th=math.radians(4+112*((i+.5)/n)**.72+r.normal(0,5));ph=i*2.39996+r.normal(0,.12);d=[math.sin(th)*math.cos(ph),math.sin(th)*math.sin(ph),math.cos(th)];old=i>n*.86;g=.80+.42*r.random();L=(.58+.30*r.random())*(1 if not old else .82)
        blade(s,np.array([0,0,.10*(1-i/n)])+np.array(d)*.03,d,L,.0215*(.85+.35*r.random()),(.05+.30*math.sin(th)**2*r.random()+(.35 if old else 0)),np.array([.092,.116,.050] if not old else [.225,.165,.095])*g,np.array([.175,.190,.075] if not old else [.27,.21,.13])*g,4,0,(.30,1.),r.normal(0,.5))
    return s.done()
def nikau(seed=2,L=2.75,pairs=54):
    # one nīkau frond: upright, stiff, combed, tips just starting to hang
    r=np.random.default_rng(seed);s=S();rib=lambda t:np.array([0,L*(t*.93-.05*t**3)*1.0,-.34*L*t**2.6]);pts=[rib(t) for t in np.linspace(0,1,8)];tube(s,pts,np.linspace(.024,.004,8),(.17,.20,.075),4)
    for i in range(pairs):
        t=.10+.89*(i+.5)/pairs;p=rib(t);q=_u(rib(min(t+.02,1.02))-rib(t-.02));up=_u(np.cross([1.,0,0],q));k=math.sin(math.pi*min(1,.16+t*.86))**.6
        for g in(-1,1):
            a=.62+.30*(1-t)+r.normal(0,.03);d=np.array([g,0,0])*math.sin(a)+q*math.cos(a)+up*(.30+.12*r.random());l=.86*k*(.9+.2*r.random());c=np.array([.070,.100,.040])*(.78+.42*r.random());blade(s,p,d,l,.0165,.20+.22*r.random(),c,c*1.35+[.02,.01,0],3,0,(.55,1.),0,r,lambda x:(.55+.45*min(1,x*4))*(1-x**2.4))
    return s.done()
def ponga(seed=3,L=2.3,pairs=25):
    # one ponga frond: a wide lace arch, dark on top and silver beneath
    r=np.random.default_rng(seed);s=S();rib=lambda t:np.array([0,L*(t-.16*t**3),L*(.30*t-.62*t**2.1)]);tube(s,[rib(t) for t in np.linspace(0,1,8)],np.linspace(.017,.003,8),(.13,.10,.05),4)
    P=[];N=[];C=[];T=[]
    for i in range(pairs):
        t=.13+.86*(i+.5)/pairs;p=rib(t);q=_u(rib(min(1.0,t+.02))-rib(t-.02));up=_u(np.cross([1.,0,0],q));l=.50*math.sin(math.pi*min(1,.10+t*.93))**.75*(.93+.14*r.random());c0=np.array([.052,.098,.030])*(.8+.4*r.random())
        for g in(-1,1):
            d=_u(np.array([g,0,0])*.93+q*.36-up*(.10+.10*r.random()));m=10
            for j in range(m):
                x=(j+.5)/m;b=p+d*l*x-np.array([0,0,1.])*l*.16*x*x;w=l*.150*(1-x)**.55*(1 if x>.06 else .7);hw=l/m*.62
                for e in(-1,1):
                    v=_u(q*e*.94+d*.34);k=len(P);P+=[b-d*hw*.62,b+d*hw*.62,b+v*w];nn=_u(up+v*.12);N+=[nn]*3;a=.62+.38*x;C+=[[*c0,a],[*c0,a],[*(c0*1.25),1.]];T.append([k,k+1,k+2] if np.dot(np.cross(P[k+1]-P[k],P[k+2]-P[k]),up)>0 else [k,k+2,k+1])
    s.add(P,N,C,T);return s.done()
def harakeke(seed=4,n=50,stalks=3):
    # a flax bush: fans of folded sword leaves, and tall dark flower stalks
    r=np.random.default_rng(seed);s=S()
    for i in range(n):
        a=r.random()*6.283;q=.24*math.sqrt(r.random());o=np.array([q*math.cos(a),q*math.sin(a),0]);lean=.10+.62*r.random()**1.1;w=a+r.normal(0,.35);d=[math.sin(lean)*math.cos(w),math.sin(lean)*math.sin(w),math.cos(lean)];g=.80+.4*r.random();old=r.random()<.07
        blade(s,o,d,(1.35+.85*r.random())*(.85 if lean>.5 else 1),.040*(.85+.3*r.random()),.06+.42*r.random()**2.2+(.2 if old else 0),np.array([.070,.112,.052] if not old else [.22,.16,.09])*g,np.array([.115,.150,.070] if not old else [.25,.19,.11])*g,5,.42,(.16,1.),r.normal(0,.3))
    for i in range(stalks):
        a=r.random()*6.283;o=np.array([.1*math.cos(a),.1*math.sin(a),0]);le=.05+.10*r.random();H=2.5+.8*r.random();f=lambda t:o+np.array([math.cos(a)*le*H*t*t,math.sin(a)*le*H*t*t,H*t]);tube(s,[f(t) for t in np.linspace(0,1,7)],np.linspace(.017,.006,7),(.075,.038,.030),5)
        for j in range(12):
            t=.60+.395*j/12;p=f(t);w=a+(j%2)*math.pi+r.normal(0,.25);v=_u(np.array([math.cos(w)*.75,math.sin(w)*.75,.62]));l=.17*(1-.5*(t-.6)/.4);tube(s,[p,p+v*l*.6],[.005,.004],(.085,.040,.030),3)
            for k in range(3):e=_u(v*.35+np.array([r.normal(0,.4),r.normal(0,.4),.95]));tube(s,[p+v*l*(.45+.22*k),p+v*l*(.45+.22*k)+e*.034,p+v*l*(.45+.22*k)+e*.070],[.004,.009,.0025],(.20,.052,.030) if k%2 else (.13,.040,.030),3)
    return s.done()
def stem(path,rad,sides=14,wob=.0,seed=0):
    r=np.random.default_rng(seed);P=np.array(path,float);n=len(P);rad=np.array(rad,float);V=[];N=[];U=[];T=[];prev=None;d=0
    for i in range(n):
        t=_u(P[min(i+1,n-1)]-P[max(i-1,0)]);a=np.array([1.,0,0])-t*t[0] if prev is None else prev-t*np.dot(prev,t);a=_u(a);prev=a;b=np.cross(t,a);d+=np.linalg.norm(P[i]-P[i-1]) if i else 0
        for j in range(sides+1):w=j/sides*2*math.pi;q=a*math.cos(w)+b*math.sin(w);k=rad[i]*(1+wob*math.sin(3*w+i*.9)*.5+wob*.5*math.sin(7*w-i*1.7));V.append(P[i]+q*k);N.append(q);U.append([j/sides*max(1,round(rad[0]*14)),d*.62])
    for i in range(n-1):
        for j in range(sides):a=i*(sides+1)+j;b=a+sides+1;T+=[[a,a+1,b+1],[a,b+1,b]]
    return np.array(V),np.array(N),np.array(U),np.array(T)
def curve(pts,n=5):
    P=np.array(pts,float);Q=np.concatenate([[2*P[0]-P[1]],P,[2*P[-1]-P[-2]]]);o=[]
    for i in range(len(P)-1):
        a,b,c,d=Q[i:i+4]
        for t in np.linspace(0,1,n,endpoint=False):o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o+[P[-1]])
def frame(loc,y,z,sc=1.):
    # y runs out along the frond or up the leaf; z is its upper face
    y=_u(np.asarray(y,float));z=np.asarray(z,float);z=_u(z-y*np.dot(z,y));x=np.cross(y,z);m=np.eye(4);m[:3,:3]=np.stack([x,y,z],1)*sc;m[:3,3]=loc;return m
SHAPES={'tk':tikouka(),'nk':nikau(),'pf':ponga(),'hk_0':harakeke(4,50,3),'hk_1':harakeke(9,44,0)}
def tree_tk(loc,H,seed,sc=1.):
    # trunk, then forks that fork again, a head on every end
    r=np.random.default_rng(seed);loc=np.array(loc,float);st=[];heads=[];h0=H*(.44+.10*r.random());a0=r.random()*6.28;top=loc+[.16*math.cos(a0),.16*math.sin(a0),h0];st.append((curve([loc-[0,0,.2],loc+[.03,.02,h0*.5],top],6),.185*sc,.135*sc))
    n1=2+(r.random()<.75)
    for i in range(n1):
        a=a0+i*6.283/n1+r.normal(0,.3);l=H*(.20+.06*r.random());d=_u(np.array([math.cos(a)*.62,math.sin(a)*.62,1.]));e=top+d*l+[0,0,.12*l];st.append((curve([top-[0,0,.10],top+np.array([math.cos(a),math.sin(a),0])*l*.42+[0,0,l*.32],e],5),.115*sc,.085*sc));n2=2+(r.random()<.75)
        for j in range(n2):
            b=a+(j-(n2-1)/2)*1.25+r.normal(0,.25);k=H*(.13+.10*r.random());f=_u(np.array([math.cos(b)*.60,math.sin(b)*.60,1.]));g=e+f*k;st.append((curve([e-[0,0,.06],e+np.array([math.cos(b),math.sin(b),0])*k*.40+[0,0,k*.34],g],4),.080*sc,.058*sc));heads.append(frame(g+f*.02,np.cross(f,[1.,0,0]),f,(1.02+.26*r.random())*sc))
    return st,heads
def tree_nk(loc,H,seed):
    r=np.random.default_rng(seed);loc=np.array(loc,float);b=r.normal(0,.10,2);top=loc+[b[0],b[1],H];trunk=curve([loc-[0,0,.2],loc+[b[0]*.3,b[1]*.3,H*.5],top],9);sh=[top-[0,0,.02],top+[0,0,.18],top+[0,0,.45],top+[0,0,.78],top+[0,0,1.02]];F=[]
    n=18
    for i in range(n):
        ph=i*2.39996+r.normal(0,.1);th=math.radians(7+56*(i/(n-1))**1.1+r.normal(0,3));d=np.array([math.sin(th)*math.cos(ph),math.sin(th)*math.sin(ph),math.cos(th)]);up=_u(np.array([-math.cos(th)*math.cos(ph),-math.cos(th)*math.sin(ph),math.sin(th)]));F.append(frame(top+[0,0,.92]+d*.06,d,up,.92+.18*r.random()))
    return [(trunk,.125,.112)],[(np.array(sh),[.125,.172,.165,.125,.075])],F
def tree_pf(loc,H,seed):
    r=np.random.default_rng(seed);loc=np.array(loc,float);b=r.normal(0,.14,2);top=loc+[b[0],b[1],H];trunk=curve([loc-[0,0,.2],loc+[b[0]*.2,b[1]*.2,H*.5],top],7);F=[];n=19
    for i in range(n):
        ph=i*2.39996+r.normal(0,.1);th=math.radians(28+52*(i/(n-1))**.8+r.normal(0,4));d=np.array([math.sin(th)*math.cos(ph),math.sin(th)*math.sin(ph),math.cos(th)]);up=_u(np.array([-math.cos(th)*math.cos(ph),-math.cos(th)*math.sin(ph),math.sin(th)]));F.append(frame(top+d*.05,d,up,(.80+.30*r.random())*(1 if i<n-3 else .9)))
    return [(trunk,.115,.135)],F
if __name__=='__main__':print({k:(len(v[0]),len(v[3])) for k,v in SHAPES.items()})
