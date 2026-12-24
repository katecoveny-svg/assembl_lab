# The boat's saloon, modelled in code at real sizes: x forward, y to port, z up from the waterline, metres. Import, then read PIECES.
# Every piece says how it will hold its light: in a picture (chart) or at its corners (corner).
import sys,os,math,numpy as np
sys.path[:0]=['/home/claude/boat','/home/claude/house']
import kit
from kit import parts,out,rot,box,soft,tube,lathe,boards,curtain,curve
import stuffed
R=np.random.default_rng(2412)
F0=1.20                                   # the floor: two steps down from the cockpit, which is what gives her headroom
DOOR=-4.36;FORE=2.30                      # the doors, and the face under the dash
CEIL=3.325;SILL=1.765
side_at=lambda z:2.0075-.25*max(0,(z-1.73)/1.67)   # half the width at the glass
AFTX=lambda z:-4.447+1.66*(z-1.73)/1.67;MIDX=lambda t,z:(1-t)*AFTX(z)+t*(4.491-3.12*(z-1.73)/1.67)
FIN={ # colour (linear), roughness, metal. Mid greys take their colour from the tone at each corner.
's_oak':((.47,.335,.205),.42,0),'s_smoke':((.155,.094,.058),.40,0),'s_panel':((.64,.59,.52),.62,0),'s_sofa':((.60,.55,.48),.95,0),'s_cloth':((.50,.50,.50),.95,0),'s_rug':((.56,.52,.455),.95,0),
's_stone':((.60,.525,.43),.30,0),'s_black':((.014,.013,.013),.58,0),'s_bronze':((.16,.105,.060),.32,1),'s_steel':((.60,.59,.57),.18,1),'s_leather':((.235,.125,.085),.48,0),'s_screen':((.006,.006,.008),.07,0),
's_print':((.50,.50,.50),.65,0),'s_ceramic':((.66,.63,.58),.32,0),'s_leaf':((.110,.165,.065),.42,0),'s_curtain':((.70,.66,.59),.92,0),'s_suede':((.030,.026,.028),.95,0),'s_glassware':((.6,.6,.6),.03,0),'s_wick':((.30,.02,.03),.8,0)}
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
    # a flat plate with any outline, th thick behind its face; n is the way the face looks
    P=np.array(P,float);n=np.array(n,float)/np.linalg.norm(n);k=len(P);a=np.cross(P[1]-P[0],P[2]-P[1]);P=P if a@n>0 else P[::-1];V=np.concatenate([P,P-n*th]);raw(mat,V,[tuple(range(k)),tuple(range(2*k-1,k-1,-1))]+[(i,k+i,k+(i+1)%k,(i+1)%k) for i in range(k)],tone)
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
with piece('floor','chart',150,only=('z',1)):boards('s_oak',DOOR+.02,FORE,-1.94,1.94,F0-.02,F0,w=.129,gap=.003,length=2.3,along='x',r=.002,spread=.20)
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

# --- the sofa: a long side under the glass and a short one across the room ------------------------------------------
X0,X1=-3.74,-.34;Y0,Y1=-1.905,.36;DEEP=.90
def cushion(name,c,w,d,h,turn=0,lean=0,roll=0,mat='s_sofa',tone=1.0,dn=230,seed=1,sat=0.,**k):
    P,F,S,G=stuffed.box_cushion(w,d,h,seed=seed,sat=sat,**k)
    with piece(name,'chart',dn,turn=turn,lean=lean,roll=roll,at=c) as p:
        t=np.ones((len(P),3))*tone;raw(mat,P,F,t);
        for L in stuffed.seams(P,G):tube(mat,L,.0042,6,np.ones(3)*tone*.96,False)
        p.fine();v,f=stuffed.coarse(P,G);raw(mat,v,f,np.ones((len(v),3))*tone)
        for L in stuffed.seams(P,G):tube(mat,L[::2] if len(L)%2 else np.concatenate([L[::2],L[-1:]]),.0042,5,np.ones(3)*tone*.96,False)
BASE=F0+.075
with piece('sofa-plinth',div=.2):
    box('s_black',X0+.10,X1-.10,Y0+.05,Y0+DEEP-.10,F0,BASE,.003);box('s_black',X1-DEEP+.10,X1-.10,Y0+DEEP-.12,Y1-.10,F0,BASE,.003)
with piece('sofa-glow'):
    box('s_led',X0+.14,X1-DEEP+.02,Y0+DEEP-.088,Y0+DEEP-.080,F0+.050,F0+.058,.001);box('s_led',X1-DEEP+.080,X1-DEEP+.088,Y0+DEEP-.05,Y1-.14,F0+.050,F0+.058,.001)
# the upholstered frame
for name,(a,b,c,d) in {'sofa-base-a':(X0,X1-DEEP+.004,Y0,Y0+DEEP),'sofa-base-b':(X1-DEEP,X1,Y0,Y1)}.items():
    with piece(name,'chart',150):soft('s_sofa',((a+b)/2,(c+d)/2,BASE+.085),(b-a,d-c,.17),.028,1.0,.004,seg=3)
TOP=BASE+.17
with piece('sofa-back-a','chart',130):soft('s_sofa',((X0+X1)/2,Y0+.055,TOP+.235),(X1-X0,.11,.47),.045,1.0,.004)
with piece('sofa-back-b','chart',150):soft('s_sofa',(X1-.055,(Y0+Y1)/2,TOP+.235),(.11,Y1-Y0,.47),.045,1.0,.004)
with piece('sofa-arm','chart',200):soft('s_sofa',(X0+.10,Y0+DEEP/2+.02,TOP+.15),(.20,DEEP-.04,.32),.060,1.0,.008)
SEAT=.175;zs=TOP+SEAT/2+.003;sx=[X0+.205,X0+.205+1.120,X0+.205+2.24]
gy=Y0+.115;dy=DEEP-.115
cushion('seat1',((sx[0]+sx[1])/2,gy+dy/2,zs),1.112,dy-.004,SEAT,seed=2,sat=.016)
cushion('seat2',((sx[1]+sx[2])/2,gy+dy/2,zs),1.112,dy-.004,SEAT,seed=5)
cx0=sx[2];cw=X1-.115-cx0
cushion('seat3',(cx0+cw/2,gy+dy/2,zs),cw-.006,dy-.004,SEAT,seed=7)
ry0=Y0+DEEP;rw=Y1-ry0;rx=X1-DEEP
cushion('seat4',(rx+(DEEP-.115)/2,ry0+rw/2+.002,zs),DEEP-.121,rw-.010,SEAT,seed=11,sat=.014)
zb=TOP+SEAT+.205
for i,(a,b) in enumerate(((sx[0]-.02,sx[1]-.01),(sx[1]+.0,sx[2]-.05))):cushion(f'back{i+1}',((a+b)/2,Y0+.215,zb),b-a-.012,.40,.165,lean=74,seed=20+i,up=.034,pull=.045)
cushion('back3',(cx0+.27,Y0+.215,zb),.62,.40,.165,lean=74,seed=23,up=.034,pull=.045)
bl=(Y1-.02-(Y0+.40))/2
for i in range(2):
    y=Y0+.40+bl*(i+.5);cushion(f'back{4+i}',(X1-.215,y,zb),bl-.012,.40,.165,turn=-90,lean=74,seed=30+i,up=.034,pull=.045)
def pillow(name,c,w,h,mat,tone,turn,lean,roll=0,seed=1,stripe=None,**k):
    P,F,S,G=stuffed.scatter(w,h,seed=seed,**k)
    with piece(name,'chart',300,turn=turn,lean=lean,roll=roll,at=c) as p:
        def tn(P):
            t=np.ones((len(P),3))*tone
            if stripe is not None:q=(np.abs((P[:,0]/w*7)%1-.5)<.13);t[q]=stripe
            return t
        raw(mat,P,F,tn(P));p.fine();v,f=stuffed.coarse(P,G);raw(mat,v,f,tn(v))
ROSE=mid(.42,.215,.205);PLUM=mid(.085,.036,.066);OCHRE=mid(.46,.235,.075);CHALK=mid(.62,.575,.51);BLUSH=mid(.56,.40,.355)
zp=TOP+SEAT+.20
pillow('pillow1',(sx[0]+.22,Y0+.45,zp+.03),.52,.50,'s_cloth',ROSE,14,72,4,seed=3)
pillow('pillow2',(sx[0]+.60,Y0+.47,zp),.46,.44,'s_cloth',CHALK,-7,68,-3,seed=5,stripe=mid(.20,.105,.12))
pillow('pillow3',(cx0+.36,Y0+.50,zp+.02),.54,.52,'s_cloth',PLUM,-32,70,3,seed=8)
pillow('pillow4',(X1-.44,Y1-.36,zp+.01),.50,.48,'s_cloth',OCHRE,-101,70,-5,seed=12)
pillow('pillow5',(X1-.47,Y1-.78,zp-.02),.56,.36,'s_cloth',BLUSH,-86,66,2,seed=14)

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

# --- the floor of the room -------------------------------------------------------------------------------------------
RX=(-3.38,-1.36);RY=(-.90,.66)
with piece('rug','chart',170,only=('z',1)):
    n,m=30,24;V=[];F=[];W,H=RX[1]-RX[0],RY[1]-RY[0]
    for i in range(n+1):
        for j in range(m+1):
            u,v=i/n,j/m;x,y=RX[0]+W*u,RY[0]+H*v;e=min(min(u,1-u)*W,min(v,1-v)*H);V.append((x+.006*math.sin(7*v+1),y+.005*math.sin(6*u),F0+.013*min(1,(e/.012+.12))**.5+.0014*math.sin(11*u+4*v)*math.sin(9*v)))
    for i in range(n):
        for j in range(m):F.append((i*(m+1)+j,(i+1)*(m+1)+j,(i+1)*(m+1)+j+1,i*(m+1)+j+1))
    raw('s_rug',np.array(V),F)
with piece('rugedge'):
    P=[(RX[0]+.006*math.sin(7*0+1),RY[0]),(RX[1],RY[0]),(RX[1],RY[1]),(RX[0],RY[1])];L=[]
    for a,b in zip(P,P[1:]+P[:1]):L+=[(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,F0+.0065) for t in np.linspace(0,1,16)[:-1]]
    tube('s_cloth',L+L[:1],.0065,6,mid(.36,.29,.24),False)
TX,TY=-2.36,-.16;TT=F0+.392
with piece('tabletop','chart',430,only=('z',1)):
    O=oval(.60,.37,72,2.35);raw('s_stone',np.concatenate([ring(O*.955,TT,TX,TY),[[TX,TY,TT]]]),[(i,(i+1)%72,72) for i in range(72)])
with piece('tablerim','corner',div=.06,whole=True):
    stack('s_stone',[ring(O*k,z,TX,TY) for k,z in((.968,TT-.046),(.990,TT-.040),(1.,TT-.030),(1.,TT-.014),(.993,TT-.005),(.978,TT-.0008),(.955,TT))],1.0,False);stack('s_stone',[ring(O*.96,TT-.0465,TX,TY)]*1+[ring(O*.968,TT-.046,TX,TY)],1.0,False)
with piece('tablebase','corner'):
    n=128;t=np.linspace(0,2*math.pi,n,endpoint=False);O=oval(.335,.195,n,2.3);nn=O/np.linalg.norm(O,axis=1,keepdims=True);fl=(np.abs(np.sin(t*24))**.7)[:,None]*.0085
    stack('s_smoke',[ring(O+nn*fl,z,TX,TY) for z in np.linspace(F0+.030,TT-.047,7)],1.0,False);stack('s_black',[ring(O*.93,F0+.0125,TX,TY),ring(O*.93,F0+.034,TX,TY)])
with piece('book-a','corner'):zz=E.lying((TX+.21,TY+.075,TT+.0006),((.30,.235,.030,rgb(.060,.030,.050)),(.27,.205,.024,rgb(.56,.49,.41)),(.235,.17,.019,rgb(.36,.15,.115))),17,4)
with piece('tray'):
    O=oval(.170,.118,44,2.2);stack('s_bronze',[ring(O*k,z,TX-.20,TY+.06) for k,z in((.90,TT+.0006),(.955,TT+.002),(.995,TT+.010),(1.,TT+.017),(.975,TT+.0165),(.945,TT+.006),(.90,TT+.0050))])
with piece('cups'):
    E.mug((TX-.255,TY+.075,TT+.0056),glaze(.52,.475,.41),160,.036,.070);E.mug((TX-.155,TY+.030,TT+.0056),glaze(.115,.060,.085),35,.036,.070)
with piece('lemons'):E.fruitbowl((TX+.02,TY-.155,TT+.0008),.112,.056,glaze(.50,.46,.40),glaze(.40,.33,.27),.0285,[(1.1,1.28,.55),(1.05,1.20,.5),(.62,.95,.55)],n=4,long=1.18,seed=4)
with piece('vase'):
    c=(TX-.02,TY+.215,TT+.0006);turned('s_ceramic',c,[(0,0),(.034,0),(.040,.006),(.054,.045),(.050,.090),(.030,.128),(.0185,.150),(.0175,.176),(.0215,.190),(.0185,.189),(.0145,.170),(0,.150)],30,(.50,.36,.35))
def pohutukawa(c,seed,n):
    # cut stems of pōhutukawa: leathery leaves in pairs, and at each tip a full crimson brush
    r=np.random.default_rng(seed);el=lambda t:.10+.90*math.sin(math.pi*min(1,(t+.02)*.98))**.7;V=[];Q=[];T=[]
    for i in range(n):
        a=i*2.39996+.7;q,h=E.bend(np.array(c)+[.006*math.cos(a),.006*math.sin(a),0],E.unit([math.cos(a)*(.34+.18*r.random()),math.sin(a)*(.30+.14*r.random()),1.]),.20+.12*r.random(),.5+.5*r.random(),8);tube('log',q,np.linspace(.0032,.0020,9),6,(1.7,1.6,1.5),cap=False);s=np.linspace(0,1,9)
        for j in range(6):
            t=.30+.66*(j+.3*r.random())/6;p=np.array([np.interp(t,s,q[:,k]) for k in range(3)]);e=E.unit(np.array([np.interp(t,s,h[:,k]) for k in range(3)]));b=a+j*1.5708+r.normal(0,.2);x=E.unit(np.cross(e,[math.cos(b),math.sin(b),.2]))
            for g in(-1,1):k=.75+.45*r.random();E.leaf('puka',p,E.unit(x*g*.86+e*.55),e,.050+.020*r.random(),.0150,el,(k*1.05,k*.95,k*1.1),.18,.35,0,5,1,1.45,.05,.15,0,r.normal(0,.3),(1.6,1.45,2.1))
        for head in range(2 if i%2 else 1):
            H=h[-1] if head==0 else E.unit(h[-1]+r.normal(0,.55,3));m=q[-1]+h[-1]*.008+(H-h[-1])*.020;fr=[E.unit(np.cross(H,[.3,.8,.1]))];fr.append(np.cross(H,fr[0]))
            for j in range(84):
                th=math.radians(6+104*math.sqrt((j+.5)/84));w=j*2.39996;d=H*math.cos(th)+(fr[0]*math.cos(w)+fr[1]*math.sin(w))*math.sin(th);l=.030+.010*r.random();u=E.unit(np.cross(d,[.2,.3,.9]))*.0011;v=np.cross(d,u);k=len(V);V+=[m+u,m-u*.5+v*.87,m-u*.5-v*.87,m+d*l,m+d*l*1.0+u*1.5,m+d*l*1.06];c0=rgb(.46+.12*r.random(),.010,.018);T+=[c0*.45]*3+[c0*1.1,rgb(.62,.33,.05),rgb(.62,.33,.05)];Q+=[(k,k+1,k+3),(k+1,k+2,k+3),(k+2,k,k+3),(k+3,k+4,k+5)]
    out('print',np.array(V),Q,np.array(T))
with piece('sprig'):pohutukawa((c[0],c[1],c[2]+.160),8,5)

# --- the port side: a long low cupboard, its top level with the rail ---------------------------------------------------
CX0,CX1=-3.30,.22;CY0,CY1=1.475,1.930;CT=SILL+.001
with piece('cupboard-top','chart',230,only=('z',1)):box('s_stone',CX0-.012,CX1+.012,CY0-.014,CY1,CT-.030,CT,.006,1.0,1)
with piece('cupboard-nose'):box('s_stone',CX0-.012,CX1+.012,CY0-.0142,CY0-.010,CT-.027,CT-.003,.001)
with piece('cupboard-foot'):box('s_black',CX0+.05,CX1-.05,CY0+.055,CY1,F0,F0+.075,.002)
with piece('cupboard-glow'):box('s_led',CX0+.08,CX1-.08,CY0+.046,CY0+.054,F0+.052,F0+.060,.001)
nd=5;dw=(CX1-CX0)/nd
for i in range(nd):
    a,b=CX0+dw*i+.002,CX0+dw*(i+1)-.002
    with piece(f'door{i}','chart',150,only=('y',-1)):
        n=int(round((b-a)/.0245));q=(b-a)/n;V=[];F=[];m=6
        xs=[];ys=[]
        for j in range(n):
            for k in range(m):t=k/m;xs.append(a+q*(j+t));ys.append(CY0+.010-.0105*math.sin(math.pi*t)**.75)
        xs.append(b);ys.append(CY0+.010)
        for x,y in zip(xs,ys):V+=[(x,y,F0+.078),(x,y,CT-.034)]
        F=[(2*j,2*j+2,2*j+3,2*j+1) for j in range(len(xs)-1)];raw('s_smoke',np.array(V),F,float(1+.10*R.normal()))
with piece('cupboard-ends',div=.2):
    for x,s in((CX0,-1),(CX1,1)):box('s_smoke',x-.018*(s<0),x+.018*(s>0),CY0+.006,CY1,F0+.076,CT-.031,.003)
    box('s_black',CX0,CX1,CY0+.0125,CY0+.03,F0+.076,CT-.031,.001)
BULBS=[]
def mushroom(c,k=1.,watts=6.):
    # a small lamp you can carry: a dome of opal glass on a turned stem
    x,y,z=c;turned('s_bronze',c,[(0,0),(.062*k,0),(.066*k,.004),(.064*k,.012),(.020*k,.020),(.011*k,.034),(.0095*k,.150*k),(.013*k,.168*k),(0,.168*k)],32)
    turned('s_lamp',(x,y,z+.150*k),[(0,.004),(.092*k,0),(.108*k,.006),(.110*k,.016),(.100*k,.050*k),(.074*k,.082*k),(.040*k,.100*k),(0,.106*k)],36);BULBS.append(((x,y,z+.10*k),watts,.05))
with piece('lamp-port'):mushroom((-.34,1.70,CT),1.18,9.)
with piece('books-port'):
    z=E.lying((-1.02,1.70,CT+.0006),((.31,.24,.031,rgb(.52,.47,.40)),(.28,.21,.026,rgb(.115,.050,.080)),(.25,.18,.018,rgb(.50,.29,.25))),88,7)
    turned('s_ceramic',(-1.02,1.70,z),[(0,0),(.030,0),(.046,.012),(.052,.030),(.044,.050),(.022,.060),(0,.058)],24,(.95,.92,.88))
with piece('bowl-port'):E.dish((-1.62,1.70,CT+.0006),.165,.070,glaze(.075,.055,.060),glaze(.30,.20,.18),40)
with piece('jar-port'):turned('s_ceramic',(-2.30,1.72,CT+.0004),[(0,0),(.060,0),(.070,.010),(.098,.085),(.100,.150),(.078,.215),(.046,.250),(.044,.285),(.053,.300),(.047,.300),(.038,.280),(0,.255)],36,(.93,.89,.82))
with piece('reeds'):
    g=np.random.default_rng(4)
    for i in range(9):
        a=g.uniform(0,6.28);l=.52+.20*g.random();q=np.array([-2.30,1.72,CT+.27]);tip=q+[.16*math.cos(a),.07*math.sin(a)-.02,l];mid_=q+[.05*math.cos(a),.02*math.sin(a),l*.55];P=curve(np.array([q,mid_,tip]),6);tube('s_print',P,np.linspace(.0019,.0011,len(P)),5,rgb(.40,.31,.19),False)
        d=E.unit(P[-1]-P[-4])
        for j in range(46):   # toetoe: a soft plume of fine hairs, falling to one side
            t=j/46;o=P[-1]-d*.17*(1-t);w=j*2.4;e=E.unit(d*.9+np.array([math.cos(w),math.sin(w)*.6,-.25])*.55);h=(.075*math.sin(math.pi*(.12+.86*t))+.012);b=E.unit(np.cross(d,e))*.0032
            k=[o-b,o+b,o+e*h*.6+b*.7-[0,0,.004],o+e*h-[0,0,.014],o+e*h*.6-b*.7-[0,0,.004]];raw('s_print',np.array(k),[(0,1,2,3,4)],rgb(.60,.49,.34)*(.82+.4*g.random()))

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
    for i in range(5):y=HOLE[0]+.002+.148*i;box('s_smoke',FACE+1.44,FACE+1.46,y,min(y+.146,HOLE[1]),F0-.9,1.90,.003,float(1+.12*R.normal()))
    box('s_black',FACE+1.461,FACE+1.475,HOLE[0]-.02,HOLE[1]+.02,F0-.9,1.90,.002)
with piece('stairrail','corner',div=.12):
    # a leather rail down one side, on steel brackets
    p0,p1=np.array([FACE+.10,HOLE[0]+.052,F0+.735]),np.array([FACE+1.36,HOLE[0]+.052,F0-.185]);tube('s_leather',[p0+(p1-p0)*t for t in np.linspace(0,1,12)],.0165,12)
    for t in(.10,.52,.90):q=p0+(p1-p0)*t;tube('s_steel',curve([q-[0,0,.014],q+[0,-.012,-.040],q+[0,-.050,-.052]],4),.0055,8)
with piece('stairprint','corner',div=.05):
    # a small framed print: the hills over the water, in three quiet colours
    x=FACE+1.44;y0,y1,z0,z1=.705,1.035,1.30,1.72
    box('s_oak',x-.022,x,y0-.018,y1+.018,z0-.018,z1+.018,.003);plate('s_print',[(x-.0235,y0,z0),(x-.0235,y1,z0),(x-.0235,y1,z1),(x-.0235,y0,z1)],(-1,0,0),.0008,rgb(.74,.70,.64))
    m=.045;Y=np.linspace(y0+m,y1-m,30)
    for k,(h,am,ph,col) in enumerate(((.62,.050,.4,(.56,.36,.33)),(.42,.060,2.1,(.33,.20,.24)),(.22,.018,4.,(.20,.27,.31)))):
        top=z0+m+(z1-z0-2*m)*(h+am*np.sin((Y-y0)*13+ph)+am*.5*np.sin((Y-y0)*29+ph));V=[(x-.0246-.0004*k,y,z0+m) for y in Y]+[(x-.0246-.0004*k,y,t) for y,t in zip(Y,top)];n=len(Y);raw('s_print',np.array(V),[(i,n+i,n+i+1,i+1) for i in range(n-1)],rgb(*col))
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
# two chairs at the helm
def chair(i,y,turn):
    c=np.array([1.13,y,0.]);z0=F0+.60
    with piece(f'chair-post{i}'):
        turned('s_steel',(c[0],c[1],F0),[(0,0),(.150,0),(.155,.006),(.140,.016),(.060,.030),(.052,.060),(.052,.50),(.075,.54),(.075,.56),(0,.56)],36)
        tube('s_steel',curve([(c[0]+.20*math.cos(q),c[1]+.20*math.sin(q),F0+.235) for q in np.linspace(-1.25,1.25,13)],2),.012,12);
        for q in(-1.25,1.25):tube('s_steel',[(c[0]+.03*math.cos(q),c[1]+.03*math.sin(q),F0+.235),(c[0]+.20*math.cos(q),c[1]+.20*math.sin(q),F0+.235)],.009,10)
    with piece(f'chair-pan{i}','chart',200,turn=turn,at=(c[0],c[1],z0-.028)):soft('s_leather',(0,0,0),(.50,.50,.055),.024,1.0,.0,seg=3)
    M=lambda dx,dz:(c[0]+dx*math.cos(math.radians(turn)),c[1]+dx*math.sin(math.radians(turn)),z0+dz)
    cushion(f'chair-seat{i}',M(.0,.055),.475,.475,.10,turn=turn,mat='s_leather',tone=np.array([2.25,3.7,4.6]),dn=240,seed=40+i,up=.016,pull=.03,grow=.018)
    # the back leans away from you; behind it a shell of smoked oak
    cushion(f'chair-back{i}',M(-.232,.395),.475,.60,.105,turn=turn+90,lean=78,mat='s_leather',tone=np.array([2.25,3.7,4.6]),dn=240,seed=44+i,up=.018,pull=.03,grow=.018)
    with piece(f'chair-shell{i}','chart',230,turn=turn,at=M(-.250,.400)):
        n,m=12,14;V=[];F=[]
        for a_ in range(n+1):
            for b_ in range(m+1):
                u,v=a_/n*2-1,b_/m*2-1;h=.325*v;V.append((-.075-.215*v*.330+.035*u*u+.020*(1-v)*.5*0-.004,.262*u*(1-.10*max(0,v)**3),h*(1-.05*u**4)))
        for a_ in range(n):
            for b_ in range(m):F.append((a_*(m+1)+b_,a_*(m+1)+b_+1,(a_+1)*(m+1)+b_+1,(a_+1)*(m+1)+b_))
        P=np.array(V);raw('s_smoke',P,F,1.05);raw('s_smoke',P+[.014,0,0],[f[::-1] for f in F],1.0)
    with piece(f'chair-edge{i}',div=.12,turn=turn,at=M(-.250,.400)):
        w=m+1;ring=[P[b_] for b_ in range(w)]+[P[a_*w+m] for a_ in range(1,n+1)]+[P[n*w+b_] for b_ in range(m-1,-1,-1)]+[P[a_*w] for a_ in range(n-1,0,-1)];ring=np.array(ring+[ring[0]])+[.012,0,0];tube('s_leather',curve(list(ring),2),.0165,10,(1.9,3.1,3.9),False)
    with piece(f'chair-arms{i}'):
        for s in(-1,1):
            q=np.array(M(0,0));a_=math.radians(turn);r_=lambda dx,dy,dz:q+[dx*math.cos(a_)-dy*math.sin(a_),dx*math.sin(a_)+dy*math.cos(a_),dz];tube('s_leather',curve([r_(-.27,s*.275,.295),r_(-.10,s*.288,.300),r_(.14,s*.285,.285)],5),.021,12,(2.25,3.7,4.6));tube('s_steel',[r_(-.13,s*.278,-.02),r_(-.10,s*.288,.285)],.0095,10)
chair(0,-1.345,4);chair(1,-.625,-5)
BULBS.append(((FACE+.75,.87,1.62),3.6,.06))

# --- the things people leave -----------------------------------------------------------------------------------------------
with piece('sheer','corner'):
    for x0,x1,s in((-4.29,-3.86,-1),(-4.29,-3.92,1)):curtain('s_curtain',x0,x1,s*1.655,F0+.015,CEIL-.034,5,.042,1.0)
with piece('jandals'):E.jandal((-.93,.63,F0+.0012),-24,rgb(.30,.25,.20),(.42,.40,.52),1);E.jandal((-.80,.60,F0+.0012),-6,rgb(.30,.25,.20),(.42,.40,.52),-1)
with piece('glasses-on-rail'):
    # binoculars, on the rail by the window
    c=np.array([-1.92,-1.862,SILL+.034])
    for s in(-1,1):
        d=np.array([.10,.99,0.]);d/=np.linalg.norm(d);o=c+np.array([s*.034,0,0]);tube('s_black',[o-d*.062,o-d*.030,o-d*.026,o+d*.020,o+d*.026,o+d*.060],[.017,.018,.023,.025,.029,.030],20,1.6)
    tube('s_black',[c+[-.034,0,.004],c+[.034,0,.004]],.013,12,1.6)
with piece('open-book'):E.magazine((X1-.62,Y0+1.18,TOP+SEAT+.030),101,.150,.205,2)

def solids(names):
    O=[]
    for p in PIECES:
        if p.name in names:
            for k,v,f,c in (p.high or p.low)[:1]:O.append((v,f))
    return O
S_=solids(['seat1','back1','sofa-base-a','sofa-back-a','sofa-arm'])
turnit=lambda P:np.stack([P[:,0],P[:,1],P[:,2]],1)
bx=sx[1]-.27;y_=Y0
P_,F_,G_=stuffed.drape([(y_+.035,TOP+.36),(y_+.045,TOP+.475+.07),(y_+.10,TOP+.56+.07),(y_+.20,TOP+SEAT+.395+.05),(y_+.33,TOP+SEAT+.33),(y_+.40,TOP+SEAT+.14),(y_+.46,TOP+SEAT+.055),(y_+.70,TOP+SEAT+.050),(y_+.905,TOP+SEAT+.045),(y_+.965,TOP+SEAT-.02),(y_+.975,TOP-.08),(y_+.980,TOP-.14)],.46,[(v-np.array([bx,0,0]),f) for v,f in S_],'throw',wander=.020,frames=60,grow=.035,bend=.28)
P_=P_+np.array([bx,0,0]);print('blanket',P_.min(0).round(2),P_.max(0).round(2))
def woven(P,G):
    n=G[:,0].max();t=G[:,0]/n;q=np.ones((len(P),3))*mid(.40,.225,.20)
    for a,w,c in((.045,.010,CHALK),(.075,.006,CHALK),(.93,.012,CHALK),(.965,.006,CHALK)):q[np.abs(t-a)<w]=c
    return q
with piece('blanket','chart',240,only=None) as p:
    c_=woven(P_,G_);n_=E.grid_normals(P_.reshape(G_[:,0].max()+1,-1,3)).reshape(-1,3);n_=n_ if n_[len(n_)//2]@np.array([0,.5,1])>0 else -n_
    up=lambda F:F if np.cross(P_[F[0][1]]-P_[F[0][0]],P_[F[0][2]]-P_[F[0][0]])@n_[F[0][0]]>0 else F[:,::-1]
    raw('s_cloth',P_+n_*.0035,up(F_),c_);raw('s_cloth',P_-n_*.0025,up(F_)[:,::-1],c_*.8);p.fine();v,f=stuffed.thin(P_+n_*.0035,G_);q=np.array([woven(v,np.array([[i,0,0] for i in range(0,G_[:,0].max()+1,2) for j in range(0,G_[:,1].max()+1,2)]))][0]);g=np.cross(v[f[0][1]]-v[f[0][0]],v[f[0][2]]-v[f[0][0]]);raw('s_cloth',v,f if g@n_[0]>0 else f[:,::-1],q)
with piece('fringe'):
    g=np.random.default_rng(5);m=G_[:,1].max()+1;n=len(P_)//m
    for row,nxt in((n-1,n-2),(0,1)):
        for j in range(0,m):
            o=P_[row*m+j];d=o-P_[nxt*m+j];d=d/np.linalg.norm(d)
            for k in range(2):
                e=E.unit(d+g.normal(0,.10,3));l=.050+.012*g.random();a=o+[g.normal(0,.003),0,0];tube('s_cloth',[a,a+e*l*.5+[0,0,-.003],a+e*l+[0,0,-.010]],[.0018,.0016,.0010],4,mid(.40,.225,.20)*(.85+.3*g.random()),False)
