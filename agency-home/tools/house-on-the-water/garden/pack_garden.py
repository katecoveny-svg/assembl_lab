# writes the garden for the browser: plant shapes, where each one stands with the light that reaches it, walls, ground and trunks
import numpy as np,json,gzip,sys,math,cv2,os
sys.path.insert(0,'/home/claude/ph');import reeds as RD,nz,pickle
SIZE=sys.argv[1];D='/home/claude/assembl_lab/agency-home/showcase/moonrise/garden/';os.makedirs(D,exist_ok=True)
T3=np.array([[1,0,0],[0,0,1],[0,-1,0]],float);three=lambda a:np.asarray(a,float)@T3.T
sys.path.insert(0,'/home/claude/house');from fold import packer,strata
meta={'shapes':[],'solids':[]};buf,put=packer(meta)
F=np.load('/home/claude/ph/flora.npz');LL=np.load('/home/claude/ph/leaflight.npz');keys=LL['keys'].tolist();ks=LL['ks'];SP=np.load('/home/claude/ph/sprigs.npz');rng=np.random.default_rng(3)
def dome():
    P=[[0,0,.030]]+[[.052*math.cos(i*math.pi/4),.052*math.sin(i*math.pi/4),.004] for i in range(8)];T=[[0,1+i,1+(i+1)%8] for i in range(8)];U=[[.25,.5]]+[[.25+.2401*math.cos(i*math.pi/4),.5+.4802*math.sin(i*math.pi/4)] for i in range(8)]
    for a_ in(0,math.pi/2):
        k=len(P);c,s=math.cos(a_)*.056,math.sin(a_)*.056;P+=[[-c,-s,-.038],[c,s,-.038],[c,s,.074],[-c,-s,.074]];U+=[[.505,.002],[.998,.002],[.998,.998],[.505,.998]];T+=[[k,k+1,k+2],[k,k+2,k+3]]
    P=np.array(P);N=P/np.maximum(np.linalg.norm(P,axis=1,keepdims=True),1e-6);N[:]=N*.5+[0,0,.8];return P,N,np.array(U),np.array(T)
def shape(name,P,N,U,T):
    P,N=three(P),three(N);N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9);k=np.abs(P).max()*1.001
    e={'name':name,'n':len(P),'t':len(T)*3,'k':k};e['pos']=put(np.concatenate([np.round(P/k*32767),np.zeros((len(P),1))],1).astype(np.int16));e['nor']=put(np.concatenate([np.round(N*127),np.zeros((len(P),1))],1).astype(np.int8));e['uv']=put(np.asarray(U,np.float32));e['idx']=put(np.asarray(T).astype(np.uint16).ravel());return e
MINX=np.array([1e9]*3);MAXX=-MINX
allp=np.concatenate([three(F[k][:,:3,3]) for k in keys]);lo,hi=allp.min(0),allp.max(0);meta['lo'],meta['size']=lo.round(4).tolist(),(hi-lo).round(4).tolist()
def quat(R):
    t=np.trace(R,axis1=1,axis2=2);q=np.zeros((len(R),4))
    q[:,3]=np.sqrt(np.maximum(0,1+t))/2;q[:,0]=np.copysign(np.sqrt(np.maximum(0,1+R[:,0,0]-R[:,1,1]-R[:,2,2]))/2,R[:,2,1]-R[:,1,2]);q[:,1]=np.copysign(np.sqrt(np.maximum(0,1-R[:,0,0]+R[:,1,1]-R[:,2,2]))/2,R[:,0,2]-R[:,2,0]);q[:,2]=np.copysign(np.sqrt(np.maximum(0,1-R[:,0,0]-R[:,1,1]+R[:,2,2]))/2,R[:,1,0]-R[:,0,1]);return q/np.linalg.norm(q,axis=1,keepdims=True)
TINT=np.array([1.035,1.01,.95]);SM,WM=1.6,5.0;meta['sky'],meta['lamp']=SM,WM
total=0
for i,k in enumerate(keys):
    m=F[k];S,W=LL['S'][ks==i],LL['W'][ks==i];x=m[:,0,3]
    if k.startswith('branch'):keep=(x>-27)&(x<-9)
    else:keep=np.ones(len(m),bool)
    m,S,W=m[keep],S[keep]*TINT,W[keep];o=strata(m[:,:3,3]);m,S,W=m[o],S[o],W[o]
    if k.startswith('leaf'):
        P,N,U,T=SP[k[-1]+'_p'],SP[k[-1]+'_n'],SP[k[-1]+'_u'],SP[k[-1]+'_t']
    elif k in nz.SHAPES:P,N,col,T=nz.SHAPES[k];U=np.zeros((len(P),2))
    elif k=='flower':P,N,U,T=dome()
    elif k.startswith('reed'):
        p,n,c,s,t=RD.clump(20+int(k[-1]),80);P,N,T=p,n,t;U=c[:,:2]+np.stack([np.zeros(len(c)),np.floor(c[:,2]*9)*10],1);side=s
    else:
        b=np.load('/home/claude/ph/branches.npz');P,N,T=b[k[-1]+'_p'],b[k[-1]+'_n'],b[k[-1]+'_t'];U=np.full((len(P),2),-1.)
    e=shape(k,P,N,U,T)
    if k in nz.SHAPES:e['col']=put(np.concatenate([np.round(np.sqrt(np.clip(col[:,:3],0,1))*255),np.round(np.clip(col[:,3:],0,1)*255)],1).astype(np.uint8))
    if k in nz.SIDES:side=nz.SIDES[k]
    if k.startswith('reed') or k in nz.SIDES:e['side']=put(np.concatenate([np.round(three(side)*127),np.zeros((len(P),1))],1).astype(np.int8))
    R=m[:,:3,:3].astype(float);sc=np.cbrt(np.abs(np.linalg.det(R)));R=R/sc[:,None,None];R3=T3@R@T3.T;q=quat(R3);p=(three(m[:,:3,3])-lo)/(hi-lo)
    a=np.sqrt(np.clip(S[:,0]/SM,0,1));av=np.maximum(S[:,0],1e-5)[:,None,:];b=np.clip(S[:,1:]/av/3,-1,1)            # three directions by three colours
    b3=np.stack([b[:,0],b[:,2],-b[:,1]],1);w0=np.sqrt(np.clip(W[:,0]/WM,0,1));wb=np.clip(W[:,1:]/np.maximum(W[:,:1],1e-6)/3,-1,1);wb3=np.stack([wb[:,0],wb[:,2],-wb[:,1]],1)
    rec=np.concatenate([np.round(p*65535).astype(np.uint16).view(np.uint8).reshape(len(m),6),np.round(np.clip(sc/8,0,1)*65535).astype(np.uint16)[:,None].view(np.uint8).reshape(len(m),2),np.round(q*127).astype(np.int8).view(np.uint8),np.round(a*255).astype(np.uint8),np.round(w0*255).astype(np.uint8)[:,None],np.round(b3.reshape(-1,9)*127).astype(np.int8).view(np.uint8),np.round(wb3*127).astype(np.int8).view(np.uint8)],1)
    assert rec.shape[1]==28,rec.shape;e['at']=put(rec);e['count']=len(m);meta['shapes'].append(e);total+=len(m)*len(T)
C=np.load(f'/home/claude/house/corners{SIZE}.npz',allow_pickle=True);n=sum(1 for f in C.files if f.startswith('name'))
def solid(name,P,N,T,sky,lamp,tone,uv):
    P,N=three(P),three(N);e={'name':name,'n':len(P),'t':len(T)*3};assert np.abs(P).max()<65.5,(name,np.abs(P).max())
    e['pos']=put(np.concatenate([np.round(P*500),np.zeros((len(P),1))],1).astype(np.int16));e['nor']=put(np.concatenate([np.round(N*127),np.zeros((len(P),1))],1).astype(np.int8));enc=lambda a,M:np.round(np.sqrt(np.clip(a/M,0,1))*255)
    e['sky']=put(np.concatenate([enc(sky,SM),np.round(np.clip(tone,0,2)*127.5)[:,None]],1).astype(np.uint8));e['lamp']=put(np.concatenate([enc(lamp,WM),np.zeros((len(P),1))],1).astype(np.uint8));uv=np.asarray(uv,float);u0,u1=uv.min(0),uv.max(0);e['uv0'],e['uv1']=u0.round(4).tolist(),(u1-u0).round(4).tolist();e['uv']=put(np.round((uv-u0)/np.maximum(u1-u0,1e-6)*65535).astype(np.uint16));e['wide']=len(P)>65535;e['idx']=put(np.asarray(T).astype(np.uint32 if len(P)>65535 else np.uint16).ravel());meta['solids'].append(e)
WP=[];
for i in range(n):
    nm=str(C[f'name{i}']);P,N,T,s,l=C[f'p{i}'],C[f'n{i}'],C[f't{i}'],C[f's{i}'],C[f'l{i}']
    if i<2:
        # A corner that happens to sit under a leaf turns a whole piece of wall black. Each one is held close to its neighbours.
        from scipy.spatial import cKDTree
        d,j=cKDTree(np.concatenate([P,N*.6],1)).query(np.concatenate([P,N*.6],1),k=13);s,l=[np.maximum(a*.6+np.median(a[j],1)*.4,np.median(a[j],1)*.80) for a in(s,l)]
    if 'stem_' in nm:
        lu=C[f'lu{i}'];key=np.concatenate([T.reshape(-1,1),np.round(lu*2048).astype(int)],1);_,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);v=T.reshape(-1)[first];solid('stem_'+nm.split('stem_')[1].split('.')[0],P[v],N[v],inv.reshape(-1,3),s[v]*TINT,l[v]*.6,np.ones(len(v)),lu[first])
    elif i<2:
        keep=(np.abs(P[T][:,:,0]).max(1)<64)&(P[T][:,:,1].max(1)<26);T=T[keep];u,inv=np.unique(T,return_inverse=True);solid(nm,P[u],N[u],inv.reshape(-1,3),s[u]*TINT,l[u],C[f'k{i}'][u],C[f'u{i}'][u])
    else:
        lu=C[f'lu{i}'];key=np.concatenate([T.reshape(-1,1),np.round(lu*2048).astype(int)],1);_,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);v=T.reshape(-1)[first];solid('trunk',P[v],N[v],inv.reshape(-1,3),s[v]*TINT,l[v]*.42,np.ones(len(v)),np.stack([lu[first][:,0],1-lu[first][:,1]],1))
open(D+'garden.pack','wb').write(gzip.compress(bytes(buf),9));json.dump(meta,open(D+'garden.json','w'),separators=(',',':'))
# leaves, bark and the flower, as pictures
X='/home/claude/ph/assets/island_tree_02/textures/island_tree_02_';im=cv2.imread(X+'leaves_diff_2k.png')
hsv=cv2.cvtColor(im.astype(np.float32)/255,cv2.COLOR_BGR2HSV);hsv[:,:,0]=(hsv[:,:,0]+5.4)%360;hsv[:,:,1]*=.80;im=np.clip(cv2.cvtColor(hsv,cv2.COLOR_HSV2BGR)*255,0,255).astype(np.uint8)
cv2.imwrite(D+'leaf.webp',cv2.resize(im,(1024,1024),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,82]);cv2.imwrite(D+'bark.webp',cv2.resize(cv2.imread(X+'diff_2k.jpg'),(640,640),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,74]);cv2.imwrite(D+'flower.webp',cv2.imread('/home/claude/ph/flower.png',-1),[cv2.IMWRITE_WEBP_QUALITY,88])
print({f:os.path.getsize(D+f)//1024 for f in sorted(os.listdir(D))},'KB; plant triangles',total,'solids',[(e['name'],e['t']//3) for e in meta['solids']])
