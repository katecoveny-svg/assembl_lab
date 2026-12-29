"""burn.py OUT.npy N FRAMES WARM [SEED]    A wood fire as moving gas, worked out here. Fuel seeps out of the logs in patches; where it meets enough air it
burns in a thin sheet, the sheet is what glows and what drives the gas up, and the picture is all of that light added up along the way you look.
N: cells across 1.34 m. Keeps one picture per 1/30 s."""
import sys,time,numpy as np,numba as nb
from scipy import fft as F
OUT,N,FR,WARM=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]);SEED=int(sys.argv[5]) if len(sys.argv)>5 else 3
W=1.34;h=W/N;nx=N;ny=max(24,F.next_fast_len(int(round(.46/h)),True));nz=F.next_fast_len(int(round(1.26/h)),True);import os;SUB=int(os.environ.get('SUB',2));dt=1/30/SUB
BUOY=float(os.environ.get('BUOY',9));SWIRL=float(os.environ.get('SWIRL',.06));SEEP=float(os.environ.get('SEEP',10));VISC=float(os.environ.get('VISC',.05));LEAN=float(os.environ.get('LEAN',1.6));PATCH=float(os.environ.get('PATCH',.05))
print(nx,ny,nz,'cell %.1f mm'%(h*1000),flush=True)
f4=np.float32
@nb.njit(parallel=True,fastmath=True,cache=True)
def back(q,u,v,w,k,out,lo,hi,keep):
    """q carried along the wind for k cells of time; lo and hi hold the smallest and largest of the eight it came from"""
    X,Y,Z=q.shape
    for i in nb.prange(X):
        for j in range(Y):
            for l in range(Z):
                x=i-k*u[i,j,l];y=j-k*v[i,j,l];z=l-k*w[i,j,l]
                if z<0:z=0.
                if z>Z-1.001:z=Z-1.001
                a=int(np.floor(x));b=int(np.floor(y));c=int(z);fx=x-a;fy=y-b;fz=z-c;a%=X;b%=Y;a1=a+1 if a+1<X else 0;b1=b+1 if b+1<Y else 0;c1=c+1
                q0=q[a,b,c];q1=q[a1,b,c];q2=q[a,b1,c];q3=q[a1,b1,c];q4=q[a,b,c1];q5=q[a1,b,c1];q6=q[a,b1,c1];q7=q[a1,b1,c1]
                gx=1-fx;gy=1-fy
                out[i,j,l]=((q0*gx+q1*fx)*gy+(q2*gx+q3*fx)*fy)*(1-fz)+((q4*gx+q5*fx)*gy+(q6*gx+q7*fx)*fy)*fz
                if keep:lo[i,j,l]=min(q0,q1,q2,q3,q4,q5,q6,q7);hi[i,j,l]=max(q0,q1,q2,q3,q4,q5,q6,q7)
@nb.njit(parallel=True,fastmath=True,cache=True)
def mend(q,a,b,lo,hi,out,s):
    X,Y,Z=q.shape
    for i in nb.prange(X):
        for j in range(Y):
            for l in range(Z):
                v=a[i,j,l]+s*(q[i,j,l]-b[i,j,l])*.5;out[i,j,l]=min(max(v,lo[i,j,l]),hi[i,j,l])
A,B,LO,HI=[np.zeros((nx,ny,nz),f4) for _ in range(4)]
def carry(q,u,v,w,sharp=1.):
    o=np.empty_like(q);k=f4(dt/h);back(q,u,v,w,k,A,LO,HI,True);back(A,u,v,w,-k,B,LO,HI,False);mend(q,A,B,LO,HI,o,f4(sharp));return o
@nb.njit(parallel=True,fastmath=True,cache=True)
def div(u,v,w,o):
    X,Y,Z=u.shape
    for i in nb.prange(X):
        a=i+1 if i+1<X else 0
        for j in range(Y):
            b=j+1 if j+1<Y else 0
            for l in range(Z):o[i,j,l]=u[a,j,l]-u[i,j,l]+v[i,b,l]-v[i,j,l]+w[i,j,l+1 if l+1<Z else 0]-w[i,j,l]
@nb.njit(parallel=True,fastmath=True,cache=True)
def push(u,v,w,p):
    X,Y,Z=u.shape
    for i in nb.prange(X):
        for j in range(Y):
            for l in range(Z):u[i,j,l]-=p[i,j,l]-p[i-1,j,l];v[i,j,l]-=p[i,j,l]-p[i,j-1,l];w[i,j,l]-=p[i,j,l]-p[i,j,l-1]
@nb.njit(parallel=True,fastmath=True,cache=True)
def swirl(u,v,w,eps,g):
    """keeps small eddies alive (vorticity confinement), where there is flame"""
    X,Y,Z=u.shape;m=np.zeros((X,Y,Z),np.float32);cx=np.zeros((X,Y,Z),np.float32);cy=np.zeros((X,Y,Z),np.float32);cz=np.zeros((X,Y,Z),np.float32)
    for i in nb.prange(X):
        a=i+1 if i+1<X else 0
        for j in range(Y):
            b=j+1 if j+1<Y else 0
            for l in range(1,Z-1):
                x=w[i,b,l]-w[i,j-1,l]-v[i,j,l+1]+v[i,j,l-1];y=u[i,j,l+1]-u[i,j,l-1]-w[a,j,l]+w[i-1,j,l];z=v[a,j,l]-v[i-1,j,l]-u[i,b,l]+u[i,j-1,l]
                cx[i,j,l]=x*.5;cy[i,j,l]=y*.5;cz[i,j,l]=z*.5;m[i,j,l]=np.sqrt(x*x+y*y+z*z)*.5
    for i in nb.prange(X):
        a=i+1 if i+1<X else 0
        for j in range(Y):
            b=j+1 if j+1<Y else 0
            for l in range(2,Z-2):
                x=m[a,j,l]-m[i-1,j,l];y=m[i,b,l]-m[i,j-1,l];z=m[i,j,l+1]-m[i,j,l-1];r=1/(np.sqrt(x*x+y*y+z*z)+1e-4);x*=r;y*=r;z*=r;e=eps*g[i,j,l]
                u[i,j,l]+=e*(y*cz[i,j,l]-z*cy[i,j,l]);v[i,j,l]+=e*(z*cx[i,j,l]-x*cz[i,j,l]);w[i,j,l]+=e*(x*cy[i,j,l]-y*cx[i,j,l])
@nb.njit(parallel=True,fastmath=True,cache=True)
def soften(q,k,o):
    X,Y,Z=q.shape
    for i in nb.prange(X):
        a=i+1 if i+1<X else 0
        for j in range(Y):
            b=j+1 if j+1<Y else 0
            for l in range(Z):
                c=l+1 if l+1<Z else l;d=l-1 if l else 0
                o[i,j,l]=q[i,j,l]+k*(q[a,j,l]+q[i-1,j,l]+q[i,b,l]+q[i,j-1,l]+q[i,j,c]+q[i,j,d]-6*q[i,j,l])
kx=2-2*np.cos(2*np.pi*np.arange(nx)/nx);ky=2-2*np.cos(2*np.pi*np.arange(ny)/ny);kz=2-2*np.cos(2*np.pi*np.arange(nz//2+1)/nz)
K=(kx[:,None,None]+ky[None,:,None]+kz[None,None,:]).astype(f4);K[0,0,0]=1;IK=-1/K;IK[0,0,0]=0
R=np.zeros((nx,ny,nz),f4)
def settle(u,v,w):
    div(u,v,w,R);p=F.irfftn(F.rfftn(R,workers=1)*IK,s=R.shape,workers=1).astype(f4);push(u,v,w,p)
# ---- the wood -------------------------------------------------------------------------------------------------------------
x=(np.arange(nx)+.5)*h-W/2;y=(np.arange(ny)+.5)*h-ny*h/2;z=(np.arange(nz)+.5)*h;Xg,Yg,Zg=np.meshgrid(x,y,z,indexing='ij')
LOGS=[(-.085,.060,.46,.045,.03),(.070,.075,.49,.047,-.04),(-.012,.150,.42,.040,.07)]
near=np.full((nx,ny,nz),9.,f4)
for(a,b,half,r,tw)in LOGS:
    e=np.maximum(np.abs(Xg)-half,0);d=np.sqrt(e*e+(Yg-a-tw*Xg)**2+(Zg-b)**2)-r;near=np.minimum(near,d.astype(f4))
solid=near<-h*.6;skin=np.clip(1-np.abs(near-h*.8)/(h*1.5),0,1).astype(f4)*(np.abs(Xg)<.47)
rng=np.random.default_rng(SEED)
def clouds(n,scale):
    k=np.sqrt(F.fftfreq(n)[:,None]**2+F.rfftfreq(n)[None,:]**2)*n;a=F.rfft2(rng.standard_normal((n,n)));a*=np.exp(-(k/scale)**2)*(k>0);b=F.irfft2(a,s=(n,n));return ((b-b.mean())/b.std()).astype(f4)
P1,P2=clouds(256,7),clouds(256,15)
ix=((Xg/W+.5)*255).astype(np.int32)%256;iy=((Yg*1.9+Zg*2.3+.5)*150).astype(np.int32)%256
u,v,w,Q=[np.zeros((nx,ny,nz),f4) for _ in range(4)];T=np.zeros((nx,ny,nz),f4)
top=np.clip((Zg-.92)/.30,0,1).astype(f4)**2;side=np.maximum(np.clip((np.abs(Xg)-.58)/.09,0,1),np.clip((np.abs(Yg)-ny*h/2+.05)/.05,0,1)).astype(f4)
calm=(1-.55*np.maximum(top,side*.8)).astype(f4);thin=(1-.35*np.maximum(top,side)).astype(f4);floor=Zg<h*1.5
ZST=.16;pics=[];light=[];t0=time.time()
for s in range((WARM+FR)*SUB):
    t=s*dt
    n=P1[(ix+int(t*4))%256,(iy+int(t*5))%256]*.80+P2[(ix-int(t*7))%256,(iy+int(t*11))%256]*.42+.16*np.sin(t*1.7+Xg[:,:,:1]*7)
    m=np.clip(n*.95+PATCH,0,1.25)*skin
    Q=Q+(1.15-Q)*np.clip(m*dt*SEEP,0,1);w+=m*dt*3
    sheet=np.exp(-((Q-ZST)/.085)**2);hot=np.where(Q<ZST,Q/ZST,np.clip(1-(Q-ZST)/1.35,.16,1)).astype(f4)
    T=np.maximum(T*(1-dt*2.7),hot*np.clip(Q*14,0,1));w+=dt*(BUOY*T);swirl(u,v,w,f4(SWIRL),(np.clip(T*2.2,0,1)).astype(f4))
    g=.55*np.sin(t*.9)+.35*np.sin(t*2.3+1);u+=dt*g*.55*np.clip(Zg*3,0,1);v+=dt*.4*np.sin(t*1.3+2)*np.clip(Zg*3,0,1)
    for q in(u,v,w):q*=calm;q[solid]=0
    w[floor]=0;settle(u,v,w);w-=w.mean()*0
    u1,v1,w1=carry(u,u,v,w,.9),carry(v,u,v,w,.9),carry(w,u,v,w,.9);Q=carry(Q,u,v,w,1.);T=carry(T,u,v,w,1.);u,v,w=u1,v1,w1
    for q in(u,v,w):soften(q,f4(VISC),A);q[:]=A
    soften(Q,f4(.018*(N/128)**.5),A);Q=np.clip(A*thin*(1-dt*LEAN),0,1.2);
    if s%SUB==SUB-1 and s>=WARM*SUB:
        e=np.exp(-((Q-ZST*1.12)/.070)**2)*1.0+.20*np.clip((Q-.10)*3,0,1)*np.exp(-np.maximum(Q-.35,0)*3.2);e*=np.clip(1.15-top*2.2,0,1)*np.clip(T*1.9-.12,0,1.1);e*=np.clip((near/h-.4)/3.2,0,1);e[solid]=0
        im=e.sum(1).T[::-1]*h;pics.append(im.astype(f4));light.append(float(im.sum()))
    if s%60==0:print(s,'%.0fs'%(time.time()-t0),'wind %.2f'%float(np.abs(w).max()),'fuel %.4f'%float(Q.mean()),flush=True)
np.save(OUT,np.stack(pics));np.save(OUT.replace('.npy','_light.npy'),np.array(light));print(np.stack(pics).shape,np.stack(pics).max(),time.time()-t0)
