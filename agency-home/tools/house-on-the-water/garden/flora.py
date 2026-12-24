# The planting plan, in house-local metres (y away from the viewer, z up). Everything ends as one list per shape: where, which way, how big.
import numpy as np,math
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
            else:a[:,:3,:3]*=1.62/sc
        add({'leaves_a':'leaf_a','leaves_b':'leaf_b','leaves_c':'leaf_c'}.get(k,k),B@a)
def shrub(loc,r,h,n,sc=1.):
    # a dense low bush: sprigs all over a soft dome, pointing out
    d=rng.normal(size=(n,3));d[:,2]=np.abs(d[:,2])*.9+.05;d/=np.linalg.norm(d,axis=1,keepdims=True);k=(.72+.34*rng.random(n))*(1+.13*np.sin(d[:,0]*4+loc[0]*3)+.10*np.sin(d[:,1]*5+loc[1]*2))
    for i in range(n):
        y=d[i]*[1,1,1]+rng.normal(0,.35,3);y/=np.linalg.norm(y);x=np.cross(y,rng.normal(size=3));x/=np.linalg.norm(x);z=np.cross(x,y);m=np.eye(4);m[:3,:3]=np.stack([x,y,z],1)*sc*(.8+.5*rng.random());m[:3,3]=np.array(loc)+d[i]*[r,r,h]*k[i]-y*.12*sc;add('leaf_'+'abc'[rng.choice(3,p=[.45,.40,.15])],m)
def reeds(x,y,z=G,sc=1.):add(f'reed_{rng.integers(4)}',M((x,y,z-.03),rng.random()*360,sc*(.82+.36*rng.random()),rng.random()*7,rng.random()*360))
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
tree('hero',(30.5,11.5,G-.05),60,2.35,.62,1.22,0,0,1.0);tree('hero',(44,14,G-.05),250,2.3,.5,1.35,0,0,1.0)
STEMS=[]
def stems(kind,parts):
    for p,r0,r1 in parts:STEMS.append((kind,p,np.linspace(r0,r1,len(p))))
def tk(x,y,H,seed,sc=1.):
    st,h=nz.tree_tk((x,y,G-.05),H,seed,sc);stems('tk',st);add('tk',np.array(h))
def nk(x,y,H,seed):
    st,sh,F=nz.tree_nk((x,y,G-.05),H,seed);stems('nk',st);[STEMS.append(('shaft',p,np.interp(np.linspace(0,1,len(p)),np.linspace(0,1,len(r)),r))) for p,r in sh];add('nk',np.array(F))
def pf(x,y,H,seed):
    st,F=nz.tree_pf((x,y,G-.05),H,seed);stems('pf',st);add('pf',np.array(F))
def hk(x,y,sc=1.,tall=True):add('hk_0' if tall else 'hk_1',M((x,y,G-.06),rng.random()*360,sc))
# nīkau at the end of the house, ponga in their shade
nk(18.4,2.6,5.0,2);nk(20.6,5.0,6.3,5);nk(22.6,2.2,4.0,8)
pf(17.7,-.7,2.2,3);pf(20.4,-1.3,3.1,6);pf(19.3,7.6,2.6,9)
# tī kōuka along the point, standing up against the evening
tk(25.6,-1.6,6.6,4,1.0);tk(28.4,1.6,7.6,11,1.05);tk(35.2,1.4,6.0,7,.95);tk(-23.6,1.5,6.4,15,1.0)
# harakeke at the water's edge
for x,y,k,t in((17.9,-5.2,.95,0),(19.3,-7.9,.92,1),(23.2,-7.0,1.05,1),(26.6,-6.6,.9,0),(30.2,-5.0,1.05,1),(34.4,-3.0,.95,1),(38.6,-1.0,1.0,0),(-19.4,-9.3,.92,0),(-22.4,-11.0,1.05,1),(-25.2,-12.4,.95,0)):hk(x,y,k,bool(t))
# --- rushes along the walls, low bushes behind
drift([(-17.95,-11.2),(-17.95,-6.6),(-20,-6.8),(-26.5,-10),(-26.8,-14.8)],95,G,1.0,.28)
drift([(16.95,-11.2),(16.95,-6.2),(24,-3.5),(43,1),(43,-1),(28,-8.2)],115,G,1.0,.30)
for x,y,r,h,n in((-18.9,-1.2,1.0,.75,150),(-20.6,.8,1.3,.9,170),(-23.2,-2.0,1.2,.8,150),(24.0,4.4,1.3,.85,150),(27.2,5.0,1.4,.9,150),(32,5.6,1.6,1.0,160),(36.5,6.5,1.8,1.1,160),(41,9,2.0,1.2,160)):shrub((x,y,G-.1),r,h,n,1.35)
for i in range(16):shrub((-16+2.35*i+rng.normal(0,.3),9.8+rng.normal(0,.5),G-.1),1.1,.62+.16*rng.random(),70,1.5)
# --- the bed on the point, planted in layers: rengarenga in drifts, sedge between, ferns under the nīkau, low coprosma behind
def inside_(P,q):
    c=False;j=len(P)-1
    for i in range(len(P)):
        if (P[i][1]>q[1])!=(P[j][1]>q[1]) and q[0]<(P[j][0]-P[i][0])*(q[1]-P[i][1])/(P[j][1]-P[i][1])+P[i][0]:c=not c
        j=i
    return c
BED=[(17.2,-10.8),(17.2,-5.6),(17.3,7.0),(26,8.6),(43.4,8.6),(43.0,-.9),(28,-7.9)]
TALL=[(17.9,-5.2),(19.3,-7.9),(23.2,-7.0),(26.6,-6.6),(30.2,-5.0),(34.4,-3.0),(38.6,-1.0),(18.4,2.6),(20.6,5.0),(22.6,2.2),(17.7,-.7),(20.4,-1.3),(19.3,7.6),(25.6,-1.6),(28.4,1.6),(35.2,1.4)]
taken=[(x,y,.75) for x,y in TALL]
def place(n,r,where,near=None):
    # n places at least r apart that keep clear of everything already standing there
    got=[];P=np.array(BED);lo,hi=P.min(0),P.max(0);t=0
    while len(got)<n and t<n*400:
        t+=1;q=lo+(hi-lo)*rng.random(2)
        if not inside_(BED,q) or not where(q):continue
        if any((q[0]-a)**2+(q[1]-b)**2<(r+c)**2 for a,b,c in taken):continue
        got.append(q);taken.append((q[0],q[1],r))
    return got
wave=lambda q:math.sin(q[0]*.62+1.3*math.sin(q[1]*.45))+math.sin(q[1]*.83-q[0]*.21)
for x,y,r,h in((24.6,-3.9,.85,.55),(27.9,-3.5,.95,.6),(31.2,-1.9,.95,.6),(33.6,.6,1.0,.62),(22.9,-.4,.8,.5),(26.6,1.0,.95,.6),(30.6,2.6,1.05,.66),(37.6,1.6,1.05,.62),(40.4,2.4,1.0,.6),(21.5,-4.3,.75,.48),(18.9,-3.2,.62,.42),(24.6,6.2,1.0,.7),(20.9,1.0,.6,.42)):
    shrub((x,y,G-.12),r,h,44,1.62);taken.append((x,y,r*.8))
def fern(x,y,k):
    n=8;t0=rng.random()*360
    for i in range(n):rz=t0+i*360/n+rng.normal(0,9);add('pf',M((x,y,G-.02),rz,k*(.85+.3*rng.random()),-(30+22*rng.random()),rz+90))
for x,y in((18.9,.9),(19.9,3.2),(21.6,3.7),(18.0,4.6),(21.9,.6),(23.9,3.4),(19.0,-1.9),(22.2,6.2)):fern(x,y,.40+.10*rng.random());taken.append((x,y,.55))
for q in place(74,.27,lambda q:wave(q)>.25 and q[1]<5.5):add('hk_1',M((q[0],q[1],G-.03),rng.random()*360,.36+.16*rng.random()))
for q in place(130,.17,lambda q:wave(q)<=.35 and q[1]<6.5):reeds(q[0],q[1],G,.50+.22*rng.random())
def spare(k,a):
    # what stands further off is made of fewer, larger clusters: the same crown for less than half the work
    if not k.startswith('leaf'):return a
    x,y=a[:,0,3],a[:,1,3];near=(x>-24)&(x<-12)&(y<0);keep=near|(rng.random(len(a))<.46);a=a[keep].copy();n=~near[keep];a[n,:3,:3]*=1.42;return a
if __name__=='__main__':
    o={k:spare(k,np.concatenate(v)) for k,v in out.items()};np.savez('/home/claude/ph/flora.npz',**o);import pickle;pickle.dump(STEMS,open('/home/claude/ph/stems.pkl','wb'))
    s=np.load('/home/claude/ph/sprigs.npz');n=sum(len(o.get('leaf_'+k,[]))*len(s[k+'_t']) for k in 'abc');print({k:len(v) for k,v in o.items()},'leaf tris',n)
