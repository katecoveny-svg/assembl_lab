# The boat's saloon, modelled in code at real sizes: x forward, y to port, z up from the waterline, metres. Import, then read PIECES.
# Every piece says how it will hold its light: in a picture (chart) or at its corners (corner).
import sys,os,math,numpy as np
sys.path[:0]=['/home/claude/boat','/home/claude/house']
import kit
from kit import parts,out,rot,box,soft,tube,lathe,boards,curtain,curve
import stuffed
R=np.random.default_rng(2412)
F0=1.20                                   # the floor: two steps down from the cockpit, which is what gives her headroom
DOOR=-4.36;FORE=2.30;FACE=2.20                      # the doors, and the face under the dash
CEIL=3.325;SILL=1.765
side_at=lambda z:2.0075-.25*max(0,(z-1.73)/1.67)   # half the width at the glass
AFTX=lambda z:-4.447+1.66*(z-1.73)/1.67;MIDX=lambda t,z:(1-t)*AFTX(z)+t*(4.491-3.12*(z-1.73)/1.67)
FIN={ # colour (linear), roughness, metal. Mid greys take their colour from the tone at each corner.
's_oak':((.47,.335,.205),.42,0),'s_smoke':((.155,.094,.058),.40,0),'s_panel':((.64,.59,.52),.62,0),'s_sofa':((.70,.655,.585),.95,0),'s_cloth':((.50,.50,.50),.95,0),'s_rug':((.56,.52,.455),.95,0),
's_stone':((.60,.525,.43),.30,0),'s_black':((.014,.013,.013),.58,0),'s_bronze':((.16,.105,.060),.32,1),'s_steel':((.60,.59,.57),.18,1),'s_leather':((.235,.125,.085),.48,0),'s_screen':((.006,.006,.008),.07,0),
's_print':((.50,.50,.50),.65,0),'s_ceramic':((.66,.63,.58),.32,0),'s_leaf':((.110,.165,.065),.42,0),'s_curtain':((.70,.66,.59),.92,0),'s_suede':((.030,.026,.028),.95,0),'s_glassware':((.6,.6,.6),.03,0),'s_teak':((.355,.190,.082),.24,0),'s_holly':((.66,.53,.35),.24,0),'s_inset':((.355,.190,.082),.24,0),'s_hide':((.65,.595,.51),.46,0),'s_face':((.72,.70,.64),.30,0),'s_wick':((.30,.02,.03),.8,0),'s_brass':((.62,.42,.18),.24,1)}
GLOW={'s_led':((1,.66,.36),26),'s_down':((1,.74,.50),46),'s_lamp':((1,.72,.45),7)}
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
            del p.v[n:],p.f[n:],p.c[n:];p.count=sum(len(v) for v in p.v)
    return T
class piece:
    # hold: 'chart' (a light picture, d pixels to the metre) or 'corner'. only: which way the charted faces look. turn: how the piece is turned.
    def __init__(s,name,hold='corner',d=150,only=None,turn=0,at=(0,0,0),lean=0,roll=0,sheet=None,div=.09,whole=False):s.__dict__.update(whole=whole or only is not None,div=div,name=name,hold=hold,d=d,only=only,turn=turn,at=np.array(at,float),lean=lean,roll=roll,sheet=sheet,high=None)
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
def bar(mat,p,q,w,d,face,tone=1.0,r=.004):
    # a straight bar from p to q, w wide, d deep; face is the way its front looks
    p,q=np.array(p,float),np.array(q,float);t=q-p;L=np.linalg.norm(t);t/=L;n=np.array(face,float);n-=t*(n@t);n/=np.linalg.norm(n);b=np.cross(t,n)
    v,f=kit.rbox((0,0,0),(L,w,d),r,0);raw(mat,v[:,:1]*t+v[:,1:2]*b+v[:,2:]*n+(p+q)/2,f if np.dot(np.cross(t,b),n)>0 else [x[::-1] for x in f],tone)
def plate(mat,P,n,th,tone=1.0):
    # a flat plate, th thick behind its face; n is the way the face looks. Its first point must be able to see all the others
    P=np.array(P,float);n=np.array(n,float)/np.linalg.norm(n);k=len(P);a=np.cross(P,np.roll(P,-1,0)).sum(0);P=P if a@n>0 else np.concatenate([P[:1],P[1:][::-1]]);V=np.concatenate([P,P-n*th]);raw(mat,V,[tuple(range(k)),(k,)+tuple(range(2*k-1,k,-1))]+[(i,k+i,k+(i+1)%k,(i+1)%k) for i in range(k)],tone)
def oval(a,b,n=56,p=2.5):
    t=np.linspace(0,2*math.pi,n,endpoint=False);c,s=np.cos(t),np.sin(t);return np.stack([a*np.sign(c)*np.abs(c)**(2/p),b*np.sign(s)*np.abs(s)**(2/p)],1)
def stack(mat,rings,tone=1.0,shut=True):
    # rings of points one above the other, closed top and bottom
    rings=[np.asarray(r,float) for r in rings];k=len(rings[0]);V=np.concatenate(rings);F=[(j*k+i,j*k+(i+1)%k,(j+1)*k+(i+1)%k,(j+1)*k+i) for j in range(len(rings)-1) for i in range(k)]
    if shut:
        for j,sg in((0,-1),(len(rings)-1,1)):
            c=rings[j].mean(0);V=np.concatenate([V,[c]]);m=len(V)-1;F+=[(m,j*k+i,j*k+(i+1)%k)[::1 if sg>0 else -1] for i in range(k)]
    raw(mat,V,F,tone)
ring=lambda O,z,dx=0,dy=0:np.concatenate([O+np.array([dx,dy]),np.full((len(O),1),z)],1)

# --- shell --------------------------------------------------------------------------------------------------------
HATCH=(.62,1.24,.50,1.16)
with piece('floor','chart',150,only=('z',1)):
    # each board runs the length of the room in a few lengths; the holly between them is let in, not a gap
    w_=.112;h_=.0085;y=-1.94;k_=0
    while y<1.94:
        a,b=y,min(1.94,y+w_-h_);x=DOOR+.02
        while x<FORE:
            e=min(FORE,x+R.uniform(1.7,2.9));t_=1+.17*(R.random()*2-1);box('s_teak',x+.0006,e-.0006,a,b,F0-.02,F0,.0006,(t_*1.02,t_,t_*.97));x=e
        if b<1.94:box('s_holly',DOOR+.02,FORE,b,b+h_,F0-.02,F0,.0003,float(1+.06*R.normal()))
        y+=w_
with piece('hatch','corner',div=.12):
    # a lift-out hatch: its edge, and the ring you lift it by, both flush
    a,b,c,d=HATCH;q=.004
    for x0,x1,y0,y1 in((a,b,c,c+q),(a,b,d-q,d),(a,a+q,c,d),(b-q,b,c,d)):box('s_black',x0,x1,y0,y1,F0-.004,F0+.0006,.0003)
    x,y=a+.075,(c+d)/2;lathe('s_steel',(x,y,F0),[(0,.0008),(.0295,.0008),(.031,.0014),(.033,.0010),(.034,0)],32);tube('s_black',[(x+.0215*math.cos(t),y+.0215*math.sin(t),F0+.0012) for t in np.linspace(0,2*math.pi,33)],.0013,6)
with piece('beneath','chart',12,only=('z',1)):box('s_black',DOOR,2.215,-1.96,1.96,F0-.06,F0-.021,.002)
# the step in from the cockpit, a line of light under its nose
with piece('step','chart',150):
    boards('s_oak',DOOR-.10,DOOR+.32,-.62,1.34,1.352,1.378,w=.105,gap=.003,length=1.2,along='y',r=.004,spread=.18)
with piece('riser',div=.2):box('s_smoke',DOOR+.02,DOOR+.285,-.60,1.32,F0,1.345,.004)
with piece('riserled'):box('s_led',DOOR+.286,DOOR+.296,-.56,1.28,1.330,1.340,.001)
for s in(-1,1):
    n='port' if s>0 else 'star'
    # leather below the glass, in panels, and an oak rail to lean on
    with piece('lining-'+n,'chart',80,only=('y',-s)):
        x=DOOR+.02
        while x<FORE-.05:
            e=min(FORE,x+1.04);box('s_panel',x+.002,e-.002,*sorted((s*1.930,s*1.985)),F0+.002,1.712,.012,1.0,1);x=e
    with piece('rail-'+n,'chart',130):
        for a,b in((DOOR+.01,-1.62),(-1.615,.62),(.625,3.1)):box('s_oak',a,b,*sorted((s*1.792,s*1.972)),SILL-.036,SILL,.011,float(1+.10*R.normal()),1)
    # posts between the panes, and the frame along the top of them
    with piece('posts-'+n,div=.30):
        for t in(.46,.82):
            z0,z1=SILL-.01,CEIL-.02;bar('s_black',(MIDX(t,z0),s*(side_at(z0)-.036),z0),(MIDX(t,z1),s*(side_at(z1)-.036),z1),.062,.030,(0,-s,.15),1.0,.006)
        bar('s_black',(AFTX(SILL),s*(side_at(SILL)-.036),SILL),(AFTX(CEIL),s*(side_at(CEIL)-.036),CEIL),.055,.030,(0,-s,.15),1.0,.006)
        bar('s_black',(-3.0,s*(side_at(3.30)-.030),3.300),(1.7,s*(side_at(3.30)-.030),3.300),.050,.040,(0,-s,.15),1.0,.006)
    # behind the raked end of the glass the lining runs up to the roof
    with piece('quarter-'+n,'chart',90,only=('y',-s)):
        P=[(DOOR+.0,SILL),(AFTX(CEIL)+.02,CEIL),(DOOR+.0,CEIL)];plate('s_panel',[(x,s*(side_at(z)-.045),z) for x,z in P],(0,-s,-.12),.02)
# the roof lining: leather panels with a seam between them, and down the middle a shallow tray of oak battens lit from its edge
LX=np.array([DOOR+.0,-3.42,-2.48,-1.54,-.60,.34,1.28])
def under(x,y):
    a=min(1,abs(y)/1.9);u=np.clip((x+7.12-.938*a**3)/(9.79-2.08*a**3),0,1);return 3.45+.17*math.sin(math.pi*u)-.17*a*a-.127
for s in(-1,1):
    n='port' if s>0 else 'star'
    with piece('roof-'+n,'chart',85,only=('z',-1)):
        for a,b in zip(LX,LX[1:]):
            V,F=[],[];nx,ny=8,9
            for i in range(nx+1):
                for j in range(ny+1):
                    u,v=i/nx,j/ny;q=.700+(1.745-.700)*v;e=min(u,1-u)*(b-a);g=min(v,1-v)*1.045;edge=.010*(math.exp(-e/.012)+math.exp(-g/.012));V.append((a+.0015+(b-a-.003)*u,s*q,CEIL-.032*((q-.70)/1.045)**2+edge))
            I=lambda i,j:i*(ny+1)+j
            for i in range(nx):
                for j in range(ny):q=(I(i,j),I(i+1,j),I(i+1,j+1),I(i,j+1));F.append(q if s<0 else q[::-1])
            # fine rows by the seams
            raw('s_panel',np.array(V),[f[::-1] for f in F] if False else F,1.0)
    with piece('tray-'+n,div=.22):
        box('s_oak',DOOR+.10,1.36,*sorted((s*.612,s*.700)),CEIL-.008,CEIL+.020,.004,1.0,1)
        box('s_smoke',DOOR+.10,1.36,*sorted((s*.690,s*.700)),CEIL+.018,CEIL+.085,.002)
    with piece('cove-'+n):box('s_led',DOOR+.16,1.30,*sorted((s*.655,s*.667)),CEIL+.026,CEIL+.034,.001)
with piece('battens','corner',div=.17,whole=True):
    y=-.600
    while y<.60:
        x=DOOR+.10
        while x<1.34:
            e=min(1.34,x+R.uniform(1.5,2.9));k=1+.20*(R.random()-.5);box('s_oak',x+.001,e-.001,y,y+.046,CEIL+.046,CEIL+.074,.003,(k*1.02,k,k*.97));x=e
        y+=.0612
with piece('above','chart',12,only=('z',-1)):box('s_black',DOOR,1.5,-.70,.70,CEIL+.088,CEIL+.098,.002)
with piece('traye',div=.3):
    for x in(DOOR+.055,1.385):box('s_oak',x-.05,x+.05,-.700,.700,CEIL-.008,CEIL+.020,.004)
with piece('header','chart',60,only=('z',-1)):
    n,m=10,18;V=[];F=[]
    for i in range(n+1):
        for j in range(m+1):
            y=(j/m*2-1)*1.735;x=1.284+(2.545-1.18*(1-math.sqrt(1-(y/1.7575)**2))-1.284)*i/n;V.append((x,y,min(CEIL-.004-.032*max(0,(abs(y)-.70)/1.045)**2 if i==0 else 9,under(x,y)-.018)))
    for i in range(n):
        for j in range(m):F.append((i*(m+1)+j,i*(m+1)+j+1,(i+1)*(m+1)+j+1,(i+1)*(m+1)+j))
    raw('s_suede',np.array(V),F)
DOWNS=[(x,s*1.16,CEIL-.0065) for x in(-3.88,-2.01,-.13) for s in(-1,1)]
for i,(x,y,z) in enumerate(DOWNS):
    with piece(f'down{i}'):
        lathe('s_bronze',(x,y,z-.006),[(.0265,0),(.0335,0),(.0345,.0025),(.0345,.012),(.0265,.012)],28);lathe('s_down',(x,y,z+.001),[(0,0),(.0245,0),(.0245,.004),(0,.004)],24)
# the after end: two tall glass doors, one slid behind the other
with piece('doorframe',div=.4):
    for y in(-1.86,-.60,1.36):box('s_black',DOOR-.055,DOOR-.005,y-.024,y+.024,F0+.1,CEIL,.004)
    box('s_black',DOOR-.06,DOOR,-1.88,1.38,CEIL-.075,CEIL+.01,.004);box('s_black',DOOR-.062,DOOR-.03,-1.90,1.90,CEIL-.02,3.475,.002)
    for y in(-1.80,-.66):box('s_black',DOOR-.11,DOOR-.065,y-.021,y+.021,F0+.2,CEIL-.07,.004)
    tube('s_steel',[(DOOR-.080,-.662,2.10),(DOOR-.012,-.662,2.10),(DOOR-.012,-.662,2.46),(DOOR-.080,-.662,2.46)],.0085,12)
# over the cockpit the underside of her roof is lined like the room, with four small lamps in it
aft=lambda y:-7.12+.938*min(1,abs(y)/1.9)**3
def rows(L,k):return np.array([0,.004,.014]+list(np.linspace(.05,L-.05,k))+[L-.014,L-.004,L])
with piece('awning','corner',div=.17,whole=True):
    Y_=1.80;AW=(-1,-.36,.36,1)
    for a,b in zip(AW,AW[1:]):
        for c,d in((0,.5),(.5,1)):
            ys=a*Y_+.0015+rows((b-a)*Y_-.003,7);V=[];LX_=2.6*(d-c);us=rows(LX_,9)/LX_
            for i,u in enumerate(us):
                for j,y in enumerate(ys):
                    x0,x1=aft(y)+.10,DOOR-.066;w=(x1-x0)*(d-c)-.003;x=x0+(x1-x0)*c+.0015+w*u;e=min(u,1-u)*w;g=min(j and ys[j]-ys[0],ys[-1]-ys[j]);V.append((x,y,under(x,y)-.016+.011*(math.exp(-e/.005)+math.exp(-g/.005))*.6))
            n,m=len(us)-1,len(ys);raw('s_panel',np.array(V),[(i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j) for i in range(n) for j in range(m-1)],1.0)
OUTDOWNS=[(x,s*1.12,under(x,s*1.12)-.0165) for x in(-6.10,-5.05) for s in(-1,1)]
for i,(x,y,z) in enumerate(OUTDOWNS):
    with piece(f'awlamp{i}'):
        lathe('s_bronze',(x,y,z-.006),[(.0265,0),(.0335,0),(.0345,.0025),(.0345,.012),(.0265,.012)],28);lathe('s_down',(x,y,z+.001),[(0,0),(.0245,0),(.0245,.004),(0,.004)],24)
with piece('endwall','chart',80,only=('x',1)):box('s_panel',DOOR-.05,DOOR-.004,1.385,1.96,F0,CEIL,.006)

# --- the settee: built in, on lockers, with a fluted seat and back that turn the corner in one piece ---------------------------------
sys.path[:0]=['/home/claude/soft']
X0,X1=-3.74,-.34;Y0,Y1=-1.905,.36;DEEP=.90;R0=.16;KX,KY=X1-DEEP-R0,Y0+DEEP+R0;PITCH=.092
ZB=F0+.292;ZT=F0+.426
def station(leg,t):
    # a point on the front edge of the seat, and the way from there to the back of it
    if leg==0:return np.array([X0+(KX-X0)*t,Y0+DEEP]),np.array([0,-1.])
    if leg==1:a=math.radians(-90+90*t);o=np.array([math.cos(a),math.sin(a)]);return np.array([KX,KY])+R0*o,o
    return np.array([X1-DEEP,KY+(Y1-KY)*t]),np.array([1.,0])
RUNS=((0,int(round((KX-X0)/PITCH))),(1,10),(2,int(round((Y1-KY)/PITCH))))
def swept(prof,puff=0.,k=6,runs=RUNS,ends=(0,0),soft_=.35):
    """carries a section along the front edge. prof: (how far back, how high). puff: how proud each flute stands of its seams."""
    P=np.array(prof,float);T=np.gradient(P,axis=0);T/=np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-9);N=np.stack([-T[:,1],T[:,0]],1);fade=np.minimum(np.arange(len(P)),np.arange(len(P))[::-1]);fade=np.clip(fade/2.,0,1);S=[];H=[]
    for leg,n in runs:
        for i in range(n):
            for j in range(k):S.append(station(leg,(i+j/k)/n));H.append(1-abs(2*j/k-1)**2.6)
    S.append(station(runs[-1][0],1.));H.append(0.);V=[]
    for (f,o),h in zip(S,H):
        q=P+N*(puff*h*fade)[:,None];V.append(np.stack([f[0]+o[0]*q[:,0],f[1]+o[1]*q[:,0],q[:,1]],1))
    V=np.array(V);n,m=V.shape[:2];return V.reshape(-1,3),[(i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j) for i in range(n-1) for j in range(m-1)],(n,m)
def facing(V,F,way):
    # turned so that it looks the way it should
    q=np.array(F);a=np.cross(V[q[:,2]]-V[q[:,0]],V[q[:,3]]-V[q[:,1]]).sum(0);return F if a@np.array(way)>0 else [f[::-1] for f in F]
def even(P,n):
    c=curve([tuple(p)+(0,) if len(p)==2 else tuple(p) for p in P],8)[:,:2];L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]);t=np.linspace(0,L[-1],n);return np.stack([np.interp(t,L,c[:,i]) for i in(0,1)],1)
SEATP=even([(.030,ZB+.002),(.000,ZB+.006),(-.014,ZB+.030),(-.016,ZT-.060),(-.010,ZT-.026),(.012,ZT-.006),(.050,ZT),(.16,ZT+.003),(.32,ZT-.001),(.50,ZT-.009),(.66,ZT-.015),(.80,ZT-.018)],27)
BACKP=even([(.735,ZT-.040),(.702,ZT-.012),(.690,ZT+.030),(.692,ZT+.09),(.704,ZT+.17),(.722,ZT+.25),(.738,ZT+.318),(.752,ZT+.352),(.778,ZT+.372),(.808,ZT+.370),(.832,ZT+.350),(.842,ZT+.322)],21)
for n,pf,w,q_ in(('seat',SEATP,(0,0,1),.0110),('squab',BACKP,(0,1,.3),.0150)):
    with piece('settee-'+n,'corner',div=.2,whole=True):V,Q,_=swept(pf,q_);raw('s_sofa',V,facing(V,Q,w),1.0)
# a cord along the top of the back and under the lip of the seat
def cord(d,z,r=.0042,mat='s_sofa',tone=.80,sides=6,k=2):
    P=[]
    for leg,n in RUNS:
        for i in range(n*k if leg==1 else 8):
            f,o=station(leg,i/(n*k if leg==1 else 8));P.append((f[0]+o[0]*d,f[1]+o[1]*d,z))
    f,o=station(2,1.);P.append((f[0]+o[0]*d,f[1]+o[1]*d,z));tube(mat,np.array(P),r,sides,np.ones(3)*tone if mat=='s_sofa' else tone,False)
with piece('settee-cord','corner',div=.10,whole=True):cord(.020,ZB+.004);cord(.846,ZT+.330)
# the timber rail that caps the back, the same all the way round
RAIL=[(.848,ZT+.318),(.848,ZT+.352),(.856,ZT+.364),(.872,ZT+.369),(.905,ZT+.369),(.921,ZT+.364),(.929,ZT+.352),(.929,ZT+.318),(.848,ZT+.318)]
COARSE=((0,6),(1,8),(2,4))
with piece('settee-cap','corner',div=.20,whole=True):V,Q,_=swept(RAIL,0.,2,COARSE);raw('s_teak',V,facing(V,Q,(0,0,1)) if False else Q,1.0)
# behind the turn, a shelf fills the corner of the cabin
with piece('corner-shelf','corner',div=.08):
    P=[(X1,Y0,ZT+.330)]+[(KX+(R0+.90)*math.cos(a),KY+(R0+.90)*math.sin(a),ZT+.330) for a in np.linspace(-math.pi/2,0,14)];plate('s_smoke',P,(0,0,1),.02)
# and a panel closes the back of it, towards the helm
with piece('settee-rear','corner',div=.12):
    for a,b in((Y0,Y0+(Y1-Y0)/2-.0015),(Y0+(Y1-Y0)/2+.0015,Y1)):box('s_smoke',X1+.004,X1+.024,a,b,F0+.002,ZT+.340,.003,float(1+.08*R.normal()))
# lockers under the seat: a door every half metre, each with a flush catch; round the turn one bent panel
def door(p,q,face,z0,z1,mat='s_smoke',tone=1.0,vent=False):
    p,q=np.array(p,float),np.array(q,float);d=q-p;L=np.linalg.norm(d);d/=L;c=(p+q)/2;face=np.array(face,float);v,f=kit.rbox((0,0,0),(L-.0035,z1-z0,.022),.0045,1);V=np.stack([c[0]+d[0]*v[:,0]+face[0]*(v[:,2]-.011),c[1]+d[1]*v[:,0]+face[1]*(v[:,2]-.011),(z0+z1)/2+v[:,1]],1);raw(mat,V,f if np.cross(np.array([d[0],d[1],0]),[0,0,1])@np.array([face[0],face[1],0])>0 else [x[::-1] for x in f],tone)
def catch(c,face,r=.0125):
    # a push catch: a steel ring let into the door, and the button in it
    c=np.array(c,float);n=np.array([face[0],face[1],0.]);u=np.cross([0,0,1.],n);t=np.linspace(0,2*math.pi,25);tube('s_steel',[c+n*.0008+u*r*math.cos(q)+np.array([0,0,r*math.sin(q)]) for q in t],.0021,6);raw('s_steel',np.array([c+n*.0012]+[c+n*.0006+u*r*.82*math.cos(q)+np.array([0,0,r*.82*math.sin(q)]) for q in t[:-1]]),[(0,1+i,1+(i+1)%24) if np.cross(u,[0,0,1])@n>0 else (0,1+(i+1)%24,1+i) for i in range(24)],.55)
LZ0,LZ1=F0+.072,ZB-.012
with piece('lockers-a','corner',div=.12):
    n=5;w=(KX-X0-.03)/n
    for i in range(n):a=X0+.03+w*i;door((a,Y0+DEEP),(a+w,Y0+DEEP),(0,1),LZ0,LZ1,tone=float(1+.09*R.normal()));catch((a+w/2,Y0+DEEP,LZ1-.042),(0,1))
with piece('lockers-b','corner',div=.12):
    n=2;w=(Y1-.03-KY)/n
    for i in range(n):a=KY+w*i;door((X1-DEEP,a),(X1-DEEP,a+w),(-1,0),LZ0,LZ1,tone=float(1+.09*R.normal()));catch((X1-DEEP,a+w/2,LZ1-.042),(-1,0))
with piece('locker-turn','corner',div=.12,whole=True):
    V,Q,_=swept([(0,LZ0+.002),(0,LZ1-.002)],0.,1,((1,14),));raw('s_smoke',V,facing(V,Q,(-1,1,0)),.98)
with piece('locker-nose','corner',div=.2,whole=True):cord(.004,ZB-.004,.0105,'s_teak',1.0,10)
with piece('settee-toe','corner',div=.3):
    for z0,z1,d in((F0,F0+.074,.055),):V,Q,_=swept([(d,z0),(d,z1),(.0,z1)],0.,1,((0,2),(1,8),(2,2)));raw('s_black',V,facing(V,Q,(-1,1,0)),1.0)
with piece('settee-glow'):
    box('s_led',X0+.10,KX,Y0+DEEP-.048,Y0+DEEP-.040,F0+.0635,F0+.0705,.001);box('s_led',X1-DEEP+.040,X1-DEEP+.048,KY,Y1-.08,F0+.0635,F0+.0705,.001)
# a timber end at each side, swept down from the back to the seat
ENDP=np.array([(-.030,F0+.004),(-.030,F0+.35)]+[tuple(q[:2]) for q in curve([(-.030,F0+.35,0),(-.018,F0+.425,0),(.05,F0+.470,0),(.22,F0+.492,0),(.42,F0+.530,0),(.58,F0+.640,0),(.68,F0+.770,0),(.76,F0+.828,0),(.86,F0+.838,0),(.93,F0+.838,0)],4)[1:]]+[(.93,F0+.004)])
with piece('settee-ends','corner',div=.10):
    for leg,t,n in((0,0.,(-1,0,0)),(2,1.,(0,1,0))):
        f,o=station(leg,t);n=np.array(n,float);b=.030;V=np.array([(f[0]+o[0]*d,f[1]+o[1]*d,z) for d,z in ENDP]);plate('s_smoke',V+n*b,n,b)
        e=np.array([(f[0]+o[0]*d,f[1]+o[1]*d,z) for d,z in ENDP[1:-1]])+n*b/2;tube('s_teak',e,.0175,10,1.0)


# --- borrowed from the house: the way small things are made ---------------------------------------------------------
import ast
_src=open('/home/claude/house/everyday.py').read();_ev={}
exec('from kit import *\nimport math,random,hashlib,tempfile,os\nimport numpy as np\nrnd=random.Random(5);rng=np.random.default_rng(5)',_ev)
for n_ in ast.parse(_src).body:
    if isinstance(n_,(ast.FunctionDef,ast.ClassDef)):exec(compile(ast.Module([n_],[]),'everyday','exec'),_ev)
    elif isinstance(n_,ast.Assign):
        try:v_=ast.literal_eval(n_.value)
        except Exception:continue
        for t_ in n_.targets:
            if isinstance(t_,ast.Name):_ev.setdefault(t_.id,v_)
_ev['PAPER']=_ev['rgb'](.66,.60,.51)
class E:pass
for k_,v_ in _ev.items():
    if not k_.startswith('__'):setattr(E,k_,staticmethod(v_) if callable(v_) and not isinstance(v_,type) else v_)
rgb,glaze,finer,put,turned=E.rgb,E.glaze,E.finer,E.put,E.turned
WAS={'ceramic':(.68,.66,.62),'clay':(.40,.17,.09),'fruit':(.62,.36,.06),'print':(.5,.5,.5),'puka':(.115,.175,.060),'leaf':(.130,.190,.070),'log':(.10,.065,.045),'brass':(.62,.42,.18),'cloth':(.5,.5,.5),'leather':(.22,.095,.045),'bisque':(.50,.48,.45),'black':(.012,.012,.013),'oak':(.42,.28,.165),'walnut':(.150,.080,.045),'shade':(1,.7,.42),'glassware':(.6,.6,.6)}
NOW={'ceramic':'s_ceramic','clay':'s_ceramic','fruit':'s_print','print':'s_print','puka':'s_leaf','leaf':'s_leaf','log':'s_smoke','brass':'s_bronze','cloth':'s_cloth','leather':'s_leather','bisque':'s_ceramic','black':'s_black','oak':'s_oak','walnut':'s_smoke','shade':'s_lamp','glassware':'s_glassware'}
_plain=_taken
def _taken(a):
    T=_plain(a)
    for i,(k,v,f,c) in enumerate(T):
        if k in NOW:
            n=NOW[k];r=np.array(WAS[k])/np.array(FIN[n][0]) if n in FIN and n!='s_glassware' else np.ones(3);c=np.asarray(c,float);T[i]=(n,v,f,c*r)
    return T

# --- the table: varnished teak on one steel leg, with a raised edge so nothing slides off ---------------------------------------------
TX,TY=-2.44,-.20;TT=F0+.640
RR=lambda a,b,n=72:oval(a,b,n,5.2)
with piece('tabletop','chart',400,only=('z',1)):
    # five boards wide, with a line of holly let in round the edge. The boards are marked, so the boat's own page can lay stone there instead
    O=RR(.600,.350);A=RR(.545,.295);B=RR(.539,.289);raw('s_teak',np.concatenate([ring(O,TT,TX,TY),ring(A,TT,TX,TY)]),[(i,(i+1)%72,72+(i+1)%72,72+i) for i in range(72)],1.0);raw('s_holly',np.concatenate([ring(A,TT,TX,TY),ring(B,TT,TX,TY)]),[(i,(i+1)%72,72+(i+1)%72,72+i) for i in range(72)],1.0);
    def strip(P,a,b):
        for lim,sg in((a,1),(b,-1)):
            Q=[]
            for p,q in zip(P,np.roll(P,-1,0)):
                u,w=(p[1]-lim)*sg,(q[1]-lim)*sg
                if u>=0:Q.append(p)
                if u*w<0:Q.append(p+(q-p)*u/(u-w))
            P=np.array(Q)
        return P
    for i,k in enumerate((.92,1.06,.97,1.02,.90)):a=-.289+.1156*i;Q=strip(B,a,a+.1156);raw('s_inset',ring(Q,TT,TX,TY),[tuple(range(len(Q)))],(k*1.01,k,k*.985))
with piece('tablerim','corner',div=.06,whole=True):
    E_=lambda g:RR(.600+g,.350+g);stack('s_teak',[ring(E_(-.02),TT-.034,TX,TY),ring(E_(.010),TT-.034,TX,TY),ring(E_(.018),TT-.028,TX,TY),ring(E_(.021),TT-.012,TX,TY),ring(E_(.021),TT+.006,TX,TY),ring(E_(.017),TT+.014,TX,TY),ring(E_(.009),TT+.017,TX,TY),ring(E_(.002),TT+.014,TX,TY),ring(E_(-.001),TT+.006,TX,TY),ring(E_(-.001),TT-.001,TX,TY)],1.05,False);stack('s_teak',[ring(E_(-.30),TT-.0341,TX,TY)[::1],ring(E_(-.02),TT-.034,TX,TY)],.8,False)
with piece('tableleg','corner',div=.10,whole=True):
    lathe('s_steel',(TX,TY,F0),[(0,.0195),(.052,.0195),(.146,.0145),(.153,.010),(.155,.004),(.155,0)][::-1],44)
    lathe('s_steel',(TX,TY,F0),[(0,.018),(.050,.018),(.050,.330),(.0545,.334),(.0565,.340),(.0565,.392),(.0545,.398),(.043,.402),(.043,.590),(.120,.598),(.120,.6055),(0,.6055)],44)
def flat(mat,P,tone):raw(mat,np.array(P),[tuple(range(len(P)))],tone)
with piece('chart','corner',div=.045):
    # a paper chart, folded once and laid flat again: land in buff, the shallows in two blues, depths, and a course ruled across it
    a=math.radians(-11);U=np.array([math.cos(a),math.sin(a),0]);W_=np.array([-math.sin(a),math.cos(a),0]);O=np.array([TX+.02,TY-.02,TT+.0015]);W2,H2=.315,.215;at=lambda u,v,h=0:O+U*u*W2+W_*v*H2+np.array([0,0,.0012+.0055*max(0,abs(u)-.80)*5*abs(v)+.0025*math.exp(-abs(u)/.03)+h])
    n,m=14,8;G=[[at(i/n*2-1,j/m*2-1) for j in range(m+1)] for i in range(n+1)];raw('s_print',np.array(G).reshape(-1,3),[(i*(m+1)+j,(i+1)*(m+1)+j,(i+1)*(m+1)+j+1,i*(m+1)+j+1) for i in range(n) for j in range(m)],rgb(.62,.66,.66))
    g=np.random.default_rng(21);t=np.linspace(0,2*math.pi,44,endpoint=False);w=g.uniform(0,6.28,4)
    for lvl,k,c_ in((1.0,1,(.47,.59,.63)),(.80,2,(.37,.52,.58)),(.58,3,(.60,.52,.36))):
        r_=lvl*(1+.16*np.sin(2*t+w[0])+.10*np.sin(3*t+w[1])+.06*np.sin(5*t+w[2])+.03*np.sin(9*t+w[3]));flat('s_print',[at(float(np.clip(-.42+.52*q*math.cos(b),-.93,.12)),float(np.clip(.10+.80*q*math.sin(b),-.90,.90)),.00035*k) for q,b in zip(r_,t)],rgb(*c_))
    for (cx_,cy_,rr) in((.62,.52,.13),(.46,-.35,.09)):
        q=np.linspace(0,2*math.pi,30,endpoint=False);flat('s_print',[at(cx_+rr*(1+.2*math.sin(3*b+cx_*9))*math.cos(b),cy_+rr*1.3*math.sin(b),.00035) for b in q],rgb(.60,.52,.36))
    # the frame, the rose and the ruled course
    for p_,q_,wd,c_ in(((-.95,-.93),(.95,-.93),.0011,(.10,.09,.12)),((.95,-.93),(.95,.93),.0011,(.10,.09,.12)),((.95,.93),(-.95,.93),.0011,(.10,.09,.12)),((-.95,.93),(-.95,-.93),.0011,(.10,.09,.12)),((-.02,-.72),(.86,.80),.0010,(.42,.08,.10))):
        L_=np.linspace(0,1,9);tube('s_print',[at(p_[0]+(q_[0]-p_[0])*s_,p_[1]+(q_[1]-p_[1])*s_,.0013) for s_ in L_],wd*.55,4,rgb(*c_),False)
    for rr in(.052,.040):tube('s_print',[at(.30+rr/W2*math.cos(b),-.02+rr/H2*math.sin(b),.0012) for b in np.linspace(0,2*math.pi,37)],.0005,4,rgb(.40,.12,.22),False)
    for b in np.arange(8)*math.pi/4:tube('s_print',[at(.30+.018/W2*math.cos(b),-.02+.018/H2*math.sin(b),.0012),at(.30+.052/W2*math.cos(b),-.02+.052/H2*math.sin(b),.0012)],.0005,4,rgb(.40,.12,.22),False)
with piece('mug','corner',div=.05):E.mug((TX-.42,TY+.165,TT+.0008),glaze(.60,.575,.52),222,.040,.082)

# --- the port side: lockers with louvred doors, their top edged so that nothing slides off --------------------------------------------
CX0,CX1=-3.30,.22;CY0,CY1=1.475,1.930;CT=SILL+.001
with piece('locker-top','chart',230,only=('z',1)):
    n=4;w=(CY1-CY0+.012)/n
    for i in range(n):box('s_teak',CX0-.012,CX1+.012,CY0-.012+w*i+.0006,CY0-.012+w*(i+1)-.0006,CT-.026,CT,.0006,float(1+.08*R.normal()),1)
with piece('locker-fiddle','corner',div=.2,whole=True):
    P=[(CX0-.004,CY1-.02),(CX0-.004,CY0+.03),(CX0+.004,CY0+.008),(CX0+.030,CY0-.002),(CX1-.030,CY0-.002),(CX1-.004,CY0+.008),(CX1+.004,CY0+.03),(CX1+.004,CY1-.02)]
    for z,r in((CT-.010,.0165),(CT+.012,.0120)):tube('s_teak',np.array([(x,y,z) for x,y in P]),r,10,1.05)
with piece('locker-foot'):box('s_black',CX0+.05,CX1-.05,CY0+.055,CY1,F0,F0+.075,.002)
with piece('locker-glow'):box('s_led',CX0+.08,CX1-.08,CY0+.046,CY0+.054,F0+.052,F0+.060,.001)
nd=6;dw=(CX1-CX0)/nd
for i in range(nd):
    a,b=CX0+dw*i+.0018,CX0+dw*(i+1)-.0018;z0,z1=F0+.078,CT-.032;k=float(1+.07*R.normal())
    with piece(f'louvre{i}','corner',div=.10):
        st=.052
        for q0,q1 in((a,a+st),(b-st,b)):box('s_smoke',q0,q1,CY0,CY0+.022,z0,z1,.0035,k)
        for q0,q1 in((z0,z0+st),(z1-st-.012,z1)):box('s_smoke',a+st-.001,b-st+.001,CY0,CY0+.022,q0,q1,.0035,k*.98)
        m_=11;g_=(z1-st-.012)-(z0+st);h_=g_/m_
        for j in range(m_):
            # each slat tips outwards at the bottom, as they do to keep the spray out
            zc=z0+st+h_*(j+.5);bar('s_smoke',(a+st-.004,CY0+.013,zc),(b-st+.004,CY0+.013,zc),h_*1.22,.0055,(0,-.80,.60),k*(.96+.10*R.random()),.0018)
        box('s_black',a+st-.004,b-st+.004,CY0+.026,CY0+.030,z0+st-.004,z1-st-.008,.0005);catch(((a+b)/2+(dw/2-.075)*(1 if i%2 else -1)*0,CY0,z1-.032),(0,-1))
with piece('locker-ends','corner',div=.2):
    for x,s in((CX0,-1),(CX1,1)):box('s_smoke',x-.018*(s<0),x+.018*(s>0),CY0+.006,CY1,F0+.076,CT-.028,.003)
    box('s_black',CX0,CX1,CY0+.031,CY0+.04,F0+.076,CT-.030,.001)
with piece('pilots','corner',div=.08):
    # the pilot books and the log, standing behind a bar
    g=np.random.default_rng(12);x=-1.52;inks=[(.045,.060,.095),(.045,.060,.095),(.60,.55,.46),(.30,.060,.055),(.045,.060,.095),(.52,.47,.39),(.085,.030,.060),(.045,.060,.095),(.60,.55,.46),(.16,.18,.17),(.30,.060,.055),(.045,.060,.095),(.52,.47,.39)]
    for i,c_ in enumerate(inks):
        w=g.uniform(.026,.050);h=g.uniform(.225,.262);d=g.uniform(.150,.172);box('s_print',x,x+w-.0008,1.905-d,1.905,CT+.0004,CT+h,.0025,rgb(*c_));box('s_print',x+.002,x+w-.003,1.905-d-.0003,1.905-d+.0002,CT+h*.72,CT+h*.80,.0001,rgb(.58,.50,.34));x+=w
    PX=(-1.545,x+.022)
    for q in PX:box('s_smoke',q-.010,q+.010,1.700,1.915,CT,CT+.200,.004)
    tube('s_steel',[(PX[0],1.712,CT+.105),(PX[1],1.712,CT+.105)],.0065,12)
with piece('glasses-box','corner',div=.08):
    # binoculars in their box
    bx,by=-2.46,1.76;w,d,h=.115,.075,.135
    for x0,x1,y0,y1 in((bx-w,bx+w,by-d,by-d+.012),(bx-w,bx+w,by+d-.012,by+d),(bx-w,bx-w+.012,by-d+.012,by+d-.012),(bx+w-.012,bx+w,by-d+.012,by+d-.012)):box('s_teak',x0,x1,y0,y1,CT+.0004,CT+h,.003,1.0)
    for s in(-1,1):lathe('s_black',(bx+s*.037,by,CT+.010),[(0,0),(.031,0),(.031,.075),(.026,.095),(.026,.165),(.0215,.172),(.0215,.196),(.019,.198),(0,.194)],24,1.7)
    box('s_black',bx-.016,bx+.016,by-.012,by+.012,CT+.09,CT+.165,.004,1.7)
BULBS=[]
# --- rails overhead to hold on to, and the clock and the glass on the bulkhead ----------------------------------------------------------
with piece('grabrails','corner',div=.12,whole=True):
    for s in(-1,1):
        y=s*.845;z=CEIL-.082;x0,x1=DOOR+.34,1.02;tube('s_steel',curve([(x0-.030,y,z+.030),(x0-.006,y,z+.007),(x0+.03,y,z)],4)[:-1].tolist()+[(x,y,z) for x in np.linspace(x0+.03,x1-.03,26)]+curve([(x1-.03,y,z),(x1+.006,y,z+.007),(x1+.030,y,z+.030)],4)[1:].tolist(),.0150,14)
        for x in np.linspace(x0+.05,x1-.05,7):
            tube('s_steel',[(x,y,z+.010),(x,y,CEIL-.010)],.0095,10);lathe('s_steel',(x,y,CEIL-.0145),[(0,0),(.024,0),(.0275,.004),(.0275,.012)],24)
def wallring(mat,c,prof,n=48,tone=1.0):
    # a turned shape standing out of the bulkhead: (radius, how far out)
    V=[(FACE-h,c[0]-r*math.sin(a),c[1]+r*math.cos(a)) for r,h in prof for a in np.arange(n)/n*2*math.pi];V=np.array(V);F=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(prof)-1) for i in range(n)];q=F[n//2+(len(prof)-2)//2*n];m_=np.cross(V[q[1]]-V[q[0]],V[q[2]]-V[q[0]]);out_=np.array([-1.,0,0])*.6+np.array([0,*(V[q[0]][1:]-np.array([c[0],c[1]]))])*8
    raw(mat,V,F if m_@out_>0 else [f[::-1] for f in F],tone)
def dial(c,hands,ticks,big):
    y,z=c;wallring('s_brass',c,[(.082,0),(.084,.006),(.083,.012),(.074,.018),(.0725,.030),(.070,.036),(.066,.038),(.0625,.036),(.0605,.028)]);n=48
    raw('s_face',np.array([(FACE-.026,y,z)]+[(FACE-.026,y-.0615*math.sin(a),z+.0615*math.cos(a)) for a in np.arange(n)/n*2*math.pi]),[(0,1+(i+1)%n,1+i) for i in range(n)],1.0)
    def mark(a,r0,r1,w,h,col=(.035,.030,.040)):
        s_,c_=math.sin(a),math.cos(a);P=[(r0,-w),(r1,-w*.6),(r1,w*.6),(r0,w)];raw('s_print',np.array([(FACE-h,y-(r*s_+q*c_),z+(r*c_-q*s_)) for r,q in P]),[(3,2,1,0)],rgb(*col))
    for i,a in enumerate(ticks):mark(a,.0475 if i%big else .044,.0555,.0010 if i%big else .0017,.0266)
    for a,l,w in hands:mark(a,-.010,l,w,.0275)
with piece('clock','corner',div=.05,whole=True):dial((.265,1.775),((math.radians(218),.029,.0022),(math.radians(96),.046,.0015)),np.arange(60)/60*2*math.pi,5)
with piece('barometer','corner',div=.05,whole=True):dial((.045,1.775),((math.radians(24),.047,.0017),(math.radians(-8),.040,.0009)),np.radians(np.linspace(-140,140,41)),5)


# --- forward: the steps down to the cabins, the helm, and the long dash under the windscreen -----------------------------
FACE=2.20
FRONT=5.60
def dashw(x):
    q=5.671-x;return 1.96 if q>=1.18 else 1.96*math.sqrt(max(0,1-(1-q/1.18)**2))
with piece('dash','chart',60,only=('z',1)):
    n,m=22,16;V=[];F=[]
    for i in range(n+1):
        x=2.36+(5.60-2.36)*(i/n)
        for j in range(m+1):v=j/m*2-1;V.append((x,v*dashw(x),2.070-.29*((x-2.36)/3.24)**.8-.02*v*v))
    for i in range(n):
        for j in range(m):F.append((i*(m+1)+j,(i+1)*(m+1)+j,(i+1)*(m+1)+j+1,i*(m+1)+j+1))
    raw('s_suede',np.array(V),F)
with piece('brow','corner'):
    for a,b in((-1.94,-1.70),(-.26,1.94)):tube('s_leather',[(2.30,y,2.062) for y in np.linspace(a,b,max(3,int((b-a)/.06)))],.036,14)
# a board under the roll closes the gap between the joinery and the dash
with piece('shelf','corner',div=.25):box('s_smoke',2.231,2.41,-1.94,1.94,1.998,2.022,.002)
HOLE=(.50,1.24)
with piece('face','chart',130,only=('x',-1)):
    for a,b in((-1.94,-1.30),(-1.297,-.65),(-.647,-.002),(.001,HOLE[0]-.002),(HOLE[1]+.002,1.94)):box('s_smoke',FACE,FACE+.03,a,b,F0+.055,2.03,.003,float(1+.10*R.normal()))
with piece('skirt'):
    for a,b in((-1.94,HOLE[0]),(HOLE[1],1.94)):box('s_black',FACE+.012,FACE+.03,a,b,F0,F0+.052,.002)
with piece('steps','corner',div=.20):
    # lit steps going down, seen through an opening with a bronze edge
    for i in range(4):x=FACE+.04+.26*i;z=F0-.19*i;boards('s_oak',x,x+.27,HOLE[0]+.01,HOLE[1]-.01,z-.03,z,w=.09,gap=.002,length=2,along='y',r=.002,spread=.1);box('s_led',x+.262,x+.268,HOLE[0]+.05,HOLE[1]-.05,z-.044,z-.036,.001);box('s_smoke',x+.262,x+.275,HOLE[0]+.01,HOLE[1]-.01,z-.19,z-.03,.002)
    for s,y in((1,HOLE[0]),(-1,HOLE[1])):plate('s_panel',[(FACE+.02,y,F0-.9),(FACE+1.5,y,F0-.9),(FACE+1.5,y,1.90),(FACE+.02,y,2.025)],(0,s,0),.02)
    # at the foot of them a wall of the same dark oak as the rest of the joinery
    for i in range(5):y=HOLE[0]+.148*i;box('s_smoke',FACE+1.44,FACE+1.46,y,y+.148,F0-.9,1.90,.002,float(1+.12*R.normal()))
    box('s_black',FACE+1.461,FACE+1.475,HOLE[0]-.02,HOLE[1]+.02,F0-.9,1.90,.002)
with piece('stairrail','corner',div=.12):
    # a leather rail down one side, on steel brackets
    p0,p1=np.array([FACE+.10,HOLE[0]+.052,F0+.735]),np.array([FACE+1.36,HOLE[0]+.052,F0-.185]);tube('s_leather',[p0+(p1-p0)*t for t in np.linspace(0,1,12)],.0165,12)
    for t in(.10,.52,.90):q=p0+(p1-p0)*t;tube('s_steel',curve([q-[0,0,.014],q+[0,-.012,-.040],q+[0,-.050,-.052]],4),.0055,8)
with piece('cabin-door','corner',div=.06):
    # the door at the foot of the steps has a round window in it
    x=FACE+1.438;c_=(x,.87,1.50);t=np.linspace(0,2*math.pi,49);O=[np.array([0,math.cos(q),math.sin(q)]) for q in t]
    tube('s_steel',[np.array(c_)+o*.145 for o in O],.0135,12,1.0,False);raw('s_glass_e',np.array([[x-.004,.87,1.50]]+[[x-.004,.87+.135*math.cos(q),1.50+.135*math.sin(q)] for q in t[:-1]]),[(0,1+(i+1)%48,1+i) for i in range(48)],1.0)
with piece('arch'):
    r=.16;P=[(FACE-.004,HOLE[0],F0+.002),(FACE-.004,HOLE[0],1.99-r)]+[(FACE-.004,HOLE[0]+r-r*math.cos(t),1.99-r+r*math.sin(t)) for t in np.linspace(.2,math.pi/2,6)]+[(FACE-.004,HOLE[1]-r+r*math.sin(t),1.99-r+r*math.cos(t)) for t in np.linspace(0,math.pi/2-.2,6)]+[(FACE-.004,HOLE[1],1.99-r),(FACE-.004,HOLE[1],F0+.002)];tube('s_bronze',P,.0085,8)
    for a,b in((0,1),(1,0)):
        y0=HOLE[0] if a==0 else HOLE[1];sg=1 if a==0 else -1;c=[(FACE+.002,y0,2.03),(FACE+.002,y0,1.99-r)]+[(FACE+.002,y0+sg*(r-r*math.cos(t)),1.99-r+r*math.sin(t)) for t in np.linspace(.15,math.pi/2,7)]+[(FACE+.002,y0+sg*r,2.03)];plate('s_smoke',c,(-1,0,0),.02)
    box('s_smoke',FACE,FACE+.02,HOLE[0],HOLE[1],1.99,2.03,.002)
    tube('s_steel',curve([(FACE-.010,HOLE[1]+.075,F0+.30),(FACE-.052,HOLE[1]+.075,F0+.32),(FACE-.055,HOLE[1]+.075,F0+.55),(FACE-.052,HOLE[1]+.075,F0+.72),(FACE-.010,HOLE[1]+.075,F0+.74)],4),.0125,14)
# the helm
HY0,HY1=-1.68,-.30;HC=-1.03
with piece('pod','chart',220):
    P=[(2.52,1.90),(2.52,2.300),(2.40,2.345),(2.28,2.350),(2.225,2.325),(2.055,2.055),(2.03,2.005),(2.05,1.90)];n=len(P);V=[(x,HY0,z) for x,z in P]+[(x,HY1,z) for x,z in P];raw('s_suede',np.array(V),[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)])
with piece('podroll'):
    tube('s_leather',[(2.300,y,2.350) for y in np.linspace(HY0-.012,HY1+.012,26)],.030,14);tube('s_leather',[(2.050,y,2.010) for y in np.linspace(HY0-.012,HY1+.012,26)],.026,14)
    for y in(HY0-.004,HY1+.004):tube('s_leather',curve([(2.050,y,2.010),(2.165,y,2.20),(2.300,y,2.350)],4),.020,10)
def slab(mat,c,w,h,t,tone=1.0,lean=57.8,r=.006):
    v,f=kit.rbox((0,0,0),(w,h,t),r,1);a=math.radians(lean);ux=np.array([0,-1,0.]);uy=np.array([math.cos(a),0,math.sin(a)]);un=np.cross(ux,uy);raw(mat,v[:,:1]*ux+v[:,1:2]*uy+v[:,2:]*un+np.array(c),f,tone)
on=lambda y,s,out_=0.:(2.055+.170*s-.846*out_,y,2.055+.270*s+.533*out_)
with piece('screens','corner',div=.3):
    for y in(-1.335,-.835):slab('s_black',on(y,.56,.004),.462,.292,.016,1.0,57.8,.007);slab('s_screen',on(y,.56,.0125),.440,.268,.003,1.0,57.8,.002)
def chart_on(y,seed):
    # what the plotter shows: soundings and shore in two quiet blues, and the way she came
    g=np.random.default_rng(seed);a=math.radians(57.8);ux=np.array([0,-1,0.]);uy=np.array([math.cos(a),0,math.sin(a)]);un=np.cross(ux,uy);o=np.array(on(y,.56,.0146));at=lambda u,v,h=0:o+ux*u*.216+uy*v*.130+un*h
    raw('s_glass_a',np.array([at(-1,-1),at(1,-1),at(1,1),at(-1,1)]),[(0,1,2,3)],1.0)
    for lvl,k,m_ in((1.05,1,'s_glass_c'),(.78,2,'s_glass_d'),(.50,3,'s_glass_e')):
        t=np.linspace(0,2*math.pi,40,endpoint=False);w=g.uniform(0,6.28,3);r_=lvl*(1+.18*np.sin(2*t+w[0])+.10*np.sin(3*t+w[1])+.05*np.sin(5*t+w[2]));P=[at(np.clip(.52+.62*q*math.cos(b),-1,1),np.clip(.35+.95*q*math.sin(b),-1,1),.0002*k) for q,b in zip(r_,t)];raw(m_,np.array(P),[tuple(range(40))],1.0)
    t=np.linspace(0,1,16);P=np.array([at(-.88+1.02*q,-.78+.80*q+.18*math.sin(5*q),.0016) for q in t]);tube('s_glass_b',P,.0009,5,1.0,False)
GLOW.update({'s_glass_a':((.010,.026,.046),1.),'s_glass_c':((.014,.040,.066),1.),'s_glass_d':((.022,.062,.092),1.),'s_glass_e':((.105,.090,.062),1.),'s_glass_b':((1,.42,.30),.9)})
with piece('charts','corner'):chart_on(-1.335,3);chart_on(-.835,8)
with piece('switches'):
    for i in range(8):slab('s_black',on(-1.50+i*.040,.085,.004),.030,.022,.008,1.4,57.8,.003)
    slab('s_steel',on(-1.02,.085,.004),.060,.026,.006,1.0,57.8,.003)
with piece('wheel'):
    c=np.array([1.880,HC,2.075]);a=math.radians(24);u=np.array([0,1,0.]);v=np.array([math.sin(a),0,math.cos(a)]);n_=np.cross(u,v);t=np.linspace(0,2*math.pi,49);tube('s_leather',[c+.186*(u*math.cos(q)+v*math.sin(q)) for q in t],.0155,14,1.0,False)
    for q in(math.pi/2+math.pi,math.pi*.12,math.pi*.88):
        for w in(-.016,.016):e=u*math.cos(q)+v*math.sin(q);k=np.cross(n_,e);tube('s_steel',[c+e*.030+k*w*.7-n_*(-.012),c+e*.105+k*w-n_*(-.004),c+e*.176+k*w*.9],.0045,8)
    s_=1 if n_[0]>0 else -1;tube('s_steel',[c-n_*s_*.004,c+n_*s_*.012],.036,28);tube('s_black',[c-n_*s_*.010,c-n_*s_*.003],.030,28);tube('s_black',[c+n_*s_*.010,c+n_*s_*.20],[.030,.040],20)
with piece('throttle'):
    c=on(-.46,.30,.0);slab('s_black',on(-.46,.36,.010),.110,.200,.024,1.2,57.8,.010)
    for i,y in enumerate((-.487,-.433)):tube('s_steel',[on(y,.30,.02),on(y,.36+.05*i,.10)],.0075,12);tube('s_steel',[on(y-.018,.37+.05*i,.112),on(y+.018,.37+.05*i,.112)],.0135,14)
# two seats at the helm: a steel post, a deep seat with bolsters, and a rail across the back to hold on to
import sofa as SO
FIN['s_brass']=((.62,.42,.18),.24,1)
with piece('compass','corner',div=.05,whole=True):
    c=(2.405,HC,2.348);lathe('s_black',c,[(0,.030),(.058,.030),(.066,.026),(.070,.012),(.070,0)][::-1],36);lathe('s_steel',(c[0],c[1],c[2]+.0285),[(.050,.0),(.060,.001),(.060,.005),(.050,.007)],36);lathe('s_screen',(c[0],c[1],c[2]+.030),[(.0515*math.cos(a),.050*math.sin(a)) for a in np.linspace(0,math.pi/2,9)],36)
IVORY=np.ones(3);TAN=np.array([1.35,1.15,1.05])
def ribbed(P,G,n,axis,deep,side):
    # pleats sewn across one face
    k=G[:,2];top=(k==G[:,2].max()) if side>0 else (k==0);q=P[:,axis];lo,hi=q[top].min(),q[top].max();t=(q-lo)/(hi-lo)*n;edge=np.minimum(np.clip((q-lo)/.05,0,1),np.clip((hi-q)/.05,0,1));o=1-axis;oo=P[:,o];l2,h2=oo[top].min(),oo[top].max();e2=np.minimum(np.clip((oo-l2-.045)/.02,0,1),np.clip((h2-.045-oo)/.02,0,1));P=P.copy();P[:,2]-=np.where(top,side*deep*np.abs(np.cos(math.pi*t))**7*edge*e2,0);return P
def padded(name,c,w,d,h,turn,lean,seed,pleats=0,axis=1,r=.036,up=.016,taper=0.,roll=0,mat='s_hide',bolster=0.):
    P,Fc,S_,G=SO.foam(w,d,h,r=r,up=up,s=.0135,soft=.0012,pucker=.0005,seed=seed)
    if bolster:e=np.clip((np.abs(P[:,0])/(w/2)-.62)/.30,0,1);P[:,2]+=np.where(P[:,2]>0,bolster*e*e*(3-2*e),0)
    if pleats:P=ribbed(P,G,pleats,axis,.0085,1)
    if taper:P[:,0]*=1-taper*np.clip(P[:,1]/(d/2),0,1)**2
    with piece(name,'corner',div=.2,turn=turn,lean=lean,roll=roll,at=c,whole=True) as p:
        v,f=stuffed.coarse(P,G);raw(mat,v,f,np.ones((len(v),3)))
    with piece(name+'-cord','corner',div=.2,turn=turn,lean=lean,roll=roll,at=c,whole=True):
        for L in stuffed.seams(P,G,(1,0)):L=np.asarray(L)[:-1];k=np.array([1,2,3,2,1.])/9;L=sum(np.roll(L,a-2,0)*w_ for a,w_ in enumerate(k));tube('s_leather',np.concatenate([L[::2],L[:1]]),.0036,5,TAN*.8,False)
def helmseat(i,y,turn):
    c=np.array([1.13,y,0.]);z0=F0+.60;a_=math.radians(turn);at=lambda dx,dy,dz:np.array([c[0]+dx*math.cos(a_)-dy*math.sin(a_),c[1]+dx*math.sin(a_)+dy*math.cos(a_),z0+dz])
    with piece(f'seat-post{i}','corner',div=.10,whole=True):
        lathe('s_steel',(c[0],c[1],F0),[(0,.016),(.070,.016),(.150,.012),(.158,.007),(.160,0)][::-1],40);lathe('s_steel',(c[0],c[1],F0),[(0,.014),(.060,.014),(.060,.300),(.064,.305),(.064,.350),(.050,.356),(.050,.545),(.13,.556),(.13,.566),(0,.566)],40)
        tube('s_steel',curve([tuple(at(.29*math.cos(q),.21*math.sin(q),-.355)) for q in np.linspace(-1.35,1.35,13)],2),.0125,12)
        for q in(-1.35,1.35):tube('s_steel',[tuple(at(.03,.03*np.sign(q),-.355)),tuple(at(.29*math.cos(q),.21*math.sin(q),-.355))],.0095,10)
    padded(f'helm-seat{i}',tuple(at(.015,0,.045)),.54,.52,.125,turn-90,0,60+i,4,1,bolster=.020)
    # the back leans away from the wheel
    padded(f'helm-back{i}',tuple(at(-.262,0,.405)),.53,.62,.120,turn-90,98,64+i,5,1,taper=.10,bolster=.016)
    with piece(f'helm-rail{i}','corner',div=.10,whole=True):
        tube('s_steel',curve([tuple(at(-.330,-.185,.555)),tuple(at(-.385,-.188,.566)),tuple(at(-.400,-.160,.570)),tuple(at(-.402,0,.572)),tuple(at(-.400,.160,.570)),tuple(at(-.385,.188,.566)),tuple(at(-.330,.185,.555))],6),.0125,12)
        # the frame up the back
        for s in(-1,1):tube('s_steel',curve([tuple(at(-.10,s*.150,-.030)),tuple(at(-.26,s*.150,-.034)),tuple(at(-.325,s*.150,.02)),tuple(at(-.350,s*.150,.18)),tuple(at(-.352,s*.150,.30))],5),.0110,10)
    with piece(f'helm-arms{i}','corner',div=.10,whole=True):
        for s in(-1,1):
            q=curve([tuple(at(-.250,s*.300,.262)),tuple(at(-.10,s*.306,.268)),tuple(at(.10,s*.304,.262)),tuple(at(.17,s*.300,.254))],6);tube('s_hide',q,[.026]*1+[.030]*(len(q)-2)+[.024],14,1.0);tube('s_steel',[tuple(at(-.262,s*.255,.235)),tuple(at(-.215,s*.300,.246))],.0105,10)
helmseat(0,-1.345,4);helmseat(1,-.625,-5)


BULBS.append(((FACE+.75,.87,1.62),3.6,.06))

