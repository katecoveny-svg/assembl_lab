# fronds.py  tree-fern and fern fronds as folded strips that wear the drawn leaflet. z up, y out along the frond
import numpy as np,math,sys;sys.path.insert(0,'/home/claude/thirty/make');import nz
unit=nz._u
class F:
    def __init__(s):s.p=[];s.n=[];s.c=[];s.t=[];s.u=[]
    def strip(s,at,wide,up,xs,hw,fold,col,ao,under=0.):
        b=len(s.p)
        for x in xs:
            c,w,n=at(x),wide(x),up(x)
            for y in(-1,0,1):s.p.append(c+w*hw*y-n*hw*fold*abs(y));s.n.append(unit(n+w*y*fold*1.4));s.u.append((x,.5+y*.5));k=1-under*(1-y)/2;s.c.append([*[v*(.72+.28*k) for v in col],ao(x)*k])
        for i in range(len(xs)-1):
            for j in range(2):a=b+i*3+j;s.t+=[[a,a+1,a+4],[a,a+4,a+3]]
    def rod(s,pts,r0,r1,col):
        # the frond's own stalk: it wears a plain corner of the leaflet's rib
        q=nz.S();nz.tube(q,pts,np.linspace(r0,r1,len(pts)),col,4);p,n,c,t=q.done();b=len(s.p);s.p+=list(p);s.n+=list(n);s.c+=[[*col,-1]]*len(p);s.t+=(t+b).tolist();s.u+=[(.012,.5)]*len(p)
    def done(s):return np.array(s.p),np.array(s.n),np.array(s.c,float),np.array(s.t),np.array(s.u)
def ponga(seed=3,L=2.35,pairs=31,dead=False):
    r=np.random.default_rng(seed);f=F();rib=(lambda t:np.array([0,L*(t-.10*t**3),L*(.30*t-.70*t**2.05)])) if not dead else (lambda t:np.array([.05*math.sin(t*5),L*(t-.05*t**3),-.18*L*t**2]));rib=nz.even(rib);f.rod([rib(t) for t in np.linspace(0,1,8)],.016,.003,(.135,.100,.048) if not dead else (.12,.075,.04))
    for i in range(pairs):
        t=.10+.893*(i+.5)/pairs;p=rib(t);q=unit(rib(min(1.0,t+.02))-rib(t-.02));u=unit(np.cross([1.,0,0],q));l=.53*math.sin(math.pi*min(1,.11+t*.925))**.70*(.95+.10*r.random())*(1 if not dead else .62);g0=.72+.50*r.random()
        for g in(-1,1):
            d=unit(np.array([g,0,0])*.93+q*(.34 if not dead else .75)-u*(.05+.09*r.random() if not dead else .5+.5*r.random()));sag=(.13+.10*r.random()) if not dead else .5;w=unit(q-d*(q@d));n=unit(np.cross(w,d))*(1 if np.cross(w,d)@u>0 else -1);tw=r.normal(0,.17);w=unit(w+n*tw);f.strip(lambda x:p+d*l*x-np.array([0,0,1.])*l*sag*x*x,lambda x:w,lambda x:unit(n+d*sag*x*1.6),(0,.5,1.),l*.088+.007,.24,(g0,g0,g0),lambda x:.62+.38*x,.62)
    return f.done()
def fern(seed=8,n=12):
    r=np.random.default_rng(seed);f=F()
    for i in range(n):
        ph=i*2.39996+r.normal(0,.2);L=.60+.30*r.random();th=.42+.62*(i/n)+.1*r.random();o=np.array([math.cos(ph),math.sin(ph),0]);sd=np.array([-math.sin(ph),math.cos(ph),0]);rib=nz.even(lambda t:o*L*math.sin(th)*(t+.25*t*t)+np.array([0,0,1.])*L*(math.cos(th)*t-.74*t**2.2));d=lambda x:unit(rib(min(1,x+.03))-rib(max(0,x-.03)));u=lambda x:(lambda v:v if v[2]>0 else -v)(unit(np.cross(sd,d(x))));g0=.85+.3*r.random();f.strip(rib,lambda x:sd,u,(0,.2,.45,.72,1.),L*.150,.22,(g0,g0,g0),lambda x:.35+.65*min(1,x*1.6))
    return f.done()
SHAPES={'pf':ponga(),'pfd':ponga(15,1.75,18,True),'fn_0':fern(8),'fn_1':fern(18,14)}
if __name__=='__main__':print({k:(len(v[0]),len(v[3])) for k,v in SHAPES.items()})
