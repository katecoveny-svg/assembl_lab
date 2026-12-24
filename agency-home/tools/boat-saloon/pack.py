# writes the saloon for the browser: python3 pack.py SIZE   ->  showcase/moonrise/saloon/saloon.json, .pack, .webp and a half-size picture for phones
import sys,os,json,gzip,math,numpy as np,cv2
sys.path[:0]=['/home/claude/boat','/home/claude/house']
SIZE=int(sys.argv[1]);D='/home/claude/assembl_lab/agency-home/showcase/moonrise/saloon/';os.makedirs(D,exist_ok=True)
from fold import packer
from scipy.spatial import cKDTree as KD
import scipy.sparse as sp
from pyoidn.denoise import denoise
Q=dict(np.load(f'saloon{SIZE}.npz',allow_pickle=False))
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
exec(open('finishes.py').read())   # FIN, GLOW, KIND
three=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1);S=1/4000;O=np.array([-.4,2.2,0.]);TINT=np.array([1.035,1.01,.95])
meta={'scale':S,'origin':O.tolist(),'parts':[]};buf,put=packer(meta);SM,LM=4.,10.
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
    c=np.array([FIN[str(k)][0] if str(k) in FIN else (0,0,0) for k in names]);r=np.array([[FIN[str(k)][1],1. if k=='s_rug' else FIN[str(k)][2],1. if k in('s_sofa','s_stone') else 0.] if str(k) in FIN else [.5,0,0] for k in names])
    return c[m]*C,r[m]
# --- charted -----------------------------------------------------------------------------------------------------------
PP=[];
# (the board under the floor was first made too long, and lay over the stairs)
q_=np.array([str(x)=='s_black' for x in Q['flat_names']])[np.repeat(Q['flat_m'],3)]&(Q['flat_P'][:,2]<1.185)&(Q['flat_P'][:,2]>1.13);Q['flat_P'][q_,0]=np.minimum(Q['flat_P'][q_,0],2.215)
# the board above the battens is a hand's breadth from the strips of light: kept a shadow
q_=np.array([str(x)=='s_black' for x in Q['flat_names']])[np.repeat(Q['flat_m'],3)]&(Q['flat_P'][:,2]>3.40);Q['flat_C'][q_]=Q['flat_C'][q_]*.30
for tag in('flat','soft'):
    m=np.repeat(Q[tag+'_m'],3);names=Q[tag+'_names'];P,N,C,U=[Q[f'{tag}_{x}'].astype(np.float64) for x in 'PNCU'];col,fin=look(names,m,C);k=kinds(names,m)
    if tag=='flat':a=np.repeat(Q['flat_aside'],3);col=col*np.where(a,.38,1.)[:,None]
    # what stands between the sill and the roof goes in lists of its own (sides), so a page can leave it out when she has no roof
    c_=P.reshape(-1,3,3).mean(1);o_=np.array([str(names[i])=='s_panel' for i in Q[tag+'_m']])&((np.abs(c_[:,1])>1.6)&(c_[:,2]>1.80)&(c_[:,2]<3.30)&(c_[:,0]<-2.4)|(c_[:,0]<-4.35)&(c_[:,1]>1.38))
    PP.append((P,N,col,fin,k,U,np.repeat(o_,3)))
P,N,C,F,K,U,V_=[np.concatenate([a[i] for a in PP]) for i in range(7)]
# each board and each piece its own number, for its own grain: from where its middle lies
def number(P,C):
    t=np.repeat(np.arange(len(P)//3),3);h=np.round(C*400).astype(np.int64);return ((h[:,0]*73856093^h[:,1]*19349663^h[:,2]*83492791)%251)/250.
F=np.concatenate([F,number(P,C)[:,None]],1);U=np.stack([U[:,0],U[:,1]],1)
for kd in('wood','cloth','plain'):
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
col,fin=look(names,m,C);F=np.concatenate([fin,number(P,col)[:,None]],1);K=kinds(names,m);V_=np.repeat(np.array([str(n).split('-')[0] in('posts','doorframe','sheer') for n in Q['corner_names_']])[Q['corner_piece']],3)
for kd in('wood','cloth','plain','leaf'):
    for o in(False,True):
        q=(K==kd)&(V_==o)
        if q.any():add(kd,P[q],N[q],col[q],F[q],sky=sky[v][q],lamp=lamp[v][q],over=o)
# --- what glows, and what is glass ---------------------------------------------------------------------------------------
G=[(Q['shine_P'],Q['shine_N'],[str(Q['shine_names'][i]) for i in np.repeat(Q['shine_m'],3)])]+[(Q[f'g{i}_P'],Q[f'g{i}_N'],[str(Q[f'g{i}_name'])]*len(Q[f'g{i}_P'])) for i in range(int(Q['glows']))]
P=np.concatenate([g[0] for g in G]).astype(float);N=np.concatenate([g[1] for g in G]).astype(float);k=np.array(sum([g[2] for g in G],[]));gl=np.array([x in GLOW for x in k])
# the strips over the lip of the ceiling are never seen, only what they light
low_=np.repeat(P.reshape(-1,3,3)[:,:,2].min(1)>3.30,3)&(k=='s_led');P,N,k,gl=P[~low_],N[~low_],k[~low_],gl[~low_]
c=np.array([np.array(GLOW[x][0])*SHINE.get(x,GLOW[x][1]) if x in GLOW else (0,0,0) for x in k]);lampy=np.array([1. if x in('s_led','s_down','s_lamp') else 0. for x in k])
def glow(P,N,c,l):
    X=[np.round((three(P)-O)/S),np.round(three(N)*127),np.round(np.clip(c/32,0,1)**(1/3)*255)];Kk=np.concatenate(X+[l[:,None]],1).astype(np.int64);_,first,inv=np.unique(Kk,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();e={'kind':'glow','count':int(len(first)),'index':int(len(inv))}
    e['pos']=put(pad(X[0][first],0).astype(np.int16));e['nor']=put(pad(X[1][first],0).astype(np.int8));e['col']=put(np.concatenate([X[2][first],l[first][:,None]*255],1).astype(np.uint8));e['wide']=False;e['idx']=put(inv.astype(np.uint16));meta['parts'].append(e);print('glow',len(first),len(inv)//3)
glow(P[gl],N[gl],c[gl],lampy[gl])
# --- the light -----------------------------------------------------------------------------------------------------------
def used(uv=None):
    k=3;m=np.zeros((SIZE*k,SIZE*k),np.uint8)
    for t in (((UVS if uv is None else uv).reshape(-1,3,2)*SIZE*k-.5)*16).round().astype(np.int32):cv2.fillConvexPoly(m,t,255,cv2.LINE_8,4)
    return cv2.resize(m,(SIZE,SIZE),interpolation=cv2.INTER_AREA)>200
def fill(a,m):
    _,lab=cv2.distanceTransformWithLabels((~m).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);ys,xs=np.nonzero(m);t=np.zeros((lab.max()+1,2),np.int32);t[lab[ys,xs]]=np.stack([ys,xs],1);p=t[lab];return a[p[...,0],p[...,1]]
L={n:np.minimum(np.load(f'{n}{SIZE}.npy').astype(np.float32),60) for n in('sky','lamp')};ok=used();hard=used(PP[0][5]);lit=(L['sky'].sum(2)+L['lamp'].sum(2))>1e-5
none=cv2.dilate((cv2.boxFilter((~lit&ok).astype(np.float32),-1,(3,3))>.8).astype(np.uint8),np.ones((3,3),np.uint8))>0;keep=ok&lit&~none;print('used',ok.mean().round(3),'never lit',float((ok&~keep).mean()))
def stray(a,K=13,most=90):
    # A few small spots come out far too bright, where the rays kept finding the same lamp. Anything that small and that much brighter
    # than what is round it takes the middle value of its neighbours.
    y=a.sum(2);M=np.percentile(y,99.9);e=np.clip(np.sqrt(np.clip(y/M,0,1))*255,0,255).astype(np.uint8);med=cv2.medianBlur(e,K);hot=((e.astype(int)-med)>np.maximum(9,med*.13)).astype(np.uint8);hot=cv2.dilate(hot,np.ones((3,3),np.uint8));k,lab,st,_=cv2.connectedComponentsWithStats(hot,connectivity=8);small=st[:,4]<most;small[0]=False;m=small[lab]
    c=np.stack([cv2.medianBlur(np.clip(np.sqrt(np.clip(a[...,i]/(M*.7),0,1))*255,0,255).astype(np.uint8),K) for i in range(3)],-1).astype(np.float32)/255;out=a.copy();out[m]=(c**2*M*.7)[m];print('stray texels',int(m.sum()));return out
A={}
for n in L:
    a=stray(stray(fill(L[n],keep)),23,260)
    # the rug is broad and evenly lit, so what little is left there shows: it takes the middle value over a hand's breadth
    m_=np.repeat(Q['flat_m'],3);r_=Q['flat_U'][Q['flat_names'][m_]=='s_rug']*SIZE;(x0,y0),(x1,y1)=np.floor(r_.min(0)).astype(int),np.ceil(r_.max(0)).astype(int);b=a[y0:y1,x0:x1];M_=float(b.max());b8=np.clip(np.sqrt(b/M_)*255,0,255).astype(np.uint8);k_=int(SIZE/2048*27)|1
    b8=np.stack([cv2.medianBlur(b8[...,i],k_) for i in range(3)],-1).astype(np.float32);b8=cv2.GaussianBlur(b8,(0,0),2.2);a[y0:y1,x0:x1]=(b8/255)**2*M_
    # a place light never reached stays dim, not black, and not as bright as what is beside it
    dim=cv2.GaussianBlur((ok&hard&~keep).astype(np.float32),(0,0),2.0)[...,None];a=a*(1-.55*np.clip(dim*1.4,0,1));A[n]=np.maximum(denoise(np.ascontiguousarray(a.astype(np.float32)),filter_type='RTLightmap'),0)
A['sky']=A['sky']*TINT.astype(np.float32);R_={n:float(np.percentile(A[n][ok],99.97)*1.05) for n in A};print('light',R_,{n:np.round(np.percentile(A[n][ok],[1,50,99]),3).tolist() for n in A});meta['light']=[R_['sky'],R_['lamp']];meta['corner']=[SM,LM]
for name,s_,qv in(('saloon',min(SIZE,2048),88),('saloon-s',min(SIZE,2048)//2,84)):
    a=np.concatenate([A['sky']/R_['sky'],A['lamp']/R_['lamp']]);a=a if s_==SIZE else cv2.resize(a,(s_,2*s_),interpolation=cv2.INTER_AREA);cv2.imwrite(D+name+'.webp',np.round(np.clip(np.sqrt(np.clip(a,0,1)),0,1)**.75*255).astype(np.uint8)[:,:,::-1],[cv2.IMWRITE_WEBP_QUALITY,qv])
open(D+'saloon.pack','wb').write(gzip.compress(bytes(buf),9));json.dump(meta,open(D+'saloon.json','w'),separators=(',',':'))
print({f:round(os.path.getsize(D+f)/1024) for f in sorted(os.listdir(D))},'KB',sum(e['index'] for e in meta['parts'])//3,'triangles')
