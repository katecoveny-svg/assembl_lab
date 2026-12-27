# Lights the room one lamp at a time: python3 bake.py [quick]. What lands straight from each lamp, what has bounced, and how far that had come.
import numpy as np,ctypes as C,json,time,sys
from room import *
QUICK='quick' in sys.argv;t0=time.time();log=lambda *a:print('##',round(time.time()-t0,1),*a,flush=True)
PIC=[(1024,1024),(512,512),(512,174)] if QUICK else [(2048,2048),(1024,1024),(512,174)]
uvp=shapes(PIC);L.places(None,None,0,ptr(TL),ptr(uvp),None,ptr(VC));RP=[];RN=[];TR=[];maps=[];base=0
for q,(w,h) in enumerate(PIC):
    pos=np.zeros((h*w,3),f32);nor=np.zeros((h*w,6),f32);best=np.zeros(h*w,f32);frm=np.zeros(h*w,i32)
    sel=np.where((TL[:,0]==1)&(TL[:,1]==q)&(True if q!=2 else (nrm[:,1]>.8)))[0].astype(i32)
    # the sides of a board share the edge of its face in the picture, as a line with no width. They must not take the face's own pixels.
    ua=uvp[I[sel]];flatuv=abs((ua[:,1,0]-ua[:,0,0])*(ua[:,2,1]-ua[:,0,1])-(ua[:,1,1]-ua[:,0,1])*(ua[:,2,0]-ua[:,0,0]));dens=np.median(flatuv[area2[sel]>1e-4]/area2[sel][area2[sel]>1e-4]);sel=sel[flatuv>.08*dens*area2[sel]].astype(i32);print('drawn at',round(float(dens)),'pixels to the square metre;',len(ua)-len(sel),'sides left out')
    if q==0:sel=sel[inside(cen[sel])|((P[I[sel]].min(1)[:,1]<4.3)&(P[I[sel]].max(1)[:,1]>1.0))].astype(i32)
    L.fill(w,h,ptr(sel),len(sel),ptr(N),C.c_float(1.6),ptr(pos),ptr(nor),ptr(best),ptr(frm));ok=best<1e8
    if q==0:ok&=inside(pos)
    m=np.full(h*w,-1,i32);idx=np.where(ok)[0];m[idx]=np.arange(len(idx))+base;base+=len(idx);RP.append(pos[idx]);RN.append(nor[idx]);TR.append(frm[idx]);maps.append(m);print('picture',q,w,h,'filled',len(idx))
corner=np.full(len(P),-1,i32);vi=np.where(wt==2)[0];corner[vi]=np.arange(len(vi))+base;RP.append(P[vi]);TR.append(np.full(len(vi),-1));g=N[vi];RN.append(np.concatenate([g,g],1))
RP=np.ascontiguousarray(np.concatenate(RP),f32);RN=np.ascontiguousarray(np.concatenate(RN),f32)
for a in(0,3):RN[:,a:a+3]/=np.linalg.norm(RN[:,a:a+3],axis=1,keepdims=True)+1e-9
s=np.sign((RN[:,:3]*RN[:,3:]).sum(1));s[s==0]=1;RN[:,3:]*=s[:,None]
n=len(RP);on=inside(RP).astype(np.uint8);log('places',n,'inside',int(on.sum()))
G=np.array([ # lamp, shape, middle, half sizes, strength, what it is itself made of
 [0,0,2.1,3.02,-1.45,.045,.045,.045,7.6,BULB],[0,1,2.1,2.984,-1.45,.176,0,.176,3.2,BULB],
 [1,0,-1.44,2.79,-2.84,.130,.130,.130,4.6,GLOBE],[1,0,-1.20,2.347,-2.67,.100,.100,.100,2.7,GLOBE],
 [2,2,5.02,1.455,-3.78,.186,.285,.186,4.4,PAPER],
 [3,0,-7.9,2.975,.4,.046,.046,.046,2.9,PEND],[3,0,-6.95,2.975,.4,.046,.046,.046,2.9,PEND],[3,0,-6.0,2.975,.4,.046,.046,.046,2.9,PEND],
 [4,3,-3.08,1.80,-.45,.22,.16,.62,1.7,0]],f32)
COL=np.array([[1,.70,.44],[1,.72,.47],[1,.68,.40],[1,.70,.43],[1,.42,.13]],f32);NL=len(COL);L.glows(len(G),ptr(G),ptr(COL))
z=dict(PIC=np.array(PIC),RP=RP,RN=RN,maps=maps,corner=corner);stores(z)
D=np.zeros((n,NL),f32);L.direct(ptr(D),8 if QUICK else 32,SEE,ptr(on),1);log('straight',[round(float(np.percentile(D[on>0,i],99.9)),2) for i in range(NL)])
E0=np.ascontiguousarray(D[:,:,None]*COL[None],f32);E=E0.copy();out=np.zeros_like(E0)
for k in range(3 if QUICK else 6):L.gather(ptr(E),ptr(out),12 if QUICK else 20,SEE,ptr(on),k+2);E=E0+out;log('bounce',k,out[on>0].mean(0)[:,1])
t=time.time();m=48 if QUICK else 256;L.gather(ptr(E),ptr(out),m,SEE,ptr(on),99);log('last',m,'rays each',round(n*m/(time.time()-t)/1e6,1),'M/s')
RAYS=int(on.sum())*((3*12 if QUICK else 6*20)+m+(8 if QUICK else 32)*len(G))
from scipy.spatial import cKDTree
TR=np.concatenate(TR);cov=np.zeros(n,np.uint8);L.covered(ptr(cov),C.c_float(.016),SEE);flat_=np.arange(n)<n-len(vi);th=np.zeros(n,bool);th[TR>=0]=thin[TR[TR>=0]];bad=flat_&(on>0)&(th|(cov>0));good_=np.where(flat_&(on>0)&~bad)[0]
dist,j=cKDTree(RP[good_]).query(RP[bad],workers=2);src=good_[j];D[bad]=D[src]*np.where(th[bad],.86,1.)[:,None];out[bad]=out[src]*np.where(th[bad],.86,1.)[:,None,None];log('edges and covered places',int(th.sum()),int(cov.sum()),'borrowed over',round(float(np.median(dist)),3),'m')
tmp=np.zeros((n,3*NL),f32);o=np.ascontiguousarray(out.reshape(n,3*NL),f32)
for q,(w,h) in enumerate(PIC):
    for st,r in((1,.12),(2,.18),(3,.24)):L.smooth_(w,h,ptr(maps[q]),ptr(o),3*NL,C.c_float(r),st,ptr(tmp))
out=o.reshape(n,NL,3);log('smoothed')
# how far light had come by the time it got here, at points in the air
nx,ny,nz=43,6,19;lo=np.array([-12.25,1.25,-4.22]);hi=np.array([12.25,4.05,6.22]);ax=[np.linspace(lo[i],hi[i],k) for i,k in enumerate((nx,ny,nz))];at=np.stack(np.meshgrid(ax[2],ax[1],ax[0],indexing='ij'),-1).reshape(-1,3)[:,::-1].astype(f32);at=np.ascontiguousarray(at)
bk=np.zeros(len(at),f32);dm=np.zeros(len(at),f32);L.shut(ptr(at),len(at),SEE,ptr(bk),ptr(dm));good=(bk<.3)&(dm>.03);print('points',len(at),'in the air',int(good.sum()))
K,ds=320,.125;H=np.zeros((len(at),NL,K),f32);t=time.time();L.journeys(ptr(at),len(at),ptr(D),700 if QUICK else 6000,SEE,K,C.c_float(ds),ptr(H));log('journeys',round(time.time()-t,1),'s')
RAYS+=len(at)*(700 if QUICK else 6000)*4
np.savez(WORK/('light-quick.npz' if QUICK else 'light.npz'),D=D.astype(np.float16),B=out.astype(np.float16),RP=RP,RN=RN,maps=np.array(maps,dtype=object),corner=corner,on=on,PIC=np.array(PIC),G=G,COL=COL,H=H,good=good,at=at,grid=np.array([nx,ny,nz]),lo=lo,hi=hi,ds=ds,rays=RAYS);log('kept; rays',RAYS)
