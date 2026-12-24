# The planting plan, in house-local metres (y away from the viewer, z up). Everything ends as one list per shape: where, which way, how big.
import numpy as np,math,sys
sys.path.insert(0,'/home/claude/ph')
from lay import gz,wall,BED
rng=np.random.default_rng(12)
G=.50                                   # height of the ground behind the walls
def M(loc,rz=0,sc=1,tilt=0,az=0):
    a=math.radians(rz);R=np.array([[math.cos(a),-math.sin(a),0],[math.sin(a),math.cos(a),0],[0,0,1.]])
    if tilt:
        u=np.array([-math.sin(math.radians(az)),math.cos(math.radians(az)),0]);K=np.array([[0,-u[2],u[1]],[u[2],0,-u[0]],[-u[1],u[0],0]]);t=math.radians(tilt);R=(np.eye(3)+math.sin(t)*K+(1-math.cos(t))*K@K)@R
    m=np.eye(4);m[:3,:3]=R*sc;m[:3,3]=loc;return m
out={}
def add(k,m):out.setdefault(k,[]).append(np.asarray(m,np.float32).reshape(-1,4,4))
def tree(name,loc,rz,sc,keep=1.,grow=1.,tilt=0,az=0,bloom=1.):
    t=np.load(f'/home/claude/ph/{name}.npz');AL=np.concatenate([t[k][:,:3,3] for k in t.files if k.startswith('leaves')]);from scipy.spatial import cKDTree;KT=cKDTree(AL)
    alone=lambda p:np.array([len(x) for x in KT.query_ball_point(p,.34)])<9
    B=M(loc,rz,sc,tilt,az);add('trunk_'+str(t['src']),B)
    for k in t.files:
        if k=='src':continue
        a=t[k]
        if k.startswith('leaves') or k=='flower':
            a=a[~alone(a[:,:3,3])];q=keep*(bloom if k=='flower' else 1);a=a[rng.random(len(a))<q].copy()
            if k=='flower':
                e=np.concatenate([a,a[rng.random(len(a))<.8],a[rng.random(len(a))<.7]]);e[len(a):,:3,3]+=rng.normal(0,.055,(len(e)-len(a),3));a=e
            if k!='flower':a[:,:3,:3]*=grow
            else:
                far=loc[0]>20;a=a[rng.random(len(a))<(.60 if far else 1)];a[:,:3,:3]*=(2.15 if far else 1.62)/sc
        add({'leaves_a':'leaf_a','leaves_b':'leaf_b','leaves_c':'leaf_c'}.get(k,k),B@a)
def shrub(loc,r,h,n,sc=1.):
    # a dense low bush: sprigs all over a soft dome, pointing out
    d=rng.normal(size=(n,3));d[:,2]=np.abs(d[:,2])*.9+.05;d/=np.linalg.norm(d,axis=1,keepdims=True);k=(.72+.34*rng.random(n))*(1+.13*np.sin(d[:,0]*4+loc[0]*3)+.10*np.sin(d[:,1]*5+loc[1]*2))
    for i in range(n):
        y=d[i]*[1,1,1]+rng.normal(0,.35,3);y/=np.linalg.norm(y);x=np.cross(y,rng.normal(size=3));x/=np.linalg.norm(x);z=np.cross(x,y);m=np.eye(4);m[:3,:3]=np.stack([x,y,z],1)*sc*(.8+.5*rng.random());m[:3,3]=np.array(loc)+d[i]*[r,r,h]*k[i]-y*.12*sc;add('leaf_'+'abc'[rng.choice(3,p=[.45,.40,.15])],m)
def reeds(x,y,z=G,sc=1.):add(f'reed_{rng.integers(4)}',M((x,y,gz(x,y)-.03),rng.random()*360,sc*(.82+.36*rng.random()),rng.random()*7,rng.random()*360))
def drift(poly,n,z=G,sc=1.,gap=.22):
    P=np.array(poly,float);lo,hi=P.min(0),P.max(0);got=[]
    def ins(q):
        c=False;j=len(P)-1
        for i in range(len(P)):
            if (P[i,1]>q[1])!=(P[j,1]>q[1]) and q[0]<(P[j,0]-P[i,0])*(q[1]-P[i,1])/(P[j,1]-P[i,1])+P[i,0]:c=not c
            j=i
        return c
    t=0
    while len(got)<n and t<n*60:
        t+=1;q=lo+(hi-lo)*rng.random(2)
        if ins(q) and all((q[0]-a)**2+(q[1]-b)**2>gap*gap for a,b in got):got.append(q);reeds(q[0],q[1],z,sc)
# --- the big pōhutukawa in full flower, leaning out over the water on the left
import nz
tree('hero',(-18.9,-4.4,G-.05),110,2.55,.86,1.02,9,-90,1.0)
# two more well back on the right, spreading and red
tree('hero',(30.5,11.5,G-.05),60,2.35,.62,1.22,0,0,1.0);tree('hero',(44,14,G-.05),250,2.3,.5,1.35,0,0,1.0);tree('hero',(26.6,13.6,G-.05),200,1.85,.5,1.35,0,0,.8)
STEMS=[]
def stems(kind,parts):
    for p,r0,r1 in parts:STEMS.append((kind,p,np.linspace(r0,r1,len(p))))
def tk(x,y,H,seed,sc=1.):
    st,h=nz.tree_tk((x,y,gz(x,y)-.05),H,seed,sc);stems('tk',st);h=np.array(h);add('tk',h);q=np.random.default_rng(seed+90)
    for m in h:
        # in December most heads carry a cream spray or two, pushing out from among the lowest leaves
        for _ in range(q.choice([0,1,2],p=[.35,.45,.20])):a=q.random()*6.28;f=m[:3,2]/np.linalg.norm(m[:3,2]);o=np.cross(f,[math.cos(a),math.sin(a),.3]);o/=np.linalg.norm(o);d=o*.86+f*.50;add('tkf',nz.frame(m[:3,3]+f*.10*sc+d*.10*sc,d,f,1.0*sc))
def nk(x,y,H,seed):
    st,sh,F,X=nz.tree_nk((x,y,gz(x,y)-.05),H,seed);stems('nk',st);[STEMS.append(('shaft',p,np.interp(np.linspace(0,1,len(p)),np.linspace(0,1,len(r)),r))) for p,r in sh];add('nk',np.array(F));add('nkf',np.array(X))
def pf(x,y,H,seed):
    st,F,D,K,B=nz.tree_pf((x,y,gz(x,y)-.05),H,seed);stems('pf',st);[add(k,np.array(v)) for k,v in(('pf',F),('pfd',D),('pfk',K),('pfs',B))]
def on(k,x,y,sc,tilt=0,az=0,dz=0.):add(k,M((x,y,gz(x,y)+dz),rng.random()*360,sc,tilt,az))
def hk(x,y,sc=1.,tall=True):on('hk_0' if tall else 'hk_1',x,y,sc,0,0,-.06)
# --- the grove at the end of the house: nīkau standing over ponga
nk(18.9,2.3,4.6,2);nk(21.1,4.7,6.2,5);nk(23.5,1.5,3.7,8);nk(17.9,5.6,5.4,13)
pf(18.7,-1.5,2.0,3);pf(21.3,-2.2,2.9,6);pf(19.9,7.2,2.6,9);pf(23.9,4.4,2.3,12)
# --- tī kōuka along the point, standing up against the evening
tk(26.0,-2.4,6.4,4,1.0);tk(29.3,.9,7.6,11,1.05);tk(35.4,1.0,6.0,7,.95);tk(-23.6,1.5,6.4,15,1.0)
# --- harakeke and toetoe hold the beds together
HK=[(18.6,-5.0,.86,0),(21.7,-7.3,1.0,1),(23.2,-5.7,.84,0),(27.9,-5.9,.95,0),(31.3,-4.5,1.05,1),(36.9,-2.1,1.0,0),(39.8,-.3,1.0,1)]
TT=[(24.7,-4.3,.92),(26.2,-5.4,.80),(29.6,-3.1,1.0),(30.9,-2.2,.84),(33.5,-1.6,1.0),(34.6,-.4,.86),(38.6,3.4,1.05),(26.9,3.6,.95),(41.0,1.6,.95)]
for x,y,k,t in HK+[(-19.4,-9.3,.92,0),(-22.4,-11.0,1.05,1),(-25.2,-12.4,.95,0)]:hk(x,y,k,bool(t))
def tt(x,y,k):add(f'tt_{rng.integers(2)}',M((x,y,gz(x,y)-.05),rng.normal(0,16),k))
for q in TT:tt(*q)
tt(-24.0,-8.6,.95);tt(-26.0,-10.2,.85)
# --- rushes where the beds meet the water
drift([(-17.95,-11.2),(-17.95,-8.6),(-20,-8.4),(-26.5,-11.8),(-26.8,-14.8)],52,G,1.0,.32)
drift([(27.5,-8.2),(28,-6.4),(35,-2.9),(43,.6),(43,-1.0),(28,-8.3)],70,G,.95,.33)
for x,y,r,h,n in((-18.9,-1.2,1.0,.75,90),(-20.6,.8,1.3,.9,100),(-23.2,-2.0,1.2,.8,90),(24.6,7.0,1.3,.85,80),(27.6,6.6,1.4,.9,80),(32,6.4,1.6,1.0,90),(36.5,7.0,1.8,1.1,90),(41,9,2.0,1.2,90)):shrub((x,y,gz(x,y)-.1),r,h,n,1.72)
for i in range(16):shrub((-16+2.35*i+rng.normal(0,.3),9.8+rng.normal(0,.5),G-.1),1.1,.62+.16*rng.random(),62,1.6)
# --- the low planting, in drifts, each kind where it would choose to be
def inside_(P,q):
    c=False;j=len(P)-1
    for i in range(len(P)):
        if (P[i][1]>q[1])!=(P[j][1]>q[1]) and q[0]<(P[j][0]-P[i][0])*(q[1]-P[i][1])/(P[j][1]-P[i][1])+P[i][0]:c=not c
        j=i
    return c
LEFT=[(-17.9,-11.2),(-17.9,-3.2),(-22,-2.6),(-27,-9),(-26.8,-14.8)]
taken=[(18.9,2.3,.30),(21.1,4.7,.30),(23.5,1.5,.30),(17.9,5.6,.30),(18.7,-1.5,.26),(21.3,-2.2,.26),(19.9,7.2,.26),(23.9,4.4,.26),(26.0,-2.4,.3),(29.3,.9,.3),(35.4,1.0,.3)]+[(x,y,.42*k) for x,y,k,_ in HK]+[(x,y,.42*k) for x,y,k in TT]
def place(n,r,where,bed=BED,gap=1.):
    got=[];P=np.array(bed);lo,hi=P.min(0),P.max(0);t=0
    while len(got)<n and t<max(6000,n*160):
        t+=1;q=lo+(hi-lo)*rng.random(2)
        if not inside_(bed,q) or not where(q):continue
        A=np.array(taken);d=(A[:,0]-q[0])**2+(A[:,1]-q[1])**2
        if (d<((r+A[:,2])*gap)**2).any():continue
        got.append(q);taken.append((q[0],q[1],r))
    return got
wave=lambda q:math.sin(q[0]*.62+1.3*math.sin(q[1]*.45))+math.sin(q[1]*.83-q[0]*.21);inl=lambda q:wall(q[0],q[1])
# ferns under the grove
for q in place(44,.33,lambda q:q[0]<25.8 and -3.2<q[1]<8 and inl(q)>5.4):on(f'fn_{rng.integers(2)}',q[0],q[1],.88+.42*rng.random(),0,0,-.02)
# rengarenga in flower along the front, and again on the left under the pōhutukawa, where it likes to grow
def lily(q):on('rr_0' if rng.random()<.55 else 'rr_1',q[0],q[1],.84+.34*rng.random(),0,0,-.03)
for q in place(74,.215,lambda q:q[0]<25.6 and .55<inl(q)<4.6 and wave(q)>-.35):lily(q)
for q in place(12,.23,lambda q:28<q[0]<33 and 4.2<inl(q)<6.5):lily(q)
for q in place(34,.24,lambda q:q[1]>-10.4,LEFT):lily(q)
STRIP=[(15.15,-5.75),(15.15,9.2),(17.6,9.2),(17.6,-5.6)]
for q in place(30,.225,lambda q:q[0]<16.1 or q[1]<-3.4,STRIP):lily(q)
for q in place(16,.30,lambda q:q[0]>15.7,STRIP):on(f'fn_{rng.integers(2)}',q[0],q[1],.86+.40*rng.random(),0,0,-.02)
# sedge in bronze drifts where the low sun comes through it
def sedge(q):on(f'cx_{rng.integers(2)}',q[0],q[1],.80+.42*rng.random(),0,0,-.02)
for q in place(78,.235,lambda q:22.5<q[0]<40 and .7<inl(q)<7.2 and wave(q)<.75):sedge(q)
for q in place(14,.24,lambda q:q[0]<20.5 and .5<inl(q)<6.0):sedge(q)
for q in place(14,.25,lambda q:q[1]<-7,LEFT):sedge(q)
# and the floor: low mats that close up between everything, spilling over the wall, with horokaka's pink daisies along the edge
low_=[(a,b,c*.35) for a,b,c in taken];taken[:]=low_
def tile(q,near,edge=False):
    k=('mt_4' if rng.random()<.6 else 'mt_3') if edge and near else ('mt_2' if rng.random()<.6 else 'mt_0') if edge else 'mt_3' if near else f'mt_{rng.integers(2)}';on(k,q[0],q[1],1.0+.35*rng.random() if near or edge else 1.25+.5*rng.random(),0,0,-.012+(.05 if edge else 0))
for q in place(120,.115,lambda q:inl(q)<.62):tile(q,q[0]<25,True)
for q in place(150,.135,lambda q:True,STRIP):tile(q,q[1]<1)
EDGE=[(16.84,-11.2),(16.84,-6.2),(17.7,-6.2),(17.7,-10.8)]
for q in place(46,.105,lambda q:True,EDGE):tile(q,True,True)
for q in place(270,.135,lambda q:q[0]<24.5 and q[1]<-1.2):tile(q,True)
for q in place(420,.17,lambda q:q[0]<36 and inl(q)<11):tile(q,False)
for q in place(250,.185,lambda q:q[0]<29 and inl(q)>=9.5):tile(q,False)
for q in place(150,.20,lambda q:q[0]>=30):tile(q,False)
for q in place(60,.18,lambda q:True,LEFT):tile(q,False)
def spare(o):
    # what stands further off is made of fewer, larger and simpler clusters: the same crown for a third of the work
    n={}
    for k,a in o.items():
        if not k.startswith('leaf'):n.setdefault(k,[]).append(a);continue
        x,y=a[:,0,3],a[:,1,3];near=(x>-24)&(x<-12)&(y<0);n.setdefault(k,[]).append(a[near]);f=a[~near];f=f[rng.random(len(f))<{'a':.56,'b':.53,'c':.74}[k[-1]]].copy();f[:,:3,:3]*={'a':1.30,'b':1.28,'c':1.46}[k[-1]];n.setdefault('leaf_d',[]).append(f)
    return {k:np.concatenate(v) for k,v in n.items()}
if __name__=='__main__':
    o=spare({k:np.concatenate(v) for k,v in out.items()});np.savez('/home/claude/ph/flora.npz',**o);import pickle;pickle.dump(STEMS,open('/home/claude/ph/stems.pkl','wb'))
    s=np.load('/home/claude/ph/sprigs.npz');n=sum(len(o.get('leaf_'+k,[]))*len(s[k+'_t']) for k in 'abcd');print({k:len(v) for k,v in o.items()},'leaf tris',n)
