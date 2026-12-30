"""New Zealand coastal plants at their real size, besides the cabbage tree (tikouka.py) and the nīkau (nikau.py)."""
import numpy as np,math,json
from blades import Leaves,U,G,CARD
SHEET=json.load(open('/home/claude/gdn/atlas.json'));NAMES=list(SHEET['tiles']);card=lambda n:CARD+NAMES.index(n);HALF=lambda n:SHEET['tiles'][n][4]/2;LONG=lambda n:SHEET['tiles'][n][5];COVER=np.array([SHEET['cover'][n] for n in NAMES])
def unit(v):v=np.asarray(v,float);return v/max(np.linalg.norm(v),1e-9)
def basis(a):x=unit(np.cross(a,[.31,.17,.93] if abs(a[2])<.9 else [1.,.1,0]));return x,np.cross(a,x)
def put(o,name,B,d,face,size=1.,droop=.12,roll=0.,twist=0.,hue=.4,tone=1.,dry=0.,cup=.16,long=None):
    # one piece from the sheet: foot at B, running along d, its face towards `face`
    d=unit(d);x=np.cross(d,face);o.add(B,d,LONG(name)*size if long is None else long,HALF(name)*size*(.70 if name[:2]=='pg' else .84 if name[:2]=='tt' else 1.),droop,1.4,roll,twist,cup,card(name),hue,tone,dry,across=x if np.linalg.norm(x)>.05 else None)
def bough(seed,bloom=0,n=11,R=1.):
    """pōhutukawa: leafy twigs fanned out from the end of a branch, faces to the light, with stamen brushes on their tips. Outward is up (z)."""
    r=np.random.default_rng(seed);o=Leaves();tips=[]
    for i in range(n):
        a=i*2.39996+r.normal(0,.2);th=math.radians(16+66*((i+.3)/n)**.75+r.normal(0,5));d=np.array([math.sin(th)*math.cos(a),math.sin(th)*math.sin(a),math.cos(th)]);face=unit(np.array([0,0,1.])-d*d[2]*.92+r.normal(0,.22,3));s=R*r.uniform(.86,1.18);B=np.array([math.cos(a),math.sin(a),0])*.05*R*th-[0,0,.10*R]
        put(o,f'po{int(r.integers(4))}',B,d,face,s,r.uniform(.04,.22),0,r.normal(0,.25),np.clip(r.normal(.4,.22),0,1),r.uniform(.80,1.22),0.,.10);o.part(i);tips.append((B+d*LONG('po0')*s*.80,d,face))
    k=r.permutation(n)[:bloom] if bloom<=n else np.r_[r.permutation(n),r.permutation(n)[:bloom-n]]
    for j,i in enumerate(k):
        p,d,face=tips[i];out=unit(d*.62+np.array([0,0,.75])+r.normal(0,.16,3));s=R*r.uniform(1.02,1.42);c=p+r.normal(0,.035,3)*R+out*.035;x,y=basis(out);w=r.random()*6.28;e=x*math.cos(w)+y*math.sin(w);put(o,f'fl{j%2}',c-e*HALF('fl0')*s,e,out,s,.0,0,0,.5,r.uniform(.78,1.2),0.,.55)
        for q in range(2):w2=w+q*1.5708+.6;f=x*math.cos(w2)+y*math.sin(w2);put(o,f'fs{(j+q)%2}',c-out*.075*s,out,f,s,.0,0,0,.5,r.uniform(.78,1.15),0.,.0)
    o.part(n);return o.done()
def ponga_frond(seed,lean,L=2.35,pairs=31,dead=False):
    """one ponga frond towards +x, `lean` degrees from upright: a dark rib and its close lacy leaflets, hanging a little on both sides. Two lots: rib, leaflets."""
    r=np.random.default_rng(seed);a=Leaves();o=Leaves();le=math.radians(lean);d=np.array([math.sin(le),0,math.cos(le)]);n=24;t=(np.arange(n)+.5)/n;q=U(d+G*(((.30+.95*math.sin(min(le,1.57))) if not dead else 5.)*t**1.55)[:,None]);P=np.vstack([[0,0,0],np.cumsum(q,0)*L/n]);B,T=P[0],P[-1];C=2*P[n//2]-.5*(B+T);y=np.array([0,1.,0])
    rib=lambda u:(1-u)**2*B+2*u*(1-u)*C+u*u*T;run=lambda u:unit(2*(1-u)*(C-B)+2*u*(T-C))
    for w0,w in((0.,.0125),(math.pi/2,.0115)):
        f=a.d
        for k,v in zip(('B','C','T','S0','S1','w','keel','kind','hue','tone','dry'),(B,C,T,y*math.cos(w0)+np.cross(run(0),y)*math.sin(w0),y*math.cos(w0)+np.cross(run(1),y)*math.sin(w0),w,.2,6,.2,.9,.9)):f[k].append(v)
    a.part(0)
    for i in range(pairs):
        u=.105+.885*((i+.5)/pairs)**.93;p=rib(u);q_=run(u);up=np.cross(y,q_);up=up if up[2]>0 or up[0]<0 else -up;k=math.sin(math.pi*min(1,.17+u*.83))**.78*(1-.10*u)
        for g in(-1,1):b=math.radians(70-22*u)+r.normal(0,.035);e=unit(y*g*math.sin(b)+q_*math.cos(b)+up*(.10-.22*r.random()));put(o,f'pg{int(r.integers(2))}',p,e,up,k*r.uniform(.95,1.06)*(1 if not dead else .75),(.34 if not dead else 1.6)*r.uniform(.6,1.4),0,g*r.normal(.12,.12),np.clip(r.normal(.35,.15),0,1),r.uniform(.86,1.16),0. if not dead else 1.,.12)
        o.part(i//2)
    return a.done(),o.done()
def ponga_stubs(seed,H,r0=.085):
    # the broken feet of old fronds that make the trunk rough, and a few croziers standing in the crown
    r=np.random.default_rng(seed);o=Leaves();m=int(H*52)
    for i in range(m):
        z=.05+(H-.06)*(i+.5)/m;a=i*2.39996+r.normal(0,.2);e=np.array([math.cos(a),math.sin(a),0]);o.add(e*(r0*.82)+[0,0,z],e*r.uniform(.42,.75)+[0,0,1.],r.uniform(.07,.17),r.uniform(.009,.015),-.1,1.,r.normal(0,.5),0,.5,6,0,r.uniform(.6,1.4),1.);o.part(i//6)
    k=m//6+1
    for i in range(3):
        a=i*2.1+r.random();e=np.array([math.cos(a),math.sin(a),0]);top=np.array([0,0,H]);h=r.uniform(.30,.55);o.add(top+e*.03,e*.12+[0,0,1.],h,.011,.0,1.,0,0,.4,6,.9,1.3,.55);tip=top+e*(.03+.12*h)+[0,0,h]
        for j in range(7):w=j*.9;o.add(tip+e*(.045*math.sin(w))*(1-j*.10)+[0,0,.045*(1-math.cos(w))*(1-j*.1)],e*math.cos(w)+np.array([0,0,1.])*math.sin(w),.046*(1-j*.09),.0105*(1-j*.07),0,1.,0,0,.4,5,.9,1.25,.65)
        o.part(k)
    return o.done()
def harakeke(seed,fans=11,L=1.95,stalks=2):
    """a flax bush: fans of folded sword leaves, stiff at the foot, the long ones bent over at the tip. Two lots: leaves, flower stalks."""
    r=np.random.default_rng(seed);o=Leaves();k=0
    for f in range(fans):
        a=f*2.39996+r.normal(0,.3);q=.30*math.sqrt((f+.4)/fans);c=np.array([math.cos(a)*q,math.sin(a)*q,0]);lean=.05+.42*q/.30*r.uniform(.6,1.2);tilt=np.array([math.cos(a)*lean,math.sin(a)*lean,1.]);w=r.random()*math.pi;fan=np.array([math.cos(w),math.sin(w),0]);m=int(r.integers(9,14));z=L*r.uniform(.72,1.12)
        for i in range(m):
            u=(i+.5)/m*2-1;d=unit(unit(tilt)+fan*u*.62+r.normal(0,.045,3));mid=1-abs(u);l=z*(.62+.42*mid)*r.uniform(.88,1.10);old=abs(u)>.75 and r.random()<.45;dr=(.10+.50*abs(u)+.55*math.hypot(d[0],d[1]))*r.uniform(.5,1.5)+(r.random()<.22)*.9;o.add(c+fan*u*.055,d,l,.0345*r.uniform(.82,1.2),dr,2.6+2.*r.random(),r.normal(0,.35),r.normal(0,.45),.62,3,np.clip(r.normal(.35,.18),0,1),r.uniform(.80,1.22),1. if old and r.random()<.5 else float(np.clip(r.random()**5,0,.6)))
        o.part(f)
    s=Leaves()
    for i in range(stalks):
        a=r.random()*6.28;b=np.array([math.cos(a),math.sin(a),0]);H=L*r.uniform(1.30,1.62);le=r.uniform(.03,.13);d=unit(b*le+[0,0,1.])
        for w in(0,1.57):s.add(b*.10,d,H,.0105,.05,1.6,w,0,.2,6,.2,1.,.0)
        for j in range(11):
            t=.60+.385*j/11;p=b*.10+d*H*t-np.array([0,0,1.])*H*.02*t*t;g=a+(j%2)*math.pi+r.normal(0,.25);e=unit([math.cos(g)*.85,math.sin(g)*.85,.55]);l=.20*(1-.55*(t-.6)/.4)
            for w in(0,1.57):s.add(p,e,l,.0040,-.3,1.2,w,0,.2,6,.2,1.,0.)
            for q in range(4):
                v=p+e*l*(.40+.20*q);f=unit(e*.30+[r.normal(0,.35),r.normal(0,.35),1.])
                for w in(0,1.57):s.add(v,f,.062*r.uniform(.8,1.2),.0062,-.2,1.,w+r.random(),0,.3,4,r.random(),r.uniform(.8,1.3),r.random())
        s.part(i)
    return o.done(),(s.done() if stalks else None)
def toetoe(seed,n=210,plumes=11,L=1.55):
    """a great tussock of arching leaves, and over it golden plumes, each hanging its own way. Two lots: leaves and stalks, plumes."""
    r=np.random.default_rng(seed);o=Leaves();S=9
    P=[]
    for i in range(n):
        a=r.random()*6.283;th=.10+.80*r.random()**.8;q=.20*math.sqrt(r.random());P.append((int(a/6.2832*S),np.array([math.cos(a)*q,math.sin(a)*q,0]),[math.sin(th)*math.cos(a),math.sin(th)*math.sin(a),math.cos(th)],th))
    P.sort(key=lambda e:e[0])
    for j in range(S):
        for k,B,d,th in P:
            if k==j:o.add(B,d,L*r.uniform(.70,1.18),.0068*r.uniform(.75,1.3),(.55+.75*th)*r.uniform(.6,1.4),1.5+r.random(),r.normal(0,.6),r.normal(0,.9),.45,5,np.clip(r.normal(.4,.25),0,1),r.uniform(.75,1.25),float(np.clip(r.random()**2.6,0,1)))
        o.part(j)
    p=Leaves();wind=np.array([.8,.35,0])
    for i in range(plumes):
        a=i*2.39996+r.normal(0,.4);le=r.uniform(.05,.27);H=L*r.uniform(1.22,1.78);b=np.array([math.cos(a),math.sin(a),0]);d=unit(b*le+[0,0,1.]);B=b*.10
        for w in(0,1.57):o.add(B,d,H,.0044,.10,1.8,w,0,.2,5,.2,1.25,1.)
        o.part(S+i//3);top=B+d*H-np.array([0,0,1.])*H*.034;nod=unit(b*r.uniform(.3,1.0)+wind*r.uniform(.2,.9)+[r.normal(0,.35),r.normal(0,.35),0]);k=int(r.integers(3));s=r.uniform(.78,1.30);x=unit(np.cross([0,0,1.],nod));dr=r.uniform(.7,2.4)
        for w,z in((0.,1.),(1.25,.72)):put(p,f'tt{(k+int(w))%3}',top-d*.10,unit(d+nod*.42),unit(x*math.cos(w)+np.cross(x,nod)*math.sin(w)),s*z,dr,0,r.normal(0,.3),.5,r.uniform(.86,1.14),float(r.random()<.25)*.5,.1)
        p.part(i)
    return o.done(),p.done()
def sedge(seed,n=96,L=.62,upright=0.):
    # Carex testacea: a fountain of fine leaves, olive at the heart, bronze where the sun has been
    r=np.random.default_rng(seed);o=Leaves();S=5;P=[]
    for i in range(n):a=r.random()*6.283;P.append((int(a/6.2832*S),a,.06+.95*r.random()**.75*(1-upright)))
    for j in range(S):
        for k,a,th in P:
            if k==j:q=.045*math.sqrt(r.random());o.add([math.cos(a)*q,math.sin(a)*q,0],[math.sin(th)*math.cos(a),math.sin(th)*math.sin(a),math.cos(th)],L*r.uniform(.62,1.2),.0030*r.uniform(.8,1.3),(.9+1.1*th)*r.uniform(.6,1.4),1.4+r.random(),r.random()*3,r.normal(0,.6),.3,5,r.random(),r.uniform(.70,1.30),float(np.clip(r.normal(.45,.28),0,1)))
        o.part(j)
    return o.done()
def oioi(seed,n=92,H=1.0):
    # the jointed rush of the shore: straight grey-green wires, rusty at the joints and tips, leaning out a little
    r=np.random.default_rng(seed);o=Leaves();S=5;P=[]
    for i in range(n):a=r.random()*6.283;P.append((int(a/6.2832*S),a,.20*math.sqrt(r.random())))
    for j in range(S):
        for k,a,q in P:
            if k==j:th=(.02+1.15*q)*r.uniform(.3,1.5);w=a+r.normal(0,.6);o.add([math.cos(a)*q,math.sin(a)*q,0],[math.sin(th)*math.cos(w),math.sin(th)*math.sin(w),math.cos(th)],H*r.uniform(.60,1.10),.0030*r.uniform(.8,1.2),.10+.42*r.random()**2,2.,r.random()*3,0,.2,5,r.random(),r.uniform(.72,1.28),float(np.clip(r.random()**1.6,0,1)))
        o.part(j)
    return o.done()
def rengarenga(seed,sprays=4,n=21):
    """the rock lily: broad soft leaves folding over, and airy sprays of white stars above them. Two lots: leaves and stalks, sprays."""
    r=np.random.default_rng(seed);o=Leaves();S=5;P=[(i,i*2.39996+r.normal(0,.2)) for i in range(n)];P.sort(key=lambda e:int((e[1]%6.2832)/6.2832*S))
    for j in range(S):
        for i,a in P:
            if int((a%6.2832)/6.2832*S)==j:th=.20+.86*(i/n)**.85+r.normal(0,.05);o.add([math.cos(a)*.03,math.sin(a)*.03,0],[math.sin(th)*math.cos(a),math.sin(th)*math.sin(a),math.cos(th)],r.uniform(.42,.62),.0300*r.uniform(.8,1.2),(.55+.7*th)*r.uniform(.6,1.3),1.9+r.random(),r.normal(0,.22),r.normal(0,.35),.34,4,np.clip(r.normal(.4,.2),0,1),r.uniform(.84,1.18),float(np.clip(r.random()**6,0,.8)))
        o.part(j)
    s=Leaves()
    for i in range(sprays):
        a=r.random()*6.28;le=r.uniform(.05,.42);d=unit([math.cos(a)*le,math.sin(a)*le,1.]);h=r.uniform(.24,.38)
        for w in(0,1.57):o.add([0,0,.02],d,h,.0032,.05,1.,w,0,.2,5,.8,1.2,.0)
        o.part(S);x,y=basis(d);w=r.random()*3.14;q=r.uniform(.80,1.05)
        for z in(0,1.4):put(s,f'rr{(i+int(z))%2}',d*h*.97,d,x*math.cos(w+z)+y*math.sin(w+z),q,.12,0,.2,.5,r.uniform(.9,1.08),0.,.0)
        s.part(i)
    return o.done(),(s.done() if sprays else None)
def kiokio(seed,n=10,L=.92):
    # a rosette of arching fronds, one or two of the youngest still copper
    r=np.random.default_rng(seed);o=Leaves()
    for i in range(n):
        a=i*2.39996+r.normal(0,.2);th=.45+.62*(i/n)+r.normal(0,.06);d=[math.sin(th)*math.cos(a),math.sin(th)*math.sin(a),math.cos(th)];new=i<2 and seed%2;put(o,f'kk{i%2}',[math.cos(a)*.03,math.sin(a)*.03,0],d,unit([-math.cos(a)*math.cos(th),-math.sin(a)*math.cos(th),math.sin(th)]),L*r.uniform(.82,1.2)*(.8 if new else 1),r.uniform(1.0,1.9),r.normal(0,.12),r.normal(0,.2),np.clip(r.normal(.4,.2),0,1),r.uniform(.84,1.18),.85 if new else 0.,.20);o.part(i//2)
    return o.done()
def cushion(seed,R=.36,H=.13,n=17,flat=1.):
    # coprosma closing over the ground: sprigs lying outwards over one another
    r=np.random.default_rng(seed);o=Leaves()
    for i in range(n):
        q=math.sqrt((i+.4)/n);a=i*2.39996+r.normal(0,.2);e=np.array([math.cos(a),math.sin(a),0]);p=e*R*q*.72+[0,0,H*(1-q*q)*.8+.01];rise=(.95-.75*q)/flat+r.normal(0,.10);put(o,f'cp{i%2}',p-e*.05,e+[0,0,rise],unit(np.array([0,0,1.])-e*rise*.5),r.uniform(.80,1.15),r.uniform(.5,1.1),r.normal(0,.2),0,np.clip(r.normal(.45,.22),0,1),r.uniform(.78,1.22),0.,.2);o.part(i//3)
    return o.done()
def shrub(seed,R=.50,H=.62,n=46):
    # a dense rounded bush
    r=np.random.default_rng(seed);o=Leaves()
    for i in range(n):
        z=1-(i+.5)/n*1.05;a=i*2.39996+r.normal(0,.15);s=math.sqrt(max(0,1-z*z));k=(1+.12*math.sin(3*a+seed)+.10*math.sin(5*z+a*2));e=np.array([s*math.cos(a),s*math.sin(a),z]);p=e*[R,R,H]*k*.80+[0,0,H*.30];d=unit(e+[0,0,.55]+r.normal(0,.22,3));put(o,f'cp{i%2}',p-d*.10,d,unit(e+r.normal(0,.35,3)),r.uniform(.90,1.40),r.uniform(.1,.5),0,0,np.clip(r.normal(.4,.22),0,1),r.uniform(.76,1.22),0.,.2);o.part(i//(4 if n<60 else 9))
    return o.done()
