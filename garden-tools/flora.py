# flora.py  the planting, each plant drawn leaf by leaf at its real size. z up, metres. Colours are how much light a leaf gives back.
import sys,math;sys.path.insert(0,'/home/claude/thirty/make')
import numpy as np,nz,fronds,reeds
from nz import S,blade,tube,hair,star,_u
A=np.array
def ell(x,a=.42,e=2.0,b=3.2):return min(1,x*b)**.7*(1-max(0,(x-a)/(1-a))**e) # an oval leaf: opens fast, widest before the middle, closes round
def daisy(s,p,f,k,r,ray=(.80,.79,.75),eye=(.62,.40,.045),n=21):
    # white rays round a gold middle
    f=_u(A(f,float));a=_u(np.cross(f,[.31,.9,.2]));b=np.cross(f,a);P=[];N=[];C=[];T=[];w0=r.random()*6.28
    for i in range(n):
        w=w0+i*2*math.pi/n+r.normal(0,.04);v=a*math.cos(w)+b*math.sin(w);u=np.cross(f,v);l=k*(.93+.12*r.random());d=f*k*(.10*r.normal()-.10);q=len(P);P+=[p+v*k*.24-u*k*.040,p+v*k*.24+u*k*.040,p+v*l*.78+u*k*.074+d*.7,p+v*l+d,p+v*l*.78-u*k*.074+d*.7];N+=[_u(f+v*.25)]*5;c=A(ray)*(.92+.12*r.random());C+=[[*(c*.86),.9],[*(c*.86),.9],[*c,1.],[*c,1.],[*c,1.]];T+=[[q,q+1,q+2],[q,q+2,q+4],[q+4,q+2,q+3]]
    q=len(P);m=9;P.append(p+f*k*.15);N.append(f);C.append([*(A(eye)*1.15),1.])
    for ring,h in((.17,.12),(.29,.035)):
        for i in range(m):w=i*2*math.pi/m;v=a*math.cos(w)+b*math.sin(w);P.append(p+v*k*ring+f*k*h);N.append(_u(f+v*1.1));C.append([*(A(eye)*(1. if ring<.2 else .72)),1.])
    for i in range(m):j=(i+1)%m;T+=[[q,q+1+i,q+1+j],[q+1+i,q+1+m+i,q+1+m+j],[q+1+i,q+1+m+j,q+1+j]]
    s.add(P,N,C,T)
def rockdaisy(seed=1,heads=27,R=.35,flowers=15):
    # Marlborough rock daisy: leathery leaves with a felted edge in rosettes that make a mound, and big white daisies on stout stalks
    r=np.random.default_rng(seed);s=S();tops=[]
    for i in range(heads):
        z=1-(i+.5)/heads*1.02;a=i*2.39996+r.normal(0,.2);q=math.sqrt(max(0,1-z*z));o=_u(A([q*math.cos(a),q*math.sin(a),z+.10]));p=A([o[0]*R*.80,o[1]*R*.80,.035+max(o[2],.02)*R*.74]);tops.append((p,o));e1=_u(np.cross(o,[.2,.5,.9]));e2=np.cross(o,e1);n=9;tube(s,[p*A([.35,.35,.2]),p*A([.75,.75,.7]),p],[.011,.009,.007],(.15,.115,.075),4)
        for j in range(n):
            w=j*2.39996+r.random();t=(j+.5)/n;v=e1*math.cos(w)+e2*math.sin(w);d=_u(v*math.sin(.35+1.15*t)+o*math.cos(.35+1.15*t)*1.0+A([0,0,.12]));L=(.080+.070*t)*(.88+.24*r.random());g=.82+.36*r.random();young=1-t;c=A([.078,.112,.052])*g*(1+.5*young);blade(s,p+v*.008,d,L,L*.225,.10+.16*r.random(),c,c*1.18,4,.22,(.62,1.),0,r,lambda x:ell(x,.46,2.3,3.0))
    for i in range(flowers):
        p,o=tops[int((i+.5)/flowers*heads*.66)];d=_u(o*.55+A([r.normal(0,.22),r.normal(0,.22),1.]));H=.15+.10*r.random();f=lambda t:p+o*.02+d*H*t+A([0,0,.02])*t*t;tube(s,[f(t) for t in(0,.5,1.)],[.0042,.0040,.0046],(.36,.35,.27),4);q=f(1.);n_=_u(d+A([r.normal(0,.25),r.normal(0,.25),.1]))
        if r.random()<.80:daisy(s,q,n_,.036*(.88+.24*r.random()),r)
        else:tube(s,[q-d*.004,q+d*.007,q+d*.017,q+d*.023],[.004,.0115,.0105,.003],(.42,.40,.31),7)
    return s.done()
def hebe(seed=2,R=.42,stems=136,flowers=.60,big=1.,tint=(.300,.215,.520)):
    # a hebe: a close round bush, its small leaves in four neat rows up every stem, each stem ending in a violet brush
    r=np.random.default_rng(seed);s=S()
    for i in range(stems):
        z=1-(i+.5)/stems*1.12;a=i*2.39996+r.normal(0,.2);q=math.sqrt(max(0,1-z*z));o=_u(A([q*math.cos(a),q*math.sin(a),z]));m=(1+.10*math.sin(3*a+seed)+r.normal(0,.05));tip=A([o[0]*R*m,o[1]*R*m,.14+max(o[2],-.05)*R*.92*m+.10*R]);foot=A([o[0]*R*.16,o[1]*R*.16,.05]);rt=lambda t:foot*(1-t)+tip*t+A([o[0],o[1],0])*R*.18*math.sin(t*math.pi)*.8;tube(s,[rt(t) for t in(0,.5,1.)],[.0062,.0045,.0028],(.17,.13,.075),3);n=7
        for j in range(n):
            t=.42+.58*(j+.6)/n;p=rt(t);d=_u(rt(min(1.02,t+.03))-rt(t-.03));e1=_u(np.cross(d,[.13,.2,.97]));e2=np.cross(d,e1);w=(j%2)*math.pi/2+i
            for g in(0,math.pi):v=e1*math.cos(w+g)+e2*math.sin(w+g);y=j/n;k=.80+.4*r.random();c=(A([.068,.112,.040])*(1-y*.45)+A([.135,.195,.062])*y*.45)*k;blade(s,p,_u(v*(1.02-.45*y)+d*(.42+.55*y)),.056*big*(.86+.28*r.random())*(1-.30*y),.0118*big,.10,c,c*1.25,2,.18,(.45+.35*y,1.),0,r,lambda x:ell(x,.40,1.8,4.))
        if o[2]>-.02 and r.random()<flowers:
            d=_u(_u(rt(1.)-rt(.9))*.8+A([0,0,.45])+r.normal(0,.12,3));L=.072+.036*r.random();e1=_u(np.cross(d,[.13,.2,.97]));e2=np.cross(d,e1);P=[];N=[];C=[];T=[];age=r.random();m=46
            for j in range(m):
                u=(j+.5)/m;w=j*2.39996;v=e1*math.cos(w)+e2*math.sin(w);rad=.0125*(1-.55*u**1.6);p=rt(1.)+d*L*(.10+u)+v*rad*.45;x=_u(np.cross(v,d)+r.normal(0,.3,3));l=.0092*(1.1-.45*u);c=(A(tint)*(1-.0*u)*(1-.55*max(0,age-u*.9)) + A([.60,.56,.70])*.55*max(0,age-u*.9))*(.82+.36*r.random());k=len(P);P+=[p-x*l*.55,p+x*l*.55,p+v*l*1.25+d*l*.5];N+=[_u(v+d*.4)]*3;C+=[[*(c*.8),.85],[*(c*.8),.85],[*c,1.]];T.append([k,k+1,k+2])
            s.add(P,N,C,T);tube(s,[rt(1.),rt(1.)+d*L*1.05],[.0022,.0012],(.17,.16,.10),3)
    return s.done()
def libertia(seed=3,fans=13,stalks=8):
    # mīkoikoi, the NZ iris: stiff narrow fans, and white three-petalled flowers held clear above them
    r=np.random.default_rng(seed);s=S()
    for i in range(fans):
        a=r.random()*6.283;q=.13*math.sqrt(r.random());o=A([q*math.cos(a),q*math.sin(a),0]);w=r.random()*math.pi;ax=A([math.cos(w),math.sin(w),0])
        for j in range(6):
            x=(j-2.5)/2.5;d=_u(ax*x*.52+A([math.cos(a),math.sin(a),0])*(.10+q*1.2)+A([0,0,1.])+r.normal(0,.05,3));g=.82+.36*r.random();dry=r.random()<.06;c=A([.085,.128,.045])*g if not dry else A([.27,.185,.09])*g;blade(s,o+ax*x*.018,d,(.36+.20*r.random())*(1-.18*abs(x)),.0062,.10+.20*r.random()**2,c,c*1.30 if not dry else c,4,.35,(.25,1.),r.normal(0,.3)+math.pi/2)
    for i in range(stalks):
        a=r.random()*6.283;o=A([.07*math.cos(a),.07*math.sin(a),0]);H=.60+.18*r.random();le=.08+.18*r.random();f=lambda t:o+A([math.cos(a)*le*t*t,math.sin(a)*le*t*t,H*t]);tube(s,[f(t) for t in(0,.4,.75,1.)],[.0034,.0030,.0024,.0014],(.13,.17,.065),4)
        for j in range(9):
            t=.56+.44*j/8;p=f(t);w=a+j*2.4;v=_u(A([math.cos(w),math.sin(w),.75]));l=.050*(1.25-.75*(t-.56)/.44)
            for k in range(2):
                c=p+v*l*(.55+.45*k)+r.normal(0,.007,3);tube(s,[p,c],[.0012,.0009],(.15,.19,.08),3);n=_u(v*.7+A([r.normal(0,.4),r.normal(0,.4),.6]));e1=_u(np.cross(n,[.3,.5,.8]));e2=np.cross(n,e1);P=[];T=[];w0=r.random()*6.28;z=.0155*(.85+.3*r.random())
                for m in range(3):b=w0+m*2.0944;x=e1*math.cos(b)+e2*math.sin(b);y=np.cross(n,x);q=len(P);P+=[c,c+x*z*.62-y*z*.46+n*.002,c+x*z*1.05,c+x*z*.62+y*z*.46+n*.002];T+=[[q,q+1,q+2],[q,q+2,q+3]]
                s.add(P,[n]*12,[[.80,.79,.76,1.]]*12,T);tube(s,[c+n*.001,c+n*.005],[.0022,.0012],(.62,.48,.08),3)
    return s.done()
def forgetmenot(seed=4,leaves=24,heads=8):
    # Chatham Island forget-me-not: great glossy pleated leaves, and domes of blue flowers with paler rims
    r=np.random.default_rng(seed);s=S()
    for i in range(leaves):
        t=(i+.5)/leaves;a=i*2.39996+r.normal(0,.15);th=.12+.62*t;o=A([math.cos(a),math.sin(a),0]);R=(.105+.045*r.random())*(.80+.35*t);H=.15+.24*(1-t**1.3)*(.9+.2*r.random());out=.08+.40*t;c0=A([out*o[0]*.72,out*o[1]*.72,H]);tube(s,[o*.03,A([c0[0]*.6,c0[1]*.6,H*.72]),c0],[.010,.009,.007],(.15,.21,.075),5);f=_u(o*math.sin(th)+A([0,0,math.cos(th)]));y=_u(o-f*(o@f));x=np.cross(y,f);g=.84+.32*r.random();c=A([.066,.128,.034])*g;P=[];N=[];C=[];T=[];nr,na=4,18
        for j in range(nr+1):
            u=j/nr
            for k in range(na+1):
                w=(k/na*2-1)*math.pi*.965;rr=R*(1-.20*math.cos(w)*0+.12*math.cos(w))*(1+.05*math.cos(9*w)*u);pl=math.cos(k*math.pi)*.0042*u*(R/.13);cup=.34*R*u*u*(.6)-.42*R*max(0,math.cos(w))*u**2.4;P.append(c0+(y*math.cos(w)+x*math.sin(w))*rr*u+f*(pl+cup-.02*R));N.append(_u(f-(y*math.cos(w)+x*math.sin(w))*u*.35+np.cross(f,y*math.cos(w)+x*math.sin(w))*(.26 if k%2 else -.26)*min(1,u*2)));C.append([*(c*(1.0+.22*u)),.72+.28*u])
        for j in range(nr):
            for k in range(na):q=j*(na+1)+k;T+=([[q,q+na+1,q+na+2],[q,q+na+2,q+1]] if j else [[q,q+na+1,q+na+2]])
        s.add(P,N,C,T)
    for i in range(heads):
        a=i*2.39996+.7;q=.05+.19*math.sqrt(r.random());H=.46+.12*r.random();p=A([q*math.cos(a),q*math.sin(a),H]);tube(s,[p*A([.35,.35,.1]),p*A([.8,.8,.6]),p],[.0075,.0065,.0055],(.14,.20,.075),5);R=.050+.016*r.random();n=34
        for j in range(n):
            z=1-(j+.5)/n*.96;w=j*2.39996;k=math.sqrt(1-z*z);f=_u(A([k*math.cos(w),k*math.sin(w),z+.10]));c=p+A([f[0]*R,f[1]*R,f[2]*R*.78]);e1=_u(np.cross(f,[.3,.5,.8]));e2=np.cross(f,e1);P=[];C=[];T=[];w0=r.random()*6.28;l=.0088*(.9+.2*r.random());b=A([.085,.150,.560])*(.80+.4*r.random());tube(s,[p,c],[.0012,.0010],(.15,.20,.09),3)
            for m in range(5):v=e1*math.cos(w0+m*1.2566)+e2*math.sin(w0+m*1.2566);y=np.cross(f,v);q_=len(P);P+=[c,c+v*l*.72-y*l*.50,c+v*l*1.08,c+v*l*.72+y*l*.50];C+=[[*(b*.55),1.],[*b,1.],[*(b*.5+A([.32,.36,.52])),1.],[*b,1.]];T+=[[q_,q_+1,q_+2],[q_,q_+2,q_+3]]
            s.add(P,[f]*20,C,T)
    return s.done()
def manuka(j=4,seed=5,cards=420):
    # mānuka: an airy upright bush. its sprays of tiny leaves and open flowers are drawn on folded cards
    t=np.load('/home/claude/thirty/data/bush.npy',allow_pickle=True)[j];c=t['card'];r=np.random.default_rng(seed);o=r.permutation(len(c['s']))[:cards];a,d,u,s=c['at'][o],c['d'][o],c['up'][o],c['s'][o]*math.sqrt(len(c['s'])/cards)**.6;sd=np.cross(d,u);out=c['out'][o];pic=c['pic'][o];W=.46;n=len(a)
    P=np.stack([a+d*s[:,None]*x+sd*s[:,None]*y*W+u*s[:,None]*z for x,y,z in((0,-1,.06),(0,0,-.05),(0,1,.06),(1,-1,-.02),(1,0,-.06),(1,1,-.02))],1);N=np.stack([_u(u*.8+out*.75+sd*y*.35) for y in(-1,0,1,-1,0,1)],1);uv=np.stack([np.stack([((pic%2)+(.02+.96*x))/2,((pic//2)+(.5+y*.45))/2],1) for x,y in((0,-1),(0,0),(0,1),(1,-1),(1,0),(1,1))],1)
    H=1.55;P=P*A([.62/.33,.62/.33,H/1.05]);b=np.arange(n)[:,None]*6;T=(b[...,None]+A([[0,1,4],[0,4,3],[1,2,5],[1,5,4]])[None]).reshape(-1,3);q=np.linalg.norm(a*A([1,1,.6]),axis=1);C=np.ones((n*6,4));C[:,3]=np.repeat(np.clip(.35+.75*np.linalg.norm(a[:,:2],axis=1)/.30+.35*a[:,2],.35,1),6);k=S();L=sorted(t['limbs'],key=lambda l:-t['rad'][l[min(1,len(l)-1)]])[:14]
    for l in L:
        l=np.array(l)[np.unique(np.r_[0:len(l):2,len(l)-1])]
        if len(l)>1:tube(k,t['X'][l]*A([.62/.33,.62/.33,H/1.05]),np.maximum(t['rad'][l]*1.2,.0022),(.17,.125,.09),5,.7)
    p,nn,cc,tt=k.done();m=len(p);return (np.concatenate([P.reshape(-1,3),p]),np.concatenate([N.reshape(-1,3),nn]),np.concatenate([C,cc]),np.concatenate([T,tt+n*6])),np.concatenate([uv.reshape(-1,2),np.full((m,2),-1.)])
def tussock(seed=6,n=250):
    # red tussock: a tall copper fountain, never still
    r=np.random.default_rng(seed);s=S()
    for i in range(n):
        a=r.random()*6.283;le=.06+.58*math.sqrt(r.random());o=A([math.cos(a),math.sin(a),0])*.075*math.sqrt(r.random());d=[math.sin(le)*math.cos(a),math.sin(le)*math.sin(a),math.cos(le)];g=.78+.44*r.random();b=r.random();hair(s,o,d,.78+.42*r.random(),.0024,.48+.62*r.random(),A([.140,.098,.044])*g,(A([.370,.150,.070])*b+A([.310,.185,.090])*(1-b))*g,7,r,(.22,1.))
    return s.done(),s.side()
def sedge(seed=10,n=210):
    # Carex testacea: a mop of leaves as fine as hair, olive where it is shaded, orange where the sun has been
    r=np.random.default_rng(seed);s=S()
    for i in range(n):
        a=r.random()*6.283;le=.08+.74*math.sqrt(r.random());o=A([math.cos(a),math.sin(a),0])*.055*math.sqrt(r.random());d=[math.sin(le)*math.cos(a),math.sin(le)*math.sin(a),math.cos(le)];g=.8+.4*r.random();b=r.random();hair(s,o,d,.48+.34*r.random(),.0022,.62+.66*r.random(),A([.098,.108,.036])*g,(A([.400,.165,.050])*b+A([.255,.170,.055])*(1-b))*g,7,r,(.22,1.))
    return s.done(),s.side()
def oioi(seed=7,n=150):
    # oioi: a stand of jointed rushes, blue-green going to bronze
    P,N,C,Sd,T=reeds.clump(seed,n,1.02,4);t,tone,dry=C[:,0:1],C[:,1:2],C[:,2:3];c=(A([.082,.118,.066])*(1-t)+A([.150,.160,.085])*t)*tone;c=c*(1-dry*.8)+A([.300,.200,.095])*tone*dry*.8;P=np.asarray(P,float);q_=np.linalg.norm(P[:,:2],axis=1,keepdims=True);P[:,:2]*=1.35*np.minimum(1,.42/np.maximum(q_*1.35,1e-6));return (P,N,np.concatenate([c,.28+.72*np.minimum(1,t*1.7)],1),T),Sd
def tint(shape,k,add=(0,0,0)):p,n,c,t=[np.asarray(q) for q in shape];c=c.astype(float).copy();c[:,:3]=np.clip(c[:,:3]*k+np.array(add),0,1);return p,n,c,t
def shapes():
    # each kind: its shape, how its hairs lie (if it has any), and whether it wears the drawn frond
    O={};put=lambda k,s,side=None,uv=None:O.__setitem__(k,dict(s=[np.asarray(q) for q in s],side=side,uv=uv))
    for k in('fn_0','fn_1'):P,N,C,T,U=fronds.SHAPES[k];C=C.copy();st=C[:,3]<0;C[:,:3]=np.where(st[:,None],C[:,:3],C[:,:3]*.68);C[:,3]=np.where(st,0,.05+.95*C[:,3]);put(k,(P,N,C,T),uv=U)
    put('mt_0',nz.mat(42,104,0,.27,True));put('mt_1',nz.mat(52,98,0,.27,True))
    put('hk_0',nz.harakeke(4,62,3));put('hk_1',nz.harakeke(9,54,1));dark=A([1.35,.62,.80]);put('hb_0',tint(nz.harakeke(14,46,1),dark,(.012,.0,.004)));put('hb_1',tint(nz.harakeke(19,40,0),dark,(.012,.0,.004)))
    put('rr_0',nz.rengarenga(9,4));put('rr_1',nz.rengarenga(19,2,20));put('rd_0',rockdaisy(1));put('rd_1',rockdaisy(11,24,.33,17));put('he_0',hebe(2));put('he_1',hebe(12,.39,120,.70));put('lb_0',libertia(3));put('lb_1',libertia(13,11,10));put('fm_0',forgetmenot(4));put('fm_1',forgetmenot(14,20,6));a,b=manuka(4,5);put('mk_0',a,uv=b);a,b=manuka(4,15);put('mk_1',a,uv=b)
    for k,sd,n in(('cx_0',10,210),('cx_1',31,185)):a,b=sedge(sd,n);put(k,a,b)
    a,b=tussock();put('tu_0',a,b);a,b=tussock(16,220);put('tu_1',a,b);a,b=nz.toetoe(11,120,8);put('tt_0',a,b);a,b=nz.toetoe(23,115,6);put('tt_1',a,b);a,b=oioi();put('oi_0',a,b);a,b=oioi(17,130);put('oi_1',a,b)
    return O
if __name__=='__main__':
    import time;t=time.time();O=shapes();print({k:(len(v['s'][0]),len(v['s'][3]),v['s'][0].max(0).round(2).tolist()) for k,v in O.items()},round(time.time()-t,1),'s')
