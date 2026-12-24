# Light for every sprig, flower and clump: how much sky, sunset and lamp reaches it through the leaves around it. Traced once, kept as
# an average and a direction (first-order spherical harmonics), so each leaf can still be lit by which way it faces.
import numpy as np,numba as nb,cv2,math,time
F=np.load('/home/claude/ph/flora.npz');keys=[k for k in F.files if not k.startswith('trunk')];t0=time.time()
P=np.concatenate([F[k][:,:3,3] for k in keys]).astype(np.float32);ks=np.concatenate([np.full(len(F[k]),i) for i,k in enumerate(keys)]);sc=np.concatenate([np.linalg.norm(F[k][:,:3,1],axis=1) for k in keys])
area={'leaf_a':.0105,'leaf_b':.0125,'leaf_c':.024,'flower':.004,'reed_0':.30,'reed_1':.30,'reed_2':.30,'reed_3':.30,'tk':0,'nk':0,'pf':0,'hk_0':0,'hk_1':0}
A=np.array([area.get(k,.004) for k in keys])[ks]*sc**2
H=.16;lo=P.min(0)-1;hi=P.max(0)+1.6;N=np.ceil((hi-lo)/H).astype(int);D=np.zeros(N,np.float32);print('grid',N,D.nbytes>>20,'MB')
SELF=np.zeros(len(P),np.float32)
C=P.copy()
for i,k in enumerate(keys):
    m=ks==i
    if k.startswith('leaf'):C[m]+=F[k][:,:3,1]*.11
    if k.startswith('reed'):C[m,2]+=.35
q=((C-lo)/H);b=np.floor(q-.5).astype(int);f=q-.5-b
for dx in(0,1):
    for dy in(0,1):
        for dz in(0,1):
            w=(f[:,0] if dx else 1-f[:,0])*(f[:,1] if dy else 1-f[:,1])*(f[:,2] if dz else 1-f[:,2]);np.add.at(D,(b[:,0]+dx,b[:,1]+dy,b[:,2]+dz),(A*w/H**3*.5).astype(np.float32))   # leaf area per cubic metre times one half: how fast light is lost
import sys;sys.path.insert(0,'/home/claude/ph');import nz
for i,k in enumerate(keys):
    if k in nz.SHAPES:
        p_,n_,c_,t_=nz.SHAPES[k];tc=p_[t_].mean(1);ta=np.linalg.norm(np.cross(p_[t_[:,1]]-p_[t_[:,0]],p_[t_[:,2]]-p_[t_[:,0]]),axis=1)/2
        for m in F[k]:
            w=tc@m[:3,:3].T+m[:3,3];ix=np.floor((w-lo)/H).astype(int);ok=((ix>=0)&(ix<N)).all(1);np.add.at(D,tuple(ix[ok].T),(ta[ok]*np.linalg.norm(m[:3,1])**2/H**3*.5).astype(np.float32))
        mid={'tk':[0,0,.10],'nk':[0,1.35,0],'pf':[0,1.1,.12],'hk':[0,0,.95]}[k[:2]];ks_=ks==i;C[ks_]=(F[k][:,:3,:3]@np.array(mid))+F[k][:,:3,3]
        # a cluster should not hide the light from its own middle
        SELF[ks_]={'tk':.30,'nk':.25,'pf':.25,'hk':.45}[k[:2]]
print('density',np.percentile(D[D>0],[50,90,99]),D.max())
BOX=np.array([[-15,15,-6.6,6.6,.4,1.05],[-12.4,11.4,-6.3,5.4,4.2,4.49],[.4,11,-5,3.8,4.49,8],[-4.5,-2.7,-1.7,2.7,1,8.4],[-9.6,9.6,4.3,4.6,1,4.2],[-90,110,-6.0,40,-2,.45]],np.float32)
# the sky, eight degrees at a time
im=cv2.imread('/home/claude/ph/hdr/belfast_sunset_puresky_4k.hdr',cv2.IMREAD_UNCHANGED)[:,:,::-1].astype(np.float32)*.415;Hh,Ww=im.shape[:2]
n=220;i=np.arange(n)+.5;z=1-2*i/n;ph=np.pi*(1+5**.5)*i;dirs=np.stack([np.sqrt(1-z*z)*np.cos(ph),np.sqrt(1-z*z)*np.sin(ph),z],1).astype(np.float32)
TH=math.degrees(math.atan2(11.2,28.8));blur=cv2.GaussianBlur(cv2.resize(im,(512,256),interpolation=cv2.INTER_AREA),(0,0),5)
def sky(d):
    a=np.degrees(np.arctan2(d[:,0],d[:,1]))-TH+28;e=np.degrees(np.arcsin(np.clip(d[:,2],-1,1)));return blur[np.clip(((.5-e/180)*256).astype(int),0,255),(((a/360+.5)%1)*512).astype(int)%512]
L=sky(dirs);below=dirs[:,2]<0;m=dirs.copy();m[:,2]=np.abs(m[:,2]);L=np.where(below[:,None],sky(m)*np.array([.30,.32,.34]),L).astype(np.float32)     # water and pale stone send some of the sky back up
LAMP=[(-17.75,-7.2,.62,900,.02,.42,85),(-15.9,-5.75,.2,800,-.30,.10,80),(-20.6,-6.6,.62,650,.25,.35,80),(19.6,1.2,.62,330,-.10,.24,75),(21.9,4.2,.62,260,-.06,.05,70),(26.6,-3.4,.62,330,-.10,.24,60),(29.6,8.6,.62,900,.05,.2,80),(35.6,-.6,.62,240,0,.2,60),(41.5,10.5,.62,800,.1,.2,80)]
LA=[];
for x,y,z_,e,ax,ay,dg in LAMP:
    a=np.array([ax,ay,1.]);a/=np.linalg.norm(a);LA.append([x,y,z_,*a,math.cos(math.radians(dg/2)),e*16.6/(4*math.pi)/math.pi*1.0])
# the house: warm windows and the lit edge of the terrace, as soft lamps
for x in np.linspace(-8.5,8.5,9):LA.append([x,-3.9,2.4,0,-1,0,-2,1.35])
for y in(-2,2):LA+= [[-9.9,y,2.4,-1,0,0,-2,1.35],[9.9,y,2.4,1,0,0,-2,1.35]]
for x in np.linspace(-17,16,12):LA.append([x,-11.4,.1,0,-1,.1,-2,.35])
LA=np.array(LA,np.float32)
@nb.njit(fastmath=True,cache=False)
def hit(o,d,far,BOX):
    for b in range(len(BOX)):
        t0=1e-3;t1=far
        for a in range(3):
            if abs(d[a])<1e-7:
                if o[a]<BOX[b,a*2] or o[a]>BOX[b,a*2+1]:t1=-1;break
            else:
                x=(BOX[b,a*2]-o[a])/d[a];y=(BOX[b,a*2+1]-o[a])/d[a]
                if x>y:x,y=y,x
                t0=max(t0,x);t1=min(t1,y)
        if t1>t0:return True
    return False
@nb.njit(fastmath=True)
def thick(o,d,far,D,lo,H,st,t0):
    s=0.;t=st*.5+t0;n=D.shape
    while t<far:
        x=(o[0]+d[0]*t-lo[0])/H;y=(o[1]+d[1]*t-lo[1])/H;z=(o[2]+d[2]*t-lo[2])/H
        if x<0 or y<0 or z<0 or x>=n[0] or y>=n[1] or z>=n[2]:break
        s+=D[int(x),int(y),int(z)]*st
        if s>7:break
        t+=st
    return s
@nb.njit(parallel=True,fastmath=True)
def trace(C,D,lo,H,dirs,L,LA,BOX,SELF):
    n=len(C);S=np.zeros((n,4,3),np.float32);W=np.zeros((n,4),np.float32);m=len(dirs)
    for i in nb.prange(n):
        o=C[i]
        for j in range(m):
            d=dirs[j]
            if d[2]>-.02 and hit(o,d,200.,BOX):continue
            k=np.exp(-thick(o,d,7.,D,lo,H,.14,SELF[i]))/m
            for c in range(3):
                e=L[j,c]*k;S[i,0,c]+=e
                for a in range(3):S[i,1+a,c]+=3*e*d[a]
        for j in range(len(LA)):
            v=np.array([LA[j,0]-o[0],LA[j,1]-o[1],LA[j,2]-o[2]],np.float32);r2=v[0]**2+v[1]**2+v[2]**2+.01;r=np.sqrt(r2);d=v/r;cs=-(d[0]*LA[j,3]+d[1]*LA[j,4]+d[2]*LA[j,5]);c0=LA[j,6]
            if c0>-1:
                k=(cs-c0)/((1-c0)*.8)
                if k<=0:continue
                k=min(k,1.);k=k*k*(3-2*k)
            else:
                k=max(cs,0.)
                if k<=0:continue
            e=LA[j,7]*k/r2*np.exp(-thick(o,d,r,D,lo,H,.14,SELF[i]))*.25
            W[i,0]+=e
            for a in range(3):W[i,1+a]+=3*e*d[a]
    return S,W
S,W=trace(C.astype(np.float32),D,lo.astype(np.float32),H,dirs,L,LA,BOX,SELF)
# second bounce: the crown's own soft green glow, from what its neighbours receive
print('traced',round(time.time()-t0,1),'sky',S[:,0].mean(0),'lamp',np.percentile(W[:,0],[10,50,90,99,100]))
np.savez('/home/claude/ph/leaflight.npz',S=S,W=W,ks=ks,keys=np.array(keys))
