# The living room's soft things, made again with real stuffing: the sofa, its cushions, a knitted throw, a folded blanket, the rug and the
# cushions of the two leather chairs. House metres: x along the front, y inland, z up. Import after the house; then read PIECES.
import sys;sys.path[:0]=['/home/claude/lounge']
from pieces import *
import house,everyday as E
F=house.F
FIN={ # colour (linear), roughness, metal
's_sofa':((.66,.62,.56),.95,0),'s_cloth':((.50,.50,.50),.95,0),'s_rug':((.50,.46,.40),.95,0),'s_leather':((.22,.095,.045),.46,0),'s_wood':((.170,.092,.050),.40,0),'s_stone':((.54,.485,.41),.30,0),'s_seat':((.50,.465,.40),.95,0),'s_book':((.50,.50,.50),.62,0)}
GLOW={};DOWNS=[];OUTDOWNS=[];BULBS=[];F0=F;CEIL=F+2.62
R=np.random.default_rng(611)
sys.path[:0]=['/home/claude/soft']
import sofa as SO
def pad(name,c,w,d,h,mat='s_sofa',turn=0,lean=0,roll=0,seed=1,dn=230,drop=(),piped=(1,),sat=0.,**k):
    # a foam cushion in a tight cover, sewn with a fine welt
    q=dict(r=min(.030,h*.30),up=min(.014,h*.12),s=.0145 if h>.08 else .012,soft=.0022,pucker=.0011);q.update({a_:b_ for a_,b_ in k.items() if a_ in('s','r')});P,Fc,S_,G=SO.foam(w,d,h,seed=seed,sat=((.02,-.02,sat,.16),) if sat else (),**q)
    with piece(name,'chart',dn,turn=turn,lean=lean,roll=roll,at=c,whole=True) as p:
        covered(p,mat,P,Fc,G,1.0,drop)
    if piped:
        with piece(name+'-piping','corner',div=.2,whole=True,turn=turn,lean=lean,roll=roll,at=c):
            for L in stuffed.seams(P,G,piped):L=np.asarray(L)[:-1];tube(mat,np.concatenate([L[::2],L[:1]]),.0030,5,np.ones(3)*.95,False)
UNDER=dict(drop=('under',),piped=(1,0))
# --- the sofa: a low frame covered tight, and everything loose on it let go and settled (../soft/sofa.py) --------------------------
sys.path[:0]=['/home/claude/soft']
import sofa as SO
SO.body();SO.backs();SO.scatter();SO.throw();SO.last();Q_=SO.PARTS
ROSE,PLUM_,OAT=mid(.43,.215,.180),mid(.105,.036,.072),mid(.60,.545,.455)
def lay(name,mat,tone,dn,drop=(),welt=(),plain=True):
    # one of them as a piece: the fine shape is what the light is traced on, a plainer one is what the page draws
    q=Q_[name];P,Fc,G=q['local'],q['F'],q['G']
    with piece(name,'chart',dn,turn=q['turn'],lean=q['lean'],roll=q['roll'],at=q['at'],whole=True) as p:
        covered(p,mat,P,Fc,G,tone,drop,plain)
    if welt:
        with piece(name+'-piping','corner',div=.2,whole=True,turn=q['turn'],lean=q['lean'],roll=q['roll'],at=q['at']):
            for L in stuffed.seams(P,G,welt):
                L=np.asarray(L)[:-1];k=np.array([1,2,3,2,1.]);k/=k.sum();L=sum(np.roll(L,a-2,0)*w for a,w in enumerate(k));L=np.concatenate([L[::2],L[:1]]);tube(mat,L,.0034,5,np.ones(3)*tone*.95,False)
for n in('arm-l','arm-r'):lay(n,'s_sofa',1.0,190,('front',),(1,0))
lay('rear','s_sofa',1.0,120,('front',));lay('deck','s_sofa',1.0,120,('under','over','back','left','right'))
with piece('feet','corner',div=.05):
    for x_ in(-.83,1.0,2.83):
        for y_ in(1.37,2.28):box('s_wood',x_-.045,x_+.045,y_-.035,y_+.035,F+.0,F+.046,.004,.55)
for n in('seat1','seat2','seat3'):lay(n,'s_sofa',1.0,230,('under',),(1,0))
for n in('back1','back2','back3'):lay(n,'s_sofa',1.0,220,plain=False)
for n,c_ in(('pillow1',ROSE),('pillow2',PLUM_),('pillow3',OAT)):lay(n,'s_cloth',c_,300,plain=False)
# --- the throw: folded down its length, so it is thick, with a fringe at both ends --------------------------------------------------
W=Q_['throw']['grid'];n_,m_=W.shape[:2]
if E.grid_normals(W)[n_//2,m_//2,2]<0:W=W[:,::-1]
ROSY=mid(.40,.205,.175);CRM=mid(.62,.56,.47)
def dyed(n,m):
    c=np.ones((n,m,3))*ROSY;t=np.arange(n)/(n-1)
    for a,b,k in((.030,.050,CRM),(.066,.105,mid(.13,.05,.085)),(.121,.141,CRM),(.855,.875,CRM),(.892,.932,mid(.13,.05,.085)),(.949,.969,CRM)):c[(t>=a)&(t<b)]=k
    return c
def blanket(W,thick):
    N=E.grid_normals(W);n,m=W.shape[:2];C=dyed(n,m);T=np.minimum(np.minimum(np.arange(m),np.arange(m)[::-1])/2.,1)[None,:,None];q=thick*np.sqrt(np.clip(1-(1-T)**2,.12,1))
    top,under=W+N*q*.5,W-N*q*.5;E.sheet('s_cloth',top,C);E.sheet('s_cloth',under,C*.9,True)
    e=np.concatenate([top[0,:],top[1:,-1],top[-1,::-1][1:],top[::-1,0][1:]]);e2=np.concatenate([under[0,:],under[1:,-1],under[-1,::-1][1:],under[::-1,0][1:]]);c=np.concatenate([C[0,:],C[1:,-1],C[-1,::-1][1:],C[::-1,0][1:]]);E.sheet('s_cloth',np.stack([e,e2],1),np.stack([c,c],1),False)
with piece('throw','corner',div=.2,whole=True):blanket(W,.013)
with piece('fringe','corner',div=.2,whole=True):
    r_=np.random.default_rng(6)
    for end,row,inner in((1,W[-1],W[-4]),(0,W[0],W[3])):
        L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(row,axis=0),axis=1))]);k=int(L[-1]/.0125);s_=np.linspace(.004,L[-1]-.004,k);A_=np.stack([np.interp(s_,L,row[:,a]) for a in range(3)],1);B_0=np.stack([np.interp(s_,L,inner[:,a]) for a in range(3)],1);D_=A_-B_0;D_/=np.linalg.norm(D_,axis=1,keepdims=True)
        for a,d in zip(A_,D_):
            l=.072*r_.uniform(.88,1.08);side_=np.array([0,r_.normal(0,.006),0])
            if end:pts=[a-d*.006,a+d*l*.35+side_*.3,a+np.array([0,0,-1])*l*.70+d*l*.05+side_,a+np.array([0,0,-1])*l+d*l*.05+side_*1.6]
            else:pts=[a-d*.006]+[np.array([(a+d*l*t+side_*t*2)[0],(a+d*l*t+side_*t*2)[1],a[2]-.004*t]) for t in(.35,.7,1.)]
            tube('s_cloth',curve([tuple(q) for q in pts],2),[.0030,.0036,.0034,.0030,.0028,.0024,.0016][:len(curve([tuple(q) for q in pts],2))] if False else .0031,4,ROSY*r_.uniform(.88,1.05),False)
# --- the rug --------------------------------------------------------------------------------------------------------------
x0,x1,y0,y1=-1.15,3.15,-1.0,2.10;top=F+.024
with piece('rug','chart',105,only=('z',1)):
    X,Y=np.linspace(x0,x1,45),np.linspace(y0,y1,33);V=np.array([(x,y,top+.0012*math.sin(5*x+3*y)*math.sin(4*y)) for x in X for y in Y]);raw('s_rug',V,[(i*33+j,(i+1)*33+j,(i+1)*33+j+1,i*33+j+1) for i in range(44) for j in range(32)],1.0)
with piece('rugedge','corner',div=.12):
    c=[(x0,y0),(x1,y0),(x1,y1),(x0,y1),(x0,y0)];L=[]
    for (a,b),(p,q) in zip(c,c[1:]):L+=[(a+(p-a)*t,b+(q-b)*t,F+.0135) for t in np.linspace(0,1,36)[:-1]]
    tube('s_rug',L+[L[0]],.0125,8,.90,False)
# --- turned and shaped timber: a rounded section carried along a smooth line, its ends rounded over ----------------------------
def rail(path,w,h,up=(0,0,1),tone=1.0,k=8,sides=12,n=2.5,mat='s_wood',smooth=True):
    P=np.array(path,float);c=curve(P,k) if smooth and len(P)>2 else np.linspace(P[0],P[-1],max(2,k));m=len(c);s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]);s/=s[-1]
    q=np.linspace(0,1,len(np.atleast_1d(w)));W=np.interp(s,q,np.atleast_1d(w));H=np.interp(s,np.linspace(0,1,len(np.atleast_1d(h))),np.atleast_1d(h));T=np.gradient(c,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True)
    U=np.broadcast_to(np.asarray(up,float),(m,3)) if np.ndim(up)==1 else np.asarray(up,float);A=np.cross(T,U);A/=np.linalg.norm(A,axis=1,keepdims=True);B=np.cross(A,T);t=np.arange(sides)/sides*2*math.pi+math.pi/sides;cs=np.sign(np.cos(t))*np.abs(np.cos(t))**(2/n);sn=np.sign(np.sin(t))*np.abs(np.sin(t))**(2/n)
    R_=[]
    for i,(e,f) in enumerate(((.0,.30),(.35,.78),(.75,.96))):r=min(W[0],H[0])*.32;R_.append((c[0]-T[0]*r*(1-e),A[0],B[0],W[0]*f,H[0]*f))
    R_+= [(c[i],A[i],B[i],W[i],H[i]) for i in range(m)]
    for i,(e,f) in enumerate(((.75,.96),(.35,.78),(.0,.30))):r=min(W[-1],H[-1])*.32;R_.append((c[-1]+T[-1]*r*(1-e),A[-1],B[-1],W[-1]*f,H[-1]*f))
    V=np.concatenate([p+a*(x/2*cs)[:,None]+b*(y/2*sn)[:,None] for p,a,b,x,y in R_]);l=len(R_);C_=np.stack([q[0] for q in R_]);run_=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(C_,axis=0),axis=1))])
    # how far along the piece, and how far round it: the grain follows its curve
    tone=np.stack([np.full(l*sides,float(np.mean(tone))),np.repeat(run_/2,sides),np.tile(np.abs((np.arange(sides)*2/sides+.25)%2-1),l)],1);Q=[(i*sides+j,(i+1)*sides+j,(i+1)*sides+(j+1)%sides,i*sides+(j+1)%sides) for i in range(l-1) for j in range(sides)]+[tuple(range(sides)),tuple((l-1)*sides+j for j in range(sides))[::-1]]
    out(mat,V,Q,tone)
def slab(P,th,tone=1.0,mat='s_wood'):
    # a thin shaped board: a grid of points, given thickness
    P=np.asarray(P,float);N=E.grid_normals(P);a,b=P.shape[:2];g=np.zeros((a,b,3));g[...,0]=tone;g[...,1]=(np.linspace(0,1,a)*np.linalg.norm(P[-1,b//2]-P[0,b//2])/2)[:,None];g[...,2]=np.linspace(0,1,b)[None]
    for sg in(1,-1):E.sheet(mat,P+N*sg*th/2,g,sg<0)
    edge=np.concatenate([P[0,:],P[1:,-1],P[-1,::-1][1:],P[::-1,0][1:]]);Ne=np.concatenate([N[0,:],N[1:,-1],N[-1,::-1][1:],N[::-1,0][1:]]);ge=np.concatenate([g[0,:],g[1:,-1],g[-1,::-1][1:],g[::-1,0][1:]]);E.sheet(mat,np.stack([edge+Ne*th/2,edge-Ne*th/2],1),np.stack([ge,ge],1),False)
# --- the coffee table: travertine, turned ------------------------------------------------------------------------------------------
with piece('table','corner',div=.2,whole=True):
    top_=[(r,.36) for r in np.linspace(0,.535,27)]+[(.5455,.3585),(.5525,.3535),(.555,.346),(.555,.329),(.5525,.3215),(.5455,.3165),(.535,.315)];foot_=[tuple(q) for q in curve([(.40,.315),(.20,.315),(.128,.300),(.104,.262),(.104,.190),(.116,.110),(.152,.045),(.215,.020),(.300,.014)],4,170)]+[(.306,.010),(.306,.002),(.300,0)]
    prof=top_+foot_;n_=80;V=[(1.05,.35,F+prof[0][1])]+[(1.05+r*math.cos(a),.35+r*math.sin(a),F+z) for r,z in prof[1:] for a in np.arange(n_)/n_*2*math.pi];at_=lambda i,j:1+(i-1)*n_+j%n_
    raw('s_stone',np.array(V),[(0,at_(1,j),at_(1,j+1)) for j in range(n_)]+[(at_(i,j),at_(i+1,j),at_(i+1,j+1),at_(i,j+1)) for i in range(1,len(prof)-1) for j in range(n_)],1.0)
# --- the leather chairs -----------------------------------------------------------------------------------------------------------
EASY=((-.1,18),(2.1,-16))
for i,(x,t) in enumerate(EASY):
    c=np.array((x,-1.35,0.));place=lambda p:tuple(rot([p],t,(0,0,0))[0]+c);L=lambda q:[place((a,b,F+z)) for a,b,z in q];side=tuple(rot([(1,0,0)],t)[0]);fwd=tuple(rot([(0,1,0)],t)[0])
    with piece(f'easy{i}','corner',div=.075,whole=True):
        for s in(-1,1):
            rail(L(((s*.338,.372,.002),(s*.336,.362,.30),(s*.335,.350,.542))),(.024,.034,.036),(.024,.034,.034),up=side,k=5)
            rail(L(((s*.334,-.372,.002),(s*.332,-.322,.24),(s*.330,-.305,.40),(s*.328,-.345,.60),(s*.326,-.398,.772))),(.024,.036,.040,.034,.024),(.024,.032,.034,.030,.022),up=side,k=6)
            rail(L(((s*.336,-.368,.566),(s*.345,-.18,.580),(s*.349,.06,.584),(s*.346,.27,.572),(s*.338,.415,.552))),(.030,.044,.064,.060,.040),(.022,.024,.025,.024,.020),k=6,n=2.8)
            rail(L(((s*.312,-.315,.292),(s*.312,.020,.300),(s*.312,.350,.322))),(.020,.022,.020),(.046,.050,.046),k=4,n=4)
        rail(L(((-.318,.345,.318),(0,.352,.322),(.318,.345,.318))),(.020,.022,.020),(.044,.050,.044),k=4,n=4);rail(L(((-.318,-.306,.296),(0,-.306,.296),(.318,-.306,.296))),.020,.046,k=3,n=4)
        rail(L(((-.326,-.392,.742),(-.16,-.408,.756),(0,-.413,.760),(.16,-.408,.756),(.326,-.392,.742))),(.026,.030,.032,.030,.026),(.050,.060,.064,.060,.050),up=tuple(rot([(0,-.30,1)],t)[0]),k=5,n=3)
        for a in np.linspace(-.235,.235,7):rail(L(((a,-.308,.300),(a*1.02,-.338,.50),(a*1.03,-.400,.735))),(.011,.013,.010),(.011,.013,.010),up=side,k=4,sides=8,n=2)
        P=np.array([[place((a,b,F+.326+(b+.30)*.045-.020*(1-(a/.31)**2))) for a in np.linspace(-.30,.30,7)] for b in np.linspace(-.30,.34,7)]);slab(P[::-1],.006,.20)
    pad(f'chair{i}s',place((0,.030,F+.388)),.605,.665,.125,mat='s_leather',turn=t,lean=4,seed=41+i,r=.040,up=.026,grow=.020,pull=.034,bend=.35,sat=.012,**UNDER)
    pad(f'chair{i}b',place((0,-.300,F+.700)),.60,.54,.120,mat='s_leather',turn=t,lean=104,seed=45+i,r=.040,up=.026,grow=.020,pull=.034,bend=.35,piped=(1,0))
# --- six chairs at the table ------------------------------------------------------------------------------------------------------
DINING=[(x,y,t) for x in(6.15,7.0,7.85) for y,t in((-.32,180),(1.38,0))]
for i,(x,y,t) in enumerate(DINING):
    c=np.array((x,y,0.));P_=lambda p:tuple(rot([p],t)[0]+c);L=lambda q:[P_((a,b,F+z)) for a,b,z in q];side=tuple(rot([(1,0,0)],t)[0]);arc=lambda a:(.262*math.cos(a),.050+.212*math.sin(a),.716+.030*math.sin(a));top_=lambda s:arc(math.acos(.226/.262) if s>0 else math.pi-math.acos(.226/.262))
    with piece(f'dine{i}','corner',div=.075,whole=True):
        for s in(-1,1):
            rail(L(((s*.206,-.196,.002),(s*.198,-.180,.23),(s*.190,-.168,.436))),(.020,.028,.034),(.020,.028,.034),up=side,k=4,sides=10,n=2.2)
            q=top_(s);rail(L(((s*.212,.226,.002),(s*.202,.200,.24),(s*.198,.186,.43),(s*.206,.178,.57),(q[0],q[1],q[2]-.004))),(.020,.030,.036,.030,.022),(.020,.030,.034,.028,.020),up=side,k=5,sides=10,n=2.2)
            rail(L(((s*.192,-.158,.424),(s*.196,.170,.424))),.020,.040,k=3,sides=10,n=4)
        rail(L(((-.186,-.170,.424),(.186,-.170,.424))),.020,.040,k=3,sides=10,n=4);rail(L(((-.192,.184,.424),(.192,.184,.424))),.020,.040,k=3,sides=10,n=4)
        A_=np.linspace(-.42,math.pi+.42,33);rail([P_((lambda q:(q[0],q[1],F+q[2]))(arc(a))) for a in A_],(.022,.027,.030,.034,.030,.027,.022),(.020,.023,.026,.040,.026,.023,.020),k=1,sides=12,n=2.4,smooth=False) if False else None
        c_=np.array([P_((lambda q:(q[0],q[1],F+q[2]))(arc(a))) for a in A_]);rail(c_,(.020,.026,.030,.030,.030,.026,.020),(.018,.022,.027,.044,.027,.022,.018),k=1,sides=12,n=2.4)
        z_=np.linspace(0,1,9);W_=.030+.030*z_**2.2;S_=np.array([[P_((u*w,.186+.076*v**1.3-.010*math.sin(v*math.pi)+.010*(u**2)*v,F+.432+.300*v)) for u in np.linspace(-1,1,5)] for v,w in zip(z_,W_)]);slab(S_,.010)
    pad(f'dine{i}s',P_((0,.004,F+.462)),.452,.430,.046,mat='s_seat',turn=t,seed=61+i%3,r=.018,up=.016,grow=.012,pull=.016,bend=.35,dn=190,drop=('under',))
# --- the books on the shelves --------------------------------------------------------------------------------------------------------
INKS=[((.60,.555,.475),9),((.68,.65,.60),7),((.40,.355,.29),5),((.055,.052,.055),5),((.050,.070,.115),4),((.34,.135,.085),3),((.40,.205,.200),4),((.085,.030,.062),4),((.125,.135,.070),3),((.25,.245,.235),4),((.46,.33,.17),2),((.17,.115,.085),3)]
B_=np.random.default_rng(77);pick=lambda:np.array(INKS[B_.choice(len(INKS),p=np.array([w for _,w in INKS])/sum(w for _,w in INKS))][0])
BOOKS=[];COVERS=[]
_all=np.concatenate([np.concatenate(p.v) for k,p in parts.items() if p and p.v and k not in('led','led_soft','book_a','book_b','book_c','book_d','book_e')]);_all=_all[(_all[:,1]>3.95)&(_all[:,1]<4.24)&(_all[:,2]>1.655)]
def room(x1,z0):
    # how far it is from here to whatever stands next on this shelf
    q=_all[(_all[:,2]>z0+.004)&(_all[:,2]<z0+.33)&(_all[:,0]>x1+.001)];return q[:,0].min()-x1 if len(q) else 0
with piece('books','corner',div=.21,whole=True):
    old=[(v.min(0),v.max(0)) for k in('book_a','book_b','book_c','book_d','book_e') for v in parts[k].v if len(v) and v[:,2].min()>1.6 and v[:,1].min()>3.9];old.sort(key=lambda q:(round(q[0][2],2),q[0][0]));last=None;run=0
    for n_,(lo,hi) in enumerate(old):
        # sets of the same binding stand together now and then
        if run<=0 or last is None:last=pick();run=1+(int(B_.integers(2,6)) if B_.random()<.13 else 0);H_=None
        run-=1;col=last*(1+.10*(B_.random()-.5));x0,x1=lo[0]+.0004,hi[0]-.0004;y0=lo[1]+B_.uniform(-.003,.016);y1=hi[1];z0=lo[2];h=hi[2]-lo[2];H_=H_ or h;z1=z0+(H_ if run>0 else h);w=x1-x0;r=min(.006,w*.20);h=z1-z0
        # the spine is rounded, and the boards stand a little proud of the pages
        a=np.linspace(-1,1,5);sx=(x0+x1)/2+a*w/2;sy=y0+r*(np.abs(a)**2.4);prof=[(x0,y1)]+list(zip(sx,sy))+[(x1,y1)];nz=5;Z=np.linspace(z0,z1,nz);V=[];Q=[]
        m=len(prof)
        for z in Z:V+=[(px,py,z) for px,py in prof]
        for j in range(nz-1):
            for i in range(m-1):Q.append((j*m+i,j*m+i+1,(j+1)*m+i+1,(j+1)*m+i))
        b=len(V);V+=[(px,py,z1) for px,py in prof];Q.append(tuple(range(b,b+m)));V=np.array(V);t=0.;at=0.
        # the last one in a row leans on its neighbour where there is room for it
        end=n_+1==len(old) or old[n_+1][0][2]>z0+.1 or old[n_+1][0][0]-hi[0]>.03
        if end and n_ and abs(old[n_-1][1][0]-lo[0])<.01:
            t=math.radians(B_.uniform(7,14));at=min(h,old[n_-1][1][2]-z0)*math.tan(t)
            if at+w*math.cos(t)+.012<room(hi[0],z0)+w:V=rot(V,-math.degrees(t),(x0,0,z0),'y') if False else V;c_,s_=math.cos(t),math.sin(t);X,Zz=V[:,0]-x0,V[:,2]-z0;V=np.stack([x0+at+X*c_-Zz*s_,V[:,1],z0+X*s_+Zz*c_],1);V[:,2]-=V[:,2].min()-z0
            else:t=at=0.
        out('s_book',V,Q,col/.5);BOOKS.append((x0,x1,y0,y1,z0,z1,t,at));COVERS.append(col)
print('books',len(BOOKS),'leaning',sum(b[6]>0 for b in BOOKS))
# what these replace, in the house as it was: (finish, where)
def gone(k,c):
    x,y,z=c
    if k in('boucle','linen_white','linen_blue','linen_rust','cloth') and -1.3<x<3.05 and .80<y<2.55 and F+.012<z<F+1.10:return True
    if k=='rug' and -1.3<x<3.3 and -1.1<y<2.2 and z<F+.06:return True
    if k in('leather','walnut') and z<F+1.2 and min(math.hypot(x-a,y+1.35) for a,_ in EASY)<.75:return True
    if k in('walnut','linen_white') and z<F+.80 and min(math.hypot(x-a,y-b) for a,b,_ in DINING)<.43:return True
    if k=='stone' and math.hypot(x-1.05,y-.35)<.62 and z<F+.37:return True
    return k in('book_a','book_b','book_c','book_d','book_e') and z>1.6 and y>3.9
if __name__=='__main__':
    for p in PIECES:print(p.name,p.hold,sum(len(v) for _,v,_,_ in p.low),'high' if p.high else '',np.concatenate([v for _,v,_,_ in p.low]).min(0).round(2),np.concatenate([v for _,v,_,_ in p.low]).max(0).round(2))
