# small modelling kit: every part is made at real size, with softened edges, its own tone and a named finish
import numpy as np,math,random
from collections import defaultdict
R=random.Random(7)
class Part:
    def __init__(s,name):s.name=name;s.v=[];s.f=[];s.n=[];s.c=[];s.r=[];s.count=0
parts=defaultdict(lambda:None)
# A small thing is also kept as the few numbers it was made from, so that it can be made again as finely as it is looked at
# (showcase/moonrise/forms.js, near/). Say what it is just before out(); form['at'] is its turn and its place, three rows of four.
FORM=[None]
def as_form(op,c=(0,0,0),**k):FORM[0]=dict(op=op,at=np.concatenate([np.eye(3),np.asarray(c,float).reshape(3,1)],1),**k)
def gone():FORM[0]=dict(op='gone',at=np.eye(3,4))     # what comes next out() is made again as part of something else
def only(mat,op,c=(0,0,0),tone=1.,turn=None,**k):
    # a form with nothing in the plain model: it is only ever seen made finely
    as_form(op,c,**k)
    if turn is not None:FORM[0]['at'][:,:3]=np.asarray(turn,float)
    out(mat,np.zeros((0,3)),[],np.ones((0,3)));parts[mat].r[-1]['tone']=(np.ones(3)*np.asarray(tone,float)).tolist()
def carried(r,M,t):
    # the same form after everything was turned by M (rows are points) and moved by t
    if r is None:return None
    a=r['at'];return {**r,'at':np.concatenate([np.asarray(M).T@a[:,:3],(a[:,3]@np.asarray(M)+t).reshape(3,1)],1)}
def out(mat,v,f,tone=1.0,smooth=None):
    p=parts[mat] or Part(mat);parts[mat]=p
    v=np.asarray(v,float);p.v.append(v);p.f.append([tuple(i+p.count for i in q) for q in f]);p.count+=len(v);p.r.append(FORM[0]);FORM[0]=None
    if p.r[-1] is not None and 'tone' not in p.r[-1]:q=np.asarray(tone,float);p.r[-1]['tone']=(np.ones(3)*(q if q.size in(1,3) else q.reshape(-1,3).mean(0) if q.size else 1)).tolist()
    t=np.asarray(tone,float);t=np.repeat(t.reshape(1,-1) if t.ndim else np.full((1,3),float(t)),len(v),0) if t.ndim<2 else t
    if t.shape[1]==1:t=np.repeat(t,3,1)
    p.c.append(t)
def rot(v,deg,o=(0,0,0),axis='z'):
    a=math.radians(deg);c,s=math.cos(a),math.sin(a);v=np.asarray(v,float)-o
    M={'z':[[c,-s,0],[s,c,0],[0,0,1]],'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]]}[axis]
    return v@np.array(M).T+o
def rbox(c,s,r=.006,seg=1,T=None):
    # box with rounded edges: a cube sphere pushed out to the box
    s=np.array(s,float)/2;r=min(r,s.min()*.98);h=s-r
    k=seg+1;vs=[];fs=[]
    ax=[(0,1,2),(1,2,0),(2,0,1)]
    # grid lines: corners rounded in seg steps
    g=[-1+0*0]+[]
    t=[math.tan(math.pi/4*(i/k)) for i in range(k+1)]
    line=[-x for x in reversed(t[1:])]+[0.0]*0
    pts1=[(-1,-t[k-i]) for i in range(k+1)]  # placeholder
    coords=[(-1,-t[k-i]) for i in range(k)]+[(-1,0.0)]+[(1,0.0)]+[(1,t[i+1]) for i in range(k)]
    n=len(coords)
    for a,b,d in ax:
        for sg in (-1,1):
            base=len(vs)
            for i,(sa,ta) in enumerate(coords):
                for j,(sb,tb) in enumerate(coords):
                    q=np.zeros(3);q[a]=ta;q[b]=tb;q[d]=sg;q/=np.linalg.norm(q)
                    p=q*r;p[a]+=sa*h[a];p[b]+=sb*h[b];p[d]+=sg*h[d];vs.append(p)
            for i in range(n-1):
                for j in range(n-1):
                    q=[base+i*n+j,base+(i+1)*n+j,base+(i+1)*n+j+1,base+i*n+j+1];fs.append(q if sg>0 else q[::-1])
    v=np.array(vs)+0
    return v+np.array(c,float),fs
def plain(c,s):
    h=np.array(s)/2;v=[];f=[]
    for d in range(3):
        a,b=(d+1)%3,(d+2)%3
        for g in(-1,1):
            k=len(v)
            for i,j in((-1,-1),(1,-1),(1,1),(-1,1)):
                p=np.zeros(3);p[a]=i*h[a];p[b]=j*h[b];p[d]=g*h[d];v.append(p+c)
            f.append([k,k+1,k+2,k+3][::g])
    return np.array(v),f
def box(mat,x0,x1,y0,y1,z0,z1,r=.006,tone=1.0,seg=0,turn=0,about=None):
    c=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);v,f=plain(c,(abs(x1-x0),abs(y1-y0),abs(z1-z0))) if r<=.0031 else rbox(c,(abs(x1-x0),abs(y1-y0),abs(z1-z0)),r,seg)
    q=np.array(about if about is not None else c,float);as_form('block',c,size=[abs(x1-x0),abs(y1-y0),abs(z1-z0)],r=r)
    if turn:v=rot(v,turn,q);I=rot(np.eye(3),turn);FORM[0]=carried(FORM[0],I,q-q@I)
    out(mat,v,f,tone)
def soft(mat,c,s,r=.09,tone=1.0,puff=.03,turn=0,tip=0,about=None,seg=3,crease=0):
    # an upholstered block: rounded, and slightly fuller in the middle of each face
    s=np.array(s,float);h=s/2;n=14;vs=[];fs=[]
    for d in range(3):
        a,b=(d+1)%3,(d+2)%3
        for sg in(-1,1):
            base=len(vs)
            for i in range(n+1):
                for j in range(n+1):
                    u=math.sin((i/n*2-1)*math.pi/2);w=math.sin((j/n*2-1)*math.pi/2);p=np.zeros(3);p[a]=u*h[a];p[b]=w*h[b];p[d]=sg*h[d]
                    q=np.clip(p,-(h-r),h-r);e=p-q;l=np.linalg.norm(e);p=q+(e/l*r if l>1e-9 else 0)
                    p[d]+=sg*puff*(1-u*u)*(1-w*w)
                    if crease:p[d]+=sg*crease*math.sin(9*u+4*w+c[0]*7)*math.sin(7*w-3*u+c[1]*5)*(1-u*u)*(1-w*w)
                    vs.append(p)
            m=n+1
            for i in range(n):
                for j in range(n):
                    q=[base+i*m+j,base+(i+1)*m+j,base+(i+1)*m+j+1,base+i*m+j+1];fs.append(q if sg>0 else q[::-1])
    v=np.array(vs)
    if tip:v=rot(v,tip,(0,0,0),'x')
    if turn:v=rot(v,turn,(0,0,0))
    v=v+np.array(c,float);out(mat,v,fs,tone)
def pillow(mat,c,w,h,t=.16,tone=1.0,turn=0,tip=70):
    n=12;vs=[];fs=[]
    for sg in(1,-1):
        b=len(vs)
        for i in range(n+1):
            for j in range(n+1):
                u=i/n*2-1;v=j/n*2-1;e=max(0,(1-u**4)*(1-v**4))**.5;pin=1-.07*(abs(u*v))**2
                vs.append([u*w/2*(1-.05*(1-abs(v))**2)*1.0,v*h/2*(1-.05*(1-abs(u))**2),sg*t/2*e*(1+.08*math.sin(5*u+3*v+c[0]*9))])
        for i in range(n):
            for j in range(n):
                q=[b+i*(n+1)+j,b+(i+1)*(n+1)+j,b+(i+1)*(n+1)+j+1,b+i*(n+1)+j+1];fs.append(q if sg>0 else q[::-1])
    v=rot(vs,tip,(0,0,0),'x');v=rot(v,turn)+np.array(c,float);out(mat,v,fs,tone)
def tube(mat,path,r,sides=10,tone=1.0,cap=True):
    P=np.array(path,float);n=len(P);r=np.full(n,r,float) if np.isscalar(r) else np.array(r,float);vs=[];fs=[]
    up=np.array([0,0,1.]);prev=None
    for i in range(n):
        t=P[min(i+1,n-1)]-P[max(i-1,0)];t/=np.linalg.norm(t)
        a=np.cross(t,up if abs(t[2])<.95 else np.array([1.,0,0])) if prev is None else prev-t*np.dot(prev,t)
        a/=np.linalg.norm(a);prev=a;b=np.cross(t,a)
        for j in range(sides):
            w=j/sides*2*math.pi;vs.append(P[i]+r[i]*(a*math.cos(w)+b*math.sin(w)))
    for i in range(n-1):
        for j in range(sides):
            k=(j+1)%sides;fs.append([i*sides+j,i*sides+k,(i+1)*sides+k,(i+1)*sides+j])
    if cap:fs.append(list(range(sides))[::-1]);fs.append([ (n-1)*sides+j for j in range(sides)])
    as_form('tube',path=P.tolist(),r=r.tolist(),closed=bool(np.linalg.norm(P[0]-P[-1])<1e-4 and n>3),ends=bool(cap),sides=sides)
    out(mat,vs,[tuple(q) for q in fs],tone)
def curve(P,k,corner=50):
    # a smooth line through every point, still sharp where it turns a real corner
    P=np.asarray(P,float);n=len(P)
    if n<3:return P
    d=np.diff(P,axis=0);L=np.linalg.norm(d,axis=1);d=d/np.maximum(L,1e-9)[:,None];turn=np.degrees(np.arccos(np.clip((d[1:]*d[:-1]).sum(1),-1,1)));brk=[0]+[i+1 for i,t in enumerate(turn) if t>corner]+[n-1];out_=[]
    for a,b in zip(brk,brk[1:]):
        for i in range(a,b):
            p1,p2=P[i],P[i+1];p0=P[i-1] if i>a else 2*p1-p2;p3=P[i+2] if i+2<=b else 2*p2-p1
            if b-a<2:out_.append(p1);continue
            for j in range(k):
                t=j/k;out_.append(.5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3))
    return np.array(out_+[P[-1]])
def lathe(mat,c,prof,sides=28,tone=1.0):
    was=[tuple(map(float,q)) for q in prof]
    if mat in('ceramic','clay','glassware','brass','shade'):prof=[tuple(q) for q in curve(prof,4)];sides=max(sides,72 if mat=='shade' else 40 if mat in('ceramic','clay') else 28)
    # the outside always runs bottom to top, so every turned piece faces outwards
    if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(prof,prof[1:]+prof[:1]))<0:prof=prof[::-1]
    vs=[];fs=[];m=len(prof)
    for r,z in prof:
        for j in range(sides):
            w=j/sides*2*math.pi;vs.append([c[0]+r*math.cos(w),c[1]+r*math.sin(w),c[2]+z])
    for i in range(m-1):
        for j in range(sides):
            k=(j+1)%sides;fs.append([i*sides+j,i*sides+k,(i+1)*sides+k,(i+1)*sides+j])
    as_form('lathe',c,prof=was)
    out(mat,vs,fs,tone)
def boards(mat,x0,x1,y0,y1,z0,z1,w=.14,gap=.005,length=3.2,along='x',r=.003,spread=.16):
    # separate boards, each with its own length, tone and a hair of height
    a0,a1,b0,b1=(x0,x1,y0,y1) if along=='x' else (y0,y1,x0,x1)
    n=max(1,round((b1-b0)/w));w=(b1-b0)/n
    for i in range(n):
        p=a0-R.random()*length*.8
        while p<a1-.02:
            q=p+length*(.72+.5*R.random());s,e=max(a0,p),min(a1,q);p=q
            if e-s<.12:continue
            k=1+spread*(R.random()*2-1);t=(k*(1+.05*R.random()),k,k*(1-.06*R.random()));dz=.0012*R.random();u,v=b0+i*w+gap/2,b0+(i+1)*w-gap/2
            if along=='x':box(mat,s+gap/2,e-gap/2,u,v,z0,z1+dz,r,t)
            else:box(mat,u,v,s+gap/2,e-gap/2,z0,z1+dz,r,t)
def curtain(mat,x0,x1,y,z0,z1,pleats=None,depth=.075,tone=1.0,axis='x'):
    # linen that has hung for a while: deep folds at the hem, gathered at the top, each pleat a little different
    W=x1-x0;n=pleats or max(3,round(W/.17));m=n*10;k=16;vs=[];fs=[];ph=[R.random()*6 for _ in range(4)]
    for j in range(k+1):
        v=j/k
        for i in range(m+1):
            u=i/m;a=2*math.pi*n*u+.5*math.sin(3*u*math.pi+ph[0])*(1-v*.5);d=depth*(.55+.45*(1-v))*(1+.28*math.sin(u*n*1.7+ph[1]))
            x=x0+W*u+.018*math.sin(2*a+ph[2])*(1-v);q=y+d*math.sin(a)+.02*math.sin(u*5+ph[3])*(1-v);z=z0+(z1-z0)*v+(.006*math.sin(a*1.3) if j==0 else 0)
            vs.append([x,q,z] if axis=='x' else [q,x,z])
    for j in range(k):
        for i in range(m):fs.append([j*(m+1)+i,j*(m+1)+i+1,(j+1)*(m+1)+i+1,(j+1)*(m+1)+i])
    out(mat,vs,fs,tone)
