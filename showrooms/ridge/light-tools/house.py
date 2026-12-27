# The house as the tracer needs it: every triangle, its colour, and where its light is kept. Flat faces get a rectangle of their own in one
# large picture; everything small, round or soft keeps its light at its corners.
import os,json,ctypes as C,numpy as np
from pathlib import Path
from PIL import Image
HERE=Path(__file__).resolve().parent;ROOT=HERE.parents[2];WORK=Path(os.environ.get('WORK','/tmp/ridge'));SIZE=2048
SEE,LEAF,GLOW,GROUND=1,2,4,16
f32=np.float32;i32=np.int32;ptr=lambda a:a.ctypes.data_as(C.c_void_p)
shapes=json.load(open(WORK/'shapes.json'));lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
# the page's own two suns, and how strong each is there (SUNS in heavens.mjs); the lamps' colour
unit=lambda v:np.array(v,f32)/np.linalg.norm(v)
SUN=np.array([lin(np.array([0xff,0xf0,0xd6])/255.)*4.7/np.pi,lin(np.array([0xff,0xb6,0x82])/255.)*1.16/np.pi,[1,.79,.56]],f32);dirs=np.ascontiguousarray(np.r_[unit([18,21,27]),unit([18,2,27])],f32)
def average(name):
    for d in('agency-home/pavilion/assets/','architecture/house/materials/'):
        f=ROOT/d/name
        if f.exists():return lin(np.asarray(Image.open(f).convert('RGB'))/255.).mean((0,1))
    return np.array([.62,.60,.52])                       # drawn on the spot: a picture on the wall, a leaf
P=[];N=[];V=[];I=[];K=[];base=0;first=[]
for i,m in enumerate(shapes):
    g=lambda n,t,c:np.fromfile(WORK/f'{i}-{n}.bin',t).reshape(-1,c)
    p=g('pos',f32,3)+np.array(m['at'],f32);n=g('nor',f32,3) if (WORK/f'{i}-nor.bin').exists() else np.tile(np.array([[0,1,0]],f32),(len(p),1));c=g('col',f32,3) if (WORK/f'{i}-col.bin').exists() else np.ones_like(p)
    k=np.array(m['color'])*(average(m['map']) if m['map'] else 1);first.append(base);P.append(p);N.append(n);V.append(np.clip(c*k,0,.86).astype(f32));I.append(np.fromfile(WORK/f'{i}-idx.bin',np.uint32).reshape(-1,3).astype(np.int64)+base);K.append(np.full(len(I[-1]),i));base+=len(p)
P=np.ascontiguousarray(np.concatenate(P),f32);N=np.ascontiguousarray(np.concatenate(N),f32);V=np.ascontiguousarray(np.concatenate(V),f32);I=np.ascontiguousarray(np.concatenate(I),i32);K=np.concatenate(K)
name=np.array([m['name'].split(' ')[-1] if m['where']!='land' else m['name'] for m in shapes]);where=np.array([m['where'] for m in shapes]);tn=name[K];tw=where[K];mask=np.zeros(len(I),i32)
mask[np.isin(tn,['glass'])]=SEE;mask[tn=='lamp']=GLOW
for i,m in enumerate(shapes):
    if m['where']=='land':mask[K==i]=GROUND if any(w in m['name'] for w in('Mulch','limestone','Greywacke')) else LEAF
L=C.CDLL(str(WORK/'trace.so'));L.build(ptr(P),ptr(I),ptr(mask),len(I));nrm=np.zeros((len(I),3),f32);L.flat(ptr(nrm))
kept=(tw!='land')&~np.isin(tn,['glass','lamp'])
def patches():
    # neighbouring triangles that lie in one plane and are shaded flat
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    t=np.where(kept)[0];tri=I[t];e1=P[tri[:,1]]-P[tri[:,0]];e2=P[tri[:,2]]-P[tri[:,0]];area=np.linalg.norm(np.cross(e1,e2),axis=1)/2;flat=(np.einsum('ijk,ik->ij',N[tri],nrm[t])>.9995).all(1)&(area>1e-7);t=t[flat];tri=I[t];area=area[flat]
    # two triangles belong together when they share an edge, a plane and a finish
    q=np.round(P*4000).astype(np.int64);_,weld=np.unique(q,axis=0,return_inverse=True);weld=weld.ravel();n=nrm[t];off=(P[tri[:,0]]*n).sum(1);w=weld[tri];e=np.sort(np.stack([w[:,[0,1]],w[:,[1,2]],w[:,[2,0]]],1),-1).reshape(-1,2);own=np.repeat(np.arange(len(t)),3);k=e[:,0]*(weld.max()+1)+e[:,1];o=np.argsort(k,kind='stable');k=k[o];own=own[o];A=[];B=[]
    for d in(1,2,3):
        m=np.where(k[d:]==k[:-d])[0];a,b=own[m],own[m+d];g=((n[a]*n[b]).sum(1)>.9998)&(abs(off[a]-off[b])<.0012)&(K[t[a]]==K[t[b]]);A.append(a[g]);B.append(b[g])
    A=np.concatenate(A);B=np.concatenate(B);_,lab=connected_components(coo_matrix((np.ones(len(A)),(A,B)),shape=(len(t),len(t))),directed=False);_,lab=np.unique(lab,return_inverse=True);return t,tri,area,n,lab.ravel()
def open_air(cell=.05):
    # which of the air anybody could ever be standing in, and which is shut inside a wall or a floor
    from scipy import ndimage
    lo=np.array([-11.2,-1.,-4.9]);hi=np.array([11.2,10.2,5.4]);n=np.ceil((hi-lo)/cell).astype(int);full=np.zeros(n,bool);t=np.where((tw=='house')&~np.isin(tn,['glass','lamp','sheer','leaf']))[0];tri=P[I[t]].astype(np.float64);e1=tri[:,1]-tri[:,0];e2=tri[:,2]-tri[:,0];ar=np.linalg.norm(np.cross(e1,e2),axis=1)/2
    m=np.maximum(1,np.ceil(ar/(cell*.45)**2)).astype(int);k=np.repeat(np.arange(len(t)),m);j=np.arange(len(k))-np.repeat(np.cumsum(m)-m,m);r=(j+.5)/m[k];q=(j*.6180339887498949)%1;s=np.sqrt(r);x=tri[k,0]+e1[k]*(s*(1-q))[:,None]+e2[k]*(s*q)[:,None];g=((x-lo)/cell).astype(int);ok=((g>=0)&(g<n)).all(1);full[tuple(g[ok].T)]=True
    lab,_=ndimage.label(~full);seeds=[[-1,4.5,1.5],[-5,7.6,1.8],[5.5,1.8,.5],[0,9.9,5],[0,.2,5],[-8,4.6,1.9],[8,4.6,1.5],[-3,7.6,1.4],[-11,3,-4.7]];keep=np.unique([lab[tuple(((np.array(p)-lo)/cell).astype(int))] for p in seeds]);keep=keep[keep>0];air=np.isin(lab,keep);print('air',air.mean().round(3),'solid',full.mean().round(3),'shut in',(~air&~full).mean().round(3))
    def reached(p,nn):
        o=np.zeros(len(p),bool)
        for d in(.03,.055,.09):
            g=((p+nn*d-lo)/cell).astype(int);ok=((g>=0)&(g<n)).all(1);o|=~ok;o[ok]|=air[tuple(g[ok].T)]
        return o
    return reached
inside=lambda p:((p[:,0]>-9.2)&(p[:,0]<10.2)&(p[:,1]>3.15)&(p[:,1]<5.95)&(p[:,2]>-3.3)&(p[:,2]<2.9))|((p[:,0]>-10.4)&(p[:,0]<-1.6)&(p[:,1]>6.2)&(p[:,1]<9.2)&(p[:,2]>-3.3)&(p[:,2]<3.4))|((p[:,0]>2.9)&(p[:,0]<8.4)&(p[:,1]>.7)&(p[:,1]<2.9)&(p[:,2]>-2.7)&(p[:,2]<2))
FINE={'cast':29.,'cedarLining':35.,'wood':38.,'polished':44.,'deck':32.,'fibre':24.,'wool':34.,'asphalt':22.,'fins':22.,'trim':30.}   # pixels to the metre indoors; about half that outside
def plan(scale=1.):
    t,tri,area,n,lab=patches();c=lab.max()+1;order=np.argsort(lab,kind='stable');st=np.searchsorted(lab[order],np.arange(c+1));uv=np.zeros((len(P),2),f32);TL=np.zeros((len(I),2),i32);TL[kept]=(2,0);rects=[]
    used=np.zeros(len(P),i32)-1;reached=open_air();rng=np.random.default_rng(5);unseen=0
    # a face that runs smoothly into a curve keeps its light at its corners, as the curve does
    mine=np.zeros(len(I),bool);mine[t]=True;other=np.zeros(len(P),bool);other[I[kept&~mine].ravel()]=True;soft=np.bincount(lab,other[tri].any(1),minlength=c)>0
    # somebody has to be able to see it
    kk=np.repeat(np.arange(len(t)),6);r=np.sqrt(rng.random(len(kk)));q=rng.random(len(kk));tp=P[tri[kk]].astype(np.float64);x=tp[:,0]*(1-r)[:,None]+tp[:,1]*(r*(1-q))[:,None]+tp[:,2]*(r*q)[:,None];hit=reached(x,n[kk]);seen_=np.bincount(lab[kk],hit,minlength=c)>0
    for a in range(c):
        j=order[st[a]:st[a+1]];v=np.unique(tri[j]);S=area[j].sum()
        if S<.010 or soft[a]:continue
        if not seen_[a]:unseen+=S;continue
        p=P[v].astype(np.float64);nn=n[j[0]].astype(np.float64);e=P[tri[j]];ed=np.concatenate([e[:,1]-e[:,0],e[:,2]-e[:,1],e[:,0]-e[:,2]]);d=ed[np.linalg.norm(ed,axis=1).argsort()[::-1]]
        # lie along the box's own edge, not its diagonal: the direction that makes the smallest rectangle
        best=None
        for x in d[:6]:
            x=x/np.linalg.norm(x);y=np.cross(nn,x);s=p@x;u=p@y;A=np.ptp(s)*np.ptp(u)
            if best is None or A<best[0]*.999:best=(A,x,y,s.min(),u.min(),np.ptp(s),np.ptp(u))
        _,x,y,s0,u0,w,h=best
        if min(w,h)<.024:continue
        mid=p.mean(0);dens=FINE.get(str(tn[t[j[0]]]),40.)*(1 if inside(mid[None])[0] else .52)*scale
        if min(w,h)<.07:dens*=.6
        W=max(2,int(np.ceil(w*dens))+1);H=max(2,int(np.ceil(h*dens))+1);rects.append((a,W,H,j,v,(p@x-s0)/max(w,1e-9)*(W-1),(p@y-u0)/max(h,1e-9)*(H-1)))
    # shelves, tallest first, one clear pixel between neighbours
    flip=[(r[0],r[2],r[1],r[3],r[4],r[6],r[5]) if r[2]>r[1] else r for r in rects];flip.sort(key=lambda r:(-r[2],-r[1]));X=1;Y=1;row=0
    for a,W,H,j,v,s,u in flip:
        if X+W+1>SIZE:X=1;Y+=row+1;row=0
        assert Y+H+1<=SIZE,'the picture is full: '+str(Y)
        uv[v]=np.c_[X+.5+s,Y+.5+u];TL[t[j]]=(1,0);used[v]=a;X+=W+1;row=max(row,H)
    print('nobody sees',round(unseen),'square metres of it');print('flat faces with a place in the picture',len(flip),'filled to',Y+row,'of',SIZE);return uv,TL,used>=0
