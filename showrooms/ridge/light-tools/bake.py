# Follows the light through the house: python3 bake.py [quick]. The day, the last of the sun and the lamps, each until it has bounced itself out.
import numpy as np,ctypes as C,sys,time
from house import *
from around import around
QUICK='quick' in sys.argv;t0=time.time();log=lambda *a:print('##',round(time.time()-t0,1),*a,flush=True)
scale=.5 if QUICK else 1.
uv,TL,pic=plan();W=SIZE
if QUICK:uv=uv*.5;W=SIZE//2
H_=int(np.ceil((uv[pic][:,1].max()+3)/64))*64
TL=np.ascontiguousarray(TL,i32);uv=np.ascontiguousarray(uv,f32);L.places(None,None,0,ptr(TL),ptr(uv),None,ptr(V))
pos=np.zeros((H_*W,3),f32);nor=np.zeros((H_*W,6),f32);best=np.zeros(H_*W,f32);frm=np.zeros(H_*W,i32);sel=np.where(TL[:,0]==1)[0].astype(i32);L.fill(W,H_,ptr(sel),len(sel),ptr(N),C.c_float(1.5),ptr(pos),ptr(nor),ptr(best),ptr(frm))
at=np.where(best<1e8)[0];m=np.full(H_*W,-1,i32);m[at]=np.arange(len(at));log('picture',W,H_,'filled',len(at))
# Corners. One right on an edge is moved a little way in, off whatever it butts against.
vi=np.where((TL[:,0]==2)[:,None],I,-1);vi=np.unique(vi);vi=vi[vi>=0];corner=np.full(len(P),-1,i32);corner[vi]=np.arange(len(vi))+len(at);tri=I[TL[:,0]==2];cen=P[tri].mean(1);ar=np.linalg.norm(np.cross(P[tri[:,1]]-P[tri[:,0]],P[tri[:,2]]-P[tri[:,0]]),axis=1)+1e-12
mid=np.zeros((len(P),3));w=np.zeros(len(P))
for k in range(3):np.add.at(mid,tri[:,k],cen*ar[:,None]);np.add.at(w,tri[:,k],ar)
to=mid[vi]/w[vi,None]-P[vi];d=np.linalg.norm(to,axis=1,keepdims=True)+1e-9;cp=P[vi]+to/d*np.minimum(d*.3,.014)
g=N[vi];gn=g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
# Leaves and curtains take light from both sides.
km=np.zeros(len(P),i32);km[I.ravel()]=np.repeat(K,3);both=np.isin(name[km[vi]],['leaf','sheer']);bi=np.where(both)[0]
RP=np.ascontiguousarray(np.concatenate([pos[at],cp,cp[bi]]),f32);RN=np.concatenate([nor[at],np.c_[gn,gn],np.c_[-gn[bi],-gn[bi]]])
for a in(0,3):RN[:,a:a+3]/=np.linalg.norm(RN[:,a:a+3],axis=1,keepdims=True)+1e-9
s=np.sign((RN[:,:3]*RN[:,3:]).sum(1));s[s==0]=1;RN[:,3:]*=s[:,None];RN=np.ascontiguousarray(RN,f32);n=len(RP);nc=len(at)+len(vi)
PW=np.array([W],i32);PH=np.array([H_],i32);PM=(C.c_void_p*1)(m.ctypes.data);L.places(ptr(RP),ptr(RN),n,ptr(TL),ptr(uv),ptr(corner),ptr(V));L.pictures(1,ptr(PW),ptr(PH),PM);log('places',n,'corners',len(vi),'both sides',len(bi))
views=[np.ascontiguousarray(around(q),f32) for q in('day-front','day-behind','dusk-front','dusk-behind')];SP=(C.c_void_p*4)(*[v.ctypes.data for v in views]);L.sky(views[0].shape[1],views[0].shape[0],SP)
unit=lambda v:np.array(v,f32)/np.linalg.norm(v)
# the page's own sun, and how strong it is there
SUN=np.array([lin(np.array([0xff,0xe3,0xb8])/255.)*4.73/np.pi,lin(np.array([0xff,0xb6,0x82])/255.)*.83/np.pi*1.4,[1,.79,.56]],f32)
dirs=np.ascontiguousarray(np.r_[unit([18,19,27]),unit([18,2.6,27])],f32);wide=np.array([.011,.02],f32)
from lamps import lamps;G=lamps();D=np.zeros((n,3),f32);PASS=SEE|GLOW
t=time.time();L.suns(ptr(D),8 if QUICK else 32,PASS,None,ptr(dirs),ptr(wide));log('sun',round(time.time()-t,1),'s; lands on',(D[:nc,:2]>.02).mean(0).round(3))
t=time.time();L.lamps(ptr(D),len(G),ptr(G),6 if QUICK else 14,PASS,None);log('lamps',round(time.time()-t,1),'s',np.percentile(D[:nc,2],[50,90,99]).round(3))
E0=np.ascontiguousarray(D[:,:,None]*SUN[None],f32);E=E0.copy();out=np.zeros_like(E0);SKIP=SEE|GLOW|LEAF|GROUND
def sides(a):
    # what a leaf or a curtain gives back is the light of both its sides
    k=len(at)+bi;x=(a[k]*.55+a[nc:nc+len(bi)]*.45);a[k]=x;a[nc:nc+len(bi)]=x
sides(E)
for k in range(3 if QUICK else 6):L.gather(ptr(E),ptr(out),10 if QUICK else 20,SKIP,None,k+2);E=E0+out;sides(E);log('bounce',k,out[:nc].mean(0)[:,1].round(4))
t=time.time();rays=40 if QUICK else 240;L.gather(ptr(E),ptr(out),rays,SKIP,None,99);log('last',rays,'rays each',round(n*rays/(time.time()-t)/1e6,1),'M/s')
# corners can't be smoothed against their neighbours, so they get more rays
on=np.zeros(n,np.uint8);on[len(at):]=1;more=out.copy();tmp=np.zeros_like(out)
for k in range(1 if QUICK else 3):L.gather(ptr(E),ptr(tmp),rays,SKIP,ptr(on),200+k);more[len(at):]+=tmp[len(at):]
out[len(at):]=more[len(at):]/((1 if QUICK else 3)+1)
cov=np.zeros(n,np.uint8);L.covered(ptr(cov),C.c_float(.012),PASS);flat=np.arange(n)<len(at);bad=np.where(flat&(cov>0))[0];good=np.where(flat&(cov==0))[0]
from scipy.spatial import cKDTree
key=np.c_[RP,RN[:,:3]*.3];dist,j=cKDTree(key[good]).query(key[bad],workers=2);D[bad]=D[good[j]];out[bad]=out[good[j]];log('covered or buried',len(bad),'borrowed over',np.percentile(dist,[50,90]).round(3) if len(bad) else '')
o=np.ascontiguousarray(out.reshape(n,9),f32);tmp=np.zeros((n,9),f32)
for st,r in((1,.10),(2,.16),(3,.22)):L.smooth_(W,H_,ptr(m),ptr(o),9,C.c_float(r),st,ptr(tmp))
out=o.reshape(n,3,3);total=D[:,:,None]*SUN[None]+out;sides(total);log('smoothed')
np.savez(WORK/('light-quick.npz' if QUICK else 'light.npz'),E=total[:nc].astype(np.float16),D=D[:nc].astype(np.float16),m=m,at=at,vi=vi,corner=corner,uv=uv,TL=TL,W=W,H=H_,RP=RP[:nc],RN=RN[:nc]);log('kept; rays about',round(n*((30 if QUICK else 120)+rays)/1e6),'M')
