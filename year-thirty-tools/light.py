# light.py  the scene as light meets it, at any age, and what arrives where. python3 light.py seen | wear | house | floor | air | sprigs
import sys,json,math,ctypes as C,time,os;sys.path.insert(0,'/home/claude/thirty/make')
import numpy as np,nz,plan
D='/home/claude/thirty/data/';lib=C.CDLL('/home/claude/thirty/make/light.so');f4=lambda a:np.ascontiguousarray(a,'f4');ptr=lambda a:a.ctypes.data_as(C.c_void_p)
M=json.load(open(D+'mats.json'));AGES=[0.,5.,11.,20.,30.];unit=nz._u
SUN=None
def sundir():
    az,el=math.radians(87),math.radians(45.4);n,e=(.8956,.4448),(-.4448,.8956);v=np.array([(n[0]*math.cos(az)+e[0]*math.sin(az))*math.cos(el),math.sin(el),(n[1]*math.cos(az)+e[1]*math.sin(az))*math.cos(el)]);return v/np.linalg.norm(v)
SD=f4(sundir());SL=f4([3.05,2.80,2.36]);SKY=np.load(D+'sky.npy').astype('f4').copy()
ALB={'cedar':(.36,.20,.105),'core':(.05,.045,.04),'deck':(.34,.20,.11),'frame':(.36,.31,.17),'pile':(.36,.31,.17),'roof':(.03,.032,.035),'flash':(.03,.032,.035),'black':(.02,.02,.02),'soffit':(.40,.25,.14),'oak':(.36,.24,.135),'stair':(.34,.20,.11),'teak':(.32,.18,.09),'bank':(.34,.29,.16),'ribs':(.03,.032,.035),'door':(.03,.035,.034)}
OLD={'cedar':(.25,.245,.225),'deck':(.23,.225,.20),'frame':(.26,.24,.19),'pile':(.26,.24,.19),'stair':(.22,.215,.19),'teak':(.27,.26,.24),'bank':(.18,.175,.13)}
H=np.load(D+'house.npz')
def housetris(age):
    p,i,m,c=H['p'],H['i'],H['m'],H['c'];a=c.copy();k=min(1,age/6)
    for n,v in ALB.items():
        q=m==M[n];w=np.array(v);o=np.array(OLD.get(n,v));a[q]=w*(1-k)+o*k
    return p,i,a[i[:,0]],np.zeros(len(i),'u1')
def groundtris(age):
    def lines(c,half,step,out):
        L=list(np.arange(c-half,c+half+1e-6,step));s=step;a=half;R=[]
        while a<out:s*=1.18;a+=s;R.append(a)
        return np.array([c-v for v in R[::-1]]+L+[c+v for v in R])
    x=lines(3,20,.5,95);z=lines(9,20,.5,95);X,Z=np.meshgrid(x,z);Y=np.vectorize(plan.wide)(X,Z) if 0 else np.array([plan.wide(a,b) for a,b in zip(X.ravel(),Z.ravel())]).reshape(X.shape)
    p=np.stack([X,Y,Z],-1).reshape(-1,3);w=len(x);i,j=np.meshgrid(np.arange(w-1),np.arange(len(z)-1));q=(j*w+i).ravel();t=np.stack([q,q+w,q+w+1,q,q+w+1,q+1],1).reshape(-1,3);k=min(1,age/9);a=np.array([.175,.105,.06])*(1-k)+np.array([.085,.080,.040])*k;return p,t,np.broadcast_to(a,(len(t),3)),np.zeros(len(t),'u1')
def rot(q,v):
    # q n x 4, v m x 3 -> n x m x 3
    u=q[:,None,:3];w=q[:,None,3:];t=2*np.cross(u,v[None]);return v[None]+w*t+np.cross(u,t)
def fern(seed,n=8):
    r=np.random.default_rng(seed);P=[];T=[]
    for i in range(n):
        ph=i*2.39996+r.normal(0,.15);L=.62+.26*r.random();th=.5+.55*r.random();o=np.array([math.cos(ph),math.sin(ph),0]);s=np.array([-math.sin(ph),math.cos(ph),0]);rib=lambda t:o*L*math.sin(th)*(t+.25*t*t)+np.array([0,0,1.])*L*(math.cos(th)*t-.72*t**2.2);b=len(P)
        for t,w in((.08,.05),(.45,.105),(1.,.02)):P+=[rib(t)-s*w,rib(t)+s*w]
        for k in(0,2):T+=[[b+k,b+k+1,b+k+3],[b+k,b+k+3,b+k+2]]
    return np.array(P),np.array(T)
def simple():
    S={}
    for k,v in nz.SHAPES.items():S[k]=(np.asarray(v[0]),np.asarray(v[3]))
    p,n,c,t=nz.ponga(3,2.35,15);
    # only the leaflets' middles, a little broader to stand for their teeth
    q=nz.S.add;keep=np.ones(len(t),bool);P=[];T=[];rib=nz.even(lambda t:np.array([0,2.35*(t-.10*t**3),2.35*(.30*t-.70*t**2.05)]))
    for i in range(15):
        t_=.12+.875*(i+.5)/15;pp=rib(t_);qq=unit(rib(min(1.,t_+.02))-rib(t_-.02));l=.52*math.sin(math.pi*min(1,.10+t_*.93))**.72
        for g in(-1,1):
            d=unit(np.array([g,0,0])*.93+qq*.36);b=len(P);w=.045
            P+=[pp-qq*w,pp+qq*w,pp+d*l*.55-qq*w-[0,0,l*.05],pp+d*l*.55+qq*w-[0,0,l*.05],pp+d*l-[0,0,l*.17]];T+=[[b,b+1,b+3],[b,b+3,b+2],[b+2,b+3,b+4]]
    S['pf']=(np.array(P),np.array(T));S['sk']=(np.array([[-.03,0,0],[.03,0,0],[.03,1.95,0],[-.03,1.95,0]]),np.array([[0,1,2],[0,2,3]]));S['fn_0']=fern(1);S['fn_1']=fern(2,9);S['tk']=(np.asarray(nz.SHAPES['tk'][0]),np.asarray(nz.SHAPES['tk'][3]))
    P=[];T=[];r=np.random.default_rng(3)
    for i in range(5):a=r.random()*6.28;b=len(P);d=np.array([math.cos(a)*.4,math.sin(a)*.4,1.]);s=np.array([-math.sin(a),math.cos(a),0])*.016;P+=[-s,s,d*.34+s*.6,d*.34-s*.6];T+=[[b,b+1,b+2],[b,b+2,b+3]]
    S['gr']=(np.array(P),np.array(T));return S
SH=simple();LEAF={'po_0':(.085,.115,.055),'po_1':(.085,.115,.055),'fl':(.42,.03,.03),'pf':(.085,.13,.045),'pfd':(.13,.08,.045),'nk':(.085,.13,.045),'tk':(.11,.13,.055),'hk_0':(.09,.12,.05),'hk_1':(.09,.12,.05),'gr':(.13,.15,.055)}
PL=np.load(D+'plan.npz');BU=np.load(D+'bush.npy',allow_pickle=True)
def state(v,y):
    b,d,s0,s1,tau,lag=v[:,10],v[:,11],v[:,12],v[:,13],v[:,14],v[:,15];age=y-b;u=np.clip((age-lag)/np.maximum(30.6-b-lag,.5),0,1);g=np.where(tau>.01,1-np.exp(-np.maximum(age,0)/np.maximum(tau,.01)),u);sm=lambda a,b_,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b_-a),0,1));return (s0+(s1-s0)*g)*sm(0,.35,age)*sm(0,.5,d-y),v[:,:3]+v[:,7:10]*u[:,None]
def planttris(age,only=None,skip=()):
    P=[];I=[];A=[];n=0
    for k in [q[2:] for q in PL.files if q.startswith('I_')]:
        if only and k not in only or k in skip:continue
        v=PL['I_'+k];
        if k=='fl':continue
        s,o=state(v,age);ok=s>.03;v,s,o=v[ok],s[ok],o[ok]
        if not len(v):continue
        p,t=SH[k];w=rot(v[:,3:7],p)*s[:,None,None]+o[:,None];m=len(p);P.append(w.reshape(-1,3));I.append((t[None]+(np.arange(len(v))*m)[:,None,None]).reshape(-1,3)+n);A.append(np.broadcast_to(np.array(LEAF.get(k,(.09,.125,.05))),(len(v)*len(t),3)));n+=len(v)*m
    return np.concatenate(P),np.concatenate(I),np.concatenate(A),np.ones(sum(map(len,I)),'u1')
def limbtris(age):
    rp,rr,ry,rk,rn=[PL[q] for q in('rp','rr','ry','rk','rn')];P=[];I=[];n=0;s=0
    for m in rn:
        c,r,y=rp[s:s+m],rr[s:s+m],ry[s:s+m];s+=m;k=int((y<=age).sum())
        if k<2 or r[0]<.012:continue
        c=c[:k];w=r[:k]*np.clip((age-y[:k]+.3)/np.maximum(30.6-y[:k],.5),0,1)**.8;S=5;a=np.arange(S)*2*np.pi/S;d=unit(np.gradient(c,axis=0));x=unit(np.cross(d,[1,.01,.02]));z=np.cross(d,x);P.append((c[:,None]+(x[:,None]*np.cos(a)[None,:,None]+z[:,None]*np.sin(a)[None,:,None])*w[:,None,None]).reshape(-1,3));i,j=np.meshgrid(np.arange(S),np.arange(k-1));q=(j*S+i).ravel();q2=(j*S+(i+1)%S).ravel();I.append(np.stack([q,q+S,q2+S,q,q2+S,q2],1).reshape(-1,3)+n);n+=k*S
    P=np.concatenate(P);I=np.concatenate(I);return P,I,np.broadcast_to(np.array([.13,.10,.075]),(len(I),3)),np.zeros(len(I),'u1')
def bushtris(age):
    # each shoot stands for a few small panes that together hide as much light as its leaves do
    r=np.random.default_rng(5);Z=np.array([[1.,0,0],[0,0,1],[0,-1,0]]);P=[];n=0
    for which in('old','new'):
        for v in PL[which]:
            x,y,z,h,rd,a,j,b=v;g=1. if which=='old' else np.clip((age-b)/(30.6-b),0,1)**.85
            if g<=.02:continue
            t=BU[int(j)]['card'];d=math.hypot(x-3,z-9);m=len(t['s']);k=300 if d<34 else 110 if d<60 else 34;q=r.choice(m,min(k,m),replace=False);c=(t['at']+t['d']*t['s'][:,None]*.5)[q]@Z.T;s=t['s'][q]*math.sqrt(.095*m/len(q));ca,sa=math.cos(a),math.sin(a);w=rd/.29*g;H_=h*g;R=np.array([[ca,0,sa],[0,1,0],[-sa,0,ca]]);c=(c@R.T)*[w,H_,w]+[x,y,z];u=unit((t['up'][q]@Z.T)@R.T+r.normal(0,.35,c.shape));e=unit(np.cross(u,r.normal(size=c.shape)));f=np.cross(u,e);L=(s*w*1.05)[:,None];P.append(np.stack([c-e*L,c+f*L*.8,c+e*L,c-f*L*.8],1).reshape(-1,3))
            # and its stem
            if d<45:tt=.035*h/12;P.append(np.array([[x-tt,y-.3,z],[x+tt,y-.3,z],[x+tt,y+H_*.6,z],[x-tt,y+H_*.6,z],[x,y-.3,z-tt],[x,y-.3,z+tt],[x,y+H_*.6,z+tt],[x,y+H_*.6,z-tt]]))
    P=np.concatenate(P);b=np.arange(0,len(P),4);I=np.stack([b,b+1,b+2,b,b+2,b+3],1).reshape(-1,3);return P,I,np.broadcast_to(np.array([.125,.145,.062]),(len(I),3)),np.ones(len(I),'u1')
KEEP=[]
def scene(age,parts=('house','ground','plant','limb','bush'),skip=()):
    global KEEP;t0=time.time();S=[]
    if 'house' in parts:S.append(housetris(age))
    if 'ground' in parts:S.append(groundtris(age))
    if 'plant' in parts:S.append(planttris(age,skip=skip))
    if 'limb' in parts:S.append(limbtris(age))
    if 'bush' in parts:S.append(bushtris(age))
    if 'tree' in parts:S.append(planttris(age,only=('po_0','po_1')))
    n=0;P=[];I=[];A=[];F=[]
    for p,i,a,f in S:P.append(p);I.append(i+n);A.append(a);F.append(f);n+=len(p)
    P=f4(np.concatenate(P));I=np.ascontiguousarray(np.concatenate(I),'i4');A=f4(np.concatenate(A));F=np.ascontiguousarray(np.concatenate(F),'u1');K=np.zeros(len(I),'i4')
    if KEEP:lib.drop()
    lib.build(ptr(P),ptr(I),ptr(K),len(I));lib.scene(ptr(A),ptr(F),ptr(SL),ptr(SD),ptr(SKY),SKY.shape[1],SKY.shape[0]);KEEP=[P,I,A,F,K];print('scene',age,len(I),'triangles',round(time.time()-t0,1),'s',flush=True)
def faces(p,n,m,clip=9.,seed=1):p,n=f4(p),f4(n);E=np.zeros((len(p),3),'f4');lib.faces(ptr(p),ptr(n),len(p),m,C.c_float(clip),ptr(E),seed);return E
def around(p,m,clip=9.,seed=1):p=f4(p);A=np.zeros((len(p),3),'f4');B=np.zeros((len(p),3),'f4');lib.round_(ptr(p),len(p),m,C.c_float(clip),ptr(A),ptr(B),seed);return A,B
def beams(p,n,d,w,j=2,seed=1):p,n,d,w=f4(p),f4(n),f4(d),f4(w);O=np.zeros(len(p),'f4');lib.beams(ptr(p),ptr(n),len(p),ptr(d),ptr(w),len(d),j,ptr(O),seed);return O
def allhouse():
    R=np.load(D+'ribs.npz');return np.concatenate([H['p'],R['p']]),np.concatenate([H['n'],R['n']]),np.concatenate([H['i'],R['i']+len(H['p'])]),np.concatenate([H['m'],R['m']])
def seats(P,N,I):
    # stand each corner a little in from its edge and off its surface, so it does not look out from inside its neighbour
    c=np.zeros_like(P);w=np.zeros(len(P));t=P[I].mean(1)
    for k in range(3):np.add.at(c,I[:,k],t);np.add.at(w,I[:,k],1)
    d=c/np.maximum(w,1)[:,None]-P;d-=N*(d*N).sum(1)[:,None];l=np.linalg.norm(d,axis=1);return P+d*(np.minimum(.022,l*.3)/np.maximum(l,1e-9))[:,None]+N*.005
def calm(E,P,N,I,rounds=2,r=.22):
    # neighbours that face the same way share what they found: takes the grain out and leaves the shadows
    e=np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]);e=np.unique(np.sort(e,1),axis=0);same=(N[e[:,0]]*N[e[:,1]]).sum(1);l=np.linalg.norm(P[e[:,0]]-P[e[:,1]],axis=1);w=np.clip((same-.8)*5,0,1)*np.exp(-(l/r)**2)*.8
    for _ in range(rounds):
        s=E.copy();t=np.ones(len(E))
        for a,b in((0,1),(1,0)):np.add.at(s,e[:,a],E[e[:,b]]*w[:,None]);np.add.at(t,e[:,a],w)
        E=s/t[:,None]
    return E.astype('f4')
def join(P,N,I):
    # corners that share a place and a facing were split only for their pictures: find them, so light is worked out once
    k=np.concatenate([np.round(P,3),np.round(N,1)],1);u,first,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);return first,inv.ravel()
def do_seen():
    P,N,I,m=allhouse();n=len(H['i']);p=f4(P);i=np.ascontiguousarray(I,'i4');S=np.zeros(len(i),'u1');r=np.random.default_rng(1);E=[];Q=[]
    def look(e,t,up,asp,turn,tip,back=0):
        e,t=np.array(e,float),np.array(t,float)
        for _ in range(26):
            d=t-e;L=np.linalg.norm(d);y=math.atan2(d[0],d[2])+turn*(r.random()*2-1)*1.15;q=math.asin(d[1]/L)+tip*(r.random()*2-1)*1.15;f=np.array([math.sin(y)*math.cos(q),math.sin(q),math.cos(y)*math.cos(q)]);pos=(t-f*L if back else e)+r.normal(0,.12 if back else .03,3)+(np.array([-1.2,.7,1.4])*r.random() if back else 0);h=math.tan(math.radians(up/2))*1.12;E.append(pos);Q.append([*f,h*asp,h])
    look((-7.2,1.75,21.),(4.35,1.75,8.6),58,1.9,.24,.12,1);look((-7.6,1.6,21.6),(2.7,1.6,9.3),84,.62,.24,.12,1);look((-3.9,1.65,9.9),(-.1,1.45,3.4),66,1.9,.28,.14,1);look((-4.3,1.65,10.2),(-.1,1.4,4.1),88,.62,.28,.14,1);look((10.8,1.05,5.6),(9.2,1.08,9.6),68,1.9,.46,.16);look((10.85,1.12,5.4),(9.35,1.1,9.6),92,.62,.46,.16)
    # and on the way from one to the next
    for a,b,v in(((-7.2,1.75,21.),(-3.9,1.65,9.9),(0,1.,0)),((-3.9,1.65,9.9),(10.8,1.05,5.6),(0,.5,5)),((-7.2,1.75,21.),(10.8,1.05,5.6),(.8,1.5,1.6))):
        for k in(.2,.35,.5,.65,.8,.9):look(np.array(a)*(1-k)+np.array(b)*k+np.array(v)*math.sin(math.pi*k),(4.5,1.,6.) if k<.7 else (9.3,1,8.5),74,1.6,.6,.2)
    E=f4(E);Q=f4(Q)
    for part in(np.arange(len(i))<n,None): # once with the boards, once with the steel in their place
        if part is None:part=~np.isin(m[i[:,0]],[M['cedar']])
        j=np.nonzero(part)[0];ii=np.ascontiguousarray(i[j],'i4');K=np.zeros(len(ii),'i4');lib.build(ptr(p),ptr(ii),ptr(K),len(ii));s=np.zeros(len(ii),'u1');lib.seen(ptr(E),len(E),500000,ptr(Q),ptr(s));S[j[s>0]]=1;lib.drop()
    # keep what touches something seen, and the roof, which the sun needs
    v=np.zeros(len(P),bool);v[i[S>0].ravel()]=True;keep=v[i].any(1)|np.isin(m[i[:,0]],[M['roof'],M['soffit'],M['core']]);np.save(D+'seen.npy',keep);print('kept',keep.sum(),'of',len(i),'corners',len(np.unique(i[keep])))
def do_house(rays=110):
    P,N,I,m=allhouse();keep=np.load(D+'seen.npy');use=np.zeros(len(P),bool);use[I[keep].ravel()]=True;first,inv=join(P,N,I);S=seats(P,N,I);want=np.zeros(len(first),bool);want[inv[use]]=True;w=np.nonzero(want)[0];print('places',len(w));out=[]
    J=inv[I[keep]];J=J[(J[:,0]!=J[:,1])&(J[:,1]!=J[:,2])&(J[:,0]!=J[:,2])]
    for a in AGES:
        scene(a);t0=time.time();e=np.zeros((len(first),3),'f4');mm=m[first[w]];inn=np.isin(mm,[M[k] for k in('paint','oak','cloth','rug','stone','lacquer','tile','thing','metal')])&(P[first[w]][:,2]<7.62)
        e[w[~inn]]=faces(S[first[w[~inn]]],N[first[w[~inn]]],rays,6.,int(a)+3);e[w[inn]]=faces(S[first[w[inn]]],N[first[w[inn]]],rays*5,6.,int(a)+3);flat_=np.isin(m[first],[M['paint']]);soft=calm(e,P[first],N[first],J,7,.45);e=calm(e,P[first],N[first],J);e[flat_]=soft[flat_];out.append(e[inv]);print('age',a,round(time.time()-t0,1),'s mean',e[w].mean(0),flush=True)
    E=np.stack(out);top=float(np.percentile(E[:,use],99.95));np.savez(D+'house_light.npz',E=E.astype('f2'),top=top,ages=np.array(AGES));print('top',top)
def do_floor(rays=200):
    x0,z0,c,nx,nz_=-17.,-12.,.25,148,172;X,Z=np.meshgrid(x0+(np.arange(nx)+.5)*c,z0+(np.arange(nz_)+.5)*c);y=plan.ground(X,Z);gx=(plan.ground(X+.3,Z)-plan.ground(X-.3,Z))/.6;gz=(plan.ground(X,Z+.3)-plan.ground(X,Z-.3))/.6;n=unit(np.stack([-gx,np.ones_like(gx),-gz],-1).reshape(-1,3));p=np.stack([X,y+.06,Z],-1).reshape(-1,3);E=[]
    import cv2
    for a in AGES:
        scene(a,skip=('gr','mt_3','mt_4','cx_0','cx_1'));e=faces(p,n,rays,5.,int(a)+9).reshape(nz_,nx,3);e=cv2.GaussianBlur(e,(0,0),.7);E.append(e);print('floor',a,e.mean((0,1)),flush=True)
    zo=[np.array(q['pts']) for q in plan.ZO];op=np.array([any(plan.inside(a,b,q) for q in zo) for a,b in zip(X.ravel(),Z.ravel())]).reshape(X.shape).astype('f4');op=cv2.GaussianBlur(op,(0,0),2.2);np.savez(D+'floor.npz',E=np.stack(E),open=op,grid=np.array([x0,z0,c,nx,nz_]),ages=np.array(AGES))
def do_air():
    near=dict(lo=[-17,-9,-12],cell=[1.,1.,1.],n=[37,20,43]);wide=dict(lo=[-96,-26,-96],cell=[4.,3.,4.],n=[50,21,50]);O={}
    def grid(b):x,y,z=[b['lo'][k]+(np.arange(b['n'][k])+.5)*b['cell'][k] for k in range(3)];Z,Y,X=np.meshgrid(z,y,x,indexing='ij');return np.stack([X,Y,Z],-1).reshape(-1,3)
    def under(p,b,A,B):
        # places inside the ground borrow from the nearest above it
        n=b['n'];g=np.array([plan.wide(a,c) for a,c in p[:,[0,2]]]);bad=(p[:,1]<g+.05).reshape(n[2],n[1],n[0]);A,B=[q.reshape(n[2],n[1],n[0],3) for q in(A,B)]
        for j in range(n[1]-2,-1,-1):m=bad[:,j];A[:,j][m]=A[:,j+1][m];B[:,j][m]=B[:,j+1][m]
        return A.reshape(-1,3),B.reshape(-1,3)
    p=grid(near);L=[]
    for a in AGES:
        scene(a,skip=('gr','mt_3','mt_4'));A,B=around(p,220,6.,int(a)+5);L.append(under(p,near,A,B));print('air',a,A.mean(0),flush=True)
        if a==AGES[-1] or a==0:
            if a==0:q=grid(wide);W=under(q,wide,*around(q,160,6.,77));print('wide',W[0].mean(0),flush=True)
    np.savez(D+'air.npz',n0=np.stack([x[0] for x in L]),n1=np.stack([x[1] for x in L]),w0=W[0],w1=W[1],near=json.dumps(near),wide=json.dumps(wide),ages=np.array(AGES))
def do_sprigs():
    # each shoot of the pōhutukawa against the air round it: how much its own neighbours keep from it, in the middle of its life
    F=np.load(D+'air.npz');N=json.loads(str(F['near']));O={};from scipy.ndimage import map_coordinates
    todo={k:np.zeros(len(PL['I_'+k]),'f4') for k in('po_0','po_1','fl')};mid={k:np.clip(PL['I_'+k][:,10]+(PL['I_'+k][:,11]-PL['I_'+k][:,10])*.55,0,30.4) for k in todo};edges=np.arange(0,31.5,2.)
    for a,b in zip(edges[:-1],edges[1:]):
        scene((a+b)/2,('ground','tree','house'))
        for k in todo:
            j=np.nonzero((mid[k]>=a)&(mid[k]<b))[0]
            if not len(j):continue
            v=PL['I_'+k][j];y=rot(v[:,3:7],np.array([[0,.10,.02]]))[:,0];p=v[:,:3]+y;up=rot(v[:,3:7],np.array([[0,.35,1.]]))[:,0];A,B=around(p,90,6.,3);todo[k][j]=A@np.array([.2126,.7152,.0722])
    for k in todo:
        v=PL['I_'+k];y=rot(v[:,3:7],np.array([[0,.10,.02]]))[:,0];p=v[:,:3]+y;ag=np.interp(mid[k],F['ages'],np.arange(len(F['ages'])));q=(p-np.array(N['lo']))/np.array(N['cell'])-.5;vol=(F['n0']@np.array([.2126,.7152,.0722])).reshape(len(F['ages']),N['n'][2],N['n'][1],N['n'][0]);e=map_coordinates(vol,[ag,q[:,2],q[:,1],q[:,0]],order=1,mode='nearest');O[k]=np.clip(todo[k]/np.maximum(e,.02),.25,1.55);print(k,np.percentile(O[k],[5,50,95]))
    np.savez(D+'sprig_ao.npz',**O)
def weather():
    # ten years of hours for the island (NASA POWER, 2016 to 2025): where the sun stood and how strong it was, and which way the rain came and how hard
    import glob,csv,datetime
    S={};HR={};R={};yrs=0;rd=set();sunh=0;tot=0;rose={}
    N,E=np.array([.8956,.4448]),np.array([-.4448,.8956])
    for f in sorted(glob.glob('/home/claude/thirty/wx/20*.csv')):
        yrs+=1;rows=[r for r in open(f).read().split('-END HEADER-')[1].strip().split('\n')[1:]]
        for r in rows:
            y,mo,d,h,ws,wd,pr,gl,dn,df,rh,t=[float(v) for v in r.split(',')];dt=datetime.datetime(int(y),int(mo),int(d),int(h),30);n=dt.timetuple().tm_yday;b=2*math.pi*(n-1+(h+.5-12)/24)/365;eq=229.18*(.000075+.001868*math.cos(b)-.032077*math.sin(b)-.014615*math.cos(2*b)-.040849*math.sin(2*b));de=.006918-.399912*math.cos(b)+.070257*math.sin(b)-.006758*math.cos(2*b)+.000907*math.sin(2*b);so=(h+.5)*60+eq+4*175.1;ha=math.radians((so/4-180+540)%360-180);la=math.radians(-36.8);el=math.asin(math.sin(la)*math.sin(de)+math.cos(la)*math.cos(de)*math.cos(ha))
            if el>.03 and dn>0:
                az=math.atan2(-math.sin(ha)*math.cos(de),(math.sin(de)-math.sin(la)*math.sin(el))/math.cos(la));k=(round(math.degrees(az)%360/8)%45,round(math.degrees(el)/7));S[k]=S.get(k,0)+dn/1000;HR[k]=HR.get(k,0)+(dn>=120);sunh+=dn>=120
            if pr>.05:
                tot+=pr;D_=1.105*pr**.232;vt=9.65-10.3*math.exp(-.6*D_);w=ws*.55;inc=math.atan2(w,vt);k=(round(wd/22.5)%16,round(math.degrees(inc)/9));a=R.setdefault(k,0);R[k]=a+pr;rose[k[0]]=rose.get(k[0],0)+pr
    def dirs(keys,ax,ex):
        o=[]
        for a,e in keys:az=math.radians(a*ax);el=math.radians(e*ex);h=N*math.cos(az)+E*math.sin(az);o.append([h[0]*math.cos(el),math.sin(el),h[1]*math.cos(el)])
        return np.array(o)
    sk=list(S);sd=dirs(sk,8,7);sw=np.array([S[k] for k in sk])/yrs;sh=np.array([HR[k] for k in sk])/yrs
    rk=list(R);rd_=dirs([(a,1) for a,_ in rk],22.5,0);inc=np.radians([i*9 for _,i in rk]);rv=np.stack([rd_[:,0]*np.sin(inc),np.cos(inc),rd_[:,2]*np.sin(inc)],1);rw=np.array([R[k] for k in rk])/yrs/np.cos(inc) # what falls on the flat, over how steeply it falls
    print('years',yrs,'sun',round(sw@np.maximum(sd[:,1],0)),'kWh on the flat, direct;',round(sunh/yrs),'hours; rain',round(tot/yrs),'mm; from',{k*22.5:round(v/yrs) for k,v in sorted(rose.items())});return sd,sw,sh,rv,rw,tot/yrs
def do_glass():
    # what the long glass wall has in front of it, all the way round, from the middle of the deck, at each age
    import cv2
    w,h=768,288;c=np.array([4.6,1.6,9.6]);u=(np.arange(w)+.5)/w*2*np.pi-np.pi;e=np.radians(90-(np.arange(h)+.5)/h*140);U,E_=np.meshgrid(u,e);d=np.stack([np.sin(U)*np.cos(E_),np.sin(E_),np.cos(U)*np.cos(E_)],-1).reshape(-1,3).astype('f4');P=f4(np.broadcast_to(c,d.shape));O=[]
    for a in AGES:
        scene(a);o=np.zeros_like(d);v=np.zeros(len(d),'f4');lib.gaze(ptr(P),ptr(d),len(d),60,C.c_float(.006),C.c_float(5.),ptr(o),ptr(v),int(a)+2);o=o.reshape(h,w,3);v=v.reshape(h,w);O.append(np.concatenate([o,v[...,None]],-1));print('glass',a,o.mean((0,1)),v.mean(),flush=True)
    np.savez(D+'mirror.npz',E=np.stack(O).astype('f2'),c=c)
def do_mist():
    # the sun in the air between the trees, for the beams it makes there
    b=dict(lo=[-66,-20,-66],cell=[1.6,1.6,1.6],n=[86,30,86]);x,y,z=[b['lo'][k]+(np.arange(b['n'][k])+.5)*b['cell'][k] for k in range(3)];Z,Y,X=np.meshgrid(z,y,x,indexing='ij');p=f4(np.stack([X,Y,Z],-1).reshape(-1,3));g=np.array([plan.wide(a,c) for a,c in p[:,[0,2]]]);q=p.copy();q[:,1]=np.maximum(q[:,1],g+.9);q=f4(q);O=np.zeros(len(p),'u1');scene(6.,('house','ground','bush'));lib.shafts(ptr(q),len(q),48,C.c_float(.8),ptr(O),3);print('mean',O.mean()/255);np.savez(D+'mist.npz',v=O,box=json.dumps(b))
def do_wear():
    sd,sw,sh,rv,rw,mm=weather();P,N,I,m=allhouse();keep=np.load(D+'seen.npy');use=np.zeros(len(P),bool);use[I[keep].ravel()]=True;out=[M[k] for k in('cedar','door','deck','stair','frame','pile','bank','soffit','teak','roof','flash','black','ribs')];use&=np.isin(m,out);w=np.nonzero(use)[0];S=seats(P,N,I);L=np.load(D+'house_light.npz');W=np.zeros((2,len(P),3),'f4');Hh=np.zeros((2,len(P)),'f4');J=I[keep];J=J[np.isin(m[J[:,0]],out)]
    for t,a in enumerate((0.,30.)):
        scene(a);sun=beams(S[w],N[w],sd,sw,3,1);hr=beams(S[w],np.sign(1)*N[w],sd,sh,3,1);rain=beams(S[w],N[w],rv,rw,5,2);z=np.zeros((len(P),3),'f4');z[w]=np.stack([sun,rain,hr],1);z=calm(z,P,N,J,1,.2);sun,rain=z[:,0],z[:,1];op=np.clip((L['E'][0 if t==0 else -1].astype('f4')@np.array([.2126,.7152,.0722]))/.80,0,1);y=P[:,1];sp=np.where((np.abs(N[:,1])<.5)&(y<.30)&(y>-.02),.30*(1-y/.30),0)
        uv=(sun+620*.9*op)/1000;grey=1.07*uv*(.30+.70*np.minimum(1,rain/mm*2.2));damp=(.22+rain/500)*np.exp(-sun/110)*(1.3-.8*op)+sp*np.exp(-sun/300);W[t]=np.stack([grey/1.25,rain/mm/1.25,damp],1);print('age',a,'sun',np.percentile(sun[w],[5,50,95]).round(),'rain',np.percentile(rain[w],[5,50,95]).round(),'damp',np.percentile(damp[w],[5,50,95]).round(2),flush=True)
        for nm,q in(('east wall, middle',(abs(P[:,2]-7.7)<.01)&(P[:,1]>1)&(P[:,1]<1.6)&(m==M['cedar'])),('east wall, under the eave',(abs(P[:,2]-7.7)<.01)&(P[:,1]>3)&(m==M['cedar'])),('south wall, middle',(abs(P[:,0])<.01)&(P[:,1]>1)&(P[:,1]<1.6)&(m==M['cedar'])),('deck',(m==M['deck'])&(N[:,1]>.9)&(P[:,2]>8.5)),('roof',(m==M['roof']))):
            q=q&use
            if q.any():print('  ',nm,'sun',round(float(sun[q].mean())),'kWh, rain',round(float(rain[q].mean())),'mm, damp',round(float(damp[q].mean()),2),'greys at',round(float(grey[q].mean()),3),'a year; four fifths by year',round(1.609/float(grey[q].mean()),1))
        # and the hours the sun is on it, facing it or not, for telling people
        h=np.zeros(len(P),'f4');one=np.ones(len(sd),'f4');Hh[t][w]=hours(S[w],N[w],sd,sh)
        for nm,q in(('east wall, middle',(abs(P[:,2]-7.7)<.01)&(P[:,1]>1)&(P[:,1]<1.6)&(m==M['cedar'])),('south wall, middle',(abs(P[:,0])<.01)&(P[:,1]>1)&(P[:,1]<1.6)&(m==M['cedar'])),('deck',(m==M['deck'])&(N[:,1]>.9)&(P[:,2]>8.5))):print('  ',nm,'sun on it',round(float(Hh[t][q&use].mean())),'hours a year')
    np.savez(D+'house_wear.npz',W=W,H=Hh,mm=mm)
def hours(p,n,d,h):
    o=np.zeros(len(p),'f4')
    for i in range(0,len(d)): # one beam at a time, counted whole whenever it lands at all
        g=n@d[i];q=np.nonzero(g>.02)[0]
        if not len(q):continue
        v=beams(p[q],np.broadcast_to(d[i],(len(q),3)),d[i:i+1],np.ones(1),3,i+5);o[q]+=(v>0)*h[i]
    return o
if __name__=='__main__':
    for a in sys.argv[1:]:t=time.time();globals()['do_'+a]();print(a,'took',round(time.time()-t),'s',flush=True)
