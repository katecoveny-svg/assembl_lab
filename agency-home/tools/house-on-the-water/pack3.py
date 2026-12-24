# writes the house for the browser: quantised geometry per finish, and the light as an 8-bit picture with a wide range
import numpy as np,json,sys,cv2
sys.path.insert(0,'/home/claude/house')
SIZE=int(sys.argv[1]);D='/home/claude/assembl_lab/agency-home/showcase/moonrise/house/';import os;os.makedirs(D,exist_ok=True)
import house,everyday,terrace
from kit import parts
from scene import FIN,GLOW
FIN.update(everyday.FIN_EXTRA)
g=np.load(f'/home/claude/house/geo{SIZE}.npz');tl,tm,lv,co,no,tone,uv,slots,gap,tp=[g[k] for k in('tl','tm','lv','co','no','tone','uv','slots','gap','tp')]
# what the new furniture stands in place of (../lounge/lounge.py) is left out
sys.path.insert(0,'/home/claude/lounge');from lounge import gone
_c=co[lv[tl.reshape(-1,3)]].mean(1);_k=np.array([not gone(str(slots[m]),c) for m,c in zip(tm,_c)]);tl=tl.reshape(-1,3)[_k].ravel();tm=tm[_k];tp=tp[_k];print('left out',int((~_k).sum()),'of',len(_k))
three=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1)
import sys;sys.path.insert(0,'/home/claude/house');from fold import packer,fold,strata
meta={'scale':1/1000,'finishes':[]};buf,put=packer(meta)
def add(name,P,N,T,U,idx):
    key=np.concatenate([np.round(P*1000),np.round(N*100),np.round(T*200),np.round(U*16000)],1).astype(np.int32)
    _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.ravel()
    order=np.argsort(first);rank=np.empty_like(order);rank[order]=np.arange(len(order));first=first[order];idx=rank[inv][idx]
    P,N,T,U=P[first],N[first],T[first],U[first];n=len(P)
    e={'name':name,'count':int(n),'index':int(len(idx))}
    e['pos']=put(np.concatenate([np.round(P*1000),np.zeros((n,1))],1).astype(np.int16));e['nor']=put(np.concatenate([np.round(N*127),np.zeros((n,1))],1).astype(np.int8))
    e['tone']=put(np.concatenate([np.clip(np.round(T*128),0,255),np.full((n,1),255)],1).astype(np.uint8));e['uv']=put(np.clip(np.round(U*65535),0,65535).astype(np.uint16))
    e['wide']=bool(n>65535);e['idx']=put(idx.astype(np.uint32 if n>65535 else np.uint16));meta['finishes'].append(e)
names_=slots.tolist();TL=tl.reshape(-1,3);cv=np.nonzero(tm==names_.index('canvas'))[0];mid=None
for t_ in cv:
    q=co[lv[TL[t_]]][:,[0,2]];n_=np.cross(*(co[lv[TL[t_]]][1:]-co[lv[TL[t_]]][0]))
    if abs(n_[1])<1e-5 or n_[1]>0:continue
    m_=np.linalg.lstsq(np.stack([q[1]-q[0],q[2]-q[0]],1),np.array([5.85,3.30])-q[0],rcond=None)[0]
    if m_[0]>=-1e-3 and m_[1]>=-1e-3 and m_.sum()<=1.001:u_=uv[TL[t_]];mid=u_[0]+(u_[1]-u_[0])*m_[0]+(u_[2]-u_[0])*m_[1]
print('painting lit at',mid)
big=co[lv[TL[cv].ravel()]]
for k in('linen_blue','linen_rust','walnut_flat'):
    if k not in names_:continue
    for t in np.nonzero(tm==names_.index(k))[0]:
        c=co[lv[TL[t]]].mean(0)
        if 5.6<c[0]<8.4 and c[1]>4.2:co[lv[TL[t]],1]=4.244 if k=='linen_blue' else 4.240 if k=='linen_rust' else 4.236;uv[TL[t]]=mid;no[TL[t]]=(0,-1,0);gap[tp[t]]=0
from scipy.spatial import cKDTree
BR=np.load(f'/home/claude/house/lamp{SIZE}.npy',mmap_mode='r');bright=lambda u:np.asarray(BR[np.clip(((1-u[:,1])*SIZE).astype(int),0,SIZE-1),np.clip((u[:,0]*SIZE).astype(int),0,SIZE-1)]).astype(np.float32).sum(1)   # a recess takes the darkest of what is near it
flat=TL.ravel();lost=(gap[np.repeat(tp,3)]==1)&(np.abs(uv[flat]).max(1)<1e-6);good=(gap[np.repeat(tp,3)]==0)&(np.abs(uv[flat]).max(1)>1e-6);same=np.repeat(tm,3)
for f_ in np.unique(same[lost]):
    q_=lost&(same==f_);a_=flat[q_];b_=flat[good&(same==f_)]
    if len(b_)==0:b_=flat[good]
    # one light for the whole sliver: corners lit from different places would sweep across everything that lies between them
    n_=uv[b_[cKDTree(co[lv[b_]]).query(co[lv[a_]])[1]]].copy();g_=bright(n_);z_=np.lexsort((g_,np.repeat(tp,3)[q_]));pid=np.repeat(tp,3)[q_];_,first,back=np.unique(pid[z_],return_index=True,return_inverse=True);k_=np.empty(len(pid),int);k_[z_]=back.reshape(-1);uv[a_]=n_[z_][first][k_]
print('joints relit',int(lost.sum()))
kind={'oak_floor':'oak','oak_up':'oak','cedar_up':'cedar','cedar_soffit':'cedar','cedar_front':'cedar','cedar_side':'cedar','walnut_wall':'walnut','walnut_flat':'walnut'}
names=[kind.get(s,s) for s in slots]
POTS=dict(np.load(f'/home/claude/house/pots{SIZE}.npz')) if os.path.exists(f'/home/claude/house/pots{SIZE}.npz') else {}
for name in dict.fromkeys(names):
    if name+'_p' in POTS or name=='canvas':continue
    sel=np.isin(tm,[i for i,s in enumerate(names) if s==name])
    if name=='oak':q_=co[lv[TL]];sel&=~((q_[:,:,0]>5.49).all(1)&(q_[:,:,0]<8.51).all(1)&(q_[:,:,1]>.01).all(1)&(q_[:,:,1]<1.05).all(1)&(q_[:,:,2]>house.F+.69).all(1)&(q_[:,:,2]<house.F+.745).all(1))   # the table top has a light picture of its own (table.py)
    t=tl.reshape(-1,3)[sel].ravel()
    if not len(t):continue
    dark=np.repeat(gap[tp[sel]],3)[:,None]
    T=tone[lv[t]]*np.where(dark==1,.42,1.0);U=uv[t].copy();U[:,1]=1-U[:,1]
    add(name,three(co[lv[t]]),three(no[t]),T,U,np.arange(len(t)))
# The deck behind the house: under the roof nobody sees it, so it was never lit, but the plan looks straight down on it.
i_=names_.index('deck');t_=TL[tm==i_].ravel();q_=co[lv[t_]];up_=no[t_][:,2]>.9;side=up_&(q_[:,0]<-12.9)&(q_[:,1]>4.6)&(q_[:,1]<6.4);top_=float(np.median(q_[side,2]));uv_=np.median(uv[t_[side]],0);uv_=uv[t_[side]][np.argmin(np.abs(uv[t_[side]]-uv_).sum(1))];mt=tone[lv[t_[side]]].mean(0)
bx,by=(-12.36,11.46),(4.66,6.44);r_=np.random.default_rng(8);BP=[];BT=[]
for y_ in np.arange(by[0],by[1],.145):
    x_=bx[0]-r_.random()*2
    while x_<bx[1]:
        e_=x_+2.4+2.*r_.random();a_,b_=max(x_,bx[0]),min(e_,bx[1])
        if b_-a_>.02:c_=[(a_+.002,y_,top_-.002),(b_-.002,y_,top_-.002),(b_-.002,y_+.140,top_-.002),(a_+.002,y_+.140,top_-.002)];BP+=[c_[k] for k in(0,1,2,0,2,3)];BT+=[mt*(1+.32*(r_.random()-.5))]*6
        x_=e_
BP=np.array(BP);add('deck',three(BP),three(np.tile([0,0,1.],(len(BP),1))),np.array(BT),np.tile([uv_[0],1-uv_[1]],(len(BP),1)),np.arange(len(BP)));print('boards behind',len(BP)//6,'at',round(top_,3))
# Upholstery, blankets and cushions: light at every corner instead of a picture of it.
from scipy.spatial import cKDTree as KD
import scipy.sparse as sp
Q={**np.load(f'/home/claude/house/soft{SIZE}.npz'),**POTS};SM,LM=2.5,8.;meta['corner']={'sky':SM,'lamp':LM}
for k in [f[:-2] for f in Q if f.endswith('_p')]:
    P_,N_,T_,C_,S_,L_=[Q[k+'_'+x].astype(np.float32) if x!='t' else Q[k+'_t'] for x in 'pntcsl'];full_=S_.sum(1)+L_.sum(1);dark=full_<2e-3
    # a corner inside a neighbouring cushion never sees light: it takes what the nearest lit corners facing the same way have
    X=np.concatenate([P_,N_*.05],1);kd=KD(X[~dark]);d,j=kd.query(X[dark],k=6)
    for a in(S_,L_):a[dark]=np.median(a[~dark][j],1)
    E_=np.concatenate([T_[:,[0,1]],T_[:,[1,2]],T_[:,[2,0]]]);E_=np.concatenate([E_,E_[:,::-1]]);n_=len(P_);W_=sp.csr_matrix((np.ones(len(E_)),(E_[:,0],E_[:,1])),(n_,n_));dg=np.maximum(np.asarray(W_.sum(1)).ravel(),1)[:,None]
    for _ in range(1 if k+'_p' in POTS else 2):
        for a in(S_,L_):a[:]=a*.45+(W_@a)/dg*.55
    T_=T_[[not gone(k,c) for c in P_[T_].mean(1)]]
    if not len(T_):continue
    # the painted discs hang a hair in front of the canvas, evenly lit
    art=(P_[:,0]>5.6)&(P_[:,0]<8.4)&(P_[:,1]>4.2)&(P_[:,2]>1.5)&(P_[:,2]<3.8)
    if k in('linen_blue','linen_rust') and art.any():
        P_[art,1]=4.244 if k=='linen_blue' else 4.240;N_[art]=(0,-1,0)
        for a in(S_,L_):a[art]=np.median(a[art],0)
    if k=='cloth':q_=P_[T_];T_=T_[~((q_[:,:,0]>5.49).all(1)&(q_[:,:,0]<8.51).all(1)&(q_[:,:,1]>.3).all(1)&(q_[:,:,1]<.75).all(1)&(q_[:,:,2]>house.F+.742).all(1)&(q_[:,:,2]<house.F+.744).all(1))]   # and so has the runner lying on it
    u_,T2=np.unique(T_,return_inverse=True);T2=T2.reshape(-1);P_,N_,C_,S_,L_=[a[u_] for a in(P_,N_,C_,S_,L_)];S_=S_*np.array([1.035,1.01,.95]);n_=len(P_);enc=lambda a,M:np.round(np.sqrt(np.clip(a/M,0,1))*255)
    e={'name':k,'count':int(n_),'index':int(len(T2)),'corner':1};pad=lambda a,v:np.concatenate([a,np.full((n_,1),v)],1)
    e['pos']=put(pad(np.round(three(P_)*1000),0).astype(np.int16));e['nor']=put(pad(np.round(three(N_)*127),0).astype(np.int8));e['tone']=put(pad(np.clip(np.round(C_*128),0,255),255).astype(np.uint8));e['sky']=put(pad(enc(S_,SM),0).astype(np.uint8));e['lamp']=put(pad(enc(L_,LM),0).astype(np.uint8));e['wide']=bool(n_>65535);e['idx']=put(T2.astype(np.uint32 if n_>65535 else np.uint16));meta['finishes'].append(e);print(k,n_,len(T2)//3,'dark',int(dark.sum()))
# The painting's canvas is one plain surface, where a compressed picture of the light shows its blocks. Its light is held at a fine grid
# of points instead, read from the traced light before it was compressed.
def canvas(step=.075,soft=7):
    t_=TL[cv];q_=co[lv[t_]];n_=no[t_][:,0];front=n_[:,1]<-.9;a_,b_=t_[front][0],t_[front].reshape(-1);X=co[lv[b_]];U=np.stack([uv[b_][:,0]*SIZE-.5,(1-uv[b_][:,1])*SIZE-.5],1)
    A=np.linalg.lstsq(np.stack([X[:,0],X[:,2],np.ones(len(X))],1),U,rcond=None)[0]
    (x0,_,z0),(x1,_,z1)=X.min(0),X.max(0);y0=float(X[:,1].mean());lo=np.floor(U.min(0)).astype(int)-24;lo=np.maximum(lo,0);hi=np.minimum(np.ceil(U.max(0)).astype(int)+24,SIZE)
    m=np.zeros((hi[1]-lo[1],hi[0]-lo[0]),np.float32);e0,e1=np.ceil(U.min(0)+1.5).astype(int)-lo,np.floor(U.max(0)-1.5).astype(int)-lo;m[e0[1]:e1[1]+1,e0[0]:e1[0]+1]=1
    nx,nz=int(np.ceil((x1-x0)/step)),int(np.ceil((z1-z0)/step));gx,gz=np.meshgrid(np.linspace(x0,x1,nx+1),np.linspace(z0,z1,nz+1));P_=np.stack([gx.ravel(),np.full(gx.size,y0),gz.ravel()],1);at=(np.stack([P_[:,0],P_[:,2],np.ones(len(P_))],1)@A-lo).astype(np.float32);out=[]
    for n in('sky','lamp'):
        L=np.asarray(np.load(f'/home/claude/house/{n}{SIZE}.npy',mmap_mode='r')[lo[1]:hi[1],lo[0]:hi[0]]).astype(np.float32);L=cv2.GaussianBlur(L*m[...,None],(0,0),soft)/np.maximum(cv2.GaussianBlur(m,(0,0),soft),1e-5)[...,None];out.append(cv2.remap(L,at[:,0].reshape(-1,1),at[:,1].reshape(-1,1),cv2.INTER_LINEAR).reshape(-1,3))
    S_,L_=out;S_=S_*np.array([1.035,1.01,.95]);i=(np.arange(nz)[:,None]*(nx+1)+np.arange(nx)).ravel();T_=np.stack([i,i+1,i+nx+2,i,i+nx+2,i+nx+1],1).ravel();N_=np.tile([0,-1.,0],(len(P_),1))
    # its thin edges, lit as the canvas is beside them
    for ax,val,nn in((0,x0,(-1.,0,0)),(0,x1,(1.,0,0)),(2,z0,(0,0,-1.)),(2,z1,(0,0,1.))):
        k=np.nonzero(np.abs(P_[:len(gx.ravel()),ax]-val)<1e-6)[0];o=len(P_);E=P_[k].copy();F=E.copy();F[:,1]=y0+.012;P_=np.concatenate([P_,E,F]);N_=np.concatenate([N_,np.tile(nn,(2*len(k),1))]);S_=np.concatenate([S_,S_[k]*.8,S_[k]*.5]);L_=np.concatenate([L_,L_[k]*.8,L_[k]*.5]);c=len(k)
        for j in range(c-1):
            q=[o+j,o+j+1,o+c+j+1,o+c+j];w=np.cross(P_[q[1]]-P_[q[0]],P_[q[2]]-P_[q[0]]);q=q if w@np.array(nn)>0 else q[::-1];T_=np.concatenate([T_,[q[0],q[1],q[2],q[0],q[2],q[3]]])
    n_=len(P_);C_=np.tile(tone[lv[a_]].mean(0),(n_,1));pad=lambda a,v:np.concatenate([a,np.full((n_,1),v)],1);enc=lambda a,M:np.round(np.sqrt(np.clip(a/M,0,1))*255)
    e={'name':'canvas','count':int(n_),'index':int(len(T_)),'corner':1};e['pos']=put(pad(np.round(three(P_)*1000),0).astype(np.int16));e['nor']=put(pad(np.round(three(N_)*127),0).astype(np.int8));e['tone']=put(pad(np.clip(np.round(C_*128),0,255),255).astype(np.uint8))
    e['sky']=put(pad(enc(S_,SM),255).astype(np.uint8));e['lamp']=put(pad(enc(L_,LM),255).astype(np.uint8));e['wide']=False;e['idx']=put(T_.astype(np.uint16));meta['finishes'].append(e);print('canvas held at',n_,'points; lamp',L_.min().round(3),L_.max().round(3))
canvas()
P=[];Nn=[]
def quads(V,faces):
    for q in faces:
        a=V[list(q)];n=np.cross(a[1]-a[0],a[2]-a[0]);l=np.linalg.norm(n)
        if l<1e-9 or .5*l<.02:continue
        n/=l
        for i in range(1,len(q)-1):P.extend(a[[0,i,i+1]]-n*.004);Nn.extend([n]*3)
for k in('render','bronze','concrete'):
    p=parts[k];quads(np.concatenate(p.v),[q for a in p.f for q in a])
def wall(ax,at,u0,u1,z0,z1,s):
    c=[(u0,z0),(u1,z0),(u1,z1),(u0,z1)];V=np.array([[at,u,z] if ax==0 else [u,at,z] for u,z in c],float);quads(V,[(0,1,2,3) if s>0 else (3,2,1,0)])
wall(1,-1.66,-4.46,-2.74,1.1,8.36,1);wall(0,-4.46,-1.66,2.66,1.1,8.36,-1);wall(0,.40,-4.94,3.76,4.55,7.86,-1);wall(0,11.0,-4.94,3.76,4.55,7.86,1);wall(0,-2.74,-1.66,2.66,4.2,8.36,1)
P=np.array(P);Nn=np.array(Nn);add('core',three(P),three(Nn),np.ones_like(P),np.zeros((len(P),2)),np.arange(len(P)))
for name in list(GLOW)+['glass']:
    p=parts[name];V=np.concatenate(p.v);tri=[(q[0],q[i],q[i+1]) for a in p.f for q in a for i in range(1,len(q)-1)];t=np.array(tri).ravel();a=V[np.array(tri)];n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]);n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
    add(name,three(V[t]),three(np.repeat(n,3,0)),np.ones((len(t),3)),np.zeros((len(t),2)),np.arange(len(t)))
import gzip;open(D+'house.pack','wb').write(gzip.compress(bytes(buf),9))
for e in meta['finishes']:
    k=e['name']
    if k in GLOW:e['glow']=[*GLOW[k][0],GLOW[k][1]]
    elif k not in('glass','core'):c,r,m=FIN[k];e['color'],e['rough'],e['metal']=list(c),r,m
if os.environ.get('SHAPES'):
    meta['light']={'sky':4.,'lamp':16.};json.dump(meta,open(D+'house.json','w'),separators=(',',':'));print({f:round(os.path.getsize(D+f)/1024) for f in sorted(os.listdir(D))},'KB', sum(e['index'] for e in meta['finishes'])//3,'tris');sys.exit()
from pyoidn.denoise import denoise
# Fill between the pieces first, so nothing dark creeps in at an edge, then clean the light with Intel's Open Image Denoise.
def used():
    q=uv[tl.ravel()].copy();q[:,1]=1-q[:,1];K=3;m=np.zeros((SIZE*K,SIZE*K),np.uint8);tri=((q.reshape(-1,3,2)*SIZE*K-.5)*16).round().astype(np.int32)
    for t in tri:cv2.fillConvexPoly(m,t,255,cv2.LINE_8,4)
    m=cv2.erode(m,cv2.getStructuringElement(cv2.MORPH_CROSS,(3,3)));f=cv2.resize(m,(SIZE,SIZE),interpolation=cv2.INTER_AREA)
    # texels that straddle the edge of a piece caught some of the darkness between pieces, so they copy the one beside them
    from collections import Counter
    qi=np.round(q*SIZE*8).astype(np.int64);kk=qi[:,0]*1000003+qi[:,1];A=kk;B=kk.reshape(-1,3)[:,[1,2,0]].ravel();lo_=np.minimum(A,B);hi_=np.maximum(A,B);_,inv,cnt=np.unique(np.stack([lo_,hi_],1),axis=0,return_inverse=True,return_counts=True)
    lone=cnt[inv.ravel()]==1;P0=((q*SIZE*K-.5)*16).round().astype(np.int32);P1=P0.reshape(-1,3,2)[:,[1,2,0]].reshape(-1,2);e=np.zeros_like(m);cv2.polylines(e,np.stack([P0[lone],P1[lone]],1),False,255,7,cv2.LINE_8,4);e=cv2.resize(e,(SIZE,SIZE),interpolation=cv2.INTER_AREA)
    full=f>245;core=full&(e<40);near=cv2.dilate(core.astype(np.uint8),np.ones((7,7),np.uint8));keep=core|(full&(near==0));near=cv2.dilate(keep.astype(np.uint8),np.ones((5,5),np.uint8));return (keep|((f>60)&(near==0))).astype(np.uint8),(full|(f>150)).astype(np.uint8)
def fill(a,m):
    _,lab=cv2.distanceTransformWithLabels((m==0).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
    ys,xs=np.nonzero(m);look=np.zeros((lab.max()+1,2),np.int32);look[lab[ys,xs]]=np.stack([ys,xs],1);p=look[lab];return a[p[...,0],p[...,1]]
mask,whole=used()
# Where one cushion sits inside another no light arrives at all. Those spots are never seen, but their black creeps out along the seam, so they take the light beside them.
none=sum(np.load(f'/home/claude/house/{n}{SIZE}.npy').astype(np.float32).sum(2) for n in('sky','lamp'))<1e-6;buried=(cv2.boxFilter(none.astype(np.float32),-1,(3,3))>.86).astype(np.uint8);buried=cv2.dilate(buried,np.ones((5,5),np.uint8))
print('buried',float((buried&mask).mean()));whole=whole&(1-buried);mask=mask&(1-buried);print('used',(mask>0).mean());meta['light']={}
for name,M,big,small,qb,qs in(('sky',4.,2048,1024,90,84),('lamp',16.,4096,2048,90,84)):
    L=np.minimum(np.load(f'/home/claude/house/{name}{SIZE}.npy').astype(np.float32),40)*(np.array([1.035,1.01,.95],np.float32) if name=='sky' else 1)   # TINT
    L=L.astype(np.float32);w=whole.astype(np.float32);soft=None
    for sg in(1.6,4,12,40):
        d=cv2.GaussianBlur(w,(0,0),sg);v=cv2.GaussianBlur(L*w[...,None],(0,0),sg)/np.maximum(d,1e-6)[...,None]
        soft=v if soft is None else np.where((have>1e-2)[...,None],soft,v);have=d if soft is v else np.maximum(have,d)
    L=np.where(whole[...,None]>0,L,soft);L=np.maximum(denoise(np.ascontiguousarray(L.astype(np.float32)),filter_type='RTLightmap'),0);L=fill(L,mask);meta['light'][name]=M
    for t,s_,qv in((name,min(big,SIZE),qb),(name+'-s',min(small,SIZE),qs)):
        a=L if s_==SIZE else cv2.resize(L,(s_,s_),interpolation=cv2.INTER_AREA);v=np.clip(np.sqrt(np.clip(a/M,0,1)),0,1)**.75
        cv2.imwrite(D+t+'.webp',np.round(v*255).astype(np.uint8)[:,:,::-1],[cv2.IMWRITE_WEBP_QUALITY,qv])
json.dump(meta,open(D+'house.json','w'),separators=(',',':'))
print({f:round(os.path.getsize(D+f)/1024) for f in sorted(os.listdir(D))},'KB', sum(e['index'] for e in meta['finishes'])//3,'tris')
