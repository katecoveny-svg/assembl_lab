# glow.py  the light that reaches the still parts of the garden, followed through its bounces. python3 glow.py seen | yard | air | lawn | glass
import sys,json,math,ctypes as C,time;sys.path.insert(0,'/home/claude/thirty/make');sys.path.insert(0,'/home/claude/garden/make')
import numpy as np
from yard import LAWN,X0,X1,Z1,ZB
T='/home/claude/thirty/data/';D='/home/claude/garden/data/';lib=C.CDLL('/home/claude/thirty/make/light.so');f4=lambda a:np.ascontiguousarray(a,'f4');ptr=lambda a:a.ctypes.data_as(C.c_void_p)
M=json.load(open(D+'mats.json'));unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
SUN=unit(np.array([-.62,.62,.48]));SD=f4(SUN);SL=f4([3.05,2.80,2.36]);OLDSUN=unit(np.array([-.279,.712,.645]))
TURN=((math.atan2(SUN[0],-SUN[2])-math.atan2(OLDSUN[0],-OLDSUN[2]))/(2*math.pi))%1
def sky():
    # the same summer sky, turned so that its bright side is behind our sun
    s=np.load(T+'sky.npy').astype('f4');w=s.shape[1];x=(np.arange(w)-TURN*w)%w;a=np.floor(x).astype(int);f=(x-a)[None,:,None];return f4(s[:,a%w]*(1-f)+s[:,(a+1)%w]*f)
SKY=sky()
ALB={'cedar':(.36,.20,.105),'core':(.05,.045,.04),'deck':(.34,.20,.11),'roof':(.03,.032,.035),'flash':(.03,.032,.035),'black':(.02,.02,.02),'soffit':(.40,.25,.14),'oak':(.36,.24,.135),'teak':(.32,.18,.09),'door':(.03,.035,.034),'fence':(.24,.185,.135),'concrete':(.26,.255,.245)}
GRASS=(.085,.125,.042)
Y=np.load(D+'yard.npz')
def yard():
    p,i,m,c=Y['p'],Y['i'],Y['m'],Y['c'];a=c.copy()
    for n,v in ALB.items():a[m==M[n]]=v
    return p,i,a[i[:,0]],np.zeros(len(i),'u1')
def lawn():
    g=np.concatenate([[-600,-200],np.arange(-90,110.1,6),[220,620]]);X,Z=np.meshgrid(g,g);p=np.stack([X.ravel(),np.full(X.size,LAWN),Z.ravel()],1);w=len(g);i,j=np.meshgrid(np.arange(w-1),np.arange(w-1));q=(j*w+i).ravel();t=np.stack([q,q+w,q+w+1,q,q+w+1,q+1],1).reshape(-1,3);return p,t,np.broadcast_to(np.array(GRASS),(len(t),3)),np.zeros(len(t),'u1')
def trees():
    import place
    r=np.random.default_rng(5);BU=np.load(T+'bush.npy',allow_pickle=True);Z=np.array([[1.,0,0],[0,0,1],[0,-1,0]]);P=[]
    for x,y,z,h,rd,a,j,b in place.OLD:
        t=BU[int(j)]['card'];d=math.hypot(x-5,z-10);m=len(t['s']);k=300 if d<34 else 110 if d<60 else 34;q=r.choice(m,min(k,m),replace=False);c=(t['at']+t['d']*t['s'][:,None]*.5)[q]@Z.T;s=t['s'][q]*math.sqrt(.095*m/len(q));ca,sa=math.cos(a),math.sin(a);w=rd/.29;R=np.array([[ca,0,sa],[0,1,0],[-sa,0,ca]]);c=(c@R.T)*[w,h,w]+[x,y,z];u=unit((t['up'][q]@Z.T)@R.T+r.normal(0,.35,c.shape));e=unit(np.cross(u,r.normal(size=c.shape)));f=np.cross(u,e);L=(s*w*1.05)[:,None];P.append(np.stack([c-e*L,c+f*L*.8,c+e*L,c-f*L*.8],1).reshape(-1,3))
    P=np.concatenate(P);b=np.arange(0,len(P),4);I=np.stack([b,b+1,b+2,b,b+2,b+3],1).reshape(-1,3);return P,I,np.broadcast_to(np.array([.125,.145,.062]),(len(I),3)),np.ones(len(I),'u1')
KEEP=[]
def scene(parts=(yard,lawn,trees),dark=False):
    global KEEP;t0=time.time();P=[];I=[];A=[];F=[];n=0
    for g in parts:p,i,a,f=g();P.append(p);I.append(i+n);A.append(a);F.append(f);n+=len(p)
    P=f4(np.concatenate(P));I=np.ascontiguousarray(np.concatenate(I),'i4');A=f4(np.concatenate(A))*(0 if dark else 1);A=f4(A);F=np.ascontiguousarray(np.concatenate(F),'u1');K=np.zeros(len(I),'i4')
    if KEEP:lib.drop()
    lib.build(ptr(P),ptr(I),ptr(K),len(I));lib.scene(ptr(A),ptr(F),ptr(SL if not dark else f4([0,0,0])),ptr(SD),ptr(SKY),SKY.shape[1],SKY.shape[0]);KEEP=[P,I,A,F,K];print('scene',len(I),'triangles',round(time.time()-t0,1),'s',flush=True)
def faces(p,n,m,clip=9.,seed=1):p,n=f4(p),f4(n);E=np.zeros((len(p),3),'f4');lib.faces(ptr(p),ptr(n),len(p),m,C.c_float(clip),ptr(E),seed);return E
def around(p,m,clip=9.,seed=1):p=f4(p);A=np.zeros((len(p),3),'f4');B=np.zeros((len(p),3),'f4');lib.round_(ptr(p),len(p),m,C.c_float(clip),ptr(A),ptr(B),seed);return A,B
def do_seen():
    P,I=Y['p'],Y['i'];r=np.random.default_rng(1);E=[];Q=[]
    def look(e,t,h,w,n=10,j=.4):
        for _ in range(n):
            o=np.array(e,float)+r.normal(0,j,3);o[1]=max(o[1],.7);d=np.array(t,float)-o;L=np.linalg.norm(d);y=math.atan2(d[0],d[2])+r.normal(0,.06);q=math.asin(d[1]/L)+r.normal(0,.04);E.append(o);Q.append([math.sin(y)*math.cos(q),math.sin(q),math.cos(y)*math.cos(q),w,h])
    look((5,5.2,26),(5,0,10),.5,.95,14,.8);look((5,9,24),(5,0,10),.7,.7,8,.8);look((5,15,17),(5,0,14),.8,1.1,6,.5)
    for x in(-3,0,3,6,9,12.5):
        for z in(12.8,17,22,26):look((x,1.25,z),(5+(x-5)*.4,1.2,6),.7,1.1,4,.35);look((x,1.25,z),(x*1.6-3,.8,z+3),.8,1.2,2,.3)
    for x in(1.5,5,9.5):look((x,1.55,8.3),(5,.2,20),.75,1.2,5,.3)
    for z in(-2,3):look((-2.6,2.4,14),(-3,0,z),.6,.6,3);look((13,2.4,14),(13,0,z),.6,.6,3)
    E=f4(E);Q=f4(Q);p=f4(P);ii=np.ascontiguousarray(I,'i4');K=np.zeros(len(ii),'i4');lib.build(ptr(p),ptr(ii),ptr(K),len(ii));s=np.zeros(len(ii),'u1');lib.seen(ptr(E),len(E),420000,ptr(Q),ptr(s));lib.drop()
    m=Y['m'];v=np.zeros(len(P),bool);v[ii[s>0].ravel()]=True;keep=v[ii].any(1)|np.isin(m[ii[:,0]],[M['roof'],M['soffit'],M['core']]);np.save(D+'seen.npy',keep);print('kept',keep.sum(),'of',len(ii),'corners',len(np.unique(ii[keep])))
def seats(P,N,I):
    c=np.zeros_like(P);w=np.zeros(len(P));t=P[I].mean(1)
    for k in range(3):np.add.at(c,I[:,k],t);np.add.at(w,I[:,k],1)
    d=c/np.maximum(w,1)[:,None]-P;d-=N*(d*N).sum(1)[:,None];l=np.linalg.norm(d,axis=1);return P+d*(np.minimum(.022,l*.3)/np.maximum(l,1e-9))[:,None]+N*.005
def calm(E,P,N,I,rounds=2,r=.22):
    e=np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]);e=np.unique(np.sort(e,1),axis=0);same=(N[e[:,0]]*N[e[:,1]]).sum(1);l=np.linalg.norm(P[e[:,0]]-P[e[:,1]],axis=1);w=np.clip((same-.8)*5,0,1)*np.exp(-(l/r)**2)*.8
    for _ in range(rounds):
        s=E.copy();t=np.ones(len(E))
        for a,b in((0,1),(1,0)):np.add.at(s,e[:,a],E[e[:,b]]*w[:,None]);np.add.at(t,e[:,a],w)
        E=s/t[:,None]
    return E.astype('f4')
def do_yard(rays=130):
    P,N,I,m=Y['p'],Y['n'],Y['i'],Y['m'];keep=np.load(D+'seen.npy');use=np.zeros(len(P),bool);use[I[keep].ravel()]=True;k=np.concatenate([np.round(P,3),np.round(N,1)],1);u,first,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();S=seats(P,N,I);want=np.zeros(len(first),bool);want[inv[use]]=True;w=np.nonzero(want)[0];print('places',len(w),flush=True)
    J=inv[I[keep]];J=J[(J[:,0]!=J[:,1])&(J[:,1]!=J[:,2])&(J[:,0]!=J[:,2])];scene();t0=time.time();e=np.zeros((len(first),3),'f4');mm=m[first[w]];inn=np.isin(mm,[M[q] for q in('paint','oak','cloth','rug','stone','lacquer','tile','thing','metal')])&(P[first[w]][:,2]<7.62)
    e[w[~inn]]=faces(S[first[w[~inn]]],N[first[w[~inn]]],rays,6.,3);print('outside',round(time.time()-t0),'s',flush=True);e[w[inn]]=faces(S[first[w[inn]]],N[first[w[inn]]],rays*4,6.,3);flat=np.isin(m[first],[M['paint']]);soft=calm(e,P[first],N[first],J,7,.45);e=calm(e,P[first],N[first],J);e[flat]=soft[flat];E=e[inv];top=float(np.percentile(E[use],99.95));np.savez(D+'yard_light.npz',E=E.astype('f2'),top=top);print('top',top,'mean',E[use].mean(0),round(time.time()-t0),'s')
def do_air():
    near=dict(lo=[-7.,-1.2,-4.],cell=[.8,.8,.8],n=[30,13,43]);wide=dict(lo=[-96,-4,-90],cell=[4.,3.,4.],n=[50,8,50]);O={}
    def grid(b):x,y,z=[b['lo'][k]+(np.arange(b['n'][k])+.5)*b['cell'][k] for k in range(3)];Z,Y_,X=np.meshgrid(z,y,x,indexing='ij');return np.stack([X,Y_,Z],-1).reshape(-1,3)
    def under(p,b,A,B):
        n=b['n'];bad=(p[:,1]<LAWN+.05).reshape(n[2],n[1],n[0]);A,B=[q.reshape(n[2],n[1],n[0],3) for q in(A,B)]
        for j in range(n[1]-2,-1,-1):k=bad[:,j];A[:,j][k]=A[:,j+1][k];B[:,j][k]=B[:,j+1][k]
        return A.reshape(-1,3),B.reshape(-1,3)
    p=grid(near);q=grid(wide);scene();A,B=under(p,near,*around(p,700,6.,5));W=under(q,wide,*around(q,220,6.,7));scene(dark=True);a,b=under(p,near,*around(p,700,6.,5))
    # what came by way of something else is all of it less what came straight from the sky
    la=A@[.2126,.7152,.0722];ls=a@[.2126,.7152,.0722];R=np.maximum(A-a,0);lr=np.maximum(la-ls,1e-4);BR=(B*la[:,None]-b*ls[:,None])/lr[:,None];l=np.linalg.norm(BR,axis=1);BR/=np.maximum(l/1.6,1)[:,None];print('all',A.mean(0),'sky',a.mean(0),'bounced',R.mean(0))
    np.savez(D+'air.npz',s0=a,s1=b,b0=R,b1=BR,w0=W[0],w1=W[1],near=json.dumps(near),wide=json.dumps(wide))
def do_lawn(rays=420):
    x0,z0,c,nx,nz=-6.,-7.,.25,88,140;X,Z=np.meshgrid(x0+(np.arange(nx)+.5)*c,z0+(np.arange(nz)+.5)*c);p=np.stack([X,np.full_like(X,LAWN+.05),Z],-1).reshape(-1,3);n=np.broadcast_to([0,1.,0],p.shape);import cv2
    scene();A=faces(p,n,rays,5.,9);scene(dark=True);S=faces(p,n,rays,5.,9);g=lambda e:cv2.GaussianBlur(e.reshape(nz,nx,3),(0,0),.8);A,S=g(A),g(S);np.savez(D+'lawn.npz',S=S,B=np.maximum(A-S,0),grid=np.array([x0,z0,c,nx,nz]));print('sky',S.mean((0,1)),'bounced',np.maximum(A-S,0).mean((0,1)))
def do_glass():
    w,h=768,288;c=np.array([4.6,1.6,9.6]);u=(np.arange(w)+.5)/w*2*np.pi-np.pi;e=np.radians(90-(np.arange(h)+.5)/h*140);U,E_=np.meshgrid(u,e);d=np.stack([np.sin(U)*np.cos(E_),np.sin(E_),np.cos(U)*np.cos(E_)],-1).reshape(-1,3).astype('f4');P=f4(np.broadcast_to(c,d.shape));scene();o=np.zeros_like(d);v=np.zeros(len(d),'f4');lib.gaze(ptr(P),ptr(d),len(d),90,C.c_float(.006),C.c_float(5.),ptr(o),ptr(v),2);o=o.reshape(h,w,3);v=v.reshape(h,w);np.savez(D+'mirror.npz',E=np.concatenate([o,v[...,None]],-1)[None].astype('f2'),c=c);print('glass',o.mean((0,1)),v.mean())
if __name__=='__main__':
    for a in sys.argv[1:]:t=time.time();globals()['do_'+a]();print(a,'took',round(time.time()-t),'s',flush=True)
