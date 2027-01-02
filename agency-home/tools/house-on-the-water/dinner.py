# Dinner, laid for six: stoneware, linen, steel, glass, bread, salad and candles, at real sizes. Everything here has its own finish
# names (d_...), because the table is lit by a small sharp light picture of its own (table.py) and not with the rest of the house.
# metres; x along the front, y away from the water, z up. Import after everyday.
from kit import *
import everyday as ev
from everyday import put,turned,sheet,unit,leaf,grid_normals,finer
F=ev.F;TABLE=F+.74;RUN=.0024                       # the top of the table, and the runner lying on it
X0,X1,Y0,Y1=5.5,8.5,.02,1.042
FIN_DINNER={'d_plate':((.62,.60,.56),.24,0),'d_steel':((.60,.585,.56),.20,1),'d_wine':((.105,.008,.016),.06,0),'d_wax':((.80,.72,.58),.50,0),'d_linen':((.50,.50,.50),.95,0),
'd_crust':((.50,.50,.50),.75,0),'d_leaf':((.130,.190,.070),.42,0),'d_wood':((.30,.165,.085),.40,0),'d_bottle':((.020,.040,.020),.05,0),'d_brass':((.62,.42,.18),.24,1),'d_wick':((.012,.012,.013),.8,0),'d_crystal':((.6,.6,.6),.02,0)}
tn=lambda r,g,b,base:np.array([r,g,b],float)/np.array(base,float)
plate_=lambda r,g,b:tn(r,g,b,(.62,.60,.56));mid=lambda r,g,b:tn(r,g,b,(.50,.50,.50))
rnd=np.random.default_rng(61)
WHEN={};PIECES=0   # finish: [(first chunk, last chunk, when, which piece)]
class lay:
    def __init__(s,when):s.when=when
    def __enter__(s):s.a={k:len(p.v) for k,p in parts.items() if p};return s
    def __exit__(s,*e):
        global PIECES
        for k,p in parts.items():
            if p and k.startswith('d_') and len(p.v)>s.a.get(k,0):WHEN.setdefault(k,[]).append((s.a.get(k,0),len(p.v),s.when,PIECES))
        PIECES+=1
def loft(mat,S,sides=8,tone=1.):
    # flat bars that swell and taper: each section is where it is, half its width, half its thickness; the width runs across x
    vs=[];fs=[]
    for (y,z,w,t,*x) in S:
        for j in range(sides):a=(j+.5)/sides*2*math.pi;vs.append([(x[0] if x else 0)+w*math.cos(a),y,z+t*math.sin(a)])
    n=len(S)
    for i in range(n-1):
        for j in range(sides):k=(j+1)%sides;fs.append((i*sides+j,(i+1)*sides+j,(i+1)*sides+k,i*sides+k))
    fs.append(tuple(range(sides)));fs.append(tuple((n-1)*sides+j for j in range(sides))[::-1]);v=np.array(vs)
    # face outwards whichever way it was drawn
    q=v[list(fs[sides//2])];c=v.mean(0);nn=np.cross(q[1]-q[0],q[2]-q[0])
    if np.dot(nn,q.mean(0)-[v[:,0].mean(),q.mean(0)[1],q.mean(0)[2]*0+S[0][1]])<0 and False:fs=[f[::-1] for f in fs]
    out(mat,v,fs,tone)
OAT=plate_(.55,.505,.44);OATIN=plate_(.585,.54,.475);DEEP=plate_(.050,.098,.128);DEEPIN=plate_(.060,.118,.150);SPECK=plate_(.40,.34,.28)
def plate(r,h,outside,inside,edge,sides=40):
    k=r/.138
    P=[(0,.003),(.068*k,.003),(.071*k,0),(.077*k,0),(.080*k,.0035),(.108*k,.0095),(.129*k,h*.73),(.1375*k,h*.95),(.1385*k,h),(.1365*k,h+.0006),(.129*k,h*.86),(.110*k,.0135),(.086*k,.0088),(.045*k,.0076),(0,.0074)]
    turned('d_plate',(0,0,0),P,sides,1,[np.ones(3)*outside]*7+[np.ones(3)*edge]*3+[np.ones(3)*inside]*5)
def napkin(c,turn,tone,W=.098,L=.205,seed=0):
    # folded in thirds and in half, set down by hand: soft along the fold, a little lifted at the open edge
    g=np.random.default_rng(seed);nu,nv=13,9;q=g.uniform(0,6.28,4);tone=np.asarray(tone,float)
    with put(c,turn):
        for lay,(dz,dx,dy,k) in enumerate(((0,0,0,.93),(.0052,.0035,-.004,1.))):
            U=np.linspace(-1,1,nu);V=np.linspace(-1,1,nv);P=np.zeros((nu+2,nv+2,3))
            for i in range(nu+2):
                for j in range(nv+2):
                    u=U[min(max(i-1,0),nu-1)];v=V[min(max(j-1,0),nv-1)];rim=(i in(0,nu+1)) or (j in(0,nv+1))
                    z=.0056+.0016*math.sin(2.3*u+q[0])*math.cos(1.9*v+q[1])+.0011*math.sin(5*u*v+q[2])+.0030*max(0,v)**3-.0012*(abs(u)**6)
                    P[i,j]=(dx+v*W/2*(1+.012*math.sin(3*u+q[3])),dy+u*L/2*(1+.010*math.sin(2.6*v+q[1])),dz+(0 if rim else z))
            as_form('napkin',wide=W,long=L,q=q.tolist(),lift=dz,tone=(tone*k).tolist());FORM[0]['at'][:,3]=(dx,dy,0);T=np.ones((nu+2,nv+2,3))*tone*k;T[[0,1,-1,-2]]*=.93;hem=np.zeros((nu+2,nv+2),bool);hem[2:4]=1;hem[-4:-2]=1;T[hem]*=.80;sheet('d_linen',P,T)
def fork():
    z=lambda y:.0016+.0052*math.sin(min(1,max(0,y/.155))*math.pi)*.55+(.0085*max(0,(y-.150)/.05)**1.5)
    loft('d_steel',[(y,z(y),w,t) for y,w,t in((0,.0030,.0009),(.004,.0062,.0013),(.022,.0066,.0014),(.055,.0046,.0015),(.095,.0029,.0017),(.122,.0030,.0016),(.137,.0072,.0012),(.150,.0118,.0010),(.160,.0122,.0009))])
    for x in(-.0098,-.0033,.0033,.0098):loft('d_steel',[(y,z(y),.0021-.0011*(y-.158)/.045,.0009,x) for y in(.158,.172,.188,.203)],6)
def knife():
    loft('d_steel',[(y,.0030 if y<.112 else .0044-.0024*(y>.2),w,t) for y,w,t in((0,.0035,.0016),(.003,.0060,.0024),(.030,.0066,.0028),(.080,.0052,.0026),(.108,.0042,.0024),(.114,.0072,.0012),(.140,.0092,.0010),(.190,.0100,.0009),(.215,.0078,.0008),(.230,.0032,.0007),(.234,.0008,.0005))])
def wineglass(c,fill=.52,h=.212,k=1.):
    # one thin skin: foot, stem, bowl. The wine is a solid shape inside it.
    B=[(.0,.0022),(.012,.0026),(.028,.0012),(.0365,.0004),(.0368,.0016),(.026,.0032),(.010,.0066),(.0044,.0135),(.0034,.030),(.0033,.070),(.0044,.082),(.0125,.0905),(.0245,.1010),(.0350,.1180),(.0402,.1380),(.0400,.1560),(.0370,.1790),(.0328,.2000),(.0302,h)]
    turned('d_crystal',c,[(r*k,z) for r,z in B],28);bowl=B[11:]
    top=.0905+(h-.0905)*fill*.62;R_=lambda z:np.interp(z,[b[1] for b in bowl],[b[0] for b in bowl])-.0011
    turned('d_wine',c,[(0,.0912)]+[(max(.001,R_(z))*k,z) for z in np.linspace(.0925,top,6)]+[(max(.001,R_(top)-.0012)*k,top+.0002),(0,top+.0002)],24)
def tumbler(c):turned('d_crystal',c,[(0,.0085),(.026,.0085),(.0285,.0010),(.0300,.0006),(.0318,.0040),(.0332,.040),(.0345,.090),(.0338,.0905),(.0322,.050),(.0300,.0110)],28)
def setting(x,front,i):
    # sitting on the water side you face the room; the other three face the evening
    y=.212 if front else .850
    j=lambda s:float(rnd.normal(0,s))
    with put((x+j(.006),y+j(.004),TABLE+.0006),(0 if front else 180)+j(1.6)):
        # the far end first, then towards you
        w=.10*(2-i%3)+(0 if front else .04)
        with lay(w):plate(.138,.0225,OAT,OATIN,SPECK)
        with lay(w+.13),put((j(.0015),j(.0015),.0080),j(8)):plate(.098,.0175,DEEP,DEEPIN,plate_(.030,.040,.045),36)
        with lay(w+.25):napkin((j(.004),-.012+j(.004),.0162),j(5)-4,mid(.40,.165,.125) if i%2 else mid(.52,.345,.300),seed=i)
        with lay(w+.20),put((-.174+j(.003),-.104+j(.004),0),j(1.6)):fork()
        with lay(w+.22),put((.172+j(.003),-.112+j(.004),0),j(1.6)):knife()
        with lay(w+.34):wineglass((.138+j(.008),.128+j(.008),0),.46+.18*rnd.random())
        with lay(w+.31):tumbler((.060+j(.006),.166+j(.006),RUN))
for i,(x,front) in enumerate([(x,f) for f in(True,False) for x in(6.15,7.0,7.85)]):setting(x,front,i)
# --- candles ------------------------------------------------------------------------------------------------------
FLAMES=[]   # where each flame stands, and how tall it is
def candle(c,r,h,seed,tone=(1,1,1),lean=0):
    g=np.random.default_rng(seed);s=26;P=[(0,0),(r*.97,0),(r,.003)]+[(r*(1+.012*math.sin(k*2.1+seed)),h*k/5) for k in range(1,5)]+[(r*.985,h-.0045),(r*.90,h-.0004),(r*.80,h+.0004),(r*.62,h-.0032),(r*.30,h-.0052),(0,h-.0055)]
    T=[np.ones(3)*np.array(tone)*k for k in [.92]*3+[.96,.98,1,1.02]+[1.05]*3+[1.0]*3];turned('d_wax',c,P,s,1,T)
    a=g.uniform(0,6.28);tip=np.array(c)+[.0016*math.cos(a),.0016*math.sin(a),h+.0065];tube('d_wick',[np.array(c)+[0,0,h-.006],np.array(c)+[0,0,h+.001],tip],.0010,5)
    FLAMES.append((*(tip+[0,0,-.0015]),.030+.10*r+.004*g.random()))
z=TABLE+.0125                                   # the stoneware plate that was already there
for i,(dx,dy,r,h) in enumerate(((-.043,.026,.0315,.128),(.040,.034,.0275,.086),(.012,-.046,.0340,.058))):
    with lay(.60+.04*i):candle((6.45+dx,.53+dy,z),r,h,i+1)
def taper(c,h,seed):
    turned('d_brass',c,[(0,.002),(.034,.0008),(.0385,0),(.0395,.0022),(.036,.0050),(.014,.0085),(.0068,.0165),(.0058,.034),(.0092,.043),(.0066,.0510),(.0100,.0600),(.0145,.0680),(.0150,.0740),(.0128,.0745),(.0112,.0650),(0,.0640)],26)
    b=(c[0],c[1],c[2]+.066);turned('d_wax',b,[(0,0),(.0108,0),(.0106,h*.5),(.0098,h-.006),(.0070,h-.0005),(.0040,h-.0014),(0,h-.0020)],16,1,[np.ones(3)*k for k in(.94,.94,1,1.04,1.06,1.02,1.)])
    tube('d_wick',[(b[0],b[1],b[2]+h-.003),(b[0]+.0008,b[1],b[2]+h+.006)],.0009,5);FLAMES.append((b[0]+.0006,b[1],b[2]+h+.0045,.034))
with lay(.52):taper((7.285,.615,TABLE+RUN),.215,1)
with lay(.56):taper((7.345,.462,TABLE+RUN),.165,2)
# --- bread, salad, wine -------------------------------------------------------------------------------------------
def loaf(c,L,w,h,turn,cut=None,tone=1.):
    U=np.linspace(0,1,17);A=np.linspace(0,math.pi,11);P=np.zeros((17,11,3));T=np.zeros((17,11,3))
    for i,u in enumerate(U):
        k=max(.02,1-abs(2*u-1)**3.0)**.5;c_=.5+.5*math.cos((u*4-.2)*2*math.pi)
        for j,t in enumerate(A):top=math.sin(t);P[i,j]=((u-.5)*L,-math.cos(t)*w/2*k*(1+.10*top),h*k*top**.62*(1+.07*c_*top));T[i,j]=mid(.50,.255,.095)*(.55+.42*(1-top)+.80*c_*top**4)*np.array([1,1+.30*c_*top**4,1+.75*c_*top**4])*tone
    with put(c,turn):as_form('loaf',size=[L,w,h],tone=(mid(.50,.255,.095)*.95*tone).tolist(),pale=(mid(.66,.47,.27)*tone).tolist());sheet('d_crust',P,T,True)
def slice_(c,turn,lean,s=1.):
    n=14;q=[(math.cos(a)*.046*s*(1+.10*math.sin(a)),(max(-.30,math.sin(a))*.040+.012)*s) for a in np.linspace(-.35,math.pi+.35,n)]
    with put(c,turn,lean):
        v=[(x,0,y) for x,y in q]+[(x,.012,y) for x,y in q];cr=np.array(v)[:n].mean(0)
        # lying on its side as a slab does: its outline is across and up, its thickness runs back
        as_form('slab',outline=[[x,-y] for x,y in q],t=.0122,r=.0022,under=True,tone=mid(.66,.53,.36).tolist(),rim=mid(.40,.20,.08).tolist());FORM[0].update(skin='crumb',at=np.array([[1,0,0,0],[0,0,1,0],[0,-1,0,0]],float))
        out('d_crust',v,[(i,i+1,n+i+1,n+i) for i in range(n-1)]+[(n-1,0,n,2*n-1)],mid(.42,.215,.085))
        for k,f in((0,1),(.012,-1)):gone();out('d_crust',[(cr[0],k,cr[2])]+[(x*.985,k,y*.985+cr[2]*.015) for x,y in q],[((0,i+1,i+2) if f<0 else (0,i+2,i+1)) for i in range(n-1)]+[((0,n,1) if f<0 else (0,1,n))],mid(.64,.50,.33))
z=TABLE+.0125
with lay(.44):loaf((7.527,.548,z),.205,.108,.074,24);slice_((7.632,.470,z+.010),30,-62);slice_((7.655,.500,z+.022),44,-50,.97)
def salad(c,r=.135,h=.078):
    with put(c):turned('d_wood',(0,0,0),[(0,.006),(.050,.006),(.054,0),(.060,0),(.064,.006),(r*.72,h*.42),(r*.94,h*.80),(r,h),(r-.004,h+.0012),(r-.010,h-.004),(r*.80,h*.52),(r*.52,h*.24),(0,.013)],36,1,[np.ones(3)*k for k in[.8]*5+[.95,1.05,1.12,1.15,1.05,.9,.8,.75]])
    g=np.random.default_rng(12);el=lambda t:.16+.84*math.sin(math.pi*min(1,(t+.03)*.96))**.6
    for i in range(46):
        a=i*2.39996;rr=(r-.034)*math.sqrt((i+.5)/46);o=np.array(c)+[rr*math.cos(a),rr*math.sin(a),h*.60+.030*(1-(rr/r)**2)+.010*g.random()]
        d=unit(np.array([math.cos(a+g.normal(0,.9)),math.sin(a+g.normal(0,.9)),.35+.5*g.random()]));k=.7+.75*g.random();red=g.random()<.22
        up=unit(np.array([g.normal(0,.35),g.normal(0,.35),1.]));l,w=.050+.028*g.random(),.017+.007*g.random();tn_=(1.9*k,.55*k,.9*k) if red else (1.15*k,1.25*k,.75*k);tw=g.normal(0,.5)
        sd=unit(np.cross(d,up));n0=np.cross(sd,d);sd=unit(sd*math.cos(tw)+n0*math.sin(tw));as_form('greens',long=l*1.06,wide=w*1.32,tone=list(tn_),rib=[1.7,1.1,1.0] if red else [1.75,1.6,1.9],fold=.30+.25*((i*7)%5)/5,droop=.55+.5*((i*3)%7)/7,ruffle=.24+.20*((i*5)%8)/8,seed=((i*29)%97)/97);FORM[0]['at']=np.stack([sd,d,np.cross(sd,d),o],1)
        leaf('d_leaf',o,d,up,l,w,el,tn_,.30,.7,.05,4,1,1.3,.05,.2,0,tw,(1.05,1.08,1.2))
    for i in range(9):
        a=i*2.39996+.5;rr=.030+.055*g.random();q=np.array(c)+[rr*math.cos(a),rr*math.sin(a),h*.60+.036*(1-(rr/r)**2)+.012]
        turned('d_crust',q,[(0,-.012),(.0085,-.0088),(.0125,0),(.0092,.0085),(0,.0118)],12,mid(.50,.050,.022) if i%3 else mid(.58,.30,.045))
def bottle(c,turn):
    r=.0378
    with put(c,turn):
        turned('d_bottle',(0,0,0),[(0,.006),(.028,.003),(.034,0),(r,.004),(r,.014),(r,.160),(r,.175),(r*.985,.192),(.030,.212),(.0185,.232),(.0148,.250),(.0142,.288),(.0158,.290),(.0160,.300),(.0142,.301),(.0118,.300),(.0115,.27),(0,.27)],30)
        n=22;v=[];
        for z_ in(.052,.142):
            for i in range(n):a=math.radians(-78+156*i/(n-1));v.append(((r+.0004)*math.sin(a),-(r+.0004)*math.cos(a),z_))
        T=np.ones((2*n,3))*mid(.62,.585,.52);as_form('label',r=r+.0004,a=math.radians(156),z=[.052,.142],tone=mid(.62,.585,.52).tolist());FORM[0]['skin']='label';out('d_linen',v,[(i,i+1,n+i+1,n+i) for i in range(n-1)],T)
        for (a0,a1,z0,z1,t) in((-34,34,.111,.1135,mid(.30,.10,.09)),(-20,20,.092,.0965,mid(.10,.05,.08)),(-13,13,.083,.0855,mid(.30,.27,.26))):
            m=9;w=[((r+.0009)*math.sin(math.radians(a0+(a1-a0)*i/(m-1))),-(r+.0009)*math.cos(math.radians(a0+(a1-a0)*i/(m-1))),q) for q in(z0,z1) for i in range(m)];gone();out('d_linen',w,[(i,i+1,m+i+1,m+i) for i in range(m-1)],t)
with lay(.48):bottle((7.780,.500,TABLE+RUN),-28)
with lay(.70):salad((5.835,.530,TABLE+RUN))
NAMES=[k for k in parts if k.startswith('d_')]
def when(k):
    # one number for every corner of a finish, in the order its corners are stored
    p=parts[k];w=np.zeros(p.count);at=np.concatenate([[0],np.cumsum([len(v) for v in p.v])])
    for a,b,t,_ in WHEN.get(k,[]):w[at[a]:at[b]]=t
    return w
def feet():
    # for every corner of every finish: the foot of the piece it belongs to, and when that piece is set down
    lo={};hi={};out_={}
    for k in NAMES:
        for a,b,t,i in WHEN[k]:
            v=np.concatenate(parts[k].v[a:b]);lo[i]=np.minimum(lo.get(i,9e9),v.min(0));hi[i]=np.maximum(hi.get(i,-9e9),v.max(0))
    for k in NAMES:
        p=parts[k];o=np.zeros((p.count,4));at=np.concatenate([[0],np.cumsum([len(v) for v in p.v])])
        for a,b,t,i in WHEN[k]:o[at[a]:at[b]]=[*((lo[i]+hi[i])/2)[:2],lo[i][2],t]
        out_[k]=o
    return out_
def clashes():
    # nothing standing on the table may pass through anything else
    r=[('jug',6.752,.53,.080),('vase',7.0,.53,.092),('candle plate',6.45,.53,.14),('bread plate',7.55,.53,.14),('fruit',8.02,.53,.152)]
    for k in('d_crystal','d_wood','d_bottle','d_brass'):
        for i,v in enumerate(parts[k].v):
            if len(v)<60:continue
            c=(v.min(0)+v.max(0))/2;r.append((k+str(i),c[0],c[1],(v[:,0].max()-v[:,0].min())/2))
    return [(a[0],b[0],round(math.hypot(a[1]-b[1],a[2]-b[2])-a[3]-b[3],3)) for i,a in enumerate(r) for b in r[i+1:] if math.hypot(a[1]-b[1],a[2]-b[2])<a[3]+b[3]-1e-3]
if __name__=='__main__':print({k:(sum(len(v) for v in parts[k].v),sum(len(q)-2 for a in parts[k].f for q in a)) for k in NAMES},len(FLAMES),'flames','clashes',clashes(),'unset',[k for k in NAMES if (when(k)==0).mean()>.4])
def outward():
    # turn every piece the right way out; a light trace works on the side a face looks to
    n=0
    for k in NAMES:
        p=parts[k];base=0
        for c,v in enumerate(p.v):
            q=v-v.mean(0);vol=0.
            for f in p.f[c]:
                a=q[f[0]-base]
                for i in range(1,len(f)-1):vol+=np.dot(a,np.cross(q[f[i]-base],q[f[i+1]-base]))
            if vol<0:p.f[c]=[tuple(f[::-1]) for f in p.f[c]];n+=1
            base+=len(v)
    return n
TURNED=outward()
if __name__=='__main__':print('turned the right way out:',TURNED,'of',sum(len(parts[k].v) for k in NAMES),'then',outward())
