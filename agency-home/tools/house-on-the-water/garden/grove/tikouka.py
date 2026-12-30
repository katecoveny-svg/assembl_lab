"""Tī kōuka, the cabbage tree. A head is a length of stem with a couple of hundred sword leaves on it: the youngest a tight upright spear, the grown
ones standing out and arching over, the oldest hanging brown against the stem. A tree is a stout trunk that divides again and again, each limb making
for open air, with a head on every end."""
import numpy as np,math
from blades import Leaves,U,G,join,moved
def head(seed,tilt=0.,n=176,dead=34,L=.86,full=1.):
    """one head whose stem leans `tilt` radians towards +x. Everything hangs from the true vertical, so a leaning head droops on both sides."""
    r=np.random.default_rng(seed);a=np.array([math.sin(tilt),0,math.cos(tilt)]);e1=np.array([math.cos(tilt),0,-math.sin(tilt)]);e2=np.array([0,1.,0]);o=Leaves()
    stem=lambda s:a*s                    # metres along the stem from the middle of the head
    for i in range(n):
        u=(i+.5)/n;ph=i*2.39996+r.normal(0,.16);out=e1*math.cos(ph)+e2*math.sin(ph)
        th=math.radians(5+58*u**.62+48*u**2.6)+r.normal(0,.085);s=.15-.40*u**1.15;l=L*(.50+.50*min(1,(u/.24)**.7))*(1-.14*max(0,(u-.7)/.3))*r.normal(1,.075)
        d=a*math.cos(th)+out*math.sin(th);flat=math.sqrt(max(0,1-d[2]**2));old=max(0,(u-.55)/.45)
        droop=(.10+.62*flat*(.35+u)+.95*old**1.6*flat)*r.uniform(.70,1.35)+(.55 if r.random()<.10*u+.02 else 0);power=1.2+.9*r.random()+(1.6 if r.random()<.07 else 0)
        young=max(0,1-u/.20);hue=np.clip(.36+.30*young-.10*u+r.normal(0,.10),0,1);dry=np.clip(old**2.4*r.random()*.95+(r.random()<.05*u)*.6,0,1)
        o.add(stem(s)+out*(.028+.022*u),d,l,.0245*r.uniform(.82,1.18)*(.72+.28*min(1,u/.18)),droop,power,r.normal(0,.22),r.normal(0,.55),.30+.35*young,0,hue,r.uniform(.84,1.16)*(.94+.16*young),dry)
    for i in range(int(dead*full)):
        u=(i+.5)/max(1,dead);ph=i*2.39996+1.3+r.normal(0,.30);out=e1*math.cos(ph)+e2*math.sin(ph);s=-.24-.34*u*r.uniform(.6,1.2);th=math.radians(r.uniform(96,140));d=a*math.cos(th)+out*math.sin(th)
        o.add(stem(s)+out*.05,d,L*r.uniform(.60,.95),.0185*r.uniform(.7,1.15),r.uniform(3.2,7.5),.55+.4*r.random(),r.normal(0,.7),r.normal(0,1.7),.5,1,r.uniform(0,1),r.uniform(.70,1.25),1.)
    return o.done()
TILTS=(0.,.35,.70)
def hermite(p,q,a,b,n):
    t=np.linspace(0,1,n)[:,None];return (2*t**3-3*t**2+1)*p+(t**3-2*t**2+t)*a+(-2*t**3+3*t**2)*q+(t**3-t**2)*b
def tree(seed,H=7.5,fork=2.5,R=2.6,heads=26,tip=.047,lean=(0.,0.),stout=1.,flat=.80,gap=1.0):
    """limbs: list of dict(P points, r radii, level). ends: (place, tilt, turn, size) of every head"""
    r=np.random.default_rng(seed);az,le=lean;base=np.zeros(3);top=np.array([math.cos(az)*le,math.sin(az)*le,fork]);limbs=[];ends=[]
    # where the heads want to be: spread through the outside of an uneven dome, none crowding another
    zl=fork+(H-fork)*.34;zh=H-.55;zc=zl+(zh-zl)*.30;c=np.array([top[0]*1.5,top[1]*1.5]);A=[];w=r.random(4)*6.28
    def spot():
        z=zl+(zh-zl)*r.random()**.85;k=math.sqrt(max(0,1-((z-zc)/(zh-zc) if z>zc else (zc-z)/(zc-zl)*.75)**2));a=r.random()*6.283;q=R*k*(1+.16*math.sin(2*a+w[0])+.11*math.sin(3*a+w[1]))*(1-.62*r.random()**2.2);return np.array([c[0]+q*math.cos(a),c[1]+q*math.sin(a)*flat,z+.25*math.sin(a+w[2])])
    A.append(np.array([c[0]+r.normal(0,.3),c[1]+r.normal(0,.3),zh]))
    while len(A)<heads:
        Q=np.array([spot() for _ in range(26)]);D=np.linalg.norm(Q[:,None]-np.array(A)[None],axis=2).min(1);A.append(Q[D.argmax()])
    A=np.array(A);size=lambda n:tip*n**.43*stout
    def limb(p,q,d0,d1,r0,r1,level,on):
        # on: the limb this one carries straight on from, so the two are one piece. Otherwise it comes out of that limb's side.
        L=np.linalg.norm(q-p);n=max(5,int(L/.07)+2);P=hermite(p,q,d0*L*.9,d1*L*.85,n);t=np.linspace(0,1,n);P=P+(.030*L*np.sin(t*math.pi)**1.5)[:,None]*np.stack([np.sin(t*5.1+w[3]+level),np.cos(t*4.3+w[1]+level*2),0*t],1);s=t*L
        rad=r1*(1-.08*t)+(r0-r1)*np.exp(-(s/(r0*2.0))**1.3)
        if r1>tip*1.3:rad=rad*(1+.10*np.exp(-((L-s)/(r1*1.6))**2)*np.minimum(1,s/L*2))
        if on is None:x=np.clip(s/(r0*1.75),0,1);rad=rad*(.46+.54*x*x*(3-2*x))
        if on is None:on=dict(P=P,r=rad,level=level);limbs.append(on)
        else:on['P']=np.vstack([on['P'],P[1:]]);on['r']=np.concatenate([on['r'],rad[1:]])
        return U((P[-1]-P[-2])[None])[0],rad[-1],on
    def split(p,d,T,rad,level,mine):
        n=len(T);k=3 if n>=5 and r.random()<.42 else 2;V=U(T-p+[0,0,.2]);m=V[r.choice(n,k,replace=False)]
        for _ in range(7):
            j=(V@m.T).argmax(1);m=np.array([U(V[j==i].mean(0)[None])[0] if (j==i).any() else m[i] for i in range(k)])
        G_=[T[j==i] for i in range(k) if (j==i).any()];turn=[np.dot(U((g.mean(0)-p)[None])[0],d)+.10*len(g)/n for g in G_];main=int(np.argmax(turn))
        for i in sorted(range(len(G_)),key=lambda i:i!=main):
            g=G_[i];on=mine if i==main else None;s0=p if on else p-d*rad*1.25;r0=rad if on else rad*.84;aim=lambda v,k:d if on else U((d*.95+v*k*.75)[None])[0]
            if len(g)==1:
                q=g[0];off=U((q-p)[None])[0];d1=U((off*.75+np.array([0,0,1.05]))[None])[0];e,_,_=limb(s0,q,aim(off,.70),d1,r0,tip*r.uniform(.92,1.12),level+1,on);ends.append((q,math.acos(np.clip(e[2],-1,1)),math.atan2(e[1],e[0]),r.uniform(.80,1.14)));continue
            mid=g.mean(0)-p;near=np.linalg.norm(g-p,axis=1).min();l=max(.42,min(near*.62,np.linalg.norm(mid)*r.uniform(.38,.60)));v=U(mid[None])[0];q=p+U((v+[0,0,-.10])[None])[0]*l;rr=size(len(g))
            e,re,c_=limb(s0,q,aim(v,.75),U((v*.6+np.array([0,0,.62]))[None])[0],r0,rr,level+1,on);split(q,e,g,re,level+1,c_)
    r0=size(heads)*1.10;n=int(fork/.075)+4;t=np.linspace(0,1,n)[:,None];b=r.normal(0,.05,2);P=base+(top-base)*t+np.stack([b[0]*np.sin(t[:,0]*4.4),b[1]*np.sin(t[:,0]*3.7),0*t[:,0]],1);P=np.vstack([P[0]-[0,0,.30],P]);z=np.maximum(P[:,2],-.05)
    rad=r0*(1.08-.08*np.clip(z/fork,0,1))*(1+.16*np.exp(-z/.22)+.12*np.exp(-z/.07))*(1+.10*np.exp(-((fork-z)/(r0*1.6))**2));trunk=dict(P=P,r=rad,level=0);limbs.append(trunk);split(top,U((P[-1]-P[-3])[None])[0],A,rad[-1],0,trunk);return limbs,ends
