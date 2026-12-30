"""The sheet of small things: twigs, stamen brushes, plumes, fern leaflets and flower sprays, each modelled at real size, leaf by leaf and hair by hair,
and drawn from straight above into its own rectangle. Two pictures: what colour it is and where it is (alpha), and which way each bit leans and how deep
it lies (so the live light still falls on it leaf by leaf)."""
import numpy as np,numba as nb,cv2,math,json,os,sys
OUT=os.environ.get('OUT','/home/claude/wt/scene-garden/agency-home/showcase/moonrise/garden/')
U=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
@nb.njit(fastmath=True)
def raster(V,T,Cf,Cb,N,Z,I,M):
    H,W=Z.shape
    for t in range(len(T)):
        i,j,k=T[t,0],T[t,1],T[t,2];ax,ay=V[i,0],V[i,1];bx,by=V[j,0],V[j,1];cx,cy=V[k,0],V[k,1];d=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
        if abs(d)<1e-12:continue
        x0=max(0,int(min(ax,bx,cx)));x1=min(W-1,int(max(ax,bx,cx))+1);y0=max(0,int(min(ay,by,cy)));y1=min(H-1,int(max(ay,by,cy))+1);C=Cf if d<0 else Cb;g=1. if d<0 else -1.
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                px=x+.5;py=y+.5;u=((bx-px)*(cy-py)-(by-py)*(cx-px))/d;v=((cx-px)*(ay-py)-(cy-py)*(ax-px))/d;w=1-u-v
                if u<-1e-6 or v<-1e-6 or w<-1e-6:continue
                z=u*V[i,2]+v*V[j,2]+w*V[k,2]
                if z>Z[y,x]:
                    Z[y,x]=z
                    for c in range(3):I[y,x,c]=u*C[i,c]+v*C[j,c]+w*C[k,c];M[y,x,c]=(u*N[i,c]+v*N[j,c]+w*N[k,c])*g
class Model:
    # x across, y along from the foot, z towards you. f: colour above, b: colour beneath
    def __init__(s):s.P=[];s.N=[];s.f=[];s.b=[];s.T=[];s.k=0
    def add(s,P,N,f,b,T):P=np.asarray(P,float);n=len(P);s.P.append(P);s.N.append(U(np.asarray(N,float)));s.f.append(np.broadcast_to(f,(n,3)));s.b.append(np.broadcast_to(b,(n,3)));s.T.append(np.asarray(T,int)+s.k);s.k+=n
    def leaf(s,p,d,up,l,w,f,b,curl=.15,cup=.18,rib=1.25,shape=(.45,1.7,1.7),n=7,point=.0):
        # an oval leaf: foot at p, runs along d, its face towards up; curls down at the tip and is cupped along its middle
        d=U(np.asarray(d,float));x=np.cross(d,up);x=x/max(np.linalg.norm(x),1e-6);z=np.cross(x,d);P=[];N=[];F=[];B=[];T=[]
        for j in range(n+1):
            t=j/n;m,a,e=shape;h=w*((t/m)**(1/a) if t<m else max(0,1-((t-m)/(1-m))**e)**(1/1.5) if True else 0)*(1-point*t);h=max(h,.0004) if j in(0,n) else h;q=p+d*l*t-z*l*curl*t*t;zz=U(z+d*curl*1.6*t)
            for s_ in(-1,-.12,.12,1):P.append(q+x*h*s_+zz*abs(s_)*h*cup);N.append(U(zz-x*s_*cup*1.5));k=rib if abs(s_)<.2 else 1.;F.append(np.asarray(f)*k*(1-.12*(1-t)));B.append(np.asarray(b)*(1.08 if abs(s_)<.2 else 1.))
        for j in range(n):
            for i in range(3):a=j*4+i;c=a+4;T+=[[a,a+1,c+1],[a,c+1,c]]
        s.add(P,N,np.array(F),np.array(B),T)
    def rod(s,pts,r0,r1,col,sides=4,tip=None):
        P=np.asarray(pts,float);n=len(P);V=[];N=[];C=[];T=[]
        for i in range(n):
            t=U((P[min(i+1,n-1)]-P[max(i-1,0)])[None])[0];a=np.cross(t,[0,0,1.]);a=a/np.linalg.norm(a) if np.linalg.norm(a)>1e-3 else np.array([1.,0,0]);b=np.cross(a,t);r=r0+(r1-r0)*i/(n-1);c=np.asarray(col) if tip is None else np.asarray(col)*(1-i/(n-1))+np.asarray(tip)*i/(n-1)
            for j in range(sides):w=2*math.pi*j/sides+.4;q=a*math.cos(w)+b*math.sin(w);V.append(P[i]+q*r);N.append(q);C.append(c)
        for i in range(n-1):
            for j in range(sides):k=(j+1)%sides;T+=[[i*sides+j,(i+1)*sides+k,i*sides+k],[i*sides+j,(i+1)*sides+j,(i+1)*sides+k]]
        s.add(V,N,np.array(C),np.array(C),T)
    def hair(s,pts,w,col,tip):
        # a flat hair that always faces you: for stamens and plumes, thousands of them
        P=np.asarray(pts,float);n=len(P);t=np.gradient(P,axis=0);x=np.stack([-t[:,1],t[:,0],0*t[:,0]],1);x=x/np.maximum(np.linalg.norm(x,axis=1,keepdims=True),1e-9);w=np.linspace(w,w*.55,n)[:,None];V=np.empty((n*2,3));V[0::2]=P-x*w;V[1::2]=P+x*w;q=U(t);nn=U(np.array([0,0,1.])-q*q[:,2:3]);u=np.linspace(0,1,n)[:,None];c=np.repeat(np.asarray(col)*(1-u)+np.asarray(tip)*u,2,0);T=[]
        for i in range(n-1):a=i*2;T+=[[a,a+2,a+1],[a+1,a+2,a+3]]
        s.add(V,np.repeat(nn,2,0),c,c,T)
    def draw(s,W,L,pw,ph,ss=5,deep=.05,shade=.55,edge=0):
        P,N,F,B,T=(np.concatenate(a) for a in(s.P,s.N,s.f,s.b,s.T));w,h=pw*ss,ph*ss;P=P*[min(1,(W/2-.004)/np.abs(P[:,0]).max()),min(1,(L-.004)/P[:,1].max()),1];V=np.stack([(P[:,0]/W+.5)*w,(1-P[:,1]/L)*h,P[:,2]],1);Z=np.full((h,w),-1e9);I=np.zeros((h,w,3));M=np.zeros((h,w,3));raster(V,T.astype(np.int64),F.astype(np.float64).copy(),B.astype(np.float64).copy(),N.astype(np.float64),Z,I,M);on=(Z>-1e8).astype(np.float32)
        # what lies deep in it sees less of the sky
        z=np.where(on>0,Z,0).astype(np.float32);k=int(w*deep)|1;top=cv2.dilate(np.where(on>0,Z,-1).astype(np.float32),np.ones((k,k)));bl=lambda a:cv2.GaussianBlur(a.astype(np.float32),(0,0),k*.45);avg=bl(top*on)/np.maximum(bl(on),1e-3);occ=np.clip(1-(np.minimum(avg,top)-z)/(W*.16),0,1)**1.3;occ=np.where(on>0,(1-shade)+shade*occ,0)
        q=lambda a:cv2.resize(a.astype(np.float32),(pw,ph),interpolation=cv2.INTER_AREA);al=q(on);d=np.maximum(al,1e-3)[...,None];col=q(I*on[...,None])/d;nn=q(M*on[...,None])/d;oc=q(occ)/d[...,0];return col,al,nn,oc
def bleed(c,al,n=24):
    # colour runs out past the edges, so no pale or dark rim ever shows where it is cut
    m=(al>.35).astype(np.float32);o=c*m[...,None];w=m.copy()
    for _ in range(n):
        b=cv2.blur(o,(5,5));bw=cv2.blur(w,(5,5));f=(w<.01)&(bw>.004);o=np.where(f[...,None],b/np.maximum(bw,1e-4)[...,None],o);w=np.where(f,1.,w)
    return np.where(w[...,None]>.01,o,c[al>.35].mean(0) if (al>.35).any() else 0)
srgb=lambda x:np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,1e-6)**(1/2.4)-.055)
# --- pōhutukawa --------------------------------------------------------------------------------------------------------------------------------------
def pohu_twig(seed,W=.36,L=.42,young=.25):
    r=np.random.default_rng(seed);m=Model();bark=np.array([.115,.092,.075]);ends=[]
    main=lambda t:np.array([.035*math.sin(t*3+seed),L*.80*t,.012*math.sin(t*2)]);m.rod([main(t) for t in np.linspace(0,1,8)],.0042,.0022,bark);ends.append((main(1.),np.array([.1*math.sin(seed),1.,.35])))
    for i in range(9):
        t=.16+.78*i/9+r.normal(0,.02);g=1 if i%2 else -1;a=math.radians(r.uniform(34,58));p=main(t);l=L*(.36-.20*t)*r.uniform(.8,1.2);d=np.array([g*math.sin(a),math.cos(a),r.uniform(-.25,.45)]);q=p+d*l;m.rod([p,p+d*l*.5+[0,.006,0],q],.0026,.0016,bark);ends.append((q,d+[0,.2,.3]))
        if r.random()<.7:v=p+d*l*.52;d2=U(d+np.array([-g*.7,.5,.4]));ends.append((v+d2*l*.45,d2));m.rod([v,v+d2*l*.45],.002,.0014,bark)
    for q,d in ends:
        d=U(np.asarray(d,float));new=r.random()<young;a0=r.random()*3;x=U(np.cross(d,[0,0,1.])+1e-6);y=np.cross(x,d);n=int(r.integers(4,6))
        for i in range(n):
            a=a0+i*1.5708+r.normal(0,.12);s=-.019*(n-1-i)
            for g in(0,math.pi):
                v=x*math.cos(a+g)+y*math.sin(a+g);inner=i/(n-1);dd=U(v*(1.05-.55*inner)+d*(.35+.75*inner)+np.array([0,0,.22])+r.normal(0,.13,3));up=U(d*.75-v*.35+np.array([0,0,.95])+r.normal(0,.20,3));l=.056*r.uniform(.78,1.2)*(1-.30*inner);k=r.uniform(.74,1.25);c=np.array([.050,.080,.033])*k if not(new and inner>.6) else np.array([.165,.190,.125])*k;c=c*np.array([1+r.normal(0,.09),1,1+r.normal(0,.12)]);yel=np.array([.20,.165,.045]);c=c*.35+yel*.65 if r.random()<.035 else c
                m.leaf(q+d*s+v*.003,dd,up,l,l*.245*r.uniform(.9,1.12),c,np.array([.235,.250,.195])*k,.20*r.random()+.05,.16,1.45,(.50,1.9,2.1),6)
    return m,W,L
def brush(m,r,c,ax,R=.031,n=30,spread=.95):
    # one flower: a cup, and its stamens standing out of it, every one with a speck of gold on the end
    ax=U(np.asarray(ax,float));x=U(np.cross(ax,[.2,.3,.93]));y=np.cross(ax,x);m.rod([c-ax*.009,c-ax*.002,c+ax*.003],.0022,.0046,np.array([.20,.21,.155]),6)
    for i in range(n):
        th=spread*math.sqrt((i+.5)/n)*r.uniform(.85,1.1);ph=i*2.39996+r.normal(0,.2);d=ax*math.cos(th)+(x*math.cos(ph)+y*math.sin(ph))*math.sin(th);l=R*r.uniform(.72,1.12);b=c+ax*.002+d*.003;bend=r.normal(0,.10,3)*l;q=b+d*l+bend;k=r.uniform(.70,1.25);m.hair([b,b+d*l*.5+bend*.2,q],.00078,np.array([.13,.002,.008])*k,np.array([.86,.034,.048])*k);g=np.array([.72,.47,.11])*r.uniform(.8,1.15);m.add([q+[-.0010,0,.0006],q+[0,-.0010,.0006],q+[.0010,0,.0006],q+[0,.0010,.0006]],[[0,0,1.]]*4,g,g,[[0,2,1],[0,3,2]])
def pohu_flower(seed,side):
    r=np.random.default_rng(seed);m=Model();W=L=.185;c0=np.array([0,L*.5,0]) if not side else np.array([0,L*.30,0]);n=15 if not side else 12
    for i in range(n):
        if not side:a=i*2.39996+r.normal(0,.2);q=.058*math.sqrt((i+.2)/n);ax=np.array([math.cos(a)*q*13,math.sin(a)*q*13,1.]);c=c0+np.array([math.cos(a)*q,math.sin(a)*q,-.25*q])
        else:a=math.radians(-66+132*(i+.5)/n)+r.normal(0,.08);z=r.uniform(-.03,.03);ax=np.array([math.sin(a)*1.05,math.cos(a),z*9]);c=c0+np.array([math.sin(a)*.036,math.cos(a)*.030,z]);m.rod([[0,.02,0],c*.6+np.array([0,.012,0]),c-U(ax[None])[0]*.008],.0020,.0016,np.array([.21,.22,.16]))
        brush(m,r,c,ax,.034*r.uniform(.85,1.12),64,1.02 if side else 1.20)
    for i in range(5 if side else 3):   # buds not yet open: grey felt, a point of red
        a=r.uniform(-1.2,1.2);p=c0+np.array([math.sin(a)*.045,math.cos(a)*.022-.012,r.uniform(-.02,.03)]);m.rod([p,p+np.array([math.sin(a),1,.2])*.007,p+np.array([math.sin(a),1,.2])*.011],.0032,.0018,np.array([.36,.36,.30]),6,np.array([.45,.05,.05]))
    return m,W,L
# --- toetoe ------------------------------------------------------------------------------------------------------------------------------------------
def plume(seed,W=.30,L=.92,open_=1.):
    # the plume hangs to one side of its stalk: hundreds of long fine branches, each with its own hairs, silk at the edges
    r=np.random.default_rng(seed);m=Model();ax=lambda t:np.array([-.060+.030*math.sin(t*2+seed)+.05*t*t,L*(.02+.95*t),0]);m.rod([ax(t) for t in np.linspace(0,1,9)],.0024,.0006,np.array([.42,.33,.17]));n=330
    for i in range(n):
        t=((i+.5)/n)**.92*.97;p=ax(t);l=(.150+.105*math.sin(math.pi*min(1,t*1.05+.10))**.9)*r.uniform(.6,1.2)*(1-.62*t**1.6)*open_;g=1 if r.random()<.84 else -.40;a=math.radians(r.uniform(8,34))*g;z=r.normal(0,.35);dr=r.uniform(.55,1.25);pts=[]
        for u in np.linspace(0,1,6):pts.append(p+np.array([math.sin(a)*l*u+.17*dr*l*u*u*np.sign(g),math.cos(a)*l*u*.75-dr*l*u**1.8,z*l*u]))
        k=r.uniform(.72,1.12);c=np.array([.50,.37,.20])*k;e=np.array([.80,.68,.47])*k;m.hair(pts,.0008,c,e);P=np.array(pts)
        for j in range(17):
            u=(j+1.)/17*4.98;q=int(min(4,u));b=P[q]*(1-(u-q))+P[min(5,q+1)]*(u-q);d=U((P[min(5,q+1)]-P[q])[None])[0];v=U((d*.95+np.array([r.normal(0,.30),-.25+r.normal(0,.20),r.normal(0,.4)]))[None])[0];h=.019*r.uniform(.6,1.25);m.hair([b,b+v*h*.55+[0,-h*.05,0],b+v*h+[0,-h*.20,0]],.00062,e*r.uniform(.8,1.1),e*1.15)
    return m,W,L
# --- ferns -------------------------------------------------------------------------------------------------------------------------------------------
def ponga_pinna(seed,W=.155,L=.47):
    r=np.random.default_rng(seed);m=Model();ax=lambda t:np.array([.012*math.sin(t*2.2),L*.985*t,-.02*t*t]);m.rod([ax(t) for t in np.linspace(0,1,8)],.0017,.0005,np.array([.20,.165,.075]));n=25
    for i in range(n):
        t=.035+.955*(i+.5)/n;p=ax(t);l=W*.485*(math.sin(math.pi*min(1,.16+t*.86))**.62)*r.uniform(.93,1.06)
        for g in(-1,1):
            a=math.radians(66-20*t)+r.normal(0,.04);d=np.array([g*math.sin(a),math.cos(a),r.normal(0,.09)-.06]);k=r.uniform(.80,1.22);c=np.array([.062,.108,.034])*k;w=l*.110;x=U(np.cross(d,[0,0,1.]));q=9
            m.leaf(p,d,[0,0,1.],l,w*.62,c,c*2,.16,.1,1.3,(.22,2.,1.4),5)
            for j in range(q):
                u=(j+.6)/q;b=p+d*l*u-np.array([0,0,1.])*l*.16*u*u;h=w*1.75*(1-u)**.6+.0012
                for e in(-1,1):v=U(x*e*.86+d*.52);m.leaf(b,v,[0,0,1.],h,h*.30,c*r.uniform(.88,1.15),c*2,.12,.05,1.1,(.40,2.,1.6),3)
    return m,W,L
def kiokio_frond(seed,W=.27,L=.72):
    r=np.random.default_rng(seed);m=Model();ax=lambda t:np.array([.012*math.sin(t*2.5+seed),L*.985*t,0]);m.rod([ax(t) for t in np.linspace(0,1,9)],.0024,.0007,np.array([.24,.17,.075]));n=24
    for i in range(n):
        t=.075+.915*(i+.5)/n;p=ax(t);l=W*.485*math.sin(math.pi*min(1,.20+t*.80))**.72*r.uniform(.93,1.06)
        for g in(-1,1):a=math.radians(72-30*t)+r.normal(0,.05);k=r.uniform(.82,1.2);c=np.array([.078,.128,.036])*k;m.leaf(p,[g*math.sin(a),math.cos(a),r.normal(.05,.12)],[0,0,1.],l,.0088*(1.05-.35*t),c,c*1.5,.24,.22,1.35,(.16,2.2,2.0),7)
    return m,W,L
# --- rengarenga, the rock lily -----------------------------------------------------------------------------------------------------------------------
def lily_spray(seed,W=.27,L=.44):
    r=np.random.default_rng(seed);m=Model();ax=lambda t:np.array([.018*math.sin(t*3+seed),L*.95*t,0]);m.rod([ax(t) for t in np.linspace(0,1,9)],.0026,.0010,np.array([.22,.27,.13]));n=13
    for i in range(n):
        t=.10+.86*i/n;p=ax(t);g=1 if i%2 else -1;a=math.radians(r.uniform(38,66));l=W*.44*(1.10-t*.72)*r.uniform(.8,1.15);d=np.array([g*math.sin(a),math.cos(a),r.uniform(-.4,.5)]);m.rod([p,p+d*l],.0010,.0006,np.array([.27,.31,.17]))
        for j in range(5):
            u=.28+.72*(j+r.random()*.6)/5;q=p+d*l*u;s=U(np.array([r.normal(0,.8),r.normal(.3,.6),r.normal(.2,.5)]));e=q+s*.013;m.rod([q,e],.0006,.0005,np.array([.33,.36,.22]),3)
            if r.random()<.72:
                f=U(np.array([r.normal(0,.55),r.normal(.1,.45),1.]));x=U(np.cross(f,[.3,.9,.1]));y=np.cross(f,x);w0=r.random()*6
                for h in range(6):w=w0+h*math.pi/3;v=x*math.cos(w)+y*math.sin(w);m.leaf(e,v+f*.10,f,.0100,.0028,np.array([.83,.82,.78]),np.array([.70,.70,.66]),.12,.1,.94,(.52,1.8,1.7),4)
                for h in range(6):w=w0+.5+h*math.pi/3;v=x*math.cos(w)+y*math.sin(w);m.rod([e,e+(v*.45+f)*.0048],.0004,.0007,np.array([.62,.55,.66]),3,np.array([.80,.62,.12]))
            else:m.rod([e,e+s*.0065],.0020,.0009,np.array([.66,.68,.58]),5)
    return m,W,L
# --- coprosma: small round shining leaves, close together ---------------------------------------------------------------------------------------------
def coprosma(seed,W=.25,L=.27):
    # fine wiry twigs going every way, with air between them: a solid fan of leaves would read as one great leaf from the water
    r=np.random.default_rng(seed);m=Model();tw=[]
    def twig(p,a,l,z,deep):
        d=np.array([math.sin(a),math.cos(a),z]);b=r.normal(0,.22);f=lambda t:p+d*l*t+np.array([math.cos(a),-math.sin(a),0])*b*l*t*t;m.rod([f(t) for t in np.linspace(0,1,5)],.0013 if deep else .0009,.0005,np.array([.15,.105,.065]));tw.append((f,l))
        if deep:
            for k in range(int(r.integers(3,5))):t=.25+.65*(k+r.random()*.5)/4;twig(f(t),a+(1 if k%2 else -1)*r.uniform(.45,1.05),l*(1-t)*r.uniform(.55,.95)+.018,z+r.normal(0,.35),deep-1)
    for i in range(6):a=math.radians(-58+116*(i+.5)/6)+r.normal(0,.10);twig(np.array([0,.004,0]),a,L*r.uniform(.60,.90)*(1-.22*abs(a)),r.uniform(-.12,.16),1)
    for f,l in tw:
        n=max(3,int(l/.0125))
        for i in range(n):
            if r.random()<.10:continue
            t=.16+.84*(i+.5)/n;p=f(t);d=U((f(min(1,t+.03))-f(t-.03))[None])[0];x=U(np.cross(d,[0,0,1.]));a0=(i%2)*1.5708
            for g in(-1,1):v=x*g*math.cos(a0*.6)+np.array([0,0,1.])*(.35*math.sin(a0)*g+.18);k=r.uniform(.66,1.36);c=np.array([.060,.106,.030])*k if r.random()>.16 else np.array([.135,.175,.050])*k;m.leaf(p,U(v+d*.6+r.normal(0,.20,3)),U(np.array([0,0,1.])+r.normal(0,.36,3)),.0165*r.uniform(.70,1.25),.0050*r.uniform(.9,1.15),c,c*1.7,.14,.20,1.3,(.52,2.1,2.2),5)
    return m,W,L
def kouka_flower(seed,W=.40,L=.72):
    # the cabbage tree in flower: a big branching spray, froth of tiny cream stars
    r=np.random.default_rng(seed);m=Model();ax=lambda t:np.array([.03*math.sin(t*2.6+seed),L*.95*t,0]);g0=np.array([.40,.40,.23]);m.rod([ax(t) for t in np.linspace(0,1,8)],.0065,.0018,g0);n=22
    for i in range(n):
        t=.10+.86*i/n;p=ax(t);g=1 if i%2 else -1;a=math.radians(r.uniform(34,62));l=W*.50*(1.06-t*.66)*r.uniform(.8,1.12);d=np.array([g*math.sin(a),math.cos(a),r.uniform(-.5,.5)]);m.rod([p,p+d*l*.5,p+d*l-[0,l*.10,0]],.0022,.0009,g0)
        for j in range(5):
            u=.15+.8*j/5;q=p+d*l*u;h=1 if j%2 else -1;v=U(np.array([d[0]*.7-h*g*.55*d[1],d[1]*.8+h*.35,r.normal(0,.4)]));s=l*.34*(1.1-u*.6);m.rod([q,q+v*s],.0010,.0006,g0)
            for k_ in range(13):b=q+v*s*(k_+.6)/13;w=r.random()*6.28;z=r.uniform(-.4,1);e=b+np.array([math.cos(w),math.sin(w),z])*.0042;k=r.uniform(.84,1.08);c=np.array([.80,.76,.60])*k;R=.0036;m.add([e+[-R,0,0],e+[0,-R,.0006],e+[R,0,0],e+[0,R,.0006]],[[0,0,1.]]*4,c,c,[[0,2,1],[0,3,2]])
        for k_ in range(26):b=p+d*l*r.random();w=r.random()*6.28;e=b+np.array([math.cos(w),math.sin(w),r.normal(0,.6)])*.004;k=r.uniform(.84,1.08);c=np.array([.80,.76,.60])*k;R=.0036;m.add([e+[-R,0,0],e+[0,-R,.0006],e+[R,0,0],e+[0,R,.0006]],[[0,0,1.]]*4,c,c,[[0,2,1],[0,3,2]])
    return m,W,L
#        name        how it is made                 across, down     shade
LIST=[('po0',lambda:pohu_twig(3),432,512,.62),('po1',lambda:pohu_twig(8),432,512,.62),('po2',lambda:pohu_twig(14,young=.5),432,512,.62),('po3',lambda:pohu_twig(23),432,512,.62),
      ('tt0',lambda:plume(2),256,784,.45),('tt1',lambda:plume(5,open_=.80),256,784,.45),('tt2',lambda:plume(9,open_=1.12),256,784,.45),
      ('kk0',lambda:kiokio_frond(3),216,576,.40),('kk1',lambda:kiokio_frond(7),216,576,.40),
      ('pg0',lambda:ponga_pinna(2),176,528,.35),('pg1',lambda:ponga_pinna(6),176,528,.35),
      ('rr0',lambda:lily_spray(4),256,416,.35),('rr1',lambda:lily_spray(9),256,416,.35),('cb0',lambda:kouka_flower(3),240,432,.40),
      ('fl0',lambda:pohu_flower(3,0),240,240,.80),('fl1',lambda:pohu_flower(8,0),240,240,.80),('fs0',lambda:pohu_flower(5,1),240,240,.75),('fs1',lambda:pohu_flower(12,1),240,240,.75),
      ('cp0',lambda:coprosma(3),256,276,.62),('cp1',lambda:coprosma(8),256,276,.62)]
def pack(W=2048,gap=8,g=8):
    # largest first, each in the first free corner
    free=np.ones((2048//g,W//g),bool);at={};bottom=0
    for n,_,w,q,_ in sorted(LIST,key=lambda a:(-a[3],-a[2])):
        cw,ch=-(-(w+gap)//g),-(-(q+gap)//g);I=np.pad(np.cumsum(np.cumsum(~free,0),1),((1,0),(1,0)));full=I[ch:,cw:]-I[:-ch,cw:]-I[ch:,:-cw]+I[:-ch,:-cw];y,x=np.argwhere(full==0)[0];free[y:y+ch,x:x+cw]=False;at[n]=(int(x)*g+gap//2,int(y)*g+gap//2,w,q);bottom=max(bottom,(int(y)+ch)*g)
    return at,bottom
if __name__=='__main__':
    only=sys.argv[1:];at,H=pack();H=(H+127)//128*128;print('sheet 2048 x',H);C=np.zeros((H,2048,3),np.float32);A=np.zeros((H,2048),np.float32);M=np.zeros((H,2048,3),np.float32);M[...,:2]=.5;M[...,2]=1;meta=dict(size=[2048,H],tiles={});cov={}
    for n,f,w,h,sh in LIST:
        if only and n not in only:continue
        m,W,L=f();c,a,nn,oc=m.draw(W,L,w,h,5,.05,sh);x,y=at[n][:2];c=c*oc[...,None]**.9;c=bleed(c,a);C[y:y+h,x:x+w]=c;A[y:y+h,x:x+w]=a;u=np.clip(np.stack([nn[...,0]*.5+.5,nn[...,1]*.5+.5,oc],-1),0,1);u=bleed(u,a);M[y:y+h,x:x+w]=u;meta['tiles'][n]=[x,y,w,h,round(W,4),round(L,4)];cov[n]=float((a>.4).mean());print(n,len(np.concatenate(m.T)),'triangles, covers',round(cov[n],2),'colour',(c[a>.6].mean(0)).round(3) if (a>.6).any() else '')
    q=lambda a:(np.clip(a,0,1)*255+.5).astype(np.uint8);im=np.dstack([q(srgb(C))[:,:,::-1],q(A)]);meta['cover']={k:round(v,3) for k,v in cov.items()}
    np.savez_compressed('/home/claude/gdn/atlas.npz',C=C,A=A,M=M);json.dump(meta,open('/home/claude/gdn/atlas.json','w'));cv2.imwrite('/home/claude/gdn/atlas.png',im)
    for n_,k,s in(('sheet',1.,78),('sheet-s',.5,76)):
        sm=im if k==1 else cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_AREA);cv2.imwrite(OUT+n_+'.webp',sm,[cv2.IMWRITE_WEBP_QUALITY,s]);lie=cv2.resize(q(M)[:,:,::-1],None,fx=k*.5,fy=k*.5,interpolation=cv2.INTER_AREA);cv2.imwrite(OUT+n_+'-lie.webp',lie,[cv2.IMWRITE_WEBP_QUALITY,76]);print(n_,os.path.getsize(OUT+n_+'.webp')//1024,'KB +',os.path.getsize(OUT+n_+'-lie.webp')//1024,'KB')
    bg=np.array([.78,.70,.66]);v=C*A[...,None]*2.2+bg*(1-A[...,None])*.9;cv2.imwrite('/home/claude/gdn/look/sheet.jpg',q(srgb(v))[:,:,::-1],[1,90])
