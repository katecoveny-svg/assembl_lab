"""Nīkau, the palm of the north. A ringed trunk, a swollen green shaft made of the feet of its leaves, and fronds held up off it like the feathers of a
shuttlecock: a stiff rib, and on each side sixty long narrow leaflets, close enough to shut out the light, that rise, fold and hang at their tips."""
import numpy as np,math
from blades import Leaves,U,G
ANGLES=(7.,17.,28.,39.,51.)            # how far each class of frond leans from upright
def frond(seed,lean,L=2.55,pairs=62):
    """one frond, setting off towards +x, `lean` degrees from upright. Weight acts straight down, so an outer frond arches and an inner one stands."""
    r=np.random.default_rng(seed);o=Leaves();le=math.radians(lean);d=np.array([math.sin(le),0,math.cos(le)]);n=24;t=(np.arange(n)+.5)/n;q=U(d+G*((.10+.40*math.sin(le))*t**2.4)[:,None]);P=np.vstack([[0,0,0],np.cumsum(q,0)*L/n]);B,T=P[0],P[-1];C=2*P[n//2]-.5*(B+T)
    rib=lambda u:(1-u)**2*B+2*u*(1-u)*C+u*u*T;run=lambda u:U((2*(1-u)*(C-B)+2*u*(T-C))[None])[0];y=np.array([0,1.,0])
    # the rib, seen from any side
    for a,w in((0.,.021),(math.pi/2,.017)):
        s=y*math.cos(a)+np.cross(run(0),y)*math.sin(a);e=y*math.cos(a)+np.cross(run(1),y)*math.sin(a);f=o.d
        for k,v in zip(('B','C','T','S0','S1','w','keel','kind','hue','tone','dry'),(B,C,T,s,e,w,.2,6,1.,1.55,0.)):f[k].append(v)
    old=max(0,(lean-30)/30)
    for i in range(pairs):
        u=.075+.915*((i+.5)/pairs)**.94;p=rib(u);q=run(u);up=np.cross(q,y);up=up if up[0]<0 or up[2]>0 else -up;up=U((up-q*np.dot(up,q))[None])[0]
        if np.dot(up,[-math.cos(le),0,math.sin(le)])<0:up=-up
        k=(.55+.45*min(1,u/.20))*(1-max(0,(u-.52)/.48)**1.9*.66)
        for g in(-1,1):
            a=math.radians(50-30*u)+r.normal(0,.030);v=(.52-.22*u)*(1-.40*old)+r.normal(0,.05);d=U((y*g*math.sin(a)*math.cos(v)+q*math.cos(a)+up*math.sin(v))[None])[0];l=.98*k*r.normal(1,.045)
            o.add(p+y*g*.010,d,l,.0245*r.uniform(.86,1.12)*(.80+.20*min(1,u/.2)),(.12+.14*u+.42*old+.22*abs(d[0]*d[0]+d[1]*d[1]))*r.uniform(.7,1.35),2.1+1.0*r.random(),g*r.normal(.18,.10),g*r.normal(.35,.25),.42,2,np.clip(.42-.25*old+r.normal(0,.13),0,1),r.uniform(.86,1.14),float(np.clip(old*r.random()**3+(r.random()<.03)*.7,0,1)),across=q*g)
    return o.done()
def spray(seed,ripe=False):
    """the flower spray, straight out of the ring where a leaf fell: a short thick stalk and thirty-odd branching strings"""
    r=np.random.default_rng(seed);o=Leaves()
    for a in(0,1):o.add([-.02,0,.02],[.8,0,.25],.20,.016,.9,1.,a*1.57,0,.1,3,.1,.9,.35)
    for i in range(54):
        t=.35+.65*r.random();w=r.normal(0,.95);b=np.array([.15*t,.02*w,.045*t]);d=np.array([math.cos(w)*.9,math.sin(w)*.9,.42-.9*r.random()]);o.add(b,d,r.uniform(.20,.42),r.uniform(.0052,.0085),r.uniform(.7,1.9),1.2,r.random()*3,0,.1,5,r.random() if not ripe else 0.,r.uniform(.75,1.2),1. if ripe else r.random()*.35)
    return o.done()
def palm(seed,H,r0=.118):
    """trunk (P, r), shaft (P, r), fronds [(class, turn, size)], sprays [(turn, down, size)]; all from the foot of the trunk"""
    r=np.random.default_rng(seed);b=r.normal(0,.07,2);n=int(H/.09)+3;t=np.linspace(0,1,n)[:,None];top=np.array([b[0]*2,b[1]*2,H]);P=np.array([0,0,0.])+(top)*t+np.stack([b[1]*np.sin(t[:,0]*3.0),b[0]*np.sin(t[:,0]*3.4),0*t[:,0]],1);P=np.vstack([[P[0,0],P[0,1],-.3],P]);z=np.maximum(P[:,2],-.04);R=r0*(1.0-.10*np.clip(z/H,0,1))*(1+.34*np.exp(-z/.13)+.10*np.exp(-z/.6))
    up=U((P[-1]-P[-4])[None])[0];s=np.array([-.03,.0,.03,.08,.16,.26,.38,.50,.62,.74,.84,.94]);sh=dict(P=top+up*s[:,None],r=r0*np.array([.86,1.02,1.22,1.46,1.66,1.70,1.56,1.32,1.08,.88,.74,.62]),level=1)
    m=16;F=[]
    for i in range(m):
        u=(i+.5)/m;a=4+50*u**1.1+r.normal(0,2.2);F.append((a,i*2.39996+r.normal(0,.12),(.80+.30*min(1,u*2.2))*r.uniform(.94,1.06),.90-.12*u))
    S=[(r.random()*6.28,.0,1.0,False),(r.random()*6.28,.12,.95,True)]
    return dict(P=P,r=R,level=0),sh,F,S,top,up
