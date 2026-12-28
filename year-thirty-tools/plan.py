# plan.py  what is planted, where, and how each kind grows. The planting is ours; the ground, the boundary and the bush round it are the survey's. y up, metres, years
import sys,json,math;sys.path.insert(0,'/home/claude/thirty/make')
import numpy as np,nz,grow,bush
D='/home/claude/thirty/data/';G=np.load(D+'ground.npy');rng=np.random.default_rng(8);unit=nz._u
def ground(x,z):
    u=(np.asarray(x,float)+94.29)/.5;w=(np.asarray(z,float)+96.15)/.5;i=np.clip(u.astype(int) if hasattr(u,'astype') else int(u),0,399);j=np.clip(w.astype(int) if hasattr(w,'astype') else int(w),0,399);a,b=u-i,w-j
    return (G[j,i]*(1-a)+G[j,i+1]*a)*(1-b)+(G[j+1,i]*(1-a)+G[j+1,i+1]*a)*b
Z2Y=np.array([[1.,0,0],[0,0,1],[0,-1,0]]) # the plants were drawn z up; the house stands y up
def quat(m):
    # rows of rotation matrices to x y z w
    m=np.asarray(m,float).reshape(-1,3,3);t=np.trace(m,axis1=1,axis2=2);q=np.empty((len(m),4));K=np.empty((len(m),4,4));a=m
    K[:,0,0]=a[:,0,0]-a[:,1,1]-a[:,2,2];K[:,1,1]=a[:,1,1]-a[:,0,0]-a[:,2,2];K[:,2,2]=a[:,2,2]-a[:,0,0]-a[:,1,1];K[:,3,3]=t;K[:,0,1]=K[:,1,0]=a[:,0,1]+a[:,1,0];K[:,0,2]=K[:,2,0]=a[:,0,2]+a[:,2,0];K[:,1,2]=K[:,2,1]=a[:,1,2]+a[:,2,1];K[:,0,3]=K[:,3,0]=a[:,2,1]-a[:,1,2];K[:,1,3]=K[:,3,1]=a[:,0,2]-a[:,2,0];K[:,2,3]=K[:,3,2]=a[:,1,0]-a[:,0,1]
    w,v=np.linalg.eigh(K/3.);q=v[:,:,3];return q*np.sign(q[:,3:4]+1e-12)
I={} # kind -> rows: p0(3) q(4) dp(3) birth death s0 s1 tau lag pw
def put(k,p0,rot,dp=(0,0,0),b=0.,d=99.,s0=.1,s1=1.,tau=0.,lag=0.,pw=1.):I.setdefault(k,[]).append([*p0,*quat(rot)[0],*dp,b,d,s0,s1,tau,lag,pw])
def yaw(a,tilt=0.,ta=0.):
    c,s=math.cos(a),math.sin(a);R=np.array([[c,0,s],[0,1,0],[-s,0,c]]);x=np.array([math.cos(ta),0,math.sin(ta)]);k=np.array([[0,-x[2],0],[x[2],0,-x[0]],[0,x[0],0]]);return (np.eye(3)+math.sin(tilt)*k+(1-math.cos(tilt))*k@k)@R
RING=[] # wood that lengthens: centre before, centre here, year there, year here, radius at thirty, what bark, along
def stem(pts,rad,b0,b1,bark):
    # a trunk that rises steadily from one year to another
    pts=np.asarray(pts,float);n=len(pts);rad=np.broadcast_to(rad,(n,));L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))];yr=b0+(b1-b0)*L/L[-1];RING.append((pts,rad,yr,bark))
# ---- the pōhutukawa, five and a half metres off the deck on the uphill side
PO=np.array([8.2,0,14.6]);PO[1]=ground(PO[0],PO[2]);T=grow.grow(9,full=9400)
# it comes from the nursery a metre and a half tall: day one is a little way along its own curve
BACK=2.4;late=lambda y:np.where(y<BACK,y-BACK,(y-BACK)*30/(30-BACK));T['birth']=late(T['birth']);SB=T['S'][:,1].copy();T['S'][:,1]=late(SB);T['S'][:,2]=late(SB+T['S'][:,2])-T['S'][:,1]
LM=grow.limbs(T,.0105);X=T['X']@Z2Y.T+PO
for l in LM:
    p=X[l];r=T['rad'][l].copy();y=T['birth'][l]
    if len(l)>1 and T['par'][l[1]]==l[0]:r[0]=min(r[0],r[1]*1.2);y=y.copy();y[0]=max(y[0],y[1]-.3)
    k=max(3,int((r>=.0062).sum()));p,r,y=p[:k],r[:k],y[:k];st=3 if k>14 else 2 if k>6 else 1;ix=np.unique(np.r_[0:k:st,k-1]);RING.append((p[ix],r[ix],y[ix],0))
S=T['S'];tip=S[:,0].astype(int);par=T['par'];o=S[:,3:6];d=unit(unit(T['X'][tip]-T['X'][par[tip]])*.5+o*.8+np.array([0,0,.35])+rng.normal(0,.28,o.shape));up=unit(np.array([0,0,1.])*.7+o*.6+rng.normal(0,.33,o.shape));up=unit(up-d*(up*d).sum(1)[:,None]);sd=np.cross(d,up);R=np.stack([sd,d,up],2);R=np.einsum('ij,njk->nik',Z2Y,R)
at=X[tip]-(d@Z2Y.T)*.03;Q=quat(R);n=len(S);pick=rng.random(n)<.5
young=np.clip(S[:,1]/6+.78,.70,1.)
SP=np.concatenate([at,Q,np.zeros((n,3)),S[:,1:2],(S[:,1]+S[:,2])[:,None],np.full((n,1),.12),(young*(1.02+.34*rng.random(n)))[:,None],np.full((n,1),.32),np.zeros((n,1)),np.ones((n,1))],1);I['po_0']=SP[pick].tolist();I['po_1']=SP[~pick].tolist()
# two stakes hold it for its first three winters
for sx in(-.42,.42):put('sk',(PO[0]+sx,PO[1]-.25,PO[2]+sx*.35),np.eye(3),(0,0,0),-1.2,3.3,1.,1.,0.)
# flowers on the outside of the crown, from its seventh summer: a sprig carries one in some of its summers
fl=(S[:,5]>-.12)&(rng.random(n)<.80)&(S[:,1]>5.0);ff=unit(d*.75+up*.55+o*.4);fu=np.cross(ff,sd);fz=ff;B=np.stack([np.cross(fu,fz),fu,fz],2);B=np.einsum('ij,njk->nik',Z2Y,B);fa=X[tip]+(d@Z2Y.T)*.125;q=quat(B)
F=np.concatenate([fa,q,np.zeros((n,3)),(S[:,1]+.9)[:,None],(S[:,1]+S[:,2]-.2)[:,None],np.full((n,1),.3),(1.25+.55*rng.random(n))[:,None],np.full((n,1),.2),np.zeros((n,1)),np.ones((n,1))],1);I['fl']=F[fl].tolist()
print('pōhutukawa',n,'shoots',int(fl.sum()),'flowers',len(LM),'limbs',sum(len(r[0]) for r in RING),'rings')
# ---- tree ferns. a ponga sits at the ground for its first years and then lifts its crown a hand or so a year (assumed)
PONGA=[(-2.7,11.4,4.1,0),(-.5,14.9,3.5,1),(3.0,13.9,3.2,2),(5.7,12.9,2.2,4),(-5.4,13.4,3.8,1),(-3.7,8.9,3.1,3),(-7.7,9.2,3.4,2),(-3.4,1.0,2.7,4),(-6.3,4.9+4.2,2.9,6),(.9,17.9,2.4,6),(-8.6,15.2,3.0,3),(12.3,12.4,1.7,8)]
def crown(kind,top,n,b,H,fr,s1,tau,lag,scale=(.86,.26)):
    base=np.array(top)-[0,H,0]
    for f in fr:
        R=np.array(f)[:3,:3];sc=np.linalg.norm(R[:,1]);Ry=Z2Y@(R/sc);off=Z2Y@(np.array(f)[:3,3]);put(kind,base+off,Ry,(0,H,0),b,99,.16,s1*sc,tau,lag,1.)
for i,(x,z,h,b) in enumerate(PONGA):
    st,FR,DE,KO,BU=nz.tree_pf((0,0,0),h,40+i);g=float(ground(x,z));tr=np.asarray(st[0][0])@Z2Y.T;tr[:,1]=np.clip(tr[:,1],-.2,h);topo=np.array([x,g,z])+tr[-1];stem(tr+[x,g,z],np.linspace(.118,.140,len(tr))*(.8+.08*h),b+4.,30.6,1)
    off=[f.copy() for f in FR]
    for f in off:f[:3,3]-=np.asarray(st[0][0])[-1]
    lean=(tr[-1]-tr[0])*[1,0,1]
    for f in off:
        R=f[:3,:3];sc=np.linalg.norm(R[:,1]);put('pf',np.array([x,g,z])+Z2Y@f[:3,3],Z2Y@(R/sc),(lean[0],h,lean[2]),b-.9,99,.27,sc*1.02,4.6,5.,1.)
    for f in DE:
        R=f[:3,:3];sc=np.linalg.norm(R[:,1]);o_=f[:3,3]-np.asarray(st[0][0])[-1];put('pfd',np.array([x,g,z])+Z2Y@o_,Z2Y@(R/sc),(lean[0],h,lean[2]),b+9,99,.1,sc,5.,-5.,1.)
# ---- nīkau: slow. after thirty years, great feathers from close to the ground (assumed)
for i,(x,z,b) in enumerate([(-6.7,11.7,0),(1.7,16.3,1),(-4.4,-1.4,3)]):
    g=float(ground(x,z));_,_,FR,_=nz.tree_nk((0,0,0),1.,70+i);tp=np.mean([f[:3,3] for f in FR],0)
    for k,f in enumerate(FR[:14]):
        R=f[:3,:3];sc=np.linalg.norm(R[:,1]);o_=f[:3,3]-tp;put('nk',np.array([x,g+.05,z])+Z2Y@o_,Z2Y@(R/sc),(0,.75,0),b-.9,99,.22,sc*.92,13.,10.,1.)
    stem([[x,g-.2,z],[x,g+.3,z],[x,g+.85,z]],[.12,.17,.13],b+8.,30.6,2)
# ---- tī kōuka: one stem and one head for nine years, then it forks at each flowering
for i,(x,z,H,b) in enumerate([(-9.4,12.4,7.2,0),(-10.9,6.2,6.4,1),(-6.4,-3.4,6.6,2)]):
    g=float(ground(x,z));st,heads=nz.tree_tk((0,0,0),H,20+i,.92);o_=np.array([x,g,z]);P=[np.asarray(s[0])@Z2Y.T+o_ for s in st];n1=sum(1 for s in st[1:] if abs(s[1]-.115*.92)<1e-6);t1,t2=9.+b,18.+b
    lv=[];k=1
    stem(P[0],np.linspace(st[0][1],st[0][2],len(P[0]))*.8,b-1.5,t1,2)
    put('tk',P[0][0]+[0,.2,0],yaw(rng.random()*6),P[0][-1]-P[0][0]-[0,.2,0],b-.9,t1+.6,.42,1.05,3.,.9,1.)
    for s,p in zip(st[1:],P[1:]):
        first=s[1]>.09
        stem(p,np.linspace(s[1],s[2],len(p))*.8,t1 if first else t2,t2 if first else 33.,2)
        for q in range(2):put('tk',p[0]+[0,.06,0],yaw(rng.random()*6,.35*rng.random(),rng.random()*6),p[-1]-p[0],(t1 if first else t2)-.3,(t2+.5) if first else 99,.45,1.0,2.4,0.,1.) if q==0 else None
# ---- harakeke, sedges, rock lilies and mats: what goes in first, and holds the bank
house=lambda x,z,m=0.:(-m<x<11.42+m)&(-m<z<7.7+m)
deck=lambda x,z:((-1.21<x<6.27)&(-2.41<z<0))|((-1.21<x<0)&(0<=z<7.7))|((-1.21<x<5.06)&(7.7<=z<11.63))|((5.06<=x<11.37)&(7.7<=z<9.0))
stairs=lambda x,z:(-6.7<x<-1.2)&(3.0<z<8.1)
line=np.array([[13.47,18.19],[1.96,28.18],[-9.55,38.16],[-44.76,-7.42],[-32.83,-4.92],[13.47,-4.88]])
def inside(x,z,p=line):
    c=False
    for i in range(len(p)):
        a,b=p[i],p[i-1]
        if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]:c=not c
    return c
open_=lambda x,z:inside(x,z) and x>-20 and z<24.5-.0*x and not stairs(x,z)
def scatter(n,gap,ok,box=(-16,13.4,-4.8,24)):
    P=[];
    for _ in range(n*30):
        x=box[0]+(box[1]-box[0])*rng.random();z=box[2]+(box[3]-box[2])*rng.random()
        if ok(x,z) and all((x-a)**2+(z-b)**2>gap*gap for a,b in P):
            P.append((x,z))
            if len(P)>=n:break
    return P
TALL=[(8.2,14.6)]+[(p[0],p[1]) for p in PONGA]
free=lambda x,z,m:all((x-a)**2+(z-b)**2>m*m for a,b in TALL)
HK=[(-5.9,16.2),(-3.2,17.1),(-7.9,12.9),(-9.3,9.9),(-4.7,10.6),(3.7,16.4),(6.3,17.6),(-1.8,18.6),(11.2,18.2),(-2.4,3.1),(-8.8,2.2),(-11.4,14.6),(-12.6,9.1),(-9.9,-1.6),(5.0,19.4),(-5.4,19.6)]
for i,(x,z) in enumerate(HK):
    g=float(ground(x,z));put('hk_%d'%(i%2),(x,g-.03,z),yaw(rng.random()*6),(0,0,0),-.6,99,.36,.80+.28*rng.random(),2.8)
for x,z in scatter(240,.70,lambda x,z:open_(x,z) and not house(x,z,.3) and not deck(x,z) and free(x,z,.8)):
    g=float(ground(x,z));k=rng.random();kind='cx_%d'%rng.integers(0,2) if k<.62 else 'rr_%d'%rng.integers(0,2);put(kind,(x,g-.02,z),yaw(rng.random()*6,.12*rng.random(),rng.random()*6),(0,0,0),-.7,8+22*rng.random() if k<.7 else 99,.46,.85+.35*rng.random(),2.4)
for x,z in scatter(260,.5,lambda x,z:open_(x,z) and not house(x,z,.2) and not deck(x,z)):
    g=float(ground(x,z));put('mt_%d'%(3+rng.integers(0,2)),(x,g-.01,z),yaw(rng.random()*6),(0,0,0),-.7,6+10*rng.random(),.70,1.5+.9*rng.random(),2.2)
# ferns come in by themselves once there is shade, thickest under the deck's edge and the pōhutukawa
def shade(x,z):return max(0.,1-math.hypot(x-8.2,z-14.6)/7.)+max([max(0.,1-math.hypot(x-a,z-b)/3.4) for a,b,*_ in PONGA])*.8+(.7 if deck(x,z) and (x<.6 or z>10.6 or z<-1.4) else 0)
for x,z in scatter(520,.44,lambda x,z:open_(x,z) and not house(x,z,-.7) and rng.random()<.18+.8*shade(x,z) and math.hypot(x-8.2,z-14.6)>.7):
    g=float(ground(x,z));s=shade(x,z);put('fn_%d'%(rng.random()<.35),(x,g-.02,z),yaw(rng.random()*6,.18*rng.random(),rng.random()*6),(0,0,0),3+15*rng.random()*(1.2-min(1,s))+1,99,.12,.85+.75*rng.random(),4.)
# rank grass takes the open bank first, and gives way as it closes over
for x,z in scatter(5200,.115,lambda x,z:open_(x,z) and not house(x,z,.0) and not(deck(x,z) and -.4<x<4.4 and -1.8<z<10.8),(-9.5,13.4,2.,20.5)):
    g=float(ground(x,z));s=shade(x,z);put('gr',(x,g-.01,z),yaw(rng.random()*6,.2*rng.random(),rng.random()*6),(0,0,0),.1+1.2*rng.random(),(4+14*rng.random())*(1.25-.6*min(1,s)),.15,.62+.62*rng.random(),.8)
# ---- the bush: kānuka where the survey found tree tops, and seedlings of it coming back into the clearing
CX,CZ=5.71,3.85;site=json.load(open(D+'site.json'));ZO=[z for z in site['terrain']['clearing']['zones'] if z.get('enabled',True)];TR=json.load(open(D+'trees.json'));OLD=[]
FAR=np.fromfile(D+'far.f32','<f4').reshape(201,201)
def wide(x,z):
    if -93<x<104 and -95<z<102:return float(ground(x,z))
    u=min(max((x-CX+500)/5,0),199.9);v=min(max((z-CZ+500)/5,0),199.9);i,j=int(u),int(v);a,b=u-i,v-j;return float((FAR[j,i]*(1-a)+FAR[j,i+1]*a)*(1-b)+(FAR[j+1,i]*(1-a)+FAR[j+1,i+1]*a)*b)
for t in TR:
    x,z,h,r=t[0]+CX,t[1]+CZ,t[2],t[3]
    if any(inside(x,z,np.array(q['pts'])) and rng.random()>=q.get('keep',0) for q in ZO):continue
    if house(x,z,2.2) or deck(x,z):continue
    OLD.append((x,wide(x,z),z,h*1.03,r,rng.random()*6.283,rng.integers(0,4),-99.))
ZP=[np.array(q['pts']) for q in ZO]
def cleared(x,z):return any(inside(x,z,q) for q in ZP) or house(x,z,2.4) or deck(x,z) or stairs(x,z)
def edge(x,z,r):return any(cleared(x+r*math.cos(a),z+r*math.sin(a)) for a in np.linspace(0,6.283,13))
SC=[];tries=0
while len(SC)<330 and tries<60000:
    tries+=1;x=-34+62*rng.random();z=-17+58*rng.random()
    if cleared(x,z) or not edge(x,z,7.5) or any((x-q[0])**2+(z-q[2])**2<1.5 for q in SC):continue
    n_=edge(x,z,2.5);SC.append((x,wide(x,z)-.15,z,(2.1 if n_ else 3.4)*(.75+.7*rng.random()),(1.05 if n_ else 1.35)*(.8+.45*rng.random()),rng.random()*6.283,4,-99.))
OLD+=SC
NEW=[(-11.5,3.4,6.4,4),(-13.8,10.8,7.2,3),(-15.5,6.0,7.8,2),(-15.4,16.2,8.6,2),(-15.0,22.4,8.8,1),(-14.6,-1.2,8.2,2),(-8.6,-3.6,7.0,3),(12.2,16.4,8.4,2),(10.6,20.2,8.9,1),(7.4,21.6,9.2,1),(3.4,24.6,9.4,1),(-1.0,24.6,9.2,2),(-2.6,27.4,8.6,2),(12.9,9.8,6.8,5),(12.9,2.4,6.4,6),(12.8,-2.6,7.4,3),(8.6,-4.3,7.2,4),(3.0,-4.4,6.4,6)]
KN=[(x,wide(x,z),z,h,h*.24,rng.random()*6.283,rng.integers(0,4),float(b)) for x,z,h,b in NEW]
# nothing low may come up through the deck or the floor, or lean in over them
TOP={'fn_0':.62,'fn_1':.62,'gr':.5,'cx_0':.75,'cx_1':.75,'rr_0':.7,'rr_1':.7,'mt_3':.3,'mt_4':.3,'hk_0':1.7,'hk_1':1.6};OUT={'fn_0':.55,'fn_1':.55,'gr':.2,'cx_0':.35,'cx_1':.35,'rr_0':.3,'rr_1':.3,'mt_3':.4,'mt_4':.4,'hk_0':.8,'hk_1':.8}
def under(x,z,m):return any(house(x+a,z+b) or deck(x+a,z+b) for a in(-m,0,m) for b in(-m,0,m))
for k_ in TOP:
    if k_ in I:n_=len(I[k_]);I[k_]=[r for r in I[k_] if not(under(r[0],r[2],OUT[k_]*r[13]) and r[1]+TOP[k_]*r[13]>-.16)];print(k_,n_,'to',len(I[k_])) if __name__=='__main__' and n_!=len(I[k_]) else None
if __name__=='__main__':
    V=[bush.tree(s,cards=820,clouds=15,low=lo,stems=st) for s,lo,st in((1,.40,3),(2,.46,2),(3,.34,4),(4,.50,3))]+[bush.tree(9,R=.30,cards=560,clouds=20,low=.05,stems=5,size=.085,D=.012)]
    np.savez(D+'plan.npz',old=np.array(OLD),new=np.array(KN),po=PO,**{'I_'+k:np.array(v,'f8') for k,v in I.items()},rp=np.concatenate([r[0] for r in RING]),rr=np.concatenate([r[1] for r in RING]),ry=np.concatenate([r[2] for r in RING]),rk=np.concatenate([np.full(len(r[0]),r[3]) for r in RING]),rn=np.array([len(r[0]) for r in RING]))
    np.save(D+'bush.npy',np.array(V,dtype=object),allow_pickle=True);print({k:len(v) for k,v in I.items()});print('bush',len(OLD),'coming back',len(KN),'rings',sum(len(r[0]) for r in RING),len(RING))
