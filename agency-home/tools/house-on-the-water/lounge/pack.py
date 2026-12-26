# writes the living room's new things for the browser: python3 pack.py SIZE OUT   ->  showcase/moonrise/house/lounge.json, .pack, .webp and a half-size picture for phones
import sys,os,json,gzip,math,numpy as np,cv2
sys.path[:0]=['/home/claude/lounge','/home/claude/boat','/home/claude/house']
SIZE=int(sys.argv[1]);OUT=int(sys.argv[2]) if len(sys.argv)>2 else SIZE;D='/home/claude/assembl_lab/agency-home/showcase/moonrise/house/';os.makedirs(D,exist_ok=True)
from fold import packer
from scipy.spatial import cKDTree as KD
import scipy.sparse as sp
from pyoidn.denoise import denoise
Q=dict(np.load(f'lounge{SIZE}.npz',allow_pickle=False))
# pieces lit again on their own (light.py patch) take the place of the ones in the full bake
if os.path.exists('patch.npz'):
    X=dict(np.load('patch.npz',allow_pickle=False));keep=~np.isin(Q['corner_names_'],X['corner_names_'])[Q['corner_piece']];k3=np.repeat(keep,3)
    X['corner_m']=X['corner_m']+len(Q['corner_names']);X['corner_v']=X['corner_v']+len(Q['corner_sky']);X['corner_piece']=X['corner_piece']+len(Q['corner_names_'])
    for k in('P','N','C','v'):Q['corner_'+k]=np.concatenate([Q['corner_'+k][k3],X['corner_'+k]])
    for k in('m','piece'):Q['corner_'+k]=np.concatenate([Q['corner_'+k][keep],X['corner_'+k]])
    for k in('sky','lamp','names','names_','mats_'):Q['corner_'+k]=np.concatenate([Q['corner_'+k],X['corner_'+k]])
    g=int(Q['glows'])
    for i in range(int(X['glows'])):
        for k in('name','P','N'):Q[f'g{g+i}_{k}']=X[f'g{i}_{k}']
    Q['glows']=g+int(X['glows']);print('patched',sorted(set(X['corner_names_'].tolist())))
from lounge import FIN,BOOKS,F as FLOOR
GLOW={};KIND={'s_sofa':'boucle','s_cloth':'wool','s_rug':'loop','s_seat':'linen','s_leather':'hide','s_stone':'stone','s_wood':'wood','s_book':'book'}
three=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1);S=1/4000;O=np.array([3.0,2.0,-1.2]);TINT=np.array([1.035,1.01,.95])
meta={'scale':S,'origin':O.tolist(),'fabric':list(FIN['s_sofa'][0]),'parts':[]};buf,put=packer(meta);SM,LM=4.,10.
pad=lambda a,v:np.concatenate([a,np.full((len(a),1),v)],1);enc=lambda a,M:np.round(np.sqrt(np.clip(a/M,0,1))*255)
def add(kind,P,N,C,F,uv=None,sky=None,lamp=None,over=False):
    # C: colour already multiplied through, F: roughness, metal, how much of it is the fabric you can change, a random number for the piece
    X=[np.round((three(P)-O)/S),np.round(three(N)*127),np.round(np.clip(C,0,1.9)**.5*184),np.round(np.clip(F,0,1)*255)]
    if uv is not None:X.append(np.round(uv*65535))
    if sky is not None:X+=[enc(sky,SM),enc(lamp,LM)]
    K=np.concatenate(X,1).astype(np.int64);_,first,inv=np.unique(K,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();order=np.argsort(first);rank=np.empty_like(order);rank[order]=np.arange(len(order));first=first[order];idx=rank[inv];n=len(first)
    t=idx.reshape(-1,3);t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
    assert np.abs(X[0]).max()<32767,(kind,np.abs(X[0]).max());e={'kind':kind,'count':int(n),'index':int(t.size),**({'sides':1} if over else {})};g=lambda i:X[i][first]
    e['pos']=put(pad(g(0),0).astype(np.int16));e['nor']=put(pad(g(1),0).astype(np.int8));e['col']=put(pad(g(2),255).astype(np.uint8));e['fin']=put(g(3).astype(np.uint8))
    if uv is not None:e['uv']=put(g(4).astype(np.uint16))
    if sky is not None:e['sky']=put(pad(g(4),0).astype(np.uint8));e['lamp']=put(pad(g(5),0).astype(np.uint8))
    e['wide']=bool(n>65535);e['idx']=put(t.ravel().astype(np.uint32 if n>65535 else np.uint16));meta['parts'].append(e);print(kind,'corner' if sky is not None else 'chart' if uv is not None else 'glow',n,'points',t.size//3,'triangles')
kinds=lambda names,m:np.array([KIND.get(str(names[i]),'plain') for i in m])
def look(names,m,C,seed=None):
    # the sofa's own colour is left out: the page chooses it
    c=np.array([(1.,1.,1.) if str(k)=='s_sofa' else FIN[str(k)][0] if str(k) in FIN else (0,0,0) for k in names]);r=np.array([[FIN[str(k)][1],0.,0.] if str(k) in FIN else [.5,0,0] for k in names])
    # timber carries how far along and how far round it a point lies in place of a colour
    c,r,w=c[m],r[m],np.array([str(k)=='s_wood' for k in names])[m];r[w,1:3]=np.clip(C[w,1:3],0,1);C=np.where(w[:,None],C[:,:1],C);return c*C,r
# --- charted -----------------------------------------------------------------------------------------------------------
PP=[];
for tag in('flat','soft'):
    m=np.repeat(Q[tag+'_m'],3);names=Q[tag+'_names'];P,N,C,U=[Q[f'{tag}_{x}'].astype(np.float64) for x in 'PNCU'];col,fin=look(names,m,C);k=kinds(names,m)
    if tag=='flat':a=np.repeat(Q['flat_aside'],3);col=col*np.where(a,.38,1.)[:,None]
    o_=np.zeros(len(Q[tag+'_m']),bool)
    PP.append((P,N,col,fin,k,U,np.repeat(o_,3)))
P,N,C,F,K,U,V_=[np.concatenate([a[i] for a in PP]) for i in range(7)]
# each board and each piece its own number, for its own grain: from where its middle lies
def number(P,C):
    t=np.repeat(np.arange(len(P)//3),3);h=np.round(C*400).astype(np.int64);return ((h[:,0]*73856093^h[:,1]*19349663^h[:,2]*83492791)%251)/250.
F=np.concatenate([F,number(P,C)[:,None]],1);U=np.stack([U[:,0],U[:,1]],1)
for kd in('hide','boucle','loop','linen','wool'):
    for o in(False,True):
        m=(K==kd)&(V_==o)
        if m.any():add(kd,P[m],N[m],C[m],F[m],uv=U[m],over=o)
UVS=U
# --- at the corners ------------------------------------------------------------------------------------------------------
P,N,C,v,m=Q['corner_P'].astype(float),Q['corner_N'].astype(float),Q['corner_C'].astype(float),Q['corner_v'],np.repeat(Q['corner_m'],3);names=Q['corner_names'];sky,lamp=Q['corner_sky'].astype(float)*TINT,Q['corner_lamp'].astype(float)
n=len(sky);T=v.reshape(-1,3);XP=np.zeros((n,3));XP[v]=P;XN=np.zeros((n,3));np.add.at(XN,v,N);XN/=np.maximum(np.linalg.norm(XN,axis=1,keepdims=True),1e-9);dark=(sky.sum(1)+lamp.sum(1))<2.5e-3
X=np.concatenate([XP,XN*.03],1);d,j=KD(X[~dark]).query(X[dark],k=4)
for a in(sky,lamp):a[dark]=a[~dark][j].mean(1)*.35
E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);E=np.concatenate([E,E[:,::-1]]);W=sp.csr_matrix((np.ones(len(E)),(E[:,0],E[:,1])),(n,n));dg=np.maximum(np.asarray(W.sum(1)).ravel(),1)[:,None]
for a in(sky,lamp):a[:]=a*.6+(W@a)/dg*.4
pn=np.array([str(x).endswith('-piping') for x in Q['corner_names_']])[Q['corner_piece']];pv=np.unique(T[pn]);kd_=KD(XP[pv]);near_=kd_.query_ball_point(XP[pv],.0115)
for a in(sky,lamp):b_=a[pv];top=np.array([b_[j][np.argsort(-b_[j].sum(1))[:max(1,len(j)//3)]].mean(0) for j in near_]);a[pv]=b_*.30+top*.70
# and it is one round cord: points that were kept apart along its corners become one again
_,ring=np.unique(np.round(XP[pv]*2e4),axis=0,return_inverse=True);ring=ring.ravel();cnt=np.bincount(ring)[:,None]
def one_(a):o=np.zeros((len(cnt),3));np.add.at(o,ring,a);return o/cnt
for a in(sky,lamp):a[pv]=one_(a[pv])[ring]
cn_=one_(XN[pv]);cn_/=np.maximum(np.linalg.norm(cn_,axis=1,keepdims=True),1e-9);XN[pv]=cn_[ring];k_=np.repeat(pn,3);N[k_]=XN[v[k_]]
print('piping',len(pv),'as',len(cnt))
col,fin=look(names,m,C);F=np.concatenate([fin,number(P,col)[:,None]],1);K=kinds(names,m);V_=np.zeros(len(P),bool)
for kd in('wood','stone','boucle','linen','hide','loop','wool'):
    for o in(False,True):
        q=(K==kd)&(V_==o)
        if q.any():add(kd,P[q],N[q],col[q],F[q],sky=sky[v][q],lamp=lamp[v][q],over=o)
# --- books: where on its book each point lies, so the binding, the title and the pages can be drawn -----------------------------
q=K=='book';bp,bn=P[q],N[q];BU=np.full((len(bp),4),-1.);BF=np.zeros((len(bp),4))
for i,(x0,x1,y0,y1,z0,z1,t,at) in enumerate(BOOKS):
    near=(np.abs(bp[:,2]-(z0+z1)/2)<.24)&(np.abs(bp[:,0]-(x0+x1)/2)<.10)&(BU[:,0]<-.5);j=np.nonzero(near)[0]
    if not len(j):continue
    c_,s_=math.cos(t),math.sin(t);lift=max(0,0);X=bp[j,0]-x0-at;Z=bp[j,2]-z0
    if t:h_=np.array([[0,0],[x1-x0,0],[0,z1-z0],[x1-x0,z1-z0]]);low=(h_[:,0]*s_+h_[:,1]*c_).min();Z=Z+low
    u=X*c_+Z*s_;v=-X*s_+Z*c_;w,h=x1-x0,z1-z0;e=4e-4;ok_=(u>-e)&(u<w+e)&(v>-e)&(v<h+e);j=j[ok_];u,v=u[ok_],v[ok_]
    d=(bp[j,1]-y0)/(y1-y0);BU[j]=np.stack([np.clip(u/w,0,1),np.clip(v/h,0,1),np.clip(d,0,1),np.zeros(len(j))],1);BF[j]=[w*20,h*2.5,0,((i*97+31)%251)/250.]
print('books found',float((BU[:,0]>-.5).mean()));BU=np.maximum(BU,0)
def books(P,N,C,Fn,U4,sky,lamp):
    X=[np.round((three(P)-O)/S),np.round(three(N)*127),np.round(np.clip(C,0,1.9)**.5*184),np.round(np.clip(Fn,0,1)*255),np.round(U4*255),enc(sky,SM),enc(lamp,LM)];Kk=np.concatenate(X,1).astype(np.int64);_,first,inv=np.unique(Kk,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();order=np.argsort(first);rank=np.empty_like(order);rank[order]=np.arange(len(order));first=first[order];idx=rank[inv];n=len(first);t=idx.reshape(-1,3);t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
    e={'kind':'book','count':int(n),'index':int(t.size)};g=lambda i:X[i][first];e['pos']=put(pad(g(0),0).astype(np.int16));e['nor']=put(pad(g(1),0).astype(np.int8));e['col']=put(pad(g(2),255).astype(np.uint8));e['fin']=put(g(3).astype(np.uint8));e['leaf']=put(g(4).astype(np.uint8));e['sky']=put(pad(g(5),0).astype(np.uint8));e['lamp']=put(pad(g(6),0).astype(np.uint8));e['wide']=bool(n>65535);e['idx']=put(t.ravel().astype(np.uint32 if n>65535 else np.uint16));meta['parts'].append(e);print('book',n,'points',t.size//3,'triangles')
books(bp,bn,col[q],BF,BU,sky[v[q]] if False else sky[Q['corner_v'][q]],lamp[Q['corner_v'][q]])
# --- the light -----------------------------------------------------------------------------------------------------------
def used(uv=None):
    k=3;m=np.zeros((SIZE*k,SIZE*k),np.uint8)
    for t in (((UVS if uv is None else uv).reshape(-1,3,2)*SIZE*k-.5)*16).round().astype(np.int32):cv2.fillConvexPoly(m,t,255,cv2.LINE_8,4)
    return cv2.resize(m,(SIZE,SIZE),interpolation=cv2.INTER_AREA)>200
def fill(a,m):
    _,lab=cv2.distanceTransformWithLabels((~m).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);ys,xs=np.nonzero(m);t=np.zeros((lab.max()+1,2),np.int32);t[lab[ys,xs]]=np.stack([ys,xs],1);p=t[lab];return a[p[...,0],p[...,1]]
L={n:np.minimum(np.load(f'{n}{SIZE}.npy').astype(np.float32),60) for n in('sky','lamp')};ok=used();hard=used(Q['flat_U'][np.repeat(Q['flat_names'][Q['flat_m']]=='s_rug',3)]);lit=(L['sky'].sum(2)+L['lamp'].sum(2))>1e-5
none=cv2.dilate((cv2.boxFilter((~lit&ok).astype(np.float32),-1,(3,3))>.8).astype(np.uint8),np.ones((3,3),np.uint8))>0;keep=ok&lit&~none;print('used',ok.mean().round(3),'never lit',float((ok&~keep).mean()))
def stray(a,K=13,most=90):
    # A few small spots come out far too bright, where the rays kept finding the same lamp. Anything that small and that much brighter
    # than what is round it takes the middle value of its neighbours.
    y=a.sum(2);M=np.percentile(y,99.9);e=np.clip(np.sqrt(np.clip(y/M,0,1))*255,0,255).astype(np.uint8);med=cv2.medianBlur(e,K);hot=((e.astype(int)-med)>np.maximum(9,med*.13)).astype(np.uint8);hot=cv2.dilate(hot,np.ones((3,3),np.uint8));k,lab,st,_=cv2.connectedComponentsWithStats(hot,connectivity=8);small=st[:,4]<most;small[0]=False;m=small[lab]
    c=np.stack([cv2.medianBlur(np.clip(np.sqrt(np.clip(a[...,i]/(M*.7),0,1))*255,0,255).astype(np.uint8),K) for i in range(3)],-1).astype(np.float32)/255;out=a.copy();out[m]=(c**2*M*.7)[m];print('stray texels',int(m.sum()));return out
# The light is cleaned by what it falls on: which way the cloth faces at every point, and how deep in a fold it lies, both without noise.
shape=fill(np.load(f'shape{SIZE}.npy').astype(np.float32),ok&(np.load(f'shape{SIZE}.npy').sum(2)>0));shape=np.ascontiguousarray((shape*2-1).astype(np.float32));nook=np.ascontiguousarray(np.clip(fill(np.load(f'nook{SIZE}.npy').astype(np.float32),keep),0,1).astype(np.float32))
A={}
for n in L:
    a=stray(fill(L[n],keep),7,14);m_=np.repeat(Q['flat_m'],3)
    a=np.maximum(denoise(np.ascontiguousarray(a.astype(np.float32)),albedo=nook,normal=shape,hdr=True,clean_aux=True),0)
    # the rug is broad and evenly lit, so what little is left there shows: it is evened out over a hand's breadth
    r_=Q['flat_U'][Q['flat_names'][m_]=='s_rug']*SIZE;(x0,y0),(x1,y1)=np.floor(r_.min(0)).astype(int),np.ceil(r_.max(0)).astype(int);b=a[y0:y1,x0:x1];M_=float(b.max());b8=np.clip(np.sqrt(b/M_)*255,0,255).astype(np.uint8)
    b8=np.stack([cv2.medianBlur(b8[...,i],11) for i in range(3)],-1).astype(np.float32);b8=cv2.GaussianBlur(b8,(0,0),1.6);b=(b8/255)**2*M_
    # and its colour, which changes far more slowly than how bright it is, over a stride
    y_=b.sum(2,keepdims=True);w_=cv2.GaussianBlur(y_,(0,0),26)[...,None];c_=cv2.GaussianBlur(b,(0,0),26)/np.maximum(w_,1e-6);a[y0:y1,x0:x1]=c_*cv2.GaussianBlur(y_,(0,0),1.4)[...,None]
    # The pads on the dining chairs are two fingers thick and seen from across the room, so the small puckers along their seams are evened out.
    for side,sg in((True,6.),(False,2.4)):
        q_=(Q['soft_names'][Q['soft_m']]=='s_seat')&((np.abs(Q['soft_N'].reshape(-1,3,3)[:,:,2]).mean(1)<.6)==side);f_=np.zeros((SIZE,SIZE),np.uint8)
        for t in ((Q['soft_U'].reshape(-1,3,2)[q_]*SIZE-.5)*16).round().astype(np.int32):cv2.fillConvexPoly(f_,t,1,cv2.LINE_8,4)
        k_,lab,st,_=cv2.connectedComponentsWithStats(cv2.dilate(f_,np.ones((3,3),np.uint8)),connectivity=4)
        for c_ in range(1,k_):
            x0,y0,w_,h_,n_=st[c_];z=slice(y0,y0+h_),slice(x0,x0+w_);g_=(lab[z]==c_).astype(np.float32);d_=cv2.GaussianBlur(g_,(0,0),sg);a[z]=np.where(g_[...,None]>0,cv2.GaussianBlur(a[z]*g_[...,None],(0,0),sg)/np.maximum(d_,1e-5)[...,None],a[z])
    # a place light never reached stays dim, not black, and not as bright as what is beside it
    dim=cv2.GaussianBlur((ok&hard&~keep).astype(np.float32),(0,0),2.0)[...,None];A[n]=a*(1-.55*np.clip(dim*1.4,0,1))
A['sky']=A['sky']*TINT.astype(np.float32);R_={n:float(min(np.percentile(A[n][ok],99.97)*1.05,np.percentile(A[n][ok],99.5)*2.2)) for n in A};print('light',R_,{n:np.round(np.percentile(A[n][ok],[1,50,99]),3).tolist() for n in A});meta['light']=[R_['sky'],R_['lamp']];meta['corner']=[SM,LM]
for name,s_,qv in(('lounge',OUT,88),('lounge-s',OUT//2,90)):
    a=np.concatenate([A['sky']/R_['sky'],A['lamp']/R_['lamp']]);a=a if s_==SIZE else cv2.resize(a,(s_,2*s_),interpolation=cv2.INTER_AREA);cv2.imwrite(D+name+'.webp',np.round(np.clip(np.sqrt(np.clip(a,0,1)),0,1)**.75*255).astype(np.uint8)[:,:,::-1],[cv2.IMWRITE_WEBP_QUALITY,qv])
open(D+'lounge.pack','wb').write(gzip.compress(bytes(buf),9));json.dump(meta,open(D+'lounge.json','w'),separators=(',',':'))
print({f:round(os.path.getsize(D+f)/1024) for f in sorted(os.listdir(D)) if f.startswith('lounge')},'KB',sum(e['index'] for e in meta['parts'])//3,'triangles')
