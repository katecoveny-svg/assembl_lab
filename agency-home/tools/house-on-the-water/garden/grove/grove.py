"""grove.py [rays]   grows the plants in plan.py, traces the evening and the garden lamps through all of them together, and writes what the browser needs."""
import numpy as np,json,gzip,sys,math,os,time
sys.path[:0]=['/home/claude/gdn/make']
import blades as B,plan,wood,light
from blades import U,CARD
from fold import packer
from lay import gz,wall
OUT=os.environ.get('OUT','/home/claude/wt/scene-garden/agency-home/showcase/moonrise/garden/');RAYS=int(sys.argv[1]) if len(sys.argv)>1 else 96;GLOW=max(16,RAYS//4);t0=time.time();say=lambda *a:print(f'{time.time()-t0:6.1f}',*a,flush=True)
T3=lambda a:np.stack([a[...,0],a[...,2],-a[...,1]],-1)            # house axes to the browser's: y up, z towards the water
SKY,LAMP=1.6,2.4;SOIL=np.array([.050,.046,.030]);LUM=np.array([.4,.45,.15]);SHEET=json.load(open('/home/claude/gdn/atlas.json'));_z=np.load('/home/claude/gdn/atlas.npz');NAMES=list(SHEET['tiles'])
MEAN=np.array([_z['C'][y:y+h,x:x+w][_z['A'][y:y+h,x:x+w]>.6].mean(0) for x,y,w,h,_,_ in SHEET['tiles'].values()]);COVER=np.array([SHEET['cover'][n] for n in NAMES]);FLOWER=np.array([n[:2] in('fl','fs') for n in NAMES])
kinds,woods,lamps=plan.everything(os.environ.get('ONLY','').split(',') if os.environ.get('ONLY') else None);W=light.World();say('grown')
def colours(k,b):
    p=k.palette;c=lambda n:np.array(p[n])[None];h=b['hue'][:,None];dead=b['kind'][:,None]==1;dry=b['dry'][:,None];a=(c('grown')*(1-h)+c('young')*h)*(1-dry)+np.where(dead,c('dead'),c('old'))*dry;a=a*b['tone'][:,None];x=p['through'];on=b['kind']>=CARD
    if on.any():a=np.where(on[:,None],a*MEAN[np.where(on,b['kind']-CARD,0)],a)
    return a,a*np.array(x[:3])*np.where(dead,x[4],x[3])
def body(b,seg):
    # what a leaf blocks: for a piece of the sheet, as much as is really there
    on=b['kind']>=CARD;q=dict(b);q['w']=b['w']*np.where(on,np.clip(COVER[np.where(on,b['kind']-CARD,0)]*1.25,.12,.8),1.);return B.mesh(q,seg,2)
# --- everything that light can meet -------------------------------------------------------------------------------------------------------------------
big=[];refl=[];thru=[];pn=0;PART=[]
for k in kinds:
    k.col=[colours(k,b) for b in k.shapes];k.np=[int(b['part'].max())+1 for b in k.shapes];k.first=[]
    for i,R,p,s in k.places:
        b=B.moved(k.shapes[i],R,p,s);P,N,t,ss,own,T=body(b,k.seg if k.seg<4 else 4);a=np.zeros((k.np[i],3));c=np.maximum(np.bincount(b['part'],minlength=k.np[i]),1)[:,None];rf,th=[np.stack([np.bincount(b['part'],q[:,z],k.np[i]) for z in range(3)],1)/c for q in k.col[i]];f=W.add(P,T,b['part'][own[T[:,0]]],rf,th);assert f==pn;k.first.append(pn);big.append(b);PART.append(b['part']+pn);refl.append(rf);thru.append(th);pn+=k.np[i]
say(sum(len(b['B']) for b in big),'leaves in',pn,'lots');ALL=B.join(big);PART=np.concatenate(PART);refl,thru=np.concatenate(refl),np.concatenate(thru)
order=np.argsort(PART,kind='stable');many=np.bincount(PART,minlength=pn);start=np.concatenate([[0],np.cumsum(many)[:-1]]);KIND=np.concatenate([np.full(sum(k.np[i] for i,*_ in k.places),j) for j,k in enumerate(kinds)]);SPANS=np.array([k.spans for k in kinds])[KIND]
WOOD=[]
for name,trees,opt,col in woods:
    opt=dict(opt);opt.pop('even',0)
    for limbs,at,seed in trees:P,N,uv,T,R=wood.wood(limbs,seed=seed,**opt);P=P+at;m=np.arange(len(T))//24;WOOD.append(dict(name=name,P=P,N=N,uv=uv,T=T,along=R,col=np.array(col),part=m,first=W.add(P,T,m,np.tile(np.array(col)*.8,(m[-1]+1,1)),None),left=bool(at[0]<0)))
say('wood',{n:sum(len(w['P']) for w in WOOD if w['name']==n) for n in dict.fromkeys(w['name'] for w in WOOD)})
def box(x0,x1,y0,y1,z0,z1,c):
    P=np.array([[x,y,z] for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)],float);F=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]];T=np.array([[a,b,c_] for a,b,c_,d in F]+[[a,c_,d] for a,b,c_,d in F]);return W.add(P,T,np.zeros(len(T),int),np.array([c]),None)
for b in((-15,15,-6.6,6.6,.4,1.05),(-12.4,11.4,-6.3,5.4,4.2,4.49),(.4,11,-5,3.8,4.49,8),(-4.5,-2.7,-1.7,2.7,1,8.4),(-9.6,9.6,4.3,4.6,1,4.2)):box(*b,(.12,.10,.08))
# the soil, a square at a time; its light goes back as a picture
SX0,SX1,SY0,SY1,SS=-30.,46.,-15.4,12.2,.2;gx=np.arange(SX0,SX1+.01,SS*2.5);gy=np.arange(SY0,SY1+.01,SS*2.5);X,Y=np.meshgrid(gx,gy);GP=np.stack([X,Y,np.vectorize(gz)(X,Y)],-1).reshape(-1,3);m=len(gx);cell=np.array([[j*m+i,j*m+i+1,(j+1)*m+i+1,(j+1)*m+i] for j in range(len(gy)-1) for i in range(m-1)]);mid=GP[cell].mean(1)
land=lambda q:(q[:,0]>-15.1)&(q[:,0]<16.7)&(q[:,1]<6.7)|(q[:,0]>=16.7)&(np.array([wall(*p[:2]) for p in q])<.2)|(q[:,0]<-17.4)&(q[:,1]<-11.5-(q[:,0]+17.6)*-.38)
keep=~land(mid);cell=cell[keep];mid=mid[keep];GT=np.concatenate([cell[:,[0,1,2]],cell[:,[0,2,3]]]);GN=np.tile([0,0,1.],(len(mid),1));gf=W.add(GP,GT,np.tile(np.arange(len(cell)),2),np.tile(SOIL,(len(cell),1)),None);W.build();say('built',len(W.T),'triangles',W.n,'parts')
LAMPS=[]
for x,y,up,e,ax,ay,dg in lamps:
    if isinstance(up,tuple):LAMPS.append((x,y,up[1],*U(np.array([ax[0],ax[1],-.05])),math.cos(math.radians(dg/2)),e));continue
    a=U(np.array([ax,ay,1.]));LAMPS.append((x,y,gz(x,y)+up,*a,math.cos(math.radians(dg/2)),e))
# --- light goes round until it settles ------------------------------------------------------------------------------------------------------------------
SPAN={1:((.12,.95),),2:((.02,.48),(.52,.97))};E=np.zeros((pn,2,2,4),np.float32);GRP=np.array([k.low or k.name in('hk','tt','hs','pr','tp') for k in kinds])[KIND];mean=np.stack([np.bincount(PART,B.along(ALL,.5)[3][:,z],pn) for z in range(3)],1);UPN=np.where((GRP|(np.linalg.norm(mean,axis=1)<.35*many))[:,None],np.array([[0,0,1.]]),U(mean))
FL=np.zeros(pn,bool);on=ALL['kind']>=CARD;FL[PART[on&FLOWER[np.where(on,ALL['kind']-CARD,0)]]]=True
def places(ids,lo,hi):
    def f(i,q,r):g=ids[i];l=order[start[g][:,None]+(r.random((len(g),q))*many[g][:,None]).astype(int)].ravel();return B.along({f:v[l] for f,v in ALL.items()},r.uniform(lo,hi,len(l)))[0].reshape(len(i),q,3)
    return f
wP=np.concatenate([w['P'] for w in WOOD]);wN=np.concatenate([w['N'] for w in WOOD]);WL=None
def sent():
    f,b=E[:,:,0].mean(1),E[:,:,1].mean(1);F=np.zeros((W.n,3),np.float32);G=np.zeros((W.n,3),np.float32);LF=np.zeros(W.n,np.float32);LG=np.zeros(W.n,np.float32);F[:pn]=refl*f[:,:3]+thru*b[:,:3];G[:pn]=refl*b[:,:3]+thru*f[:,:3];gr=refl@LUM;gt=thru@LUM;LF[:pn]=gr*f[:,3]+gt*b[:,3];LG[:pn]=gr*b[:,3]+gt*f[:,3]
    F[pn:]=.05;a=0
    for w in WOOD:
        s,l=WL[0][a:a+len(w['P'])],WL[1][a:a+len(w['P'])];a+=len(w['P']);c=np.maximum(np.bincount(w['part']),1);q=w['T'][:,0];z0=w['first'];z1=z0+len(c)
        for z in range(3):F[z0:z1,z]=np.bincount(w['part'],s[q,z])/c*w['col'][z]
        LF[z0:z1]=np.bincount(w['part'],l[q])/c*float(w['col']@LUM)
    F[gf:gf+len(cell)]=GL[0]*SOIL;LF[gf:gf+len(cell)]=GL[1]*float(SOIL@LUM);return F,G,LF,LG
rad=None;still=lambda P:lambda i,q_,r:np.repeat(P[i][:,None],q_,1)
for go in range(3):
    q=RAYS if go==2 else max(24,RAYS//4);h=GLOW if go==2 else 12
    for sp in(1,2):
        ids=np.nonzero(SPANS==sp)[0]
        for a,(lo,hi) in enumerate(SPAN[sp]):
            if not len(ids):continue
            N=UPN[ids]
            if sp==2:own=(many[ids]==1)&~GRP[ids];N=np.where(own[:,None],B.along({f:v[order[start[ids]]] for f,v in ALL.items()},(lo+hi)/2)[3],N)
            for sd in(0,1):
                s,l=W.gather(places(ids,lo,hi),N if sd==0 else -N,q,h,11+go*100+a*2+sd+sp*20,LAMPS,rad);E[ids,a,sd,:3]=s;E[ids,a,sd,3]=l
                if sp==1:E[ids,1,sd]=E[ids,0,sd]
    # flowers scatter what they get all through: no dark side
    E[FL]=(E[FL][:,:,:1]*.68+E[FL][:,:,1:]*.32).repeat(2,2)
    WL=W.gather(still(wP),wN,q,h,51+go,LAMPS,rad,want_dir=True);GL=W.gather(still(mid+[0,0,.02]),GN,q//2,h,71+go,LAMPS,rad);rad=sent();say('round',go,'sky',E[...,:3].mean().round(4),'lamp',E[...,3].mean().round(4),'lamp on wood',np.percentile(WL[1],[50,90,99,100]).round(3))
# --- packed small -----------------------------------------------------------------------------------------------------------------------------------------
meta=dict(sky=SKY,lamp=LAMP,sheet=SHEET['size'],tiles=[v[:4] for v in SHEET['tiles'].values()],kinds=[],wood=[]);buf,put=packer(meta);q8=lambda a:np.round(np.clip(a,0,1)*255).astype(np.uint8);s8=lambda a:np.round(np.clip(a,-1,1)*127).astype(np.int8)
allp=T3(np.concatenate([[p for _,_,p,_ in k.places] for k in kinds if k.places]));lo,hi=allp.min(0)-.01,allp.max(0)+.01;meta['lo'],meta['size']=lo.round(4).tolist(),(hi-lo).round(4).tolist()
def quat(R):
    M=np.array([[1,0,0],[0,0,1],[0,-1,0]],float);R=M@R@M.T;w=math.sqrt(max(0,1+np.trace(R)))/2
    if w>1e-3:return np.array([(R[2,1]-R[1,2])/(4*w),(R[0,2]-R[2,0])/(4*w),(R[1,0]-R[0,1])/(4*w),w])
    x=math.sqrt(max(0,1+R[0,0]-R[1,1]-R[2,2]))/2;y=math.sqrt(max(0,1-R[0,0]+R[1,1]-R[2,2]))/2;z=math.sqrt(max(0,1-R[0,0]-R[1,1]+R[2,2]))/2;return np.array([x,math.copysign(y,R[0,1]+R[1,0]),math.copysign(z,R[0,2]+R[2,0]),0])
enc=lambda e:np.concatenate([q8(np.sqrt(e[...,:3]/SKY)),q8(np.sqrt(e[...,3:]/LAMP))],-1);size={}
for k in kinds:
    n0=len(buf);o=dict(name=k.name,seg=k.seg,spans=k.spans,palette=k.palette,card=int(any((b['kind']>=CARD).any() for b in k.shapes)),up=int(GRP[k.first[0]]) if k.places else 0,shapes=[],**k.look)
    if k.low:o['low']=1
    for i,b in enumerate(k.shapes):
        at=[q for q,p in enumerate(k.places) if p[0]==i]
        if not at:continue
        n=len(b['B']);npart=k.np[i];d=b['T']-b['B']
        if npart==n:
            # neighbours in the list are neighbours round the stem, so their numbers are alike and pack small
            od=np.lexsort((np.arctan2(d[:,1],d[:,0]),np.floor(np.arange(n)/max(1,n/7))));b={f:v[od] for f,v in b.items()};po=b['part'].copy();b['part']=np.arange(n)
        else:po=np.arange(npart)
        z=float(max(np.abs(b[f]).max() for f in('B','C','T'))*1.001);wm=float(b['w'].max()*1.001);pts=np.concatenate([T3(b[f]) for f in('B','C','T')],1)
        e=dict(n=n,parts=npart,k=round(z,5),w=round(wm,6),pts=put(np.round(pts/z*32767).astype(np.int16)),side=put(s8(np.concatenate([T3(b['S0']),T3(b['S1'])],1))),look=put(np.stack([q8(b['w']/wm),q8(b['keel']),b['kind'].astype(np.uint8),q8(b['hue']),q8(b['tone']/2),q8(b['dry'])],1)),count=len(at))
        if npart!=n:e['part']=put(b['part'].astype(np.uint8))
        # what stands on the left of the house and what stands on the right are drawn apart, so whatever is out of sight costs nothing
        pos=np.array([k.places[q][2] for q in at]);g=T3(pos);c=np.clip((g-lo)/(hi-lo)*1023,0,1023).astype(np.int64);mo=np.zeros(len(at),np.int64)
        for bit in range(10):
            for ax_ in range(3):mo|=((c[:,ax_]>>bit)&1)<<(3*bit+ax_)
        at=[at[j] for j in np.lexsort((mo,pos[:,0]>0))];e['left']=int((pos[:,0]<=0).sum()) if k.name in('tk','po','cp') else 0;p=np.array([k.places[q][2] for q in at])
        e['at']=put(np.concatenate([np.round((T3(p)-lo)/(hi-lo)*65535),np.round(np.array([[k.places[q][3]] for q in at])/8*65535)],1).astype(np.uint16));e['turn']=put(np.round(np.array([quat(k.places[q][1]) for q in at])*32767).astype(np.int16))
        L=np.concatenate([E[k.first[q]+po] for q in at]);L=enc(L).transpose(0,2,1,3) if k.spans==2 else enc(L[:,:1]).transpose(0,2,1,3);e['light']=put(L.reshape(len(L),-1));o['shapes'].append(e)
    if o['shapes']:meta['kinds'].append(o);size[k.name]=(len(buf)-n0)>>10
a=0
for w in WOOD:w['a']=a;a+=len(w['P'])
def pack_wood(name,ws):
    P=T3(np.concatenate([w['P'] for w in ws]));N=T3(np.concatenate([w['N'] for w in ws]));uv=np.concatenate([w['uv'] for w in ws]);T=[];k=0
    for w in ws:T.append(w['T']+k);k+=len(w['P'])
    T=np.concatenate(T);i=np.concatenate([np.arange(w['a'],w['a']+len(w['P'])) for w in ws]);e,Lm,G,LD=(x[i] for x in WL);lum=np.maximum(e@np.array([.3,.5,.2]),1e-4)[:,None];g=T3(G)/lum/3;up=T3(np.concatenate([w['along'] for w in ws]));ld=np.linalg.norm(LD,axis=1,keepdims=True);u0,u1=uv.min(0),uv.max(0);z=lambda a:np.concatenate([a,np.zeros((len(P),1))],1)
    meta['wood'].append(dict(name=name,left=ws[0]['left'],n=len(P),t=len(T)*3,wide=len(P)>65535,uv0=u0.round(4).tolist(),uv1=(u1-u0).round(4).tolist(),pos=put(np.round(z(P*500)).astype(np.int16)),nor=put(s8(z(N))),up=put(s8(z(up))),uv=put(np.round((uv-u0)/(u1-u0)*65535).astype(np.uint16)),sky=put(np.concatenate([q8(np.sqrt(e/SKY)),np.full((len(P),1),255,np.uint8)],1)),dir=put(s8(z(g))),lamp=put(s8(np.concatenate([T3(LD)/np.maximum(ld,1e-5),np.sqrt(np.clip(ld/LAMP,0,1))],1))),idx=put(T.astype(np.uint32 if len(P)>65535 else np.uint16).ravel())))
n0=len(buf)
for name in dict.fromkeys(w['name'] for w in WOOD):
    for side in(True,False):
        ws=[w for w in WOOD if w['name']==name and w['left']==side]
        if ws:pack_wood(name,ws)
size['wood']=(len(buf)-n0)>>10
# the light that reaches the soil, seen from above
fx=np.arange(SX0+SS/2,SX1,SS);fy=np.arange(SY0+SS/2,SY1,SS);X,Y=np.meshgrid(fx,fy);Q=np.stack([X,Y],-1).reshape(-1,2);on=~land(np.pad(Q,((0,0),(0,1))));Z=np.array([gz(x,y) for x,y in Q[on]]);jit=lambda i,q,r:np.concatenate([Q[on][i][:,None]+r.uniform(-SS/2,SS/2,(len(i),q,2)),np.repeat(Z[i][:,None,None]+.03,q,1)],2);s,l=W.gather(jit,np.tile([0,0,1.],(on.sum(),1)),max(32,RAYS//2),GLOW,99,LAMPS,rad);im=np.zeros((len(Q),4),np.float32);im[on,:3]=s;im[on,3]=l;im=im.reshape(len(fy),len(fx),4);import cv2
v=im.copy();m_=on.reshape(len(fy),len(fx)).astype(np.float32);w_=cv2.GaussianBlur(m_,(0,0),2)
for c in range(4):v[...,c]=np.where(m_>0,im[...,c],cv2.GaussianBlur(im[...,c]*m_,(0,0),2)/np.maximum(w_,1e-3))
meta['floor']=dict(at=put(enc(v).reshape(-1,4)),w=len(fx),h=len(fy),x=[SX0,SX1],y=[SY0,SY1]);size['floor']=len(Q)*4>>10
raw=bytes(buf);open(OUT+'grove.pack','wb').write(gzip.compress(raw,9,mtime=0));json.dump(meta,open(OUT+'grove.json','w'),separators=(',',':'));tri=lambda k,b:(b['kind']>=CARD).sum()*2*k.seg if (b['kind']>=CARD).any() else len(b['B'])*(2*k.seg-1)
say('written',len(raw)>>10,'KB,',os.path.getsize(OUT+'grove.pack')>>10,'KB packed,',os.path.getsize(OUT+'grove.json')>>10,'KB list',size,'triangles',{k.name:int(sum(tri(k,k.shapes[i]) for i,*_ in k.places)) for k in kinds},'wood',sum(len(w['T']) for w in WOOD))
if os.environ.get('KEEP'):np.savez('/home/claude/gdn/grove-look.npz',floor=im)
