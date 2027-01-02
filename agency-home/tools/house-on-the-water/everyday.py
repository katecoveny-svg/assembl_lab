# Everyday things: what makes the house look lived in. Modelled in code at real size with the kit, and set down where people leave them.
# metres; x along the front, y away from the water, z up. Import after house. Finishes that house.py does not have are in FIN_EXTRA.
from kit import *
from house import F
import house,os,hashlib,tempfile
G=house.G;DECK=1.085
rnd=random.Random(20261224);rng=np.random.default_rng(20261224)
FIN_EXTRA={ # colour (linear), roughness, metal. Mid greys take their colour from the tone at every corner, so one finish does many things.
'cloth':((.50,.50,.50),.95,0),'puka':((.115,.175,.060),.30,0),'leaf':((.130,.190,.070),.50,0),'print':((.50,.50,.50),.70,0),'bisque':((.50,.48,.45),.82,0)}
SMOOTH=('cloth','puka','leaf','print','bisque')   # to join the list in scene.py that gets smooth shading (sharp above 50 degrees)

# --- setting down -------------------------------------------------------------------------------------------------
def _mark():return {k:len(p.v) for k,p in parts.items() if p}
class put:
    # build with the kit at the origin, then set the whole thing down: lean it back (x), roll it (y), turn it (z), move it
    def __init__(s,at=(0,0,0),turn=0,lean=0,roll=0,size=1.):s.at=np.array(at,float);s.turn=turn;s.lean=lean;s.roll=roll;s.size=size
    def __enter__(s):s.a=_mark();return s
    def __exit__(s,*e):
        for k,p in parts.items():
            if not p:continue
            for i in range(s.a.get(k,0),len(p.v)):
                v=p.v[i]*s.size;M=np.eye(3)
                if s.lean:v=rot(v,s.lean,(0,0,0),'x')
                if s.roll:v=rot(v,s.roll,(0,0,0),'y')
                if s.turn:v=rot(v,s.turn)
                p.v[i]=v+s.at
                if p.r[i] is not None:
                    for deg,ax in((s.lean,'x'),(s.roll,'y'),(s.turn,'z')):
                        if deg:M=rot(M,deg,(0,0,0),ax)
                    assert s.size==1;p.r[i]=carried(p.r[i],M,s.at)
THINGS={}   # name: the pieces it is made of, for counting and for checking what touches what
class thing:
    def __init__(s,name):s.name=name
    def __enter__(s):s.a=_mark();return s
    def __exit__(s,*e):
        L=THINGS.setdefault(s.name,[])
        for k,p in parts.items():
            if p:L+=[(k,i) for i in range(s.a.get(k,0),len(p.v))]
def triangles(name):return sum(len(q)-2 for k,i in THINGS[name] for q in parts[k].f[i])
def unit(v):v=np.asarray(v,float);return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def rgb(r,g,b,base=.5):return np.array([r,g,b],float)/base   # a plain linear colour, as a tone on a mid grey finish

# --- shapes the kit does not have ---------------------------------------------------------------------------------
def sheet(mat,P,tone=1.0,flip=False):
    # a surface through a grid of points: rows run along it, columns across it, and it faces across x along
    P=np.asarray(P,float);a,b=P.shape[:2];I=np.arange(a*b).reshape(a,b);q=np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:],I[1:,:-1]],-1).reshape(-1,4)
    t=np.asarray(tone,float);t=t.reshape(a*b,-1) if t.ndim>1 else t
    out(mat,P.reshape(-1,3),[tuple(x) for x in (q[:,::-1] if flip else q).tolist()],t)
def smooth_(prof):
    # the belly of a pot is a curve, not a row of cones; a lip or a foot stays crisp
    return np.maximum(curve(prof,4,62),[0,-1])
def turned(mat,c,prof,sides=24,tone=1.0,tones=None):
    # like the kit's lathe, but closes neatly on the axis, and each ring can have its own tone
    was=[tuple(map(float,q)) for q in prof];hue=None if tones is None else [(np.ones(3)*np.asarray(tone,float)*np.asarray(t,float)).tolist() for t in tones]
    if tones is None and mat in('ceramic','clay','bisque') and len(prof)>6:prof=[tuple(q) for q in smooth_(prof)];sides=max(sides,40)
    if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(prof,prof[1:]+prof[:1]))<0:prof=prof[::-1];tones=tones[::-1] if tones else None
    vs=[];fs=[];tn=[];ring=[]
    for i,(r,z) in enumerate(prof):
        t=np.ones(3)*np.asarray(tone,float)*(np.asarray(tones[i],float) if tones else 1)
        if r<1e-6:ring.append([len(vs)]);vs.append([0,0,z]);tn.append(t)
        else:ring.append(list(range(len(vs),len(vs)+sides)));vs+=[[r*math.cos(j/sides*2*math.pi),r*math.sin(j/sides*2*math.pi),z] for j in range(sides)];tn+=[t]*sides
    for A,B in zip(ring,ring[1:]):
        if len(A)==1 and len(B)==1:continue
        for j in range(sides):
            k=(j+1)%sides
            fs.append((A[0],B[k],B[j]) if len(A)==1 else (A[j],A[k],B[0]) if len(B)==1 else (A[j],A[k],B[k],B[j]))
    as_form('lathe',c,prof=was,**({'tones':hue} if hue else {}))
    out(mat,np.array(vs)+np.array(c,float),fs,np.array(tn))
def grid_normals(P):
    a=np.empty_like(P);b=np.empty_like(P);a[:,1:-1]=P[:,2:]-P[:,:-2];a[:,0]=P[:,1]-P[:,0];a[:,-1]=P[:,-1]-P[:,-2];b[1:-1]=P[2:]-P[:-2];b[0]=P[1]-P[0];b[-1]=P[-1]-P[-2];return unit(np.cross(a,b))
def finer(P,k,axis):
    # smooth curve through the points, k pieces between each pair
    P=np.moveaxis(np.asarray(P,float),axis,0);Q=np.concatenate([2*P[:1]-P[1:2],P,2*P[-1:]-P[-2:-1]]);o=[]
    for j in range(len(P)*k-k+1):
        i,t=divmod(j,k);t/=k;a,b,c,d=Q[i],Q[i+1],Q[i+2],Q[min(i+3,len(Q)-1)];o.append(b if t==0 else .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.moveaxis(np.array(o),0,axis)

# --- cloth: it falls, folds, slides, catches and comes to rest ----------------------------------------------------
def block(c,s,r,puff=0,turn=0,tip=0,pad=0):
    # an upholstered block (the kit's soft) as something to land on: gives distance and the way out
    h=np.array(s,float)/2;c=np.array(c,float);M=np.eye(3)
    if tip:M=rot(M,tip,(0,0,0),'x')
    if turn:M=rot(M,turn)
    def f(P):
        q=(P-c)@M.T;a=np.abs(q);e=a-(h-r);m=np.maximum(e,0);l=np.linalg.norm(m,axis=-1);k=np.argmax(a/h,-1);u=np.clip(q/h,-1,1)
        w=1-u*u;b=puff*np.where(k==0,w[...,1]*w[...,2],np.where(k==1,w[...,0]*w[...,2],w[...,0]*w[...,1]))
        n=np.where((l>1e-7)[...,None],m/np.maximum(l,1e-9)[...,None],np.eye(3)[np.argmax(e,-1)])*np.where(q<0,-1.,1.);return l+np.minimum(e.max(-1),0)-r-b-pad,n@M
    return f
def floor(z):return lambda P:(P[...,2]-z,np.broadcast_to(np.array([0,0,1.]),P.shape))
def nearest(solids,P):
    d,n=solids[0](P);n=np.array(n)
    for f in solids[1:]:
        e,m=f(P);k=e<d;d=np.where(k,e,d);n=np.where(k[...,None],m,n)
    return d,n
def _pull(a,b,L,k,only=0):
    d=b-a;l=np.sqrt(np.einsum('...i,...i',d,d))[...,None];s=l-L
    if only:s=np.minimum(s,0)
    c=d*(.5*k*s/np.maximum(l,1e-9));a+=c;b-=c
def settle(P,du,dv,solids,steps=700,dt=.010,it=4,mu=.75,gap=.010,bend=.10,damp=.985,own=.020,key=''):
    # position-based cloth. P is (rows, columns, 3); du, dv the woven spacing across and along. Kept in a temp file, since it always lands the same way.
    P=np.array(P,float);h=hashlib.md5(P.tobytes()+repr((du,dv,steps,dt,it,mu,gap,bend,damp,own,key)).encode()).hexdigest()[:16];f=os.path.join(tempfile.gettempdir(),f'cloth-{h}.npy')
    if os.path.exists(f):return np.load(f)
    from scipy.spatial import cKDTree
    Q=P.copy();nv,nu=P.shape[:2];dg=math.hypot(du,dv);I,J=np.meshgrid(np.arange(nv),np.arange(nu),indexing='ij');I,J=I.ravel(),J.ravel();pairs=None
    for s in range(steps):
        V=(P-Q)*(damp if s<steps*.75 else damp*.93);l=np.linalg.norm(V,axis=-1,keepdims=True);V*=np.minimum(1,.02/np.maximum(l,1e-9));Q=P.copy();P=P+V;P[...,2]-=9.8*dt*dt
        for i in range(it):
            for a in(0,1):
                _pull(P[a:-1:2],P[a+1::2],dv,1.);_pull(P[:,a:-1:2],P[:,a+1::2],du,1.);_pull(P[a:-1:2,:-1],P[a+1::2,1:],dg,.35);_pull(P[a:-1:2,1:],P[a+1::2,:-1],dg,.35)
            for a in range(4):_pull(P[a:-2:4],P[a+2::4],2*dv,bend,1);_pull(P[:,a:-2:4],P[:,a+2::4],2*du,bend,1)
            if own and s%3==0 and i==0:
                pr=cKDTree(P.reshape(-1,3)).query_pairs(own,output_type='ndarray');pairs=pr[(np.abs(I[pr[:,0]]-I[pr[:,1]])+np.abs(J[pr[:,0]]-J[pr[:,1]]))>2] if len(pr) else None
            if own and pairs is not None and len(pairs) and i%2==0:
                R_=P.reshape(-1,3);a,b=R_[pairs[:,0]],R_[pairs[:,1]];d=b-a;l=np.linalg.norm(d,axis=1,keepdims=True);c=d/np.maximum(l,1e-9)*np.minimum(l-own,0)*.4;np.add.at(R_,pairs[:,0],c);np.add.at(R_,pairs[:,1],-c)
            if i%2==1 or i==it-1:
                d,n=nearest(solids,P);d=d-gap;m=np.maximum(-d,0)[...,None];P=P+n*m;t=P-Q;t=t-n*np.sum(n*t,-1,keepdims=True);l=np.linalg.norm(t,axis=-1,keepdims=True);P=P-t*np.minimum(1,mu*m/np.maximum(l,1e-9))
    np.save(f,P);return P
def threads(root,way,L,solids,n=5,steps=160,dt=.012,gap=.004,key=''):
    # a row of tassels, each a short chain held at its knot
    k=len(root);h=L/(n-1);P=np.stack([root+way*h*i for i in range(n)],1);Q=P.copy()
    for s in range(steps):
        V=(P-Q)*.93;Q=P.copy();P=P+V;P[:,:,2]-=9.8*dt*dt
        for _ in range(4):
            P[:,0]=root
            for i in range(1,n):
                d=P[:,i]-P[:,i-1];l=np.linalg.norm(d,axis=1,keepdims=True);c=d*(l-h)/np.maximum(l,1e-9)
                if i==1:P[:,i]-=c
                else:P[:,i-1]+=c*.5;P[:,i]-=c*.5
            d,q=nearest(solids,P);m=np.maximum(gap-d,0)[...,None];P=P+q*m;t=P-Q;t=t-q*np.sum(q*t,-1,keepdims=True);l=np.linalg.norm(t,axis=-1,keepdims=True);P=P-t*np.minimum(1,.8*m/np.maximum(l,1e-9))
    P[:,0]=root;return P
def guide(knots,rows):
    # centre line, width direction and half width along a tossed cloth, evenly spaced by length
    K=np.array([[*c,*w,b] for c,w,b in knots],float);K=finer(K,8,0);s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(K[:,:3],axis=0),axis=1))]);t=np.linspace(0,s[-1],rows);K=np.stack([np.interp(t,s,K[:,i]) for i in range(7)],1);return K[:,:3],unit(K[:,3:6]),K[:,6],s[-1]
def gathered(knots,rows,cols,du,folds,seed=1,lift=.03):
    # the cloth as it leaves the hand: gathered into uneven pleats that hold its full width
    r=np.random.default_rng(seed);C,W,B,L=guide(knots,rows);T=np.gradient(C,axis=0);N=unit(np.cross(W,T));u=np.linspace(0,1,cols);ph=r.uniform(0,6.28,4);P=np.zeros((rows,cols,3))
    for j in range(rows):
        v=j/(rows-1);full=du*(cols-1);b=2*B[j];a=2*math.pi*folds*u+.9*np.sin(2.1*math.pi*u+ph[0]+1.3*v)+ph[1];g=np.sin(a)*(1+.35*np.sin(5*u+ph[2]+2*v))
        lo,hi=0,.25
        for _ in range(24):
            m=(lo+hi)/2;x=u*b;arc=np.sum(np.hypot(np.diff(x),np.diff(g*m)));lo,hi=(m,hi) if arc<full else (lo,m)
        P[j]=C[j]+W[j]*((u-.5)*b)[:,None]+N[j]*(g*m+m+lift)[:,None]
    return P,L
def knitted(P,solids,colour,bands=(),thick=.009,rib=.0045,fringe=.10,every=2,seed=2,back=3,mat='cloth'):
    # turns the settled cloth into chunky rib knit with a rolled hem and a fringe at each end
    r=np.random.default_rng(seed);S=finer(P,2,1);nv,nu=S.shape[:2];N=grid_normals(S);j,i=np.meshgrid(np.arange(nv),np.arange(nu),indexing='ij')
    ridge=np.where(i%2==0,1.,-1.);stitch=np.where((j+i//2)%2==0,1.,-1.);H=rib*(ridge*.8+stitch*.45);edge=(i==0)|(i==nu-1)|(j==0)|(j==nv-1);H=np.where(edge,-thick*.35,H)
    top=S+N*(H+thick*.15)[...,None];T=np.ones((nv,nu,3))*np.asarray(colour,float)
    for a,b,c in bands:
        k=(j/(nv-1)>=a)&(j/(nv-1)<=b);T[k]=c
    shade=np.where(ridge>0,1.10,.70)*(1+.07*stitch)*(1+r.normal(0,.035,(nv,nu)));T=T*shade[...,None];sheet(mat,top,T)
    under=S-N*(thick*.55);under[edge]=(S-N*(thick*.35))[edge]
    for c in((slice(None),slice(0,back+1)),(slice(None),slice(nu-back-1,nu)),(slice(0,back+1),slice(back,nu-back)),(slice(nv-back-1,nv),slice(back,nu-back))):sheet(mat,under[c],T[c]*.8,True)
    if fringe:
        for e,sg in((0,-1),(nv-1,1)):
            k=np.arange(1,nu-1,every);root=S[e,k];way=unit(unit(S[e,k]-S[e-sg*2,k])+r.normal(0,.30,(len(k),3)));ch=threads(root,way,fringe,solids)
            for q in ch:tube(mat,q,[.0058,.0040,.0046,.0042,.0015],4,T[e,k[0]]/shade[e,k[0]]*(.92+.22*r.random()),cap=False)

# --- 1. the throw on the sofa -------------------------------------------------------------------------------------
SOFA=[block((-.80,1.82,F+.36),(.22,1.05,.50),.09,.02),block((-.12,1.78,F+.30),(1.1,.95,.24),.075,.034),block((1.0,1.78,F+.30),(1.1,.95,.24),.075,.034),block((-.12,2.22,F+.62),(1.08,.27,.52),.10,.04,tip=-9),
 block((1.0,1.85,F+.095),(3.5,1.0,.07),.01),block((-.42,1.98,F+.66),(.50,.50,.16),.07,0,8,72),floor(F+.027)]
ROSE,PLUM,CREAM,MOSS=rgb(.38,.155,.170),rgb(.060,.020,.045),rgb(.60,.53,.45),rgb(.105,.125,.040)
def throw():
    rows,cols=62,29;W,Lg=.92,1.74;du,dv=W/(cols-1),Lg/(rows-1)
    y,x=np.array([0,-1.,0]),np.array([-1.,0,0]);d=unit(y+x)
    knots=[((-1.07,1.62,F+.20),y,.25),((-1.05,1.62,F+.46),y,.25),((-.95,1.61,F+.67),y,.25),((-.77,1.60,F+.69),y,.25),((-.62,1.57,F+.59),unit(y*.9+x*.25),.25),((-.50,1.51,F+.51),d,.25),((-.41,1.41,F+.49),unit(x*.85+y*.45),.25),((-.37,1.30,F+.48),x,.25),((-.36,1.21,F+.38),x,.25),((-.37,1.17,F+.20),x,.25),((-.40,1.08,F+.07),x,.26),((-.44,.96,F+.06),x,.26)]
    P,L=gathered(knots,rows,cols,du,3.4,4,.012);P=settle(P,du,dv,SOFA,mu=1.05,key='throw4')
    knitted(P,SOFA,rgb(.185,.195,.070),[(.05,.075,CREAM),(.10,.165,PLUM),(.19,.205,CREAM),(.80,.815,CREAM),(.84,.905,PLUM),(.93,.95,CREAM)],fringe=.105)
    return P
with thing('throw on the sofa'):throw()

# --- 2. plants ----------------------------------------------------------------------------------------------------
_LF={}
def _leaf_faces(nl,m):
    if (nl,m) not in _LF:_LF[(nl,m)]=[(j*m+k,j*m+k+1,j*m+k+1+m,j*m+k+m) for j in range(nl-1) for k in range(m-1)]+[((nl-1)*m+k,(nl-1)*m+k+1,nl*m) for k in range(m-1)]
    return _LF[(nl,m)]
def leaf(mat,o,d,up,L,w,shape,tone=1.,fold=.35,droop=.6,wave=0.,nl=7,nw=2,rib=1.5,vein=.06,slant=.25,ph=0.,twist=0.,under=(1.10,1.12,1.25)):
    # one leaf, both faces: it sets off along d, bends over with its own weight, folds down the middle and comes to a point. Returns where the tip lands
    d=unit(d);sd=unit(np.cross(d,up));g=np.array([0,0,-1.]);n0=np.cross(sd,d)
    if twist:sd=unit(sd*math.cos(twist)+n0*math.sin(twist))
    c=[np.array(o,float)];H=[d]
    for j in range(nl):H.append(unit(H[-1]+g*droop*(.5+j/nl)/nl));c.append(c[-1]+H[-1]*L/nl)
    c=np.array(c);H=np.array(H);N=unit(np.cross(sd,H));k=np.linspace(-1,1,2*nw+1);t=np.arange(nl)/nl;W=(w*np.array([shape(x) for x in t]))[:,None];cf,sf=math.cos(fold),math.sin(fold);ak=np.abs(k)[None]
    lift=ak*sf*W+wave*w*np.sin(6.283*(1.6*t[:,None]+.13*np.sign(k)[None])+ph)*ak**2*(W/w)
    V=c[:nl,None]+sd*(k[None]*cf*W)[...,None]+N[:nl,None]*lift[...,None]+H[:nl,None]*(slant*ak*W)[...,None];V=np.concatenate([V.reshape(-1,3),c[-1:]])
    m=len(k);T=np.ones((nl,m))*(1+vein*np.where(np.arange(nl)%2==0,1,-1))[:,None]*(1-.10*ak);T[:,nw]=rib;T=np.concatenate([T.ravel(),[1.05]])[:,None]*np.ones(3)*np.asarray(tone,float);NN=np.concatenate([np.repeat(N[:nl],m,0),N[-1:]]);f=_leaf_faces(nl,m)
    out(mat,np.concatenate([V+NN*.0005,V-NN*.0005]),f+[tuple(i+len(V) for i in q[::-1]) for q in f],np.concatenate([T,T*np.array(under)]));return c[-1]
def bend(o,d,L,droop,n=8):
    # a stalk that sets off along d and leans over; returns its points and headings
    P=[np.array(o,float)];H=[unit(d)]
    for j in range(n):H.append(unit(H[-1]+np.array([0,0,-1.])*droop*(.4+1.2*j/n)/n));P.append(P[-1]+H[-1]*L/n)
    return np.array(P),np.array(H)
def pot(mat,c,r,h,tone=1.,foot=.74,lip=.018,sides=32,soil=.045,saucer=0,belly=.0):
    # thick-walled, softly rounded at foot and lip, filled with earth
    a=[(0,0),(r*foot-.012,0),(r*foot,.010)]+[(r*(foot+(1-foot)*t)+belly*r*math.sin(math.pi*t),h*t) for t in(.35,.7,.94)]+[(r,h-.008),(r-lip*.35,h),(r-lip*.75,h-.002),(r-lip,h-.012),(r-lip-.002,h-soil-.01),(0,h-soil-.01)]
    turned(mat,c,a,sides,tone);turned('log',(c[0],c[1],c[2]+h-soil),[(0,.010),((r-lip)*.45,.004),((r-lip)*.8,.007),(r-lip-.001,-.002)][::-1],max(12,sides//2),.62)
    if saucer:turned(mat,(c[0],c[1],c[2]-.0),[(0,0),(saucer*.86,0),(saucer,.020),(saucer-.006,.022),(saucer*.84,.007),(0,.007)],sides,np.asarray(tone)*.94)
def az(a,th):return np.array([math.sin(th)*math.cos(a),math.sin(th)*math.sin(a),math.cos(th)])
def facing(d):
    d=unit(d);u=np.array([0,0,1.])-d*d[2];return unit(u) if np.linalg.norm(u)>.12 else unit(np.array([-d[0],-d[1],.2]))
puka_=lambda t:.13+.87*math.sin(math.pi/2*t/.60)**.85 if t<.60 else max(0,1-((t-.60)/.42)**2.5)**.55
def puka(at,seed=3,size=1.):
    # a young puka: a few bare stems, each carrying a loose whorl of big glossy leaves, the old ones low and hanging
    r=np.random.default_rng(seed);S=[]
    with put(at,size=size):
        for path,rad,n,reach in(([(.02,.0,.36),(.05,.03,.80),(-.02,.05,1.30),(.03,.02,1.78),(.05,-.02,2.10)],(.024,.021,.018,.015,.011),16,1.0),([(-.06,.03,.36),(-.15,.06,.70),(-.29,.03,1.08),(-.36,-.02,1.42)],(.019,.017,.014,.010),13,.90),([(.07,-.04,.36),(.17,-.03,.62),(.26,.05,.90),(.33,.08,1.16)],(.016,.014,.012,.009),10,.80)):
            P=finer(path,4,0);rr=np.interp(np.linspace(0,1,len(P)),np.linspace(0,1,len(rad)),rad)*(1+.05*np.sin(np.arange(len(P))*2.1));tube('log',P,rr,8,(1.75,1.85,1.75));cum=np.linspace(0,1,len(P));a0=r.random()*6.28
            for i in range(n):
                a=i/(n-1);t=1-.40*a**1.25;o=np.array([np.interp(t,cum,P[:,k]) for k in range(3)]);th=math.radians(10+84*a**.75+r.normal(0,6));ph=a0+i*2.39996+r.normal(0,.16);d=az(ph,th);lp=(.05+.19*math.sin(math.pi*min(1,.12+a*.75)))*reach
                q,h=bend(o,unit(d+[0,0,.35]),lp,.25,3);tube('leaf',q,[.0062,.0045,.0040,.0042],4,(1.15,1.12,.95),cap=False);L=(.17+.25*math.sin(math.pi*min(1,.16+a*.62)))*(.88+.24*r.random())*reach;k=.78+.36*r.random();old=a>.8
                leaf('puka',q[-1]-h[-1]*.004,h[-1],facing(h[-1]),L,L*.235,puka_,np.array([k*(1.05 if not old else 1.25),k,k*(1. if not old else .8)]),.20+.12*r.random(),.55+.75*a*r.random()+.25*a,.09,8,2,1.95,.09,.38,r.random()*6.28,r.normal(0,.22))
def nikau(at,seed=5,keep=None,n=8):
    # a nīkau seedling: arching fronds of long folded leaflets, a new spear in the middle
    r=np.random.default_rng(seed);lf=lambda t:(.35+.65*min(1,t*4))*(1-max(0,(t-.35)/.65)**1.9)
    with put(at):
        turned('leaf',(0,0,.30),[(0,0),(.034,0),(.040,.05),(.030,.13),(.018,.24),(0,.26)],10,(1.05,.85,.8))
        for i in range(n):
            a=i/(n-1);ph=i*2.39996+.5+r.normal(0,.12);th=math.radians(5+40*a**.8);d=az(ph,th);stalk=.36+.14*r.random();LL=stalk+(.74+.30*math.sin(math.pi*(.25+.6*a)))*(.92+.16*r.random())
            if keep is not None:d=keep(d)
            q,h=bend([.012*math.cos(ph),.012*math.sin(ph),.40],d,LL,.62+.75*a,12);tube('leaf',q,np.linspace(.0085,.0022,13),4,(1.25,1.2,.9),cap=False);s=np.linspace(0,LL,13);pr=16 if i else 9;sd=unit(np.cross(h[0],facing(h[0])))
            for j in range(pr):
                x=(j+.5)/pr;t=stalk+(LL-stalk)*(.02+.97*x);p=np.array([np.interp(t,s,q[:,k]) for k in range(3)]);e=unit(np.array([np.interp(t,s,h[:,k]) for k in range(3)]));up=unit(np.cross(sd,e));l=.40*math.sin(math.pi*min(1,.20+x*.72))**.7*(.9+.2*r.random())*(1 if i else .55)
                for g in(-1,1):
                    k=.72+.40*r.random();spread=1.02-.62*x if i else .22
                    leaf('leaf',p,sd*g*math.sin(spread)+e*math.cos(spread)+up*(.26+.12*r.random()),up,l,.0160+.004*math.sin(math.pi*x),lf,(k*1.02,k*1.22,k*.78),.42,.50+.55*r.random(),0,3,1,1.35,.0,.1,0,r.normal(0,.12))
def fern(at,seed=7,n=25,reach=.46):
    # a crown fern: fronds that rise, arch and hang, each edged with small leaflets that shrink to the tip
    r=np.random.default_rng(seed);V=[];Q=[];T=[];FR=[]
    with put(at):
        for i in range(n):
            a=(i+.5)/n;ph=i*2.39996+r.normal(0,.2);th=math.radians(12+58*a**.8+r.normal(0,5));L=reach*(.72+.42*r.random())*(1.05-.12*a);q,h=bend([.022*math.cos(ph),.022*math.sin(ph),0],az(ph,th),L,1.15+1.15*r.random(),7);tube('leaf',q,np.linspace(.0026,.0009,8),3,(.95,.62,.45),cap=False);s=np.linspace(0,1,8);sd=unit(np.cross(h[0],facing(h[0])));pr=16;k0=(.78+.50*r.random())*np.array([1.05,1.12,.70]);FR.append(dict(path=q.tolist(),side=sd.tolist(),long=float(L),pairs=19,tone=(k0*.95).tolist(),seed=i))
            for j in range(pr):
                x=.10+.89*(j+.5)/pr;p=np.array([np.interp(x,s,q[:,k]) for k in range(3)]);e=unit(np.array([np.interp(x,s,h[:,k]) for k in range(3)]));up=unit(np.cross(sd,e));l=L*.205*math.sin(math.pi*min(1,.13+x*.87))**.75*(.9+.2*r.random());w=L*.0205*(1.05-.55*x)
                for g in(-1,1):
                    b=unit(sd*g*.94+e*.34+up*(.10-.30*r.random()));f=unit(np.cross(b,up));f=f if f@e>0 else -f;m=p+b*l*.36+up*l*.05;tip=p+b*l-np.array([0,0,1.])*l*.10;K=[p,m-f*w,tip,m+f*w];c=k0*(.88+.24*r.random())*(1-.12*x)
                    for sg in(1,-1):
                        z=len(V);V+=[v+up*.0004*sg for v in K];T+=[c*.75,c,c*1.18,c] if sg>0 else [c*.8,c*.95,c*1.05,c*.95];fl=(np.cross(K[1]-K[0],K[2]-K[0])@up>0)==(sg>0);Q+=[(z,z+1,z+2),(z,z+2,z+3)] if fl else [(z,z+2,z+1),(z,z+3,z+2)]
        gone();out('leaf',np.array(V),Q,np.array(T))
        for f in FR:only('leaf','frond',(0,0,0),f.pop('tone'),**f)
heart_v=np.array([[0,0],[0,.36],[0,.70],[0,1.],[.27,-.13],[.50,.14],[.37,.56]])
rnd_=lambda o:abs(math.sin(float(np.dot(np.asarray(o,float),(127.1,311.7,74.7))))*43758.5)%1
def heart(mat,o,d,up,L,tone,fold=.30,curl=.12,kept=True):
    # a small heart-shaped leaf, both faces
    d=unit(d);sd=unit(np.cross(d,up));n=np.cross(sd,d);P=[]
    for x,y in heart_v:P.append(np.array(o)+d*y*L+sd*x*L*math.cos(fold)+n*L*(x*math.sin(fold)-curl*max(0,y-.3)**2*1.6))
    for x,y in heart_v[4:]:P.append(np.array(o)+d*y*L-sd*x*L*math.cos(fold)+n*L*(x*math.sin(fold)-curl*max(0,y-.3)**2*1.6))
    P=np.array(P);f=[(0,4,5),(0,5,1),(1,5,6),(1,6,2),(2,6,3)];f+=[tuple({4:7,5:8,6:9}.get(i,i) for i in q[::-1]) for q in f];T=np.array([1.35,1.3,1.2,1.05,.95,.92,.98,.95,.92,.98])[:,None]*np.asarray(tone,float)
    if kept:as_form('heart',o,long=L,fold=fold,curl=curl,seed=float(rnd_(o)));FORM[0]['at'][:,:3]=np.stack([sd,d,n],1);FORM[0]['tone']=(np.asarray(tone,float)*1.02).tolist()
    else:gone()
    out(mat,np.concatenate([P+n*.0004,P-n*.0004]),f+[tuple(i+10 for i in q[::-1]) for q in f],np.concatenate([T,T*np.array([1.12,1.15,1.2])]))
def trailer(at,edge,seed=9,vines=11,longest=.95,span=.30):
    # a trailing plant: vines climb out of the pot, find the edge of the shelf and hang in front of it. edge: how far forward the shelf ends
    r=np.random.default_rng(seed);V_=[]
    with put(at):
        pot('bisque',(0,0,0),.082,.135,(1.15,1.05,.95),.72,.010,22,.022)
        for i in range(vines):
            u=(i+.5)/vines*2-1;x1=u*span+r.normal(0,.02);L=longest*(.34+.66*(1-abs(u)**1.4)*(.55+.45*r.random()));y1=-edge-.030-.022*r.random();P=finer([(u*.035,-.02,.115),(u*.075,-.055-.02*r.random(),.165+.03*r.random()),(x1*.55,-.5*(.08+edge),.10+.02*r.random()),(x1*.85,y1+.012,.012),(x1,y1,-.10),(x1+r.normal(0,.03),y1-.012,-L*.55),(x1+r.normal(0,.05),y1-.004,-L)],2,0);tube('leaf',P,np.linspace(.0026,.0012,len(P)),3,(.9,.75,.6),cap=False);parts['leaf'].r[-1]=dict(op='gone',at=np.eye(3,4));V_.append(P)
            s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]);z=.05;side=1 if r.random()<.5 else -1
            while z<s[-1]:
                p=np.array([np.interp(z,s,P[:,k]) for k in range(3)]);t=z/s[-1];hang=p[2]<.0;l=(.082-.034*t)*(.80+.40*r.random());side=-side;k=.70+.55*r.random();y_=(.10+.9*t)
                d=np.array([side*(.72+.3*r.random()),-.35-.35*r.random(),(-.62 if hang else .05)-.35*r.random()]);up=unit(np.array([side*.12,-1.0 if hang else -.45,.42 if hang else 1.]));o=p+unit(d)*.016
                heart('leaf',o,d,up,l,(k*(.92+.35*t),k*1.05,k*.70),.22+.2*r.random(),kept=False);z+=.050+.020*r.random()
            heart('leaf',P[-1],(r.normal(0,.3),-.25,-1),(0,-1,.3),.034,(1.35,1.4,.8),kept=False)
        # Made finely (forms.js): every leaf on a stalk of its own that leaves the vine, arches over and lets the leaf hang face to the room.
        # New leaves near the tips are small and pale; the old ones by the pot are broad, dark and lie over each other.
        g=np.random.default_rng(seed+30);crown=np.array([0,-.01,.118])
        def blade(p,away,L,t,k):
            # away: which way the stalk sets off. The leaf's face turns to the light, which is out in the room and a little above.
            s0=unit(away+np.array([0,-.25,.30]));l=L*(.50+.35*g.random());q=[p,p+s0*l*.45+np.array([0,0,.004]),p+s0*l*.85+np.array([0,-.004,-.004])];o=p+s0*l+np.array([0,-.008,-.016-.010*g.random()]);q.append(o)
            only('leaf','tube',path=np.array(q).tolist(),r=[.00115,.00095,.0009,.0011],ends=False,sides=4,tone=np.array([1.15,1.10,.55])*(.75+.4*t))
            d=unit(np.array([away[0]*(.35+.45*g.random()),-.20-.25*g.random(),-.95+.55*(1-t)*g.random()]));n=unit(np.array([away[0]*.45+g.normal(0,.16),-.95,.35+.35*g.random()]));n=unit(n-d*(n@d));x=np.cross(d,n);h=g.normal(0,1,3)
            only('leaf','heart',o,turn=np.stack([x,d,n],1),long=L,fold=.16+.20*g.random(),curl=.10+.22*g.random(),wave=.012+.022*g.random(),seed=float(g.random()),tone=np.array([k*(.90+.55*t**2),k*(1.02+.28*t**2),k*(.66+.10*t)])*(1+.05*h))
        for P in V_:
            s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]);at_=lambda z:np.array([np.interp(z,s,P[:,k]) for k in range(3)])
            # the vine itself wanders a little between one leaf and the next
            n=int(s[-1]/.022);Z=np.linspace(0,s[-1],n);L_=np.array([at_(z) for z in Z]);w=np.minimum(1,Z/.12)[:,None]*np.stack([np.sin(Z*71+g.random()*6),np.cos(Z*63+g.random()*6)*.5,0*Z],1)*.0022;L_=L_+w
            only('leaf','tube',path=L_.tolist(),r=np.linspace(.0024,.0010,7).tolist(),ends=True,sides=5,far=.09,tone=(.62,.66,.36))
            z=.06+.02*g.random();side=1 if g.random()<.5 else -1
            while z<s[-1]-.01:
                t=z/s[-1];p=np.array([np.interp(z,Z,L_[:,k]) for k in range(3)]);side=-side;L=(.078-.040*t)*(.82+.36*g.random());blade(p,np.array([side*(.75+.4*g.random()),-.30*g.random(),.05*g.normal()]),L,t,.62+.42*g.random());z+=(.036+.016*g.random())*(1-.25*t)
            tip=L_[-1];h=unit(L_[-1]-L_[-2]);only('leaf','heart',tip,turn=(lambda d,n:np.stack([np.cross(d,n),d,n],1))(*(lambda d,n:(d,unit(n-d*(n@d))))(unit(h+[g.normal(0,.2),-.1,0]),np.array([0,-1.,.3]))),long=.026+.008*g.random(),fold=.5,curl=.05,tone=(1.55,1.62,.80),seed=.3)
        # and the head of the plant, which fills the pot
        for i in range(26):
            a=i*2.39996+.3;u=np.array([math.cos(a),math.sin(a)*.8-.22,0]);rr=.030+.050*((i+.5)/26)**.6;p=crown+np.array([u[0]*rr*.5,u[1]*rr*.5,.006*g.random()]);blade(p,unit(np.array([u[0],u[1]-.2,.75-.5*(i/26)])),.058+.026*g.random(),.15*g.random(),.55+.40*g.random())
def flax(at,seed=11,n=30,H=.74,lean=34):
    # a small bronze flax: fans of stiff folded swords, plum on top, green underneath
    r=np.random.default_rng(seed);sw=lambda t:(.55+.45*min(1,t*3))*(1-max(0,(t-.42)/.58)**1.8)
    with put(at):
        for i in range(n):
            fan=i%5;pf=fan*1.257+.4;ph=pf+(0 if (i//5)%2 else math.pi)+r.normal(0,.20);a=(i//5)/(n//5-1);th=math.radians(5+lean*a**1.1+r.normal(0,3));o=np.array([.055*math.cos(pf),.055*math.sin(pf),-.01]);k=.75+.5*r.random();c=np.array([.62,.27,.80])*k if r.random()<.72 else np.array([.75,.62,.75])*k
            leaf('leaf',o,az(ph,th),facing(az(ph,th)),H*(.72+.36*r.random())*(1.08-.18*a),.0165+.005*r.random(),sw,c,.55,.10+.75*a*r.random(),0,5,1,1.25,0,.05,0,r.normal(0,.35),(1.0,1.45,.95))
with thing('puka by the glass'):
    pot('bisque',(4.60,-2.62,F),.265,.46,(1.22,1.18,1.12),.76,.026,40,.055);puka((4.60,-2.62,F+.045))
with thing('nīkau by the hearth wall'):
    def _off_wall(d):
        d=np.array(d);d[1]=d[1] if d[1]<.10 else .10+.12*(d[1]-.10);return unit(d)
    pot('clay',(-3.70,-2.16,F),.20,.37,(.62,.50,.52),.80,.020,34,.05,.0,.05);nikau((-3.70,-2.16,F-.02),5,_off_wall)
with thing('fern on a stool'):
    turned('oak',(-1.58,1.60,F),[(0,.435),(.155,.435),(.168,.442),(.170,.455),(.164,.465),(0,.465)],28,(.95,.92,.88))
    for i in range(3):
        a=1.2+i*2.0944;tube('oak',[(-1.58+.105*math.cos(a),1.60+.105*math.sin(a),F+.437),(-1.58+.178*math.cos(a),1.60+.178*math.sin(a),F)],[.0145,.0105],10,.88)
    pot('clay',(-1.58,1.60,F+.473),.105,.150,(1.25,1.45,1.5),.72,.012,26,.026,.125);fern((-1.58,1.60,F+.473+.128))

# --- 3. small shapes ----------------------------------------------------------------------------------------------
def glaze(r_,g,b):return np.array([r_,g,b])/np.array([.68,.66,.62])   # a glaze colour, as a tone on the ceramic finish
def mug(c,tone,turn=0,r=.041,h=.092,drink=(.16,.060,.022)):
    d=glaze(*drink);tone=np.asarray(tone,float)*np.ones(3)
    with put(c,turn):
        turned('ceramic',(0,0,0),[(0,.001),(r*.70,.0),(r*.80,.003),(r*.97,.013),(r,h*.5),(r*.99,h-.003),(r*.955,h),(r*.91,h-.003),(r*.90,h-.017),(r*.898,h-.0172),(0,h-.0172)],20,1,[tone*.8]*3+[tone]*5+[tone*.9,d,d])
        tube('ceramic',finer([(r*.96,0,h*.80),(r*1.40,0,h*.84),(r*1.74,0,h*.60),(r*1.60,0,h*.33),(r*.97,0,h*.22)],2,0),.0050,6,tone,cap=False);h_=parts['ceramic'].r[-1];a_=h_['at'];gone_=dict(op='gone',at=a_);parts['ceramic'].r[-1]=gone_
        only('ceramic','tube',path=[(r*.93,0,h*.815),(r*1.20,0,h*.865),(r*1.52,0,h*.815),(r*1.70,0,h*.66),(r*1.66,0,h*.47),(r*1.44,0,h*.30),(r*1.16,0,h*.215),(r*.93,0,h*.20)],r=[.0078,.0066,.0060,.0060,.0062,.0070,.0080],flat=.62,ends=False,sides=10,bend=24,tone=tone)
def dish(c,r,h,outside,inside,sides=28,foot=.45,t=.006,mat='ceramic'):
    # an open bowl on a small foot ring; its inside is a parabola, so things can be laid in it exactly
    if sides<27:
        p,q=np.ones(3)*np.asarray(outside,float),np.ones(3)*np.asarray(inside,float);turned(mat,c,[(0,0),(r*foot,0),(r*foot+.004,.006),(r*.80,max(.008,h*.64-t*.6)),(r,h-.002),(r-.005,h),((r-.006)*.62,h*.379+t*.5),(0,t*.7)],sides,1,[p]*5+[p*1.05]+[q]*2);return
    O=[(0,.004),(r*foot-.004,.004),(r*foot-.002,0),(r*foot+.003,0),(r*foot+.004,.007)]+[(r*q,max(.008,h*q*q-t*.6)) for q in(.68,.86)]+[(r,h-.003),(r-.002,h),(r-.006,h-.001)]
    I=[((r-.006)*q,h*q*q*.985+t*.5) for q in(.86,.62,.34)]+[(0,t*.7)];turned(mat,c,O+I,sides,1,[np.ones(3)*np.asarray(outside,float)]*8+[np.ones(3)*np.asarray(outside,float)*1.05]*2+[np.ones(3)*np.asarray(inside,float)]*4)
def rests(r,h,q,rho):
    # where the middle of a ball of radius q sits, rho out from the middle of such a bowl
    k=h/(r*r);x=rho
    for _ in range(20):m=2*k*x;x=rho+q*m/math.sqrt(1+m*m)
    m=2*k*x;return k*x*x+q*math.sqrt(1+m*m)+.005
def fruit(c,r,mat='fruit',tone=1.,sides=10,turn=0,tip=0,long=1.):
    k=r*long;prof=[(0,-.915*k),(.30*r,-.895*k),(.62*r,-.765*k),(.88*r,-.47*k),(.995*r,-.06*k),(.965*r,.30*k),(.80*r,.62*k),(.52*r,.83*k),(.26*r,.905*k),(.10*r,.900*k),(0,.885*k)]
    with put(c,turn,tip):
        only(mat,'lathe',prof=prof,wob=.012,sides=16,bend=26,tone=tone);only('leaf','lathe',(0,0,.886*k),prof=[(0,0),(.0042,.0004),(.0040,.0012),(.0016,.0020),(.0014,.0042),(0,.0046)],sides=6,tone=(.8,.72,.35))
    with put(c,turn,tip):turned(mat,(0,0,0),[(0,-r*.93*long),(r*.62,-r*.74*long),(r*.97,-r*.20*long),(r*.90,r*.42*long),(r*.44,r*.86*long),(0,r*.84*long)],sides,tone);parts[mat].r[-1]=dict(op='gone',at=np.eye(3,4))
def fruitbowl(c,r,h,outside,inside,q,tones,mat='fruit',n=5,long=1.,seed=1):
    g=random.Random(seed);dish(c,r,h,outside,inside);rho=q/math.sin(math.pi/n)*1.02;z=rests(r,h,q,rho)
    for i in range(n):a=i*6.2832/n+.3;fruit((c[0]+rho*math.cos(a),c[1]+rho*math.sin(a),c[2]+z),q*(1-.05*g.random()),mat,np.asarray(tones[i%len(tones)])*(.9+.2*g.random()),10,g.random()*360,(20+50*g.random()) if long==1 else 90,long)
    if n>3:fruit((c[0]+.2*q,c[1],c[2]+z+math.sqrt(max(4*q*q-rho*rho,q*q*.6))),q,mat,np.asarray(tones[-1]),10,40,15 if long==1 else 90,long)
def laid(mat,w,d,t,tone,seed=.5):
    # a book flat on its side, its back towards the room: w wide, d deep, t thick, resting at the origin
    only(mat,'book',(0,-d/2,t/2),turn=[[0,0,-1],[0,1,0],[1,0,0]],size=[t,d,w],hard=t>.012,seed=seed,tone=tone);parts[mat].r[-1]['at'][:,3]+=[w/2,0,0]
def lying(c,items,turn=0,seed=1):
    # books or magazines laid flat in a pile, none quite square to the next. items: width, depth, thickness, cover
    g=random.Random(seed);z=c[2]
    for w,d,t,tone in items:
        with put((c[0]+g.uniform(-.008,.008),c[1]+g.uniform(-.006,.006),z),turn+g.uniform(-9,9)):
            box('print',-w/2,w/2,-d/2,d/2,0,.0025,.001,tone);box('print',-w/2,w/2,-d/2,d/2,t-.0025,t,.001,tone);box('print',-w/2+.004,w/2-.004,-d/2+.004,d/2-.004,.0025,t-.0025,.001,rgb(.62,.57,.48));box('print',-w/2,-w/2+.0035,-d/2,d/2,.0024,t-.0024,.001,tone)
            for i in range(1,5):parts['print'].r[-i]=dict(op='gone',at=np.eye(3,4))
            laid('print',w,d,t,tone,g.random())
        z+=t+.0004
    return z

# pictures: plain shapes of colour, drawn for this house
PAPER=rgb(.66,.60,.51)
def face(P,y,tone):out('print',np.array([(x,y,z) for x,z in P]),[tuple(range(len(P)))],tone)
def _in(x0,x1,z0,z1):return (lambda u:x0+(x1-x0)*u),(lambda v:z0+(z1-z0)*v)
def oval(X,Z,u,v,a,b,y,tone,turn=0,a0=0,a1=360,n=20):
    c,s=math.cos(math.radians(turn)),math.sin(math.radians(turn));P=[]
    for i in range(n+(0 if a1-a0==360 else 1)):t=math.radians(a0+(a1-a0)*i/n);p,q=a*math.cos(t),b*math.sin(t);P.append((X(u)+p*c-q*s,Z(v)+p*s+q*c))
    face(P,y,tone)
def sheet_of(x0,x1,z0,z1,y,low,high=None):out('print',np.array([(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1)]),[(0,1,2,3)],np.array([low,low,high if high is not None else low,high if high is not None else low]))
def hills(x0,x1,z0,z1,y):
    X,Z=_in(x0,x1,z0,z1);sheet_of(x0,x1,z0,z1,y,rgb(.78,.46,.30),rgb(.55,.40,.44));oval(X,Z,.63,.60,.085*(x1-x0),.085*(x1-x0),y-.0025,rgb(.72,.17,.05))
    for i,(b,h,f,p,c) in enumerate(((.42,.13,5.1,.6,(.36,.17,.20)),(.27,.10,6.7,2.1,(.16,.065,.10)),(.12,.07,4.3,4.2,(.045,.050,.030)))):face([(X(0),Z(0)),(X(1),Z(0))]+[(X(u),Z(b+h*math.sin(f*u+p)+.03*math.sin(13*u+p))) for u in np.linspace(1,0,17)],y-.0025*(i+2),rgb(*c))
def stones(x0,x1,z0,z1,y):
    X,Z=_in(x0,x1,z0,z1);w=x1-x0;h=z1-z0;sheet_of(x0,x1,z0,z1,y,PAPER)
    for u,v,a,b,t,c in((.50,.16,.33,.075,2,(.055,.030,.050)),(.46,.31,.25,.085,-6,(.46,.16,.075)),(.54,.465,.20,.070,7,(.13,.14,.065)),(.48,.60,.145,.066,-9,(.52,.33,.30)),(.53,.715,.085,.050,12,(.050,.095,.145))):oval(X,Z,u,v,a*w,b*h,y-.0025,rgb(*c),t)
def quarters(x0,x1,z0,z1,y):
    n,m=2,3;C=((.44,.14,.055),(.055,.022,.045),(.13,.14,.060),(.50,.31,.29),(.050,.10,.155),(.55,.36,.10));B=((.62,.55,.45),(.55,.36,.32))
    for j in range(m):
        for i in range(n):
            a,b=x0+(x1-x0)*i/n,x0+(x1-x0)*(i+1)/n;c,d=z0+(z1-z0)*j/m,z0+(z1-z0)*(j+1)/m;sheet_of(a,b,c,d,y,rgb(*B[(i+j)%2]));k=(i*2+j*3+(i*j))%4;p,q=((a,c),(b,c),(b,d),(a,d))[k];rx,rz=(b-a)*.92,(d-c)*.92;sx,sz=(1 if k in(0,3) else -1),(1 if k<2 else -1)
            P=[(p,q)]+[(p+sx*rx*math.cos(t),q+sz*rz*math.sin(t)) for t in np.linspace(0,math.pi/2,9)];face(P if sx*sz>0 else P[::-1],y-.0025,rgb(*C[(i+j*n)%6]))
def bay(x0,x1,z0,z1,y):
    # a grey photograph: headland, water, a small sail
    X,Z=_in(x0,x1,z0,z1);sheet_of(x0,x1,Z(.36),z1,y,rgb(.50,.49,.47),rgb(.20,.20,.205));sheet_of(x0,x1,z0,Z(.36),y,rgb(.070,.072,.076),rgb(.36,.355,.345));face([(X(0),Z(.36)),(X(1),Z(.36))]+[(X(u),Z(.37+.30*max(0,1-u*1.25)**1.4+.025*math.sin(17*u)+.05*max(0,u-.75))) for u in np.linspace(1,0,15)],y-.0025,rgb(.035,.036,.040));face([(X(.66),Z(.37)),(X(.735),Z(.37)),(X(.67),Z(.53))],y-.0025,rgb(.62,.61,.58))
def branch(x0,x1,z0,z1,y):
    X,Z=_in(x0,x1,z0,z1);w=x1-x0;h=z1-z0;sheet_of(x0,x1,z0,z1,y,rgb(.60,.42,.36));face([(X(.5+a),Z(b)) for a,b in((-.13,.10),(.13,.10),(.20,.20),(.19,.30),(.08,.40),(.07,.47),(-.07,.47),(-.08,.40),(-.19,.30),(-.20,.20))],y-.0025,rgb(.055,.022,.045))
    for u,v,a,t in((.42,.62,.105,118),(.60,.66,.11,58),(.36,.76,.10,150),(.52,.80,.115,86),(.68,.80,.10,35)):oval(X,Z,u,v,a*h,.030*h,y-.005,rgb(.10,.115,.05),t,n=12);
def picture(c,w,h,art,frame='oak',lean=7,bar=.018,deep=.024,margin=.0,turn=0,tone=1.):
    # stands on its back edge at c and leans on what is behind it
    with put(c,turn,-lean):
        a=w/2;box(frame,-a,-a+bar,-deep,0,0,h,.002,tone);box(frame,a-bar,a,-deep,0,0,h,.002,tone);box(frame,-a+bar,a-bar,-deep,0,0,bar,.002,tone);box(frame,-a+bar,a-bar,-deep,0,h-bar,h,.002,tone)
        if margin:sheet_of(-a+bar,a-bar,bar,h-bar,-.004,rgb(.68,.64,.57))
        b=bar+margin;art(-a+b,a-b,b,h-b,-.0065)
def sleeve(x,y,z,k,lean=9,turn=0,s=.312):
    # a record sleeve facing out
    A=((.50,.13,.045),(.050,.020,.042),(.64,.56,.44),(.11,.125,.05),(.055,.11,.165))[k%5];B=((.66,.58,.46),(.52,.30,.28),(.045,.040,.045),(.62,.52,.36),(.60,.30,.10))[k%5]
    with put((x,y,z),turn,-lean):
        box('print',-s/2,s/2,-.0036,0,0,s,.001,rgb(*A));X,Z=_in(-s/2,s/2,0,s);q=-.0062
        if k%5==0:oval(X,Z,.60,.42,.30*s,.30*s,q,rgb(*B),0,n=24)
        elif k%5==1:
            for i in range(4):face([(X(.12),Z(.16+i*.18)),(X(.12+.66-.14*i),Z(.16+i*.18)),(X(.12+.66-.14*i),Z(.25+i*.18)),(X(.12),Z(.25+i*.18))],q,rgb(*B))
        elif k%5==2:oval(X,Z,.5,.40,.36*s,.36*s,q,rgb(*B),0,0,180,16);oval(X,Z,.5,.34,.36*s,.20*s,q,rgb(.46,.15,.06),0,180,360,16)
        elif k%5==3:face([(X(.06),Z(.06)),(X(.40),Z(.06)),(X(.94),Z(.94)),(X(.60),Z(.94))],q,rgb(*B))
        else:oval(X,Z,.36,.62,.20*s,.20*s,q,rgb(*B),0,n=20);sheet_of(X(.10),X(.90),Z(.14),Z(.22),q,rgb(.62,.55,.45))
def records(x,y,z,n,a=11,b=6,seed=3,s=.312):
    # a row of sleeves, spines out, leaning left on each other, straighter towards the right
    g=random.Random(seed);C=((.50,.46,.38),(.045,.045,.050),(.42,.13,.055),(.065,.105,.155),(.60,.55,.46),(.12,.13,.055),(.30,.12,.14),(.48,.32,.12),(.055,.022,.040));x+=s*math.sin(math.radians(a))
    for i in range(n):
        t=.0032+.0022*g.random();e=a+(b-a)*i/max(1,n-1)
        with put((x,y+.006*g.random(),z),0,0,-e):box('print',0,t,0,s,0,s,.0008,rgb(*g.choice(C))*(.8+.4*g.random()))
        x+=t/math.cos(math.radians(e))+.0006
    return x
def magazine(c,turn=0,w=.205,h=.275,seed=1):
    # lying open: two soft page blocks that dip at the spine, a photograph on one side, columns of grey and a small picture on the other
    g=np.random.default_rng(seed);nx,ny=8,10
    with put(c,turn):
        for sd in(-1,1):
            u=np.linspace(0,1,nx+1);x=sd*u*w;z=.0025+.0125*np.sin(math.pi*u**.62)*(1-.35*u)+.0015*(1-u);y=np.linspace(-h/2,h/2,ny+1);V=[];Q=[];T=[]
            for j in range(ny):
                for i in range(nx):
                    k=len(V);cu,cv=(i+.5)/nx,(j+.5)/ny
                    if sd<0:c0=rgb(.55,.30,.20)*(1.15-.5*cv) if cv>.46 else rgb(.10,.055,.075)*(1+.5*cv) if cv>.30 else rgb(.20,.13,.12)
                    else:c0=rgb(.21,.215,.115)*(.8+.5*cu) if (cv>.60 and .12<cu<.62) else rgb(.36,.345,.325) if (.10<cv<.52 and .10<cu<.90 and not .45<cu<.55 and j%2) else rgb(.70,.67,.61)
                    P=[(x[i],y[j],z[i]),(x[i+1],y[j],z[i+1]),(x[i+1],y[j+1],z[i+1]),(x[i],y[j+1],z[i])];V+=P;T+=[c0]*4;Q.append((k,k+1,k+2,k+3) if sd>0 else (k+3,k+2,k+1,k))
            for yy,f in((-h/2,1),(h/2,-1)):
                for i in range(nx):k=len(V);V+=[(x[i],yy,0),(x[i+1],yy,0),(x[i+1],yy,z[i+1]),(x[i],yy,z[i])];T+=[rgb(.56,.52,.45)]*4;q=(k,k+1,k+2,k+3);Q.append(q if f*sd>0 else q[::-1])
            k=len(V);V+=[(x[-1],-h/2,0),(x[-1],h/2,0),(x[-1],h/2,z[-1]),(x[-1],-h/2,z[-1])];T+=[rgb(.56,.52,.45)]*4;q=(k,k+1,k+2,k+3);Q.append(q if sd>0 else q[::-1]);gone();out('print',np.array(V),Q,np.array(T))
        only('print','pages',w=w,h=h,tone=rgb(.66,.63,.57))
def basket(c,w,d,h,tone,rings=9,sides=28):
    # woven: a soft square, each round of cane a little in or out, open at the top with dark inside
    V=[];T=[];Q=[]
    def ring(k,z,t):
        for i in range(sides):a=i/sides*6.2832;ca,sa=math.cos(a),math.sin(a);q=(abs(ca)**5+abs(sa)**5)**-.2;V.append((c[0]+w/2*k*q*ca,c[1]+d/2*k*q*sa,c[2]+z));T.append(np.asarray(tone)*t)
    for j in range(rings):ring((.90+.10*j/(rings-1))*(1+(.016 if j%2 else -.004)),h*j/(rings-1),1.12 if j%2 else .72)
    ring(.93,h+.004,1.1);ring(.90,h-.03,.45);ring(.88,h*.55,.22)
    for j in range(rings+2):
        for i in range(sides):k=(i+1)%sides;Q.append((j*sides+i,j*sides+k,(j+1)*sides+k,(j+1)*sides+i))
    Q.append(tuple((rings+2)*sides+i for i in range(sides)));out('cloth',np.array(V),Q,np.array(T))

# --- 4. lamps: opal globes on a brass stem, and a paper lantern on the floor --------------------------------------
def globe(c,r,sides=22):
    turned('shade',c,[(r*math.sin(a),-r*math.cos(a)) for a in np.linspace(0,math.pi,12)][0:1]+[(r*math.sin(a),-r*math.cos(a)) for a in np.linspace(0,math.pi,12)[1:-1]]+[(0,r)],sides)
with thing('globe lamp'):
    x,y=-1.44,2.84;turned('brass',(x,y,F),[(0,0),(.150,0),(.153,.006),(.147,.016),(.020,.022),(.011,.040),(0,.040)],30)
    tube('brass',[(x,y,F+.03),(x,y,F+1.555)],.0072,10);globe((x,y,F+1.69),.128);turned('brass',(x,y,F+1.548),[(0,0),(.012,0),(.030,.012),(.034,.026),(0,.026)],18)
    tube('brass',finer([(x,y,F+.96),(x+.07,y-.05,F+.985),(x+.20,y-.14,F+1.045),(x+.235,y-.165,F+1.135)],4,0),.0060,8);globe((x+.24,y-.17,F+1.247),.098,20);turned('brass',(x+.238,y-.168,F+1.128),[(0,0),(.010,0),(.024,.010),(.028,.024),(0,.024)],16)
with thing('paper lantern'):
    x,y=5.02,3.78;H=.56;R0=.185;f=lambda t:R0*(.40+.60*math.sin(math.pi*(.06+.88*t))**.62);n=14;turned('shade',(x,y,F+.075),[(f(0)*.98,0)]+[(f(i/n),H*i/n) for i in range(n+1)]+[(f(1)*.55,H+.004)],26)
    for i in range(1,12):
        t=i/12;r_=f(t)+.0016;V=[];Q=[]
        for j in range(26):a=j/26*6.2832;V+=[(x+r_*math.cos(a),y+r_*math.sin(a),F+.075+H*t-.0011),(x+r_*math.cos(a),y+r_*math.sin(a),F+.075+H*t+.0011)]
        for j in range(26):k=(j+1)%26;Q.append((2*j,2*k,2*k+1,2*j+1))
        gone();out('print',np.array(V),Q,rgb(.42,.24,.12))       # near/ sees the hoops through the paper instead
    turned('walnut',(x,y,F+.060),[(0,0),(f(0)+.004,0),(f(0)+.006,.016),(0,.016)],24,.8)
    for i in range(3):a=.6+i*2.0944;tube('walnut',[(x+.055*math.cos(a),y+.055*math.sin(a),F+.064),(x+.085*math.cos(a),y+.085*math.sin(a),F)],[.0085,.0065],8,.8)

# --- 5. the bookshelf ---------------------------------------------------------------------------------------------
WALL=4.298;TOP=3.152
def leaning(x,z,w,h,art,frame,lean=7,**k):picture((x,WALL-h*math.sin(math.radians(lean))-.002,z),w,h,art,frame,lean,**k)
with thing('pictures on the shelf'):
    leaning(-1.06,TOP,.52,.70,stones,'oak',7,margin=.045);picture((-.64,4.172,TOP),.25,.31,bay,'black',11,.012,.018,.026,-6)
    leaning(1.98,TOP,.84,.58,hills,'walnut',8,margin=.0,bar=.020,tone=1.2);leaning(3.50,TOP,.43,.58,quarters,'brass',7,bar=.010,margin=.030)
    leaning(-.80,2.152,.27,.35,branch,'oak',9,bar=.014,margin=.018);leaning(.615,2.152,.19,.25,bay,'brass',10,bar=.008,margin=.014);leaning(4.095,2.652,.24,.31,stones,'black',9,bar=.012,margin=.016);leaning(2.33,1.652,.33,.40,quarters,'oak',9,margin=.02)
with thing('records'):
    for a,b in((-2.17,-.5),(-.47,1.2),(1.23,2.9),(2.93,4.57)):box('walnut',a,b,4.03,4.30,F,F+.045,.003,.95)
    e=records(-2.165,3.984,F+.0455,44,12,7);sleeve(-1.24,4.150,F+.0455,0,9);sleeve(-.79,4.165,F+.0455,3,8,3)
    e=records(3.768,3.984,2.1525,17,9,6,5);sleeve(4.075,4.166,2.1525,2,10);sleeve(4.02,4.118,2.1525,1,12,-2)
with thing('ceramics and boxes on the shelf'):
    turned('clay',(-1.90,4.14,TOP),[(0,0),(.062,0),(.070,.010),(.088,.10),(.080,.19),(.040,.265),(.026,.31),(.028,.36),(.034,.375),(.026,.372),(.020,.31),(0,.30)],24,(.62,.52,.50))
    dish((-1.60,4.15,TOP),.115,.060,glaze(.22,.21,.115),glaze(.40,.37,.24),26)
    z=lying((.66,4.150,TOP),((.33,.245,.030,rgb(.060,.022,.045)),(.31,.24,.024,rgb(.58,.53,.44)),(.29,.215,.028,rgb(.43,.17,.12)),(.25,.19,.020,rgb(.10,.12,.055))),0,4);turned('bisque',(.68,4.15,z),[(0,0),(.040,0),(.062,.018),(.066,.040),(.050,.064),(.022,.075),(0,.074)],20,(.62,.62,.66))
    turned('ceramic',(1.24,4.155,TOP),[(0,0),(.052,0),(.058,.008),(.105,.055),(.126,.120),(.112,.185),(.068,.228),(.050,.236),(.052,.250),(.046,.250),(.044,.234),(0,.215)],30,(.98,.95,.90))
    turned('bisque',(2.70,4.14,TOP),[(0,0),(.055,0),(.062,.008),(.078,.075),(.070,.14),(.034,.20),(.026,.255),(.032,.268),(.025,.268),(.020,.25),(0,.24)],22,(.34,.22,.27));dish((2.92,4.15,TOP),.075,.055,glaze(.52,.30,.27),glaze(.60,.44,.38),22)
    turned('bisque',(-.575,4.15,2.152),[(0,0),(.026,0),(.044,.020),(.047,.046),(.036,.072),(.017,.086),(.019,.096),(.013,.096),(.012,.084),(0,.080)],18,(.45,.52,.36))
    z=lying((-.70,4.150,2.652),((.27,.205,.026,rgb(.055,.105,.155)),(.25,.19,.022,rgb(.60,.55,.46)),(.235,.175,.026,rgb(.42,.13,.055))),0,8);turned('brass',(-.69,4.14,z),[(0,0),(.030,0),(.034,.006),(.012,.018),(.010,.050),(.022,.062),(.025,.068),(.020,.068),(0,.058)],18)
    turned('ceramic',(.80,4.13,2.152),[(0,0),(.030,0),(.036,.006),(.040,.040),(.041,.078),(.037,.078),(.035,.040),(0,.012)],18,glaze(.30,.13,.15));turned('glassware',(1.118,4.14,2.652),[(0,0),(.034,0),(.037,.006),(.036,.13),(.013,.17),(.013,.23),(.016,.236),(.010,.236),(0,.20)],16,(.55,.75,.6))
    lying((.93,4.150,1.652),((.30,.22,.028,rgb(.58,.53,.44)),(.28,.21,.022,rgb(.11,.125,.055)),(.26,.19,.026,rgb(.30,.12,.14))),0,2)
    lying((4.105,4.150,1.652),((.225,.225,.008,rgb(.50,.16,.07)),(.225,.225,.007,rgb(.56,.52,.44)),(.22,.22,.008,rgb(.06,.105,.15)),(.225,.225,.007,rgb(.57,.38,.34)),(.22,.22,.009,rgb(.055,.022,.042)),(.225,.225,.007,rgb(.62,.57,.48)),(.22,.225,.008,rgb(.12,.13,.055))),0,6)
    basket((3.42,4.150,F+.045),.40,.25,.27,rgb(.36,.245,.13),9,20);basket((4.05,4.150,F+.045),.46,.25,.22,rgb(.36,.245,.13),7,20);basket((.35,4.150,F+.045),.46,.25,.24,rgb(.32,.21,.11),3,16);basket((2.05,4.150,F+.045),.46,.25,.24,rgb(.32,.21,.11),3,16)
with thing('dry grasses in a vase'):
    g=np.random.default_rng(12);c=np.array([4.20,4.15,TOP]);turned('ceramic',c,[(0,0),(.050,0),(.056,.008),(.070,.075),(.058,.15),(.036,.195),(.032,.235),(.037,.245),(.030,.245),(.027,.225),(0,.20)],22,glaze(.13,.060,.095));V=[];Q=[];T=[]
    for i in range(11):
        a=i*2.39996;d=unit([math.cos(a)*.34,math.sin(a)*.20-.10,1.]);q,h=bend(c+[.012*math.cos(a),.012*math.sin(a),.215],d,.38+.30*g.random(),.42+.45*g.random(),7);tube('leaf',q,np.linspace(.0018,.0009,8),3,(1.9,1.35,1.5),cap=False);s=np.linspace(0,1,8)
        for j in range(15):
            t=.52+.48*j/14;p=np.array([np.interp(t,s,q[:,k]) for k in range(3)]);e=unit(np.array([np.interp(t,s,h[:,k]) for k in range(3)]));w=a+j*2.4;b=unit(e*.95+np.array([math.cos(w)*.42,math.sin(w)*.42,-.10]));l=.070*(1-.45*(t-.52)/.48);u=unit(np.cross(b,[math.sin(w),-math.cos(w),.2]));k=len(V);V+=[p,p+b*l*.45+u*.0048,p+b*l,p+b*l*.45-u*.0048];T+=[(1.7,1.25,1.3),(1.95,1.65,1.9),(1.95,1.75,1.99),(1.95,1.65,1.9)];Q+=[(k,k+1,k+2,k+3),(k+3,k+2,k+1,k)]
    out('leaf',np.array(V),Q,np.array(T))
with thing('trailing plant'):trailer((-.12,4.150,TOP),.130)

# --- 6. coffee table ----------------------------------------------------------------------------------------------
with thing('on the coffee table'):
    z=F+.36;magazine((1.135,.045,z),-13);mug((.915,.485,z),glaze(.30,.105,.13),205);fruitbowl((.86,.690,z),.122,.050,glaze(.10,.115,.055),glaze(.42,.40,.27),.0235,[(1.05,1.0,.9),(1.0,.85,.7),(1.1,1.1,1.0)],n=3,seed=4)
    # reading glasses, left on the books
    n_=len(parts['black'].r)
    with put((1.205,.405,F+.4385),24):
        for s_ in(-1,1):
            tube('black',[(s_*.034+.024*math.cos(a),.004*math.cos(a*2),.0225+.0205*math.sin(a)) for a in np.linspace(0,6.2832,13)],.0014,4,cap=False);tube('black',[(s_*.058,0,.027),(s_*.060,.060,.024),(s_*.052,.118,.004)],.0014,4,cap=False)
        tube('black',[(-.010,0,.026),(0,-.002,.029),(.010,0,.026)],.0014,4,cap=False)
        for i in range(n_,len(parts['black'].r)):parts['black'].r[i]=dict(op='gone',at=np.eye(3,4))
        # round wire rims, a saddle bridge, two little pads, and arms that hook at the end
        rim=lambda s_:[(s_*.0335+.0235*math.cos(a),-.0016*math.cos(a)**2,.0222+.0208*math.sin(a)) for a in np.linspace(0,2*math.pi,25)]
        for s_ in(-1,1):
            only('black','tube',path=rim(s_)[:-1]+[rim(s_)[0]],r=[.00125,.00125],closed=True,ends=False,sides=8,bend=20,tone=1.)
            only('black','tube',path=[(s_*.0565,-.0012,.0268),(s_*.0598,.0010,.0270),(s_*.0618,.0060,.0268),(s_*.0616,.036,.0252),(s_*.0600,.072,.0215),(s_*.0578,.100,.0150),(s_*.0560,.118,.0066),(s_*.0552,.127,.0014)],r=[.0013,.0014,.0012,.0011,.0012,.0016,.0018],sides=8,bend=18,tone=1.)
            only('black','tube',path=[(s_*.0118,.0002,.0205),(s_*.0098,.0040,.0195),(s_*.0082,.0058,.0180)],r=[.0006,.0006],sides=5,tone=1.);only('glassware','lathe',(s_*.0078,.0062,.0165),prof=[(0,-.0042),(.0019,-.0024),(.0022,.0008),(.0012,.0036),(0,.0040)],sides=8,tone=(2.2,1.8,1.7))
        only('black','tube',path=[(-.0108,-.0012,.0262),(-.0062,-.0030,.0296),(0,-.0038,.0306),(.0062,-.0030,.0296),(.0108,-.0012,.0262)],r=[.0012,.0012],sides=8,bend=18,tone=1.)

# --- 7. dining table ----------------------------------------------------------------------------------------------
TABLE=F+.74
with thing('linen runner'):
    g=np.random.default_rng(3);xs=[5.4915]*1;P=[];pa=[(5.4905,-.170),(5.4895,-.115),(5.4890,-.060),(5.4895,-.012),(5.4925,-.0005),(5.5010,.0024)]+[(x,.0024) for x in np.linspace(5.62,8.38,15)]+[(8.4990,.0024),(8.5075,-.0005),(8.5105,-.012),(8.5110,-.060),(8.5105,-.115),(8.5095,-.170)];ys=np.array([.368,.374,.392,.402,.53,.658,.668,.686,.692])
    for i,(x,z) in enumerate(pa):
        hang=max(0,-z-.03)/.14;o=1 if x>7 else -1;P.append([(x+o*hang*.006*(1+math.sin(y*38+i*.3)),y+(y-.53)*.02*hang,TABLE+z) for y in ys])
    P=np.array(P);T=np.ones((len(pa),len(ys),3))*rgb(.52,.345,.300);T[:,[2,3,6,7]]=rgb(.070,.026,.050);sheet('cloth',P,T,True);sheet('cloth',P[:6]+[.0016,0,0],T[:6]*.8);sheet('cloth',P[-6:]-[.0016,0,0],T[-6:]*.8)
def pohutukawa(c,seed=6,n=6):
    # cut stems: leathery leaves in pairs, crimson brushes at the tips
    r=np.random.default_rng(seed);el=lambda t:.10+.90*math.sin(math.pi*min(1,(t+.02)*.98))**.7;V=[];Q=[];T=[];FLOWERS=[]
    for i in range(n):
        a=i*2.39996+.7;q,h=bend(np.array(c)+[.010*math.cos(a),.010*math.sin(a),0],unit([math.cos(a)*(.30+.16*r.random()),math.sin(a)*(.24+.12*r.random()),1.]),.31+.13*r.random(),.55+.5*r.random(),8);tube('log',q,np.linspace(.0036,.0020,9),5,(1.7,1.6,1.5),cap=False);s=np.linspace(0,1,9)
        for j in range(5):
            t=.36+.60*(j+.3*r.random())/5;p=np.array([np.interp(t,s,q[:,k]) for k in range(3)]);e=unit(np.array([np.interp(t,s,h[:,k]) for k in range(3)]));b=a+j*1.5708+r.normal(0,.2);x=unit(np.cross(e,[math.cos(b),math.sin(b),.2]))
            for g in(-1,1):
                k=.75+.45*r.random();l=.052+.020*r.random();tw=r.normal(0,.3);d=unit(x*g*.86+e*.55);sd=unit(np.cross(d,e));n0=np.cross(sd,d);sd=unit(sd*math.cos(tw)+n0*math.sin(tw));as_form('greens',oval=True,long=l*1.05,wide=.0155,tone=[k*1.05,k*.95,k*1.1],rib=[1.55,1.5,1.5],under=[1.7,1.5,2.2],fold=.16,droop=.38,ruffle=.05,seed=(j*7+i*3+g+1)%11/11);FORM[0]['at']=np.stack([sd,d,np.cross(sd,d),p],1)
                leaf('puka',p,d,e,l,.0150,el,(k*1.05,k*.95,k*1.1),.18,.35,0,4,1,1.45,.05,.15,0,tw,(1.6,1.45,2.1))
        if i in(0,1,3,4):
            m=q[-1]+h[-1]*.012;fr=[unit(np.cross(h[-1],[.3,.8,.1]))];fr.append(np.cross(h[-1],fr[0]));FLOWERS.append(np.stack([fr[0],fr[1],h[-1],m-h[-1]*.008],1))
            for j in range(40):
                th=math.radians(8+88*math.sqrt((j+.5)/40));w=j*2.39996;d=h[-1]*math.cos(th)+(fr[0]*math.cos(w)+fr[1]*math.sin(w))*math.sin(th);l=.034+.008*r.random();u=unit(np.cross(d,[.2,.3,.9]))*.0011;v=np.cross(d,u);k=len(V);V+=[m+u,m-u*.5+v*.87,m-u*.5-v*.87,m+d*l];c0=rgb(.40+.12*r.random(),.012,.022);T+=[c0*.55]*3+[c0*1.15];Q+=[(k,k+1,k+3),(k+1,k+2,k+3),(k+2,k,k+3)]
    gone();out('print',np.array(V),Q,np.array(T))
    for i,M in enumerate(FLOWERS):only('print','brush',(0,0,0),rgb(.46+.03*(i%3),.014,.026),n=96,long=.039,tip=rgb(.72,.46,.10).tolist());parts['print'].r[-1]['at']=M;parts['print'].r[-1]['skin']='stem'
with thing('jug with pōhutukawa'):
    c=(6.752,.530,TABLE+.0024);T_=(.96,.93,.88);turned('ceramic',c,[(0,0),(.050,0),(.055,.006),(.074,.050),(.078,.090),(.064,.145),(.047,.180),(.046,.205),(.053,.232),(.049,.234),(.041,.205),(.040,.185),(0,.170)],26,T_)
    tube('ceramic',finer([(c[0]-.046,c[1],c[2]+.212),(c[0]-.082,c[1],c[2]+.222),(c[0]-.110,c[1],c[2]+.180),(c[0]-.104,c[1],c[2]+.120),(c[0]-.072,c[1],c[2]+.092)],3,0),.0068,7,T_,cap=False);pohutukawa((c[0],c[1],c[2]+.172))
with thing('bowl of summer fruit'):fruitbowl((8.02,.530,TABLE+.0024),.150,.075,glaze(.075,.030,.055),glaze(.46,.30,.27),.031,[(1.0,.95,.8),(.52,.16,.55),(1.1,1.12,1.1),(1.0,.80,.6),(.40,.12,.45)],n=5,seed=9)

# --- 8. kitchen ---------------------------------------------------------------------------------------------------
BENCH=2.02
def enamel(r_,g,b):return glaze(r_,g,b)
with thing('kettle and pot'):
    box('black',-7.09,-6.51,3.76,4.20,BENCH,BENCH+.006,.002)
    with put((-6.945,4.02,BENCH+.0062),152):
        t=enamel(.115,.030,.075);turned('ceramic',(0,0,0),[(0,0),(.086,0),(.095,.006),(.100,.034),(.092,.080),(.068,.116),(.047,.129),(.030,.144),(0,.149)],24,t);turned('black',(0,0,.147),[(0,0),(.006,0),(.013,.012),(.012,.022),(0,.026)],10)
        tube('ceramic',finer([(.078,0,.046),(.116,0,.074),(.140,0,.120),(.160,0,.142)],2,0),np.linspace(.021,.010,7),9,t);tube('black',finer([(-.062,0,.112),(-.080,0,.165),(-.048,0,.224),(.0,0,.241),(.048,0,.224),(.078,0,.165),(.060,0,.112)],2,0),.0066,7)
    with put((-6.665,3.93,BENCH+.0062),78):
        t=enamel(.125,.145,.055);turned('ceramic',(0,0,0),[(0,0),(.098,0),(.106,.006),(.110,.106),(.1145,.110),(.114,.117),(.098,.130),(.050,.142),(0,.145)],26,t);turned('brass',(0,0,.143),[(0,0),(.006,0),(.014,.011),(.013,.020),(0,.023)],12)
        for q in(-1,1):tube('ceramic',[(q*.106,-.032,.090),(q*.136,-.023,.092),(q*.142,0,.093),(q*.136,.023,.092),(q*.106,.032,.090)],.0066,6,t)
with thing('boards, spoons and herbs'):
    def back(x,h,lean):return put((x,4.268-h*math.sin(math.radians(lean)),BENCH),0,-lean)
    with back(-7.86,.42,11):
        with put((0,0,.168),0,90):turned('oak',(0,0,0),[(0,0),(.162,0),(.168,.006),(.168,.014),(.162,.020),(0,.020)],30,1.02)
        box('oak',-.024,.024,-.0195,-.0005,.325,.42,.007,1.02)
    with back(-7.53,.36,9):box('walnut',-.118,.118,-.021,0,0,.36,.007,1.55)
    turned('clay',(-7.225,4.09,BENCH),[(0,0),(.050,0),(.055,.006),(.056,.140),(.053,.146),(.049,.140),(.048,.060),(0,.050)],20,(.55,.50,.55))
    for i,(l,b) in enumerate(((.25,.024),(.27,.020),(.235,.026),(.262,.017))):
        w=i*1.7+.4;d=unit([.20*math.cos(w),.14*math.sin(w),1.]);p=np.array([-7.225-.016*math.cos(w),4.09-.012*math.sin(w),BENCH+.052]);tube('oak',[p,p+d*l*.9],[.0055,.0060],6,.8+.12*i,cap=False)
        with put(p+d*(l*.9+b*.9),math.degrees(w)+90,8):turned('oak',(0,0,0),[(0,-b*1.35),(b*.62,-b*.9),(b*.95,0),(b*.70,b*.9),(0,b*1.25)],8,.8+.12*i)
    pot('clay',(-5.86,4.06,BENCH),.056,.095,(1.2,1.4,1.45),.76,.007,18,.012);g=np.random.default_rng(8)
    for i in range(20):
        w=i*2.39996;th=math.radians(12+62*(i/19)**.8);d=az(w,th);q,h=bend((-5.86+.010*math.cos(w),4.06+.010*math.sin(w),BENCH+.083),d,.075+.055*g.random(),.4,2);k=.85+.5*g.random();tube('leaf',q,.0012,3,(.9,1.,.7),cap=False);heart('leaf',q[-1],unit(h[-1]+[0,0,-.35]),facing(h[-1]),.040+.012*g.random(),(k*.95,k*1.1,k*.75),.2)
    for i in range(3):dish((-6.225,4.05,BENCH+.0165*i),.076,.046,glaze(*((.52,.32,.29),(.60,.57,.50),(.055,.10,.15))[i]),glaze(*((.56,.40,.36),(.64,.61,.55),(.16,.22,.27))[i]),20,mat='ceramic')
def loaf(c,L,w,h,turn):
    # a crusty loaf: flat underneath, rounded over, three cuts across the top
    U=np.linspace(0,1,13);A=np.linspace(0,math.pi,9);P=np.zeros((13,9,3));T=np.zeros((13,9,3))
    for i,u in enumerate(U):
        k=max(.02,1-abs(2*u-1)**3.2)**.5;cut=.5+.5*math.cos((u*4-.2)*2*math.pi)
        for j,t in enumerate(A):top=math.sin(t);P[i,j]=((u-.5)*L,-math.cos(t)*w/2*k*(1+.10*top),h*k*top**.62*(1+.05*cut*top));T[i,j]=np.array([.50,.27,.105])/.5*(.62+.42*(1-top)+.65*cut*top**4)*np.array([1,1+.25*cut*top**4,1+.6*cut*top**4])
    with put(c,turn):sheet('print',P,T,True)
with thing('bread board and lemons'):
    with put((-5.765,-.42,BENCH),10):
        box('oak',-.205,.205,-.125,.125,0,.022,.007,.95);loaf((-.045,.016,.0215),.255,.125,.088,8);box('print',.105,.128,-.090,.090,.0225,.0240,.0005,rgb(.45,.45,.46),turn=0);box('black',.108,.126,-.205,-.088,.0221,.0345,.004,1.)
    fruitbowl((-8.06,-.42,BENCH),.140,.070,glaze(.58,.55,.48),glaze(.055,.10,.15),.0305,[(1.10,1.42,.95),(1.02,1.30,.8)],n=5,long=1.22,seed=6)
with thing('tea towel on its rail'):
    x0,x1,y,z=-5.80,-5.38,-.962,1.862;tube('brass',[(x0,y,z),(x1,y,z)],.0065,10)
    for x in(x0+.022,x1-.022):tube('brass',[(x,y,z),(x,-.899,z)],.0050,8)
    g=np.random.default_rng(5);xs=np.linspace(-5.735,-5.445,9);path=[(y+.0105,-.255),(y+.0110,-.17),(y+.0105,-.08),(y+.0100,-.02),(y+.0078,.0062),(y,.0098),(y-.0078,.0062),(y-.0100,-.02),(y-.0115,-.09),(y-.0135,-.18),(y-.0150,-.27),(y-.0155,-.345)];P=[]
    for i,(yy,dz) in enumerate(path):hang=max(0,-dz-.03);sg=1 if i<5 else -1;P.append([(x+(x+5.59)*(-.10*hang),yy+sg*(.030*hang*(1+math.sin(x*46+i*.12+(1 if sg>0 else 0)))),z+dz+(.004*math.sin(x*30) if i in(0,len(path)-1) else 0)) for x in xs])
    P=np.array(P);N=grid_normals(P);T=np.ones((len(path),9,3))*rgb(.62,.57,.49);T[[8,10]]=rgb(.42,.155,.165);T[[9]]=rgb(.60,.55,.47);T[2]=rgb(.42,.155,.165);sg=1 if N[8,4,1]<0 else -1;sheet('cloth',P+N*.0008*sg,T,sg<0);sheet('cloth',P-N*.0008*sg,T*.85,sg>0)

# --- 9. upstairs --------------------------------------------------------------------------------------------------
BED=[block((6.0,1.55,G+.50),(2.16,1.9,.12),.055,.03,pad=.012),block((6.0,1.75,G+.34),(2.0,2.2,.26),.07,.02,pad=.004),block((6.0,.85,G+.565),(2.2,.62,.035),.015,.008,pad=.010),floor(G)]
with thing('throw across the bed'):
    rows,cols=34,26;W,Lg=1.0,1.42;du,dv=W/(cols-1),Lg/(rows-1);x=np.array([-1.,0,0]);t=unit(np.array([-1.,-.22,0]))
    P,L=gathered([((6.72,1.60,G+.66),t,.36),((6.60,1.22,G+.67),t,.35),((6.50,.88,G+.67),t,.34),((6.44,.62,G+.66),x,.33),((6.43,.50,G+.52),x,.33),((6.43,.47,G+.22),x,.34)],rows,cols,du,3.2,7,.012);P=settle(P,du,dv,BED,steps=520,mu=1.0,gap=.008,key='bed1')
    j,i=np.meshgrid(np.arange(rows),np.arange(cols),indexing='ij');C=np.ones((rows,cols,3))*rgb(.42,.215,.215);C[(i%8)<3]*=np.array([.30,.24,.36]);C[(j%8)<3]*=np.array([.34,.28,.42]);C[(i%8)==5]=C[(i%8)==5]*.4+rgb(.60,.52,.45)*.6
    N=grid_normals(P);sheet('cloth',P+N*.003,C);e=np.zeros((rows,cols),bool);e[[0,-1]]=1;e[:,[0,-1]]=1;U=P-N*.003;U[e]=(P+N*.001)[e]
    for c in((slice(None),slice(0,3)),(slice(None),slice(cols-3,cols)),(slice(0,3),slice(2,cols-2)),(slice(rows-3,rows),slice(2,cols-2))):sheet('cloth',U[c],C[c]*.8,True)
    g=np.random.default_rng(3)
    for e_,sg in((0,-1),(rows-1,1)):
        k=np.arange(1,cols-1,2)
        for q,c in zip(threads(P[e_,k],unit(unit(P[e_,k]-P[e_-sg*2,k])+g.normal(0,.25,(len(k),3))),.075,BED,4),C[e_,k]):tube('cloth',q,[.0044,.0034,.0036,.0014],3,c,cap=False)
with thing('book and a small plant upstairs'):
    lying((4.665,2.525,G+.5),((.135,.205,.026,rgb(.050,.095,.145)),),14,5);pot('bisque',(7.605,2.545,G+.5),.052,.085,(1.15,1.0,.92),.74,.007,18,.012);g=np.random.default_rng(15)
    for i in range(13):
        w=i*2.39996;th=math.radians(10+66*(i/12)**.8);q,h=bend((7.605+.008*math.cos(w),2.545+.008*math.sin(w),G+.573),az(w,th),.075+.05*g.random(),.35,2);k=.8+.5*g.random();tube('leaf',q,.0013,3,(.9,.8,.6),cap=False);leaf('puka',q[-1],unit(h[-1]+[0,0,-.1]),facing(h[-1]),.075+.02*g.random(),.021,puka_,(k*1.2,k*1.1,k),.2,.6,.05,4,1,1.6,.06,.2,i)

# --- 10. on the deck ----------------------------------------------------------------------------------------------
with thing('blanket over the lounger'):
    D=DECK;pa=finer([(.03,.493),(.15,.492),(.262,.497),(.322,.545),(.350,.5815),(.369,.5885),(.391,.5800),(.4035,.548),(.4065,.440),(.4060,.285)],2,0);tn=unit(np.gradient(pa,axis=0));nr=np.stack([-tn[:,1],tn[:,0]],1);ys=np.linspace(-.235,.125,8)
    with put((-7.5,-4.75,D),-74):
        for k in range(3):
            sh=(0,.006,-.004)[k];a=pa+nr*(k*.0112);b=a+nr*.0104;grid=lambda q:np.array([[(x,y+sh,z-math.tan(math.radians(6))*y*max(0,min(1,(.34-x)/.09))+.0018*math.sin(y*31+i*.5)*(k==2)) for y in ys] for i,(x,z) in enumerate(q)]);A,B=grid(a),grid(b);c=np.ones((len(pa),8,3))*rgb(.150,.052,.095);c[:,[1,6]]=rgb(.58,.50,.43);c[[-3]]=rgb(.58,.50,.43)
            if k==2:sheet('cloth',B,c,True)
            for i,f in((0,False),(7,True)):sheet('cloth',np.stack([A[:,i],B[:,i]],1),c[:,[i,i]]*(1,.82,1.08)[k],f)
            sheet('cloth',np.stack([A[-1],B[-1]],0),c[-1][None].repeat(2,0)*.9,False);sheet('cloth',np.stack([A[0],B[0]],0),c[0][None].repeat(2,0)*.9,True)
def jandal(c,turn,sole,strap,left=1):
    O=np.array([(0,0),(.026,.004),(.038,.030),(.039,.080),(.043,.140),(.050,.190),(.046,.232),(.026,.262),(0,.270),(-.022,.264),(-.040,.240),(-.046,.200),(-.040,.150),(-.033,.100),(-.034,.045),(-.024,.008)])*[left,1.]
    if left<0:O=O[::-1]
    m=np.array([0,.135]);n=len(O);up=lambda y:.010*max(0,(y-.19)/.08)**2;V=[];T=[];Q=[]
    for z,k,t in((0,.965,.55),(.004,1.,.6),(.013,1.,.62),(.0165,.955,1.),(.0165,.955,1.)):V+=[(*(m+(p-m)*[1-(1-k)*2.2,k]),z+up(p[1])) for p in O];T+=[np.asarray(sole)*t]*n
    for j in(0,1,2):
        for i in range(n):k=(i+1)%n;Q.append((j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i))
    Q.append(tuple(4*n+i for i in range(n)))
    with put(c,turn):
        out('print',np.array(V),Q,np.array(T))
        for x,y in((.041,.112),(-.036,.108)):tube('leather',finer([(-.003*left,.212,.0185),(x*.30*left,.186,.043),(x*.82*left,.146,.046),(x*left,y,.0125)],2,0),[.0032,.0048,.0060,.0064,.0062,.0058,.0046],6,strap)
with thing('jandals by the steps'):jandal((-5.93,-6.34,DECK+.0013),9,rgb(.30,.25,.20),(.50,.42,.95),1);jandal((-6.075,-6.30,DECK+.0013),-13,rgb(.30,.25,.20),(.50,.42,.95),-1)
with thing('flax by the door'):pot('bisque',(2.935,-4.17,DECK+.0012),.205,.345,(.30,.25,.30),.74,.022,32,.045);flax((2.935,-4.17,DECK+.300))
if __name__=='__main__':
    t=0
    for k in THINGS:n=triangles(k);t+=n;print(f'{n:7d}  {k}')
    print(f'{t:7d}  all of it')
