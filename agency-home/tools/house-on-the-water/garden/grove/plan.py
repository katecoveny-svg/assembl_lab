"""What stands where. House axes: x along the front of the house, y inland, z up, metres. Composed for the views that are looked at: from the water, from the
boat, from the dining table and from the lab's stop in the garden."""
import numpy as np,math
from lay import gz,wall
import tikouka as tk,nikau as nk,plants as pl
from blades import Leaves,U
Rz=lambda a:np.array([[math.cos(a),-math.sin(a),0],[math.sin(a),math.cos(a),0],[0,0,1.]])
class Kind:
    """one sort of plant: a few shapes of it, and every place it stands. spans: how many places along a leaf its light is traced at."""
    def __init__(s,name,shapes,palette,seg=5,spans=1,low=False,**look):s.name=name;s.shapes=shapes;s.palette=palette;s.seg=seg;s.spans=spans;s.low=low;s.look=look;s.places=[]
    def put(s,i,turn,p,size=1.,R=None):s.places.append((int(i),Rz(turn) if R is None else R@Rz(turn),np.asarray(p,float),float(size)))
BED=[(17.0,-11.0),(17.0,-5.7),(17.2,8.8),(26,9.6),(44.0,9.6),(43.6,-.95),(28,-8.35)]
STRIP=[(15.2,-5.8),(15.2,9.2),(17.2,9.2),(17.2,-5.7)]
LEFT=[(-17.9,-11.2),(-17.9,-5.8),(-15.2,-5.7),(-15.2,9.0),(-28,9.0),(-28,-9.),(-26.8,-14.6)]
BACK=[(-15.1,6.9),(16.4,6.9),(16.4,9.6),(-15.1,9.6)]
def inside(P,q):
    c=False;j=len(P)-1
    for i in range(len(P)):
        if (P[i][1]>q[1])!=(P[j][1]>q[1]) and q[0]<(P[j][0]-P[i][0])*(q[1]-P[i][1])/(P[j][1]-P[i][1])+P[i][0]:c=not c
        j=i
    return c
rng=np.random.default_rng(12);taken=[]
def scatter(n,r,bed,where=lambda q:True,tries=140):
    got=[];P=np.array(bed);lo,hi=P.min(0),P.max(0);t=0
    while len(got)<n and t<max(4000,n*tries):
        t+=1;q=lo+(hi-lo)*rng.random(2)
        if not inside(bed,q) or not where(q):continue
        if taken:
            A=np.array(taken)
            if ((A[:,0]-q[0])**2+(A[:,1]-q[1])**2<(r+A[:,2])**2).any():continue
        got.append(q);taken.append((q[0],q[1],r))
    return got
wave=lambda q,a=0:math.sin(q[0]*.62+1.3*math.sin(q[1]*.45)+a)+math.sin(q[1]*.83-q[0]*.21+a*1.7);inl=lambda q:wall(q[0],q[1])
at=lambda q,d=0.:np.array([q[0],q[1],gz(q[0],q[1])+d])
GREEN=dict(young=(.150,.186,.066),grown=(.086,.118,.048),old=(.235,.195,.080),dead=(.250,.188,.118),through=(1.30,1.22,.50,.85,.30))
SHEETY=dict(young=(1.72,1.55,.92),grown=(1.26,1.24,.82),old=(2.3,1.15,.85),dead=(2.3,1.15,.85),through=(1.25,1.30,.55,.62,.62))
kinds=[];woods=[];lamps=[]
# a lamp low in front of a trunk, close in, so it rakes up the bark and is gone before it reaches the leaves: x, y, height, strength, lean, how wide it opens
def beside(x,y,e,wide=52,back=.86,left=.30,lean=.27):lamps.append((x-left,y-back,.06,e,lean*left/back,lean,wide))
# --- tī kōuka ----------------------------------------------------------------------------------------------------------------------------------------
TK=[((29.3,.9),3,dict(H=8.1,fork=2.5,R=2.8,heads=32)),((25.9,-2.2),5,dict(H=6.5,fork=2.0,R=1.9,heads=14,lean=(2.6,.45))),((35.2,.7),11,dict(H=5.9,fork=2.5,R=1.6,heads=9,lean=(.4,.30))),((32.1,-1.4),21,dict(H=3.3,fork=1.75,R=.62,heads=2,tip=.056,lean=(1.2,.10))),((-23.4,1.6),8,dict(H=6.7,fork=2.2,R=1.9,heads=13,lean=(-.6,.35)))]
def litter(seed,n=40,R=1.05):
    # the long dead leaves that lie about under every cabbage tree
    r=np.random.default_rng(seed);o=Leaves()
    for i in range(n):a=r.random()*6.283;q=.16+R*r.random()**.8;w=r.random()*6.283;p=np.array([q*math.cos(a),q*math.sin(a),.012+.045*r.random()*(1.2-q)]);o.add(p,[math.cos(w),math.sin(w),r.uniform(-.02,.16)],r.uniform(.40,.72),.0165*r.uniform(.7,1.15),r.uniform(.05,.35),1.6,r.normal(0,.5),r.normal(0,1.2),.4,1,r.random(),r.uniform(.70,1.25),1.)
    return o.done()
def cabbage_trees():
    r=np.random.default_rng(77);heads=[tk.head(200+i,tk.TILTS[i%3],n=[176,190,160][i//3],dead=[36,22,50][i//3],L=[.86,.80,.92][i//3]) for i in range(9)];K=Kind('tk',heads+[litter(5)],GREEN,5,2);W=[]
    for (x,y),seed,k in TK:
        limbs,ends=tk.tree(seed,**k);p=np.array([x,y,gz(x,y)-.05]);W.append((limbs,p,seed));taken.append((x,y,.34))
        for q,tilt,turn,size in ends:K.put(int(np.argmin([abs(tilt-t) for t in tk.TILTS]))+3*int(r.integers(3)),turn,q+p,size)
        K.put(9,r.random()*6.28,[x,y,gz(x,y)],min(1.15,.55+.02*k['heads']))
    kinds.append(K);woods.append(('tk',W,dict(tile=(.80,.80),lumps=.13,flare=.45),(.33,.295,.245)));beside(29.3,.9,8.);beside(25.9,-2.2,5.5);beside(35.2,.7,4.5);beside(-23.4,1.6,4.5)
# --- nīkau --------------------------------------------------------------------------------------------------------------------------------------------
NK=[(18.6,2.6,4.7,2),(20.5,4.6,6.5,5),(22.9,1.7,3.3,8),(17.6,6.1,5.6,13),(21.0,-.3,.35,17)]
def nikau_palms():
    F=[nk.frond(40+i,a) for i,a in enumerate(nk.ANGLES)];K=Kind('nk',F,dict(young=(.150,.190,.062),grown=(.074,.112,.040),old=(.200,.175,.062),dead=(.205,.150,.085),through=(1.32,1.25,.48,.90,.3)),4,2,gloss=.06);S=Kind('nf',[nk.spray(3),nk.spray(4,True)],dict(young=(.46,.33,.34),grown=(.42,.36,.30),old=(.22,.085,.045),dead=(.22,.085,.045),through=(1.,.8,.7,.3,.3)),3,1);T=[];H=[]
    for x,y,h,seed in NK:
        t,sh,fr,sp,top,up=nk.palm(seed,h);p=at((x,y),-.05);taken.append((x,y,.26))
        if h>1:T.append(([t],p,seed));[S.put(int(ripe),a,p+top+np.array([math.cos(a),math.sin(a),0])*.105-[0,0,.02+d],s) for a,d,s,ripe in sp]
        H.append(([sh],p,seed))
        for a,turn,size,b in fr:i=int(np.argmin([abs(a-q) for q in nk.ANGLES]));K.put(i,turn,p+top+up*b+np.array([math.cos(turn),math.sin(turn),0])*.045,size*(1. if h>1 else .92))
    kinds.extend([K,S]);woods.append(('nk',T,dict(tile=(.75,1.0),lumps=.045,flare=.25),(.27,.26,.215)));woods.append(('ns',H,dict(tile=(.90,.90),lumps=.02,flare=0.,even=1),(.13,.175,.068)));beside(18.6,2.6,3.6,50,.72,.2);beside(22.9,1.7,2.6,50,.72,-.25);beside(20.5,4.6,4.6,46,.8,.2)
# --- ponga ---------------------------------------------------------------------------------------------------------------------------------------------
PG=[(18.5,-1.7,1.9,3),(21.6,-2.6,2.7,6),(19.7,7.4,2.6,9),(24.3,3.9,2.2,12),(16.3,2.6,1.3,15),(-21.6,7.0,2.3,21)]
LEANS=(34.,52.,70.,88.,106.)
def ponga():
    two=[pl.ponga_frond(60+i,a) for i,a in enumerate(LEANS)]+[pl.ponga_frond(70,150.,1.7,18,True)];R=Kind('pr',[a for a,_ in two]+[pl.ponga_stubs(8+i,h) for i,h in enumerate((1.6,2.6))],dict(young=(.24,.17,.075),grown=(.13,.095,.045),old=(.085,.058,.038),dead=(.085,.058,.038),through=(1.,1.,.8,.1,.1)),4,1);F=Kind('pg',[b for _,b in two],SHEETY|dict(under=(.200,.232,.165,.66)),2,1);W=[]
    for x,y,h,seed in PG:
        r=np.random.default_rng(seed);b=r.normal(0,.10,2);n=int(h/.10)+3;t=np.linspace(0,1,n)[:,None];top=np.array([b[0],b[1],h]);P=np.vstack([[0,0,-.3],top*t**1.2*[1,1,0]+[0,0,1]*t*h]);W.append(([dict(P=P,r=.074+.022*np.exp(-np.maximum(P[:,2],0)/.18)+.012*P[:,2]/h,level=0)],at((x,y),-.05),seed));taken.append((x,y,.24));m=int(r.integers(21,25))
        for i in range(m):u=(i+.5)/m;a=30+74*u**.85+r.normal(0,4);k=int(np.argmin([abs(a-q) for q in LEANS]));w=i*2.39996+r.normal(0,.12);p=at((x,y),-.05)+top+[.045*math.cos(w),.045*math.sin(w),0];s=(.72+.34*min(1,u*3))*r.uniform(.92,1.08)*min(1,.72+h*.12);R.put(k,w,p,s);F.put(k,w,p,s)
        for i in range(2):w=r.random()*6.28;p=at((x,y),-.05)+top+[.08*math.cos(w),.08*math.sin(w),-.05];s=min(1,h/2.1)*r.uniform(.8,1.05);R.put(5,w,p,s);F.put(5,w,p,s)
        j=int(h>2.1);R.put(6+j,r.random()*6.28,at((x,y),-.05),h/(1.6,2.6)[j])
    kinds.extend([R,F]);woods.append(('pf',W,dict(tile=(.55,.55),lumps=.16,flare=.2),(.085,.060,.042)));beside(21.6,-2.6,1.5,56,.6,.2)
# --- pōhutukawa ----------------------------------------------------------------------------------------------------------------------------------------
PO=[(-20.7,-4.5,3,150,1.0,.43,1.0,3.),(30.2,12.4,7,20,.95,.56,1.25,0.),(43.0,13.4,11,200,.97,.56,1.25,0.)]
def pohutukawa():
    import pohu
    from scipy.spatial import cKDTree
    S=[pl.bough(300+i,b) for i,b in enumerate((0,1,5,6,11,13))];K=Kind('po',S,SHEETY|dict(under=(.215,.230,.185,.62)),2,1,gloss=.06);W=[]
    for x,y,seed,turn,sc,gap,size,lean in PO:
        t=pohu.grow(seed);M,O=pohu.sprigs(t);R=Rz(math.radians(turn))*sc;base=at((x,y),-.06);q=np.random.default_rng(seed+5);limbs=[dict(P=p@R.T,r=r*sc*np.where(r>.05,1.18,1.),level=0 if p[0,2]<0 else 2) for p,r in pohu.skeleton(t,.019 if x<0 else .034)];W.append((limbs,base,seed));taken.append((x,y,.6))
        X=M[:,:3,3];order=q.permutation(len(X));keep=[];tree=cKDTree(X);dead=np.zeros(len(X),bool)
        for i in order:
            if dead[i]:continue
            keep.append(i);dead[tree.query_ball_point(X[i],gap/sc)]=True
        keep=np.array(keep);w=(np.sin(X[keep,0]*1.1+1.7*np.sin(X[keep,1]*.8)+seed)+np.sin(X[keep,1]*1.3-X[keep,2]*.9))/2;b=O[keep]*.75+w*1.05+q.normal(0,.16,len(keep))-.10;near=cKDTree(t['C']).query(X[keep])[1]
        for i,v,c in zip(keep,b,near):
            out=U((X[i]-t['C'][c])[None])[0];z=U((out*.85+M[i,:3,1]/np.linalg.norm(M[i,:3,1])*.45+[0,0,.30]+q.normal(0,.16,3))[None])[0];a=np.cross([0,1.,0],z);a=U(a[None])[0];F=np.stack([a,np.cross(z,a),z],1)
            k=(0 if v<.0 else 2 if v<.45 else 4)+int(q.integers(2));K.put(k,q.random()*6.28,base+R@(X[i]+out*.03),size*q.uniform(.86,1.16),R=(R/sc)@F)
        print('pōhutukawa',seed,len(X),'twigs',len(keep),'boughs',len(limbs),'limbs')
    kinds.append(K);woods.append(('pt',W,dict(tile=(.95,.95),lumps=.17,flare=.5,thin=1,fine=.85),(.235,.200,.165)));beside(-20.7,-4.9,9.,64,1.5,.7,.34);beside(-18.9,-4.6,5.,70,1.4,-.5,.2);beside(30.2,12.4,5.,64,1.6,.5,.34);beside(43.,13.4,5.,64,1.6,.5,.34)
# --- harakeke, toetoe, sedge, rushes, lilies, ferns, mats ------------------------------------------------------------------------------------------------
HK=[(18.6,-4.9,.92),(22.3,-6.5,1.02),(25.2,-6.0,.84),(28.7,-5.0,1.05),(33.1,-3.0,.98),(37.0,-1.8,1.05),(40.2,.0,.95),(16.4,-3.6,.72),(-19.4,-9.3,.92),(-22.4,-10.9,1.05),(-25.4,-12.0,.95),(-16.8,7.4,.95),(-22.6,4.6,1.0),(-25.8,-3.4,1.0)]
TT=[(24.1,-3.9,.95),(27.3,-3.6,.80),(30.9,-3.0,1.05),(34.9,-1.4,.86),(38.7,2.4,1.05),(20.0,-5.6,.72),(41.6,2.0,.95),(-24.2,-8.4,1.0),(-26.0,6.0,.95)]
def beds():
    r=np.random.default_rng(31)
    three=[pl.harakeke(5,12,1.95,3),pl.harakeke(9,10,1.80,0),pl.harakeke(14,13,2.05,0)];hk=Kind('hk',[a for a,_ in three],dict(young=(.180,.215,.085),grown=(.115,.150,.066),old=(.230,.170,.080),dead=(.250,.185,.110),through=(1.28,1.2,.5,.60,.2)),5,2,gloss=.075);hs=Kind('hs',[three[0][1]],dict(young=(.20,.055,.030),grown=(.105,.042,.030),old=(.075,.045,.030),dead=(.075,.045,.030),through=(1,1,1,.05,.05)),3,1)
    for i,(x,y,s) in enumerate(HK):
        k=i%3;w=r.random()*6.28;hk.put(k,w,at((x,y),-.04),s);taken.append((x,y,.46*s))
        if k==0:hs.put(0,w,at((x,y),-.04),s)
    two=[pl.toetoe(5,220,12),pl.toetoe(9,200,9,1.45),pl.toetoe(16,210,14,1.6)];tt=Kind('tt',[a for a,_ in two],dict(young=(.150,.165,.070),grown=(.095,.115,.050),old=(.300,.235,.120),dead=(.300,.235,.120),through=(1.25,1.15,.55,.75,.5)),4,2);tp=Kind('tp',[b for _,b in two],dict(young=(1.16,1.05,.86),grown=(1.02,.92,.74),old=(.88,.74,.56),dead=(.8,.7,.6),through=(1.10,1.0,.85,.95,.95)),7,1,gloss=.0)
    for i,(x,y,s) in enumerate(TT):w=r.random()*6.28;tt.put(i%3,w,at((x,y),-.05),s);tp.put(i%3,w,at((x,y),-.05),s);taken.append((x,y,.42*s))
    # a dark belt of shrubs behind the trunks, uneven, with gaps the water shows through
    cp=Kind('cp',[pl.cushion(3),pl.cushion(4,.42,.17,20),pl.cushion(6,.30,.10,14),pl.shrub(3,.92,1.02,132),pl.shrub(5,1.0,.90,140)],SHEETY|dict(young=(1.45,1.35,.86),grown=(.92,.95,.68)),2,1,gloss=.055)
    def bush(q,s):cp.put(3+int(r.integers(2)),r.random()*6.28,at(q,-.08),s*.56)
    for i in range(19):x=16.6+1.48*i+r.normal(0,.35);y=8.6+.9*math.sin(x*.7)+r.normal(0,.4)-(2.1 if i%4==1 else 0);bush((x,y),r.uniform(1.25,2.15));taken.append((x,y,.6))
    for q in((23.4,6.2),(26.8,5.4),(32.6,5.0),(37.4,5.6),(28.2,7.2),(-18.4,2.4),(-20.4,1.0),(-25.6,1.2),(-19.6,5.2),(-24.2,7.6),(-27.0,-5.6),(-26.4,-9.4)):bush(q,r.uniform(1.2,1.9));taken.append((*q,.6))
    for i in range(15):bush((-15.4+2.2*i+r.normal(0,.3),9.6+r.normal(0,.3)),r.uniform(1.15,1.6))
    five=[pl.rengarenga(4,4),pl.rengarenga(9,2),pl.rengarenga(12,0,19)];rr=Kind('rr',[a for a,_ in five],dict(young=(.165,.225,.085),grown=(.095,.150,.058),old=(.23,.20,.07),dead=(.23,.19,.10),through=(1.3,1.25,.5,.8,.3)),4,1);rf=Kind('rf',[b for _,b in five[:2]],dict(young=(1.03,1.02,1.),grown=(.98,.98,.98),old=(1,1,1),dead=(1,1,1),through=(1.,1.,.95,.75,.75)),1,1,gloss=0.)
    def lily(q):
        k=int(r.choice(3,p=[.26,.34,.40]));w=r.random()*6.28;s=r.uniform(.84,1.18);rr.put(k,w,at(q,-.03),s)
        if k<2:rf.put(k,w,at(q,-.03),s)
    cx=Kind('cx',[pl.sedge(3),pl.sedge(6,90,.70),pl.sedge(8,80,.52,.3)],dict(young=(.200,.175,.075),grown=(.120,.125,.055),old=(.340,.215,.095),dead=(.340,.215,.095),through=(1.2,1.1,.55,.8,.8)),3,1);oi=Kind('oi',[pl.oioi(3),pl.oioi(6,80,.9)],dict(young=(.150,.165,.095),grown=(.110,.128,.080),old=(.260,.165,.085),dead=(.26,.165,.085),through=(1.1,1.05,.6,.4,.4)),3,1);kk=Kind('kk',[pl.kiokio(2),pl.kiokio(3),pl.kiokio(5,11)],SHEETY|dict(old=(2.5,1.0,.95),dead=(2.5,1.0,.95),through=(1.3,1.3,.5,.85,.85)),3,1)
    sedge=lambda q:cx.put(r.integers(3),r.random()*6.28,at(q,-.02),r.uniform(.80,1.25));rush=lambda q:oi.put(r.integers(2),r.random()*6.28,at(q,-.03),r.uniform(.82,1.18));fern=lambda q:kk.put(r.integers(3),r.random()*6.28,at(q,-.02),r.uniform(.82,1.2));mat=lambda q,s=(1.,1.45):cp.put(r.integers(3),r.random()*6.28,at(q,-.015),r.uniform(*s))
    # along the wall, spilling a little over its edge
    for q in scatter(64,.27,BED,lambda q:.10<inl(q)<.55):mat(q,(.95,1.35))
    for q in scatter(40,.27,BED,lambda q:q[0]>26.5 and .5<inl(q)<2.6 and wave(q,1.)>-.4):rush(q)
    for q in scatter(66,.25,BED,lambda q:q[0]<26.5 and .55<inl(q)<4.4 and wave(q)>-.25):lily(q)
    for q in scatter(80,.26,BED,lambda q:.6<inl(q)<6.5 and wave(q,2.)<.8):sedge(q)
    for q in scatter(34,.34,BED,lambda q:q[0]<25.5 and q[1]>-3.4 and inl(q)>5):fern(q)
    for q in scatter(20,.27,BED,lambda q:27<q[0]<37 and 4.<inl(q)<7.):lily(q)
    for q in scatter(150,.29,BED,lambda q:inl(q)<12.):mat(q)
    for q in scatter(22,.27,STRIP,lambda q:q[1]<4):lily(q)
    for q in scatter(12,.34,STRIP):fern(q)
    for q in scatter(40,.29,STRIP):mat(q)
    for q in scatter(40,.27,LEFT,lambda q:q[1]<2 and wave(q)>-.5):lily(q)
    for q in scatter(34,.26,LEFT,lambda q:wave(q,2.)<.6):sedge(q)
    for q in scatter(20,.36,LEFT,lambda q:q[0]>-25):fern(q)
    for q in scatter(150,.33,LEFT):mat(q,(1.15,1.7))
    for q in scatter(14,.28,BACK):lily(q)
    for q in scatter(12,.28,BACK):sedge(q)
    for q in scatter(60,.33,BACK):mat(q,(1.1,1.6))
    for k in(hk,hs,tt,tp,cp,rr,rf,cx,oi,kk):kinds.append(k)
    for k in(rr,rf,cx,oi,kk):k.low=True
def everything(only=None):
    for n,f in(('tk',cabbage_trees),('nk',nikau_palms),('pg',ponga),('po',pohutukawa),('beds',beds)):
        if not only or n in only:f()
    # a few small lamps among the tussocks along the front
    for x,y,e in((20.2,-7.9,.9),(23.7,-7.4,.8),(27.0,-6.9,.9),(30.4,-5.6,.9),(35.0,-3.4,.8),(-20.6,-10.6,.8)):lamps.append((x,y,.16,e,.0,.30,120))
    # warm windows and the lit edge of the deck
    for x,y,ax,ay in((9.9,-2,1,0),(9.9,2.4,1,0),(-9.9,-2,-1,0),(-9.9,2.4,-1,0),(-5,-3.9,0,-1),(3,-3.9,0,-1)):lamps.append((x,y,('at',2.4),2.2,(ax,ay),0,150))
    return kinds,woods,lamps
if __name__=='__main__':
    K,W,L=everything()
    for k in K:print(f"{k.name:4s} {len(k.places):5d} places {sum(len(k.shapes[i]['B']) for i,*_ in k.places):7d} leaves {sum(int(k.shapes[i]['part'].max()+1) for i,*_ in k.places)*k.spans*8/1024:7.1f} KB light")
