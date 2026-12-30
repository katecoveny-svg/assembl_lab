"""Light, traced. Every leaf is asked, near its foot and near its tip, above and below, what it sees: the photographed evening the house was traced under,
the garden lamps, the ground, and every other leaf with the light that one has. A leaf passes on part of what falls on it, so light goes through a head
the way it does through a real one. Everything is kept as light arriving, divided by pi."""
import numpy as np,cv2,math,time
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
U=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
import dusk2
# The evening the page shows: the photograph's own colours, at the strength of the light the house was traced under, its sun low behind the point (31 degrees
# round from inland, 4.6 up) and burning through as it does on the house.
_a,_e=math.radians(31.05),math.radians(4.6);SUN=np.array([math.sin(_a)*math.cos(_e),math.cos(_a)*math.cos(_e),math.sin(_e)]);CONE=math.cos(math.radians(16));_c=math.cos(math.radians(14));LEVEL=1.62;BURN=np.array([34.,20.5,8.6],np.float32)
def evening(d):
    L=dusk2.look(np.degrees(np.arctan2(d[:,0],d[:,1])),np.degrees(np.arcsin(np.clip(np.abs(d[:,2]),0,1))))*LEVEL;k=np.clip((d@SUN-_c)/(1-_c),0,1)[:,None].astype(np.float32);L=np.minimum(L,6.)+k*k*(3-2*k)*BURN
    return np.where((d[:,2]<0)[:,None],L*np.array([.30,.32,.34],np.float32),L)            # the water sends some of it back up
def frame(n):
    a=np.where(np.abs(n[:,2:3])<.9,np.array([[0,0,1.]]),np.array([[1.,0,0]]));x=U(np.cross(a,n));return x,np.cross(n,x)
class World:
    def __init__(s):s.V=[];s.T=[];s.part=[];s.R=[];s.X=[];s.n=0;s.k=0
    def add(s,P,T,part,refl,trans):
        """part: number of each triangle's part (0..m-1 of this mesh). refl, trans: colours of each part. trans None: solid, lit on its outside only. Gives back the first part's number."""
        first=s.n;s.V.append(np.asarray(P,np.float32));s.T.append(np.asarray(T,np.int32)+s.k);s.part.append(np.asarray(part,np.int32)+first);refl=np.atleast_2d(np.asarray(refl,np.float32));m=len(refl);s.R.append(refl);s.X.append(np.zeros((m,3),np.float32) if trans is None else np.atleast_2d(np.asarray(trans,np.float32)));s.k+=len(P);s.n+=m;return first
    def build(s):
        s.V=np.concatenate(s.V);s.T=np.concatenate(s.T);s.part=np.concatenate(s.part);s.R=np.concatenate(s.R);s.X=np.concatenate(s.X);t=s.V[s.T];s.Ng=U(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])).astype(np.float32);s.scene=rs.EmbreeScene();TriangleMesh(s.scene,s.V,s.T);s.out=None;return s
    def hit(s,o,d):return s.scene.run(o.astype(np.float32),d.astype(np.float32))
    def gather(s,P,N,rays,glow,seed,lamps=(),rad=None,want_dir=False,block=400000):
        """P(i,rays,rng) gives where each point's rays start; N the way it faces. rad: (light sent out by each part, front and back) from the pass before.
        Gives back sky (m,3), lamp (m,), and with want_dir the way each mostly comes from."""
        m=len(N);sky=np.zeros((m,3),np.float32);lam=np.zeros(m,np.float32);G=np.zeros((m,3),np.float32);LD=np.zeros((m,3),np.float32);rng=np.random.default_rng(seed);per=max(1,block//(rays+glow))
        for a in range(0,m,per):
            i=np.arange(a,min(m,a+per));n=N[i];k=len(i);x,y=frame(n)
            q=np.arange(rays)+.5;u1=(q[None]/rays+rng.random((k,1)))%1;u2=(q[None]*.6180339887+rng.random((k,1)))%1;r=np.sqrt(u1);w=2*np.pi*u2;d=x[:,None]*(r*np.cos(w))[...,None]+y[:,None]*(r*np.sin(w))[...,None]+n[:,None]*np.sqrt(np.maximum(0,1-u1))[...,None];o=P(i,rays,rng)+n[:,None]*.0025;d=d.reshape(-1,3).astype(np.float32);o=o.reshape(-1,3).astype(np.float32);h=s.hit(o,d);L=np.zeros((len(d),3),np.float32);l=np.zeros(len(d),np.float32);miss=h<0;v=evening(d[miss]);v[(d[miss]@SUN)>CONE]=0;L[miss]=v
            if rad is not None:
                g=~miss;t=h[g];p=s.part[t];front=(s.Ng[t]*d[g]).sum(1)<0;L[g]=np.where(front[:,None],rad[0][p],rad[1][p]);l[g]=np.where(front,rad[2][p],rad[3][p])
            sky[i]=L.reshape(k,rays,3).mean(1);lam[i]=l.reshape(k,rays).mean(1)
            if want_dir:G[i]=(d.reshape(k,rays,3)*(L@np.array([.3,.5,.2],np.float32)/np.maximum((d*np.repeat(n,rays,0)).sum(1),.12)).reshape(k,rays,1)).mean(1)
            if glow:
                # the low bright part of the sky gets rays of its own
                x,y=frame(SUN[None].repeat(k,0));q=np.arange(glow)+.5;c=1-(1-CONE)*((q[None]/glow+rng.random((k,1)))%1);r=np.sqrt(1-c*c);w=2*np.pi*((q[None]*.6180339887+rng.random((k,1)))%1);d=x[:,None]*(r*np.cos(w))[...,None]+y[:,None]*(r*np.sin(w))[...,None]+SUN*c[...,None];cs=np.maximum((d*n[:,None]).sum(2),0);d=d.reshape(-1,3).astype(np.float32);o=(P(i,glow,rng)+n[:,None]*.0025).reshape(-1,3).astype(np.float32);on=np.nonzero(cs.ravel()>0)[0];L=np.zeros((len(d),3),np.float32)
                if len(on):h=s.hit(o[on],d[on]);j=on[h<0];L[j]=evening(d[j])*cs.ravel()[j,None]*2*(1-CONE)
                sky[i]+=L.reshape(k,glow,3).mean(1)
                if want_dir:G[i]+=(d.reshape(k,glow,3)*(L@np.array([.3,.5,.2],np.float32)/np.maximum(cs.ravel(),.12)).reshape(k,glow,1)).mean(1)
            for x_,y_,z_,ax,ay,az,c0,e in lamps:
                o=P(i,4,rng)+n[:,None]*.0025;v=np.array([x_,y_,z_])-o+rng.normal(0,.02,o.shape);q2=(v**2).sum(2);v=v/np.sqrt(q2)[...,None];cs=-(v@np.array([ax,ay,az]));f=np.clip((cs-c0)/((1-c0)*.85),0,1);f=f*f*(3-2*f);face=np.maximum((v*n[:,None]).sum(2),0);on=np.nonzero(((f*face)>0).ravel())[0]
                if not len(on):continue
                b=s.scene.run(o.reshape(-1,3)[on].astype(np.float32),v.reshape(-1,3)[on].astype(np.float32),dists=(np.sqrt(q2).ravel()[on]-.05).astype(np.float32),query='OCCLUDED');open_=np.zeros(k*4,np.float32);open_[on]=b<0;g=(e*f/(q2+.02)*open_.reshape(k,4));lam[i]+=(g*face).mean(1);LD[i]+=(v*g[...,None]).mean(1)
        return (sky,lam,G,LD) if want_dir else (sky,lam)
