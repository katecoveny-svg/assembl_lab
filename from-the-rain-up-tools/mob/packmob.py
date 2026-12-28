# the mob, the tussocks and the ground tile, packed for the page: python3 packmob.py OUT
import numpy as np,gzip,sys,os,cv2
from PIL import Image
OUT=sys.argv[1];what=sys.argv[2:] or ['mob','grass','mat','shade']
def pack(b,n):open(f'{OUT}/{n}.pack','wb').write(gzip.compress(b,9));print(n,os.path.getsize(f'{OUT}/{n}.pack')//1000,'KB')
def webp(a,n,q):Image.fromarray(a).save(f'{OUT}/{n}.webp',quality=q,method=6);print(n,a.shape,os.path.getsize(f'{OUT}/{n}.webp')//1000,'KB')
zz=lambda d:((d<<1)^(d>>31)).astype(np.uint32)
planes=lambda a,k:b''.join(((a>>(8*i))&255).astype(np.uint8).tobytes() for i in range(k))
if 'mob' in what:
    d=np.load('mob_lit.npz');v,t,c,l,w,h=d['v'],d['t'],d['c'],d['l'],d['w'],int(d['hero']);tone=float(os.environ.get('TONE','1.25'))
    # the hero's ears: pegs in the first shape, so press them into leaves, broad as seen from above, and let them hang a little
    from sheep import body
    from place import height
    m=np.load('mob.npz');P0=[np.zeros((2,2,2),np.float32)]*3;_,_,_,_,_,info=body(P0,'graze',int(m['seed'][0]),.25);r=np.random.default_rng(int(m['seed'][0]));x0,z0=m['p'][0];an,S=float(m['turn'][0]),float(m['sc'][0]);ca,sa=np.cos(an),np.sin(an)
    def world(q):
        X=np.asarray(q,float)*S;W=np.array([X[0]*ca-X[2]*sa,X[1],X[0]*sa+X[2]*ca]);e=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));W[1]+=(height(x0+W[0],z0+W[2])-height(x0,z0))*(1-e(W[1],.05,.62)*.72)-.018;return W+np.array([x0,height(x0,z0),z0])
    N0=int(t[:h].max())+1;v=v.astype(np.float64)
    for sd in(-1,1):
        a_=info['poll']+info['side']*sd*.066+info['up']*.030;b_=a_+info['side']*sd*.110+info['up']*(.006+.018*r.random())-info['f']*.012;A0,B0=world(a_),world(b_);e=B0-A0;ln=np.linalg.norm(e);e/=ln;wd=np.cross(e,[0,1,0]);wd/=np.linalg.norm(wd);nn=np.cross(wd,e);nn*=np.sign(nn[1])
        q=v[:N0]-A0;u=q@e/ln;x=q@wd;y=q@nn;rad=np.hypot(x,y);tip=(u>.30)&(u<1.35)&(rad<.034)&(w[:N0]<.6);k=np.clip((u-.30)/.22,0,1)*tip;print('ear',sd,int(tip.sum()),'reach',u[tip].max().round(2),'round',rad[tip].max().round(3))
        uu=np.clip((u-.12)/1.0,0,1);hw=.031*np.sin(np.pi*uu**.72)**.75+.004;rr=.020+(.013-.020)*np.clip(u,0,1);sx=hw/rr;nx=x*sx;ny=y*.38-(nx/.031)**2*.010-.016*np.clip(u-.3,0,1)**1.5
        d=(nx-x)[:,None]*wd+(ny-y)[:,None]*nn+((np.clip(u,0,1.12)*1.06-u)*ln*(u>.3))[:,None]*e;v[:N0]+=d*k[:,None]
        # skin with short hair on it: warmer and a little darker than the face, paler along the rim, soft lines running out to the tip
        rim=np.clip((np.abs(nx)/np.maximum(hw,1e-4)-.62)/.3,0,1);vein=.5+.5*np.cos(nx/.0062+np.sin(u*7)*.8);ec=np.array([.40,.292,.232])*(1-rim[:,None]*.0)+rim[:,None]*np.array([.12,.12,.11])-(vein*(1-rim))[:,None]*np.array([.045,.045,.040]);ec*=(.62+.38*np.clip((u-.25)/.4,0,1))[:,None]
        c[:N0]=c[:N0]*(1-k[:,None])+ec*k[:,None]
    v=v.astype(np.float32)
    # smooth the hero's light a little: close to, the staples are drawn by the page
    from scipy.sparse import coo_matrix as _c
    f=t[:h];e=np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]];A=_c((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(len(v),)*2).tocsr();A.data[:]=1;g=np.maximum(np.asarray(A.sum(1)).ravel(),1)[:,None];on=(np.asarray(A.sum(1)).ravel()>0)[:,None]*np.clip(w*1.4-.4,0,1)[:,None];q=c*l
    for _ in range(3):q=q+((A@q)/g-q)*on*.6
    l=np.where(on>0,q/np.maximum(c,1e-4),l)
    # neighbours in space next to each other in the file
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    def morton(p):
        q=((p-p.min(0))/(np.ptp(p,axis=0).max())*1023).astype(np.uint64);o=np.zeros(len(p),np.uint64)
        for b in range(10):
            for k in range(3):o|=((q[:,k]>>np.uint64(b))&np.uint64(1))<<np.uint64(3*b+k)
        return o
    n=len(v);lab=connected_components(coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),(n,n)),directed=False)[1];part=lab[t[:,0]];T=[];hero_part=part[0]
    for p in dict.fromkeys(part.tolist()):
        f=t[part==p];T.append(f[np.argsort(morton(v[f].mean(1)))])
    t=np.concatenate(T);assert len(T[0])==h,(len(T[0]),h);u,first=np.unique(t.ravel(),return_index=True);order=u[np.argsort(first)];new=np.full(n,-1);new[order]=np.arange(len(order));t=new[t];v,c,l,w=v[order],c[order],l[order],w[order];n=len(v)
    lo=v.min(0);step=.0008;q=np.round((v-lo)/step).astype(np.int64);assert q.max()<65536;rgb=np.sqrt(np.clip(c*tone*l/1.2,0,1));col=np.round(np.c_[rgb,w]*255).astype(np.int64)
    hi=np.maximum.accumulate(np.r_[-1,t.ravel()])[:-1];code=(hi+1-t.ravel()).astype(np.uint32);assert (code>=0).all()
    dl=lambda a:np.diff(a,axis=0,prepend=0);head=np.array([n,len(t),h],np.uint32).tobytes()+np.r_[lo,step].astype(np.float32).tobytes()
    pack(head+planes(zz(dl(q).T.ravel()),3)+planes(dl(col).T.ravel().astype(np.int64)&255,1)+planes(code,3),'mob');print(n,'points',len(t),'triangles; light on wool',(c*tone*l).mean(0))
if 'grass' in what:
    q=np.load('grass.npz');r=np.hypot(q['x'],q['z']);o=np.where(r<56)[0];o=o[np.argsort(r[o])];x=np.round(q['x'][o]*250).astype(np.int64);z=np.round(q['z'][o]*250).astype(np.int64);s=np.round(np.clip(q['s'][o],0,1.6)*150).astype(np.int64)
    # keep them from growing through a sheep
    m=np.load('mob.npz');P=m['p'];d=np.min(np.hypot(q['x'][o][:,None]-P[None,:,0],q['z'][o][:,None]-P[None,:,1]),1);k=d>.34;x,z,s=x[k],z[k],s[k];pack(np.array([len(x)],np.uint32).tobytes()+planes(x&65535,2)+planes(z&65535,2)+planes(s,1),'tussock');print(len(x),'tussocks',[int((r<k).sum()) for k in(6,20,56)])
if 'mat' in what:
    a=np.load('mat.npy')[...,::-1];a=a/a.mean((0,1));e=np.clip(a/6.5,0,1)**.5;b=(e*255+.5).astype(np.uint8);webp(b,'mat',74);webp(cv2.resize(b,(1024,1024),interpolation=cv2.INTER_AREA),'mat-s',74)
if 'shade' in what:
    for n in('ground26','ground60'):
        if not os.path.exists(n+'.npy'):print('no',n);continue
        a=np.load(n+'.npy');a=np.stack([cv2.medianBlur(a[...,i],3) for i in range(3)],-1);a=cv2.bilateralFilter(a,5,.18,1.6);op=np.percentile(cv2.GaussianBlur(a,(0,0),6).reshape(-1,3),88,axis=0);e=np.clip(a/op/1.6,0,1)**.5;print(n,'open ground',op);webp((e*255+.5).astype(np.uint8),n,80)
