# New Zealand plants, grown in code at real size: tī kōuka heads, nīkau and ponga fronds, harakeke. z is up. Every leaf is its own shape.
import numpy as np,math
def _u(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
class S:
    def __init__(s):s.p=[];s.n=[];s.c=[];s.t=[];s.w=[];s.k=0
    def add(s,P,N,C,T,W=None):
        P=np.asarray(P,float);s.p.append(P);s.w.append(np.zeros((len(P),3)) if W is None else np.asarray(W,float));s.n.append(_u(np.asarray(N,float)));s.c.append(np.asarray(C,float));s.t.append(np.asarray(T,int)+s.k);s.k+=len(P)
    def done(s):return np.concatenate(s.p),np.concatenate(s.n),np.concatenate(s.c),np.concatenate(s.t)
    def side(s):return np.concatenate(s.w)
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
def even(rib,n=60):
    # the same curve, walked at an even pace
    u=np.linspace(0,1,n);P=np.array([rib(x) for x in u]);d=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]);d/=d[-1];return lambda t:rib(float(np.interp(t,d,u))) if t<=1 else rib(1)+(rib(1)-rib(.98))*(t-1)/.02
def nikau(seed=2,L=2.75,pairs=62):
    # one nīkau frond: held up stiff like a feather in a hat, its leaflets long, straight and close enough to close the gaps
    r=np.random.default_rng(seed);s=S();rib=lambda t:np.array([0,L*(t*.985-.02*t**3),-.13*L*t**2.5]);pts=[rib(t) for t in np.linspace(0,1,8)];tube(s,pts,np.linspace(.030,.005,8),(.20,.235,.085),4)
    for i in range(pairs):
        t=.05+.945*(i+.5)/pairs;p=rib(t);q=_u(rib(min(t+.02,1.02))-rib(t-.02));up=_u(np.cross([1.,0,0],q));k=(.42+.58*min(1,t*3.2))*(1-max(0,(t-.52)/.48)**2.1*.72)
        for g in(-1,1):
            a=1.02-.62*t+r.normal(0,.035);d=np.array([g,0,0])*math.sin(a)+q*math.cos(a)+up*(.24+.16*r.random());l=.94*k*(.92+.16*r.random());c=np.array([.082,.122,.040])*(.80+.40*r.random());tip=c*1.45+[.035,.022,0];blade(s,p,d,l,.0205,.05+.13*r.random(),c,tip,3,.30 if pairs<50 else 0,(.42,1.),0,r,lambda x:(.62+.38*min(1,x*5))*(1-x**3.2))
    return s.done()
def nikauflower(seed=6):
    # the flower spray that hangs from under the shaft: mauve-pink strings, some already setting red berries
    r=np.random.default_rng(seed);s=S();tube(s,[[0,0,0],[0,.12,-.01],[0,.24,-.07]],[.030,.026,.018],(.25,.19,.13),6)
    for i in range(30):
        t=.35+.65*r.random();o=np.array([0,.24*t,-.07*t*t]);a=r.normal(0,.95);d=np.array([math.sin(a),math.cos(a)*.75,-.25-.45*r.random()]);l=.30+.24*r.random();c=np.array([.300,.172,.180])*(.8+.4*r.random()) if r.random()<.78 else np.array([.225,.060,.045]);pts=[o+_u(d)*l*u+np.array([0,0,-1.])*l*.55*u*u for u in(0,.35,.7,1.)];tube(s,pts,[.006,.0072,.0062,.0025],c,3)
    return s.done()
def ponga(seed=3,L=2.35,pairs=30,dead=False):
    # one ponga frond: a broad arch, close as cloth along the middle and cut into teeth at its edges. Green above, silver beneath.
    r=np.random.default_rng(seed);s=S();rib=(lambda t:np.array([0,L*(t-.10*t**3),L*(.30*t-.70*t**2.05)])) if not dead else (lambda t:np.array([.05*math.sin(t*5),L*(t-.05*t**3),-.18*L*t**2]))
    rib=even(rib);tube(s,[rib(t) for t in np.linspace(0,1,9)],np.linspace(.017,.003,9),(.135,.100,.048) if not dead else (.12,.075,.040),4);P=[];N=[];C=[];T=[]
    for i in range(pairs):
        t=.12+.875*(i+.5)/pairs;p=rib(t);q=_u(rib(min(1.0,t+.02))-rib(t-.02));up=_u(np.cross([1.,0,0],q));l=.52*math.sin(math.pi*min(1,.10+t*.93))**.72*(.94+.12*r.random())*(1 if not dead else .62);c0=(np.array([.058,.108,.030]) if not dead else np.array([.155,.090,.045]))*(.80+.4*r.random())
        for g in(-1,1):
            d=_u(np.array([g,0,0])*.93+q*(.36 if not dead else .75)-up*(.08+.10*r.random() if not dead else .5+.5*r.random()));sag=.17 if not dead else .5;at=lambda x:p+d*l*x-np.array([0,0,1.])*l*sag*x*x;wid=lambda x:l*.082*(1-x)**.6*(1 if x>.05 else .6);k=len(P)
            for x in(0,.34,.68,1.):P+=[at(x)-q*wid(x),at(x)+q*wid(x)];N+=[_u(up-q*.18),_u(up+q*.18)];C+=[[*c0,.60+.4*x]]*2
            for z_ in range(3):a=k+z_*2;T+=[[a,a+1,a+3],[a,a+3,a+2]]
            if dead:continue
            m=9
            for j in range(m):
                x=(j+.55)/m;b=at(x);w=l*.165*(1-x)**.55;hw=l/m*.44
                for e in(-1,1):
                    v=_u(q*e*.93+d*.40);k=len(P);o_=b+q*e*wid(x)*.45;P+=[o_-d*hw,o_+d*hw,b+v*w];N+=[_u(up+v*.16)]*3;C+=[[*c0,.80],[*c0,.80],[*(c0*1.3),1.]];T.append([k,k+1,k+2])
    s.add(P,N,C,T);return s.done()
def koru(seed=5):
    # a frond still rolled up, brown with scales
    r=np.random.default_rng(seed);s=S();pts=[];h=.42
    for t in np.linspace(0,1,7)[:-1]:pts.append([0,.10*t*t,h*t])
    for w in np.linspace(0,2.15*2*math.pi,34):R=.085*(1-w/(2.15*2*math.pi)*.80);pts.append([0,.10-.085+.0+R*math.cos(w)*1.,h+R*math.sin(w)]) if False else pts.append([0,.10-.085+R*math.cos(w),h+R*math.sin(w)])
    n=len(pts);tube(s,pts,np.concatenate([np.linspace(.021,.0165,6),np.linspace(.0165,.0075,n-6)]),(.235,.150,.058),6);return s.done()
def stub(seed=7):
    # the broken foot of an old frond, one of hundreds that make a ponga trunk rough
    s=S();tube(s,[[0,0,-.02],[0,.035,.045],[0,.050,.115]],[.030,.021,.011],(.074,.049,.031),4);return s.done()
def fern(seed=8,n=9):
    # kiokio: a rosette of arching fronds, the youngest still copper-pink
    r=np.random.default_rng(seed);s=S()
    for i in range(n):
        ph=i*2.39996+r.normal(0,.15);young=i<1 and seed==18;L=(.62+.26*r.random())*(1 if not young else .72);th=.50+.55*r.random() if not young else .22;out=np.array([math.cos(ph),math.sin(ph),0]);sd=np.array([-math.sin(ph),math.cos(ph),0]);rib=lambda t:out*L*math.sin(th)*(t+.25*t*t)+np.array([0,0,1.])*L*(math.cos(th)*t-.72*t**2.2*(1 if not young else .35));c0=(np.array([.075,.135,.040]) if not young else np.array([.225,.145,.070]))*(.85+.3*r.random());rib=even(rib);tube(s,[rib(t) for t in np.linspace(0,1,5)],[.0075,.006,.0045,.003,.0015],(.16,.13,.05),3)
        for j in range(19):
            t=.10+.89*(j+.5)/19;p=rib(t);q=_u(rib(min(1,t+.03))-rib(t-.03));up=_u(np.cross(sd,q));up=up if up[2]>0 else -up;l=.170*math.sin(math.pi*min(1,.13+t*.86))**.7
            for g in(-1,1):blade(s,p,_u(sd*g*.93+q*.36+up*.10),l,.0175,.22,c0,c0*1.3,2,0,(.55,1.),0,r,lambda x:(1.0)*(1-x**2.6))
    return s.done()
def star(s,p,f,k,r,c=(.80,.79,.76)):
    a=_u(np.cross(f,[.3,.9,.2]));b=np.cross(f,a);P=[];T=[];w0=r.random()*6.28
    for i in range(6):
        w=w0+i*math.pi/3;v=a*math.cos(w)+b*math.sin(w);u=np.cross(f,v);n=len(P);P+=[p+v*k*.10-u*k*.20,p+v*k*.10+u*k*.20,p+v*k-f*k*.18];T.append([n,n+1,n+2])
    s.add(P,[f]*18,[[*c,1.]]*18,T)
def rengarenga(seed=9,flowers=3,n=21):
    # rengarenga, the rock lily: broad soft leaves folding over, and in December sprays of white stars above them
    r=np.random.default_rng(seed);s=S()
    for i in range(n):
        a=i*2.39996+r.normal(0,.2);le=.22+.72*(i/n)**.8+r.normal(0,.05);d=[math.sin(le)*math.cos(a),math.sin(le)*math.sin(a),math.cos(le)];g=.82+.36*r.random();blade(s,np.array([math.cos(a),math.sin(a),0])*.035,d,.44+.22*r.random(),.031*(.85+.3*r.random()),.34+.42*r.random(),np.array([.095,.165,.060])*g,np.array([.150,.225,.085])*g,5,.26,(.24,1.),r.normal(0,.25),r,lambda x:(.50+.50*min(1,x*2.6))*(1-max(0,(x-.45)/.55)**2.0))
    for i in range(flowers):
        a=r.random()*6.28;H=.62+.20*r.random();o=np.array([.03*math.cos(a),.03*math.sin(a),0]);f=lambda t:o+np.array([math.cos(a)*.20*t*t,math.sin(a)*.20*t*t,H*t]);tube(s,[f(t) for t in(0,.4,.75,1.)],[.0065,.0055,.0045,.002],(.16,.20,.085),4)
        for j in range(8):
            t=.52+.47*j/7;p=f(t);w=a+j*2.4;v=_u(np.array([math.cos(w)*.85,math.sin(w)*.85,.62]));l=.13*(1.15-t*.75);tube(s,[p,p+v*l],[.0028,.0018],(.17,.21,.09),3)
            for k in range(5):star(s,p+v*l*(.25+.20*k)+r.normal(0,.013,3),_u(v*.7+np.array([r.normal(0,.35),r.normal(0,.35),.55])),.0235*(.85+.3*r.random()),r)
    return s.done()
def hair(s,o,d,L,w,droop,col,tip,seg,r,ao=(.35,1.)):
    # a leaf so narrow that the live scene keeps it at least a hair wide
    d=_u(np.asarray(d,float));g=np.array([0,0,-1.]);sd=_u(np.cross(d,[0,0,1.])+1e-6);f=r.random()*3.14;P=[];N=[];C=[];T=[];W=[]
    for j in range(seg+1):
        t=j/seg;p=o+d*L*t*(1-.22*droop*t)+g*L*droop*t*t*.62;q=_u(d*(1-.44*droop*t)+g*1.24*droop*t);x=_u(sd*math.cos(f)+np.cross(q,sd)*math.sin(f));n=np.cross(x,q);h=w*(1-t**2.2*.85);c=np.array(col)*(1-t)+np.array(tip)*t;a=ao[0]+(ao[1]-ao[0])*min(1,t*1.8)
        for e in(-1,1):P.append(p+x*h*e);N.append(n);C.append([*c,a]);W.append(x*e)
    for j in range(seg):a=j*2;T+=[[a,a+1,a+3],[a,a+3,a+2]]
    s.add(P,N,C,T,W)
def carex(seed=10,n=135):
    # Carex testacea: a fountain of leaves as fine as hair, olive at the heart, orange-bronze where the sun has been
    r=np.random.default_rng(seed);s=S()
    for i in range(n):
        a=r.random()*6.283;le=.10+.62*math.sqrt(r.random());o=np.array([math.cos(a),math.sin(a),0])*.05*r.random();d=[math.sin(le)*math.cos(a),math.sin(le)*math.sin(a),math.cos(le)];g=.8+.4*r.random();b=r.random();hair(s,o,d,.52+.32*r.random(),.0024,.70+.60*r.random(),np.array([.135,.125,.045])*g,(np.array([.42,.235,.080])*b+np.array([.30,.235,.080])*(1-b))*g,5,r,(.22,1.))
    return s.done(),s.side()
def toetoe(seed=11,n=120,plumes=9):
    # toetoe: a great tussock, and over it golden plumes that all hang the way the wind has gone
    r=np.random.default_rng(seed);s=S()
    for i in range(n):
        a=r.random()*6.283;le=.12+.66*math.sqrt(r.random());o=np.array([math.cos(a),math.sin(a),0])*.12*r.random();d=[math.sin(le)*math.cos(a),math.sin(le)*math.sin(a),math.cos(le)];g=.8+.4*r.random();hair(s,o,d,1.35+.75*r.random(),.0068,.55+.55*r.random(),np.array([.095,.115,.048])*g,np.array([.215,.185,.080])*g,5,r,(.20,1.))
    for i in range(plumes):
        a=r.random()*6.283;le=.05+.16*r.random();H=2.05+.70*r.random();f=lambda t:np.array([math.cos(a)*le*H*t*t,math.sin(a)*le*H*t*t,H*t]);tube(s,[f(t) for t in np.linspace(0,1,6)],np.linspace(.0085,.0045,6),(.30,.235,.105),4);top=f(1.);v=_u(np.array([.86+r.normal(0,.12),.30+r.normal(0,.2),.55]));L=.66+.20*r.random()
        up=_u(np.array([math.cos(a)*le*1.6,math.sin(a)*le*1.6,1.]));wind=_u(np.array([.90,.36+r.normal(0,.10),0]));L*=1.12;ax=lambda u:top+up*L*u*(1-.34*u)+wind*L*.50*u**1.7-np.array([0,0,1.])*L*.36*u**2.7
        for j in range(170):
            u=(j+.5)/170*.985;p=ax(u);t_=_u(ax(min(1,u+.03))-ax(max(0,u-.03)));q=r.normal(size=3)*np.array([.30,.30,.16]);d=_u(t_*.92+wind*.34*r.random()+q-np.array([0,0,.16+.34*u]));g=.80+.38*r.random();hair(s,p-t_*.03,d,(.150+.085*r.random())*(.62+1.1*u*(1-u)*1.5),.0040,.55,np.array([.60,.455,.245])*g,np.array([.84,.710,.470])*g,2,r,(.78,1.))
    return s.done(),s.side()
def mat(seed=12,n=80,flowers=0,R=.27,close=False):
    # a low mat of round shining leaves, the kind that closes over bare soil: prostrate coprosma, or horokaka with its pink daisies
    r=np.random.default_rng(seed);s=S();P=[];N=[];C=[];T=[]
    for i in range(n):
        q=R*math.sqrt((i+.5)/n);a=i*2.39996+r.normal(0,.25);h=.018+(.085*(1-(q/R)**2)+.02)*r.random()**.6;p=np.array([q*math.cos(a),q*math.sin(a),h]);w=a+r.normal(0,1.1);e=.25+.75*r.random();d=np.array([math.cos(w)*math.cos(e),math.sin(w)*math.cos(e),math.sin(e)]);sd=np.array([-math.sin(w),math.cos(w),0]);up=np.cross(sd,d);up=up if up[2]>0 else -up;l=.046*(.72+.6*r.random());k=len(P);b=r.random();c=(np.array([.052,.100,.030])*(1-b)+np.array([.120,.165,.048])*b)*(.8+.4*r.random());ao=.35+.65*min(1,h/.07)
        if close:
            P+=[p-d*l*.5,p-d*l*.18-sd*l*.30+up*l*.08,p+d*l*.24-sd*l*.29+up*l*.09,p+d*l*.55,p+d*l*.24+sd*l*.29+up*l*.09,p-d*l*.18+sd*l*.30+up*l*.08];N+=[up,_u(up+sd*.45),_u(up+sd*.45),up,_u(up-sd*.45),_u(up-sd*.45)];C+=[[*c,ao*.8],[*c,ao],[*c,ao],[*(c*1.2),ao],[*c,ao],[*c,ao]];T+=[[k,k+1,k+2],[k,k+2,k+3],[k,k+3,k+4],[k,k+4,k+5]];continue
        P+=[p-d*l*.5,p-sd*l*.36+up*l*.10,p+d*l*.55,p+sd*l*.36+up*l*.10];N+=[up,_u(up+sd*.45),up,_u(up-sd*.45)];C+=[[*c,ao*.8],[*c,ao],[*(c*1.2),ao],[*c,ao]];T+=[[k,k+1,k+2],[k,k+2,k+3]]
    s.add(P,N,C,T)
    for i in range(flowers):a=r.random()*6.28;q=R*math.sqrt(r.random())*.9;p=np.array([q*math.cos(a),q*math.sin(a),.115]);f=_u(np.array([r.normal(0,.3),r.normal(0,.3),1.]));star(s,p,f,.024,r,(.78,.42,.52));star(s,p+f*.002,f,.020,r,(.82,.52,.60));
    return s.done()
def panicle(seed=13):
    # a cabbage tree in flower: a cream branching spray, its tiny stars drawn as froth along every twig
    r=np.random.default_rng(seed);s=S();f=lambda t:np.array([0,.66*t,-.22*t*t]);tube(s,[f(t) for t in(0,.35,.7,1.)],[.011,.009,.006,.003],(.42,.40,.24),4);P=[];N=[];C=[];T=[]
    for i in range(22):
        t=.16+.82*i/21;p=f(t);w=i*2.39996;d=_u(np.array([math.cos(w)*.9,.62,math.sin(w)*.9]));l=.27*(1.05-t*.74)*(.85+.3*r.random())
        for j in range(15):
            u=(j+.5)/15;q=p+d*l*u+np.array([0,0,-.05])*u*u+r.normal(0,.008,3);a=_u(r.normal(size=3));b=_u(np.cross(a,r.normal(size=3)));k=.0135*(.8+.5*r.random());c=np.array([.78,.73,.58])*(.84+.3*r.random());n=len(P);P+=[q-a*k,q+a*k,q+b*k*1.5];N+=[_u(np.cross(a,b)+np.array([0,0,.6]))]*3;C+=[[*c,.7+.3*u]]*3;T.append([n,n+1,n+2])
    s.add(P,N,C,T);return s.done()
def harakeke(seed=4,n=62,stalks=3):
    # a flax bush: fans of folded sword leaves, and tall dark flower stalks
    r=np.random.default_rng(seed);s=S()
    for i in range(n):
        a=r.random()*6.283;q=.24*math.sqrt(r.random());o=np.array([q*math.cos(a),q*math.sin(a),0]);lean=.10+.62*r.random()**1.1;w=a+r.normal(0,.35);d=[math.sin(lean)*math.cos(w),math.sin(lean)*math.sin(w),math.cos(lean)];g=.80+.4*r.random();old=r.random()<.07
        blade(s,o,d,(1.35+.85*r.random())*(.85 if lean>.5 else 1),.043*(.85+.3*r.random()),.06+.42*r.random()**2.2+(.2 if old else 0),np.array([.070,.112,.052] if not old else [.22,.16,.09])*g,np.array([.115,.150,.070] if not old else [.25,.19,.11])*g,5,.42,(.16,1.),r.normal(0,.3))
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
        for j in range(sides+1):w=j/sides*2*math.pi;q=a*math.cos(w)+b*math.sin(w);k=rad[i]*(1+wob*math.sin(3*w+i*.9)*.5+wob*.5*math.sin(7*w-i*1.7));V.append(P[i]+q*k);N.append(q);U.append([j/sides*max(1,round(rad[0]*7)),d*.62])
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
_cx,_cs=carex();_cx2,_cs2=carex(31,95);_tt,_ts=toetoe();_t2,_ts2=toetoe(23,115,6)
SHAPES={'tk':tikouka(),'tkf':panicle(),'nk':nikau(),'nkf':nikauflower(),'pf':ponga(),'pfd':ponga(15,1.75,20,True),'pfk':koru(),'pfs':stub(),'fn_0':fern(8),'fn_1':fern(18,10),'rr_0':rengarenga(9,3),'rr_1':rengarenga(19,0,19),'cx_0':_cx,'cx_1':_cx2,'tt_0':_tt,'tt_1':_t2,'mt_0':mat(12),'mt_1':mat(22,74),'mt_2':mat(32,72,4),'mt_3':mat(42,96,0,.27,True),'mt_4':mat(52,90,3,.27,True),'hk_0':harakeke(4,62,3),'hk_1':harakeke(9,54,0)}
SIDES={'cx_0':_cs,'cx_1':_cs2,'tt_0':_ts,'tt_1':_ts2}
# where each one's light is read, and how much of its own shade to leave out of that
MIDDLE={'tk':([0,0,.10],.30),'tkf':([0,.3,0],.2),'nk':([0,1.35,0],.25),'nkf':([0,.25,-.12],.2),'pf':([0,1.1,.12],.25),'pfd':([0,.8,0],.2),'pfk':([0,.03,.40],.1),'pfs':([0,.09,.05],.1),'fn':([0,0,.30],.40),'rr':([0,0,.36],.40),'cx':([0,0,.34],.40),'tt':([0,0,1.15],.55),'mt':([0,0,.12],.16),'hk':([0,0,.95],.45)}
def several(shape,n,seed):
    r=np.random.default_rng(seed);P,N,C,T=[np.asarray(q) for q in shape];p=[];q=[];c=[];t=[]
    for i in range(n):
        a=i*2.0944+r.normal(0,.3);l=0. if i==0 else .62+.25*r.random();y=np.array([math.sin(l)*math.cos(a),math.cos(l),math.sin(l)*math.sin(a)*.8]);y/=np.linalg.norm(y);z=np.array([0,-y[2],y[1]])+r.normal(0,.12,3);z-=y*(z@y);z/=np.linalg.norm(z);x=np.cross(y,z);R=np.stack([x,y,z],1);k=1. if i==0 else .86+.12*r.random();p.append(P@R.T*k-np.array([0,.03*(i>0),0]));q.append(N@R.T);c.append(C*np.array([1,1,1,1.])*(.92+.16*r.random()));t.append(T+len(P)*i)
    return np.concatenate(p),np.concatenate(q),np.clip(np.concatenate(c),0,1),np.concatenate(t)
def grown():
    # the pōhutukawa's twigs, and a small-leaved coprosma for the hedges behind
    import pohu
    SHAPES.update({'po_0':several(pohu.leafy(5,7),3,1),'po_1':several(pohu.leafy(15,6),3,2),'cb_0':pohu.leafy(25,7,.052,.27,4)});p,n,c,t=SHAPES['cb_0'];c[:,:3]=c[:,:3]*[1.25,1.55,.85]
MIDDLE.update({'po':([0,.12,.02],.20),'cb':([0,.10,.02],.18)})
def middle(k):return MIDDLE[k] if k in MIDDLE else MIDDLE[k.split('_')[0]]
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
    # The nīkau of the northern coast: a ringed trunk, a swollen green shaft, and fronds that stand up off it
    r=np.random.default_rng(seed);loc=np.array(loc,float);b=r.normal(0,.10,2);top=loc+[b[0],b[1],H];trunk=curve([loc-[0,0,.2],loc+[b[0]*.3,b[1]*.3,H*.5],top],9);sh=[top-[0,0,.03],top+[0,0,.10],top+[0,0,.28],top+[0,0,.52],top+[0,0,.80],top+[0,0,1.06]];F=[];n=18;X=[]
    for i in range(n):
        ph=i*2.39996+r.normal(0,.1);th=math.radians(4+50*(i/(n-1))**1.2+r.normal(0,2.8));d=np.array([math.sin(th)*math.cos(ph),math.sin(th)*math.sin(ph),math.cos(th)]);up=_u(np.array([-math.cos(th)*math.cos(ph),-math.cos(th)*math.sin(ph),math.sin(th)]));F.append(frame(top+[0,0,.94]+d*.07,d,up,.90+.20*r.random()))
    for i in range(2):a=r.random()*6.28;X.append(frame(top+[.12*math.cos(a),.12*math.sin(a),-.05-.13*i],[math.cos(a),math.sin(a),.05],[0,0,1.],.95))
    return [(trunk,.145,.118)],[(np.array(sh),[.122,.185,.205,.190,.125,.070])],F,X
def tree_pf(loc,H,seed):
    r=np.random.default_rng(seed);loc=np.array(loc,float);b=r.normal(0,.14,2);top=loc+[b[0],b[1],H];trunk=curve([loc-[0,0,.2],loc+[b[0]*.2,b[1]*.2,H*.5],top],7);F=[];n=21;D=[];K=[];B=[]
    for i in range(n):
        ph=i*2.39996+r.normal(0,.1);th=math.radians(34+46*(i/(n-1))**.8+r.normal(0,4));d=np.array([math.sin(th)*math.cos(ph),math.sin(th)*math.sin(ph),math.cos(th)]);up=_u(np.array([-math.cos(th)*math.cos(ph),-math.cos(th)*math.sin(ph),math.sin(th)]));F.append(frame(top+d*.05,d,up,(.82+.30*r.random())*(1 if i<n-3 else .9)))
    for i in range(9):
        ph=i*2.39996+r.normal(0,.3);th=math.radians(150+18*r.random());d=np.array([math.sin(th)*math.cos(ph),math.sin(th)*math.sin(ph),math.cos(th)]);D.append(frame(top+np.array([math.cos(ph),math.sin(ph),0])*.10-[0,0,.04],d,[math.cos(ph),math.sin(ph),.2],(.62+.35*r.random())*min(1,H/2.4)))
    for i in range(4):a=i*1.7+r.random();o=np.array([math.cos(a),math.sin(a),0]);K.append(frame(top+o*.055-[0,0,.02],o,[0,0,1.],.98+.62*r.random()))
    m=int(H*46)
    for i in range(m):
        t=(i+.5)/m;a=i*2.39996;p=trunk[min(len(trunk)-1,int(t*(len(trunk)-1)))]*(1-(t*(len(trunk)-1))%1)+trunk[min(len(trunk)-1,int(t*(len(trunk)-1))+1)]*((t*(len(trunk)-1))%1);o=np.array([math.cos(a),math.sin(a),0]);B.append(frame(p+o*(.098+.022*t),o,[0,0,1.],.85+.5*r.random()))
    return [(trunk,.118,.140)],F,D,K,B
grown()
if __name__=='__main__':print({k:(len(v[0]),len(v[3])) for k,v in SHAPES.items()})
