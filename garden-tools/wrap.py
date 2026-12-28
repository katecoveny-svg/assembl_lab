# wrap.py  writes everything the garden page draws as small numbers. python3 wrap.py [yard] [plants] [bush] [air] [lawn] [mirror]
import sys,json,math,os;sys.path.insert(0,'/home/claude/thirty/make');sys.path.insert(0,'/home/claude/garden/make')
import numpy as np,pack as tp
D='/home/claude/garden/data/';OUT='/home/claude/wt/thirty/garden/light/';tp.O=OUT;write,sq,order,renum=tp.write,tp.sq,tp.order,tp.renum
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
i16=lambda a,k:np.round(a/k*32767).astype(np.int16);i8=lambda a:np.clip(np.round(np.asarray(a)*127),-127,127).astype(np.int8);u8=lambda a:np.clip(np.asarray(a)*255+.5,0,255).astype(np.uint8)
def yard():
    M=json.load(open(D+'mats.json'));H=np.load(D+'yard.npz');P,N,U,C,m,r,I=[H[k] for k in('p','n','u','c','m','r','i')];I=I[np.load(D+'seen.npy')];G={'boards':['cedar','door'],'wood':['deck','soffit','teak','fence'],'steel':['roof','flash','black','metal'],'inside':['paint','oak','cloth','rug','stone','lacquer','tile','thing','concrete','core']};tm=m[I[:,0]];gi=[];new=[]
    for g,ks in G.items():q=I[np.isin(tm,[M[k] for k in ks])];new.append(order(P,q));gi.append(len(q))
    I=np.concatenate(new);I,o=renum(I,len(P));P,N,U,C,m,r=P[o],N[o],U[o],C[o],m[o],r[o];lo,hi=P.min(0),P.max(0);ul,uh=U.min(0),U.max(0);pos=np.clip((P-lo)/(hi-lo)*65535+.5,0,65535).astype(np.uint16);r16=np.clip(r*65535,0,65535).astype(np.uint32);mark=np.stack([m,r16>>8,r16&255,0*m],1).astype(np.uint8);uv=np.clip((U-ul)/(uh-ul)*65535+.5,0,65535).astype(np.uint16)
    A=dict(pos=(pos,3,1),nor=(i8(N),3,1),mark=(mark,4,1),uv=(uv,2,1),col=(sq(C),3,1),idx=(I.astype(np.uint32).reshape(-1,1),1,2));L=np.load(D+'yard_light.npz');top=float(L['top']);E=L['E'][None][:,o].astype('f4');e=np.sqrt(np.clip(E/top,0,1));y=(e[...,0]+2*e[...,1]+e[...,2])/4;A['ly']=(np.round(y*255/3).astype(np.uint8).T,1,1);yy=np.maximum(np.round(y*255/3)*3/255,.012);A['lb']=(np.clip(np.round((e[...,2]-y)/yy*32),-127,127).astype(np.int8).T,1,1);A['lr']=(np.clip(np.round((e[...,0]-y)/yy*32),-127,127).astype(np.int8).T,1,1)
    g=np.load('/home/claude/thirty/data/glass.npz');A['gwall']=(g['wall'].astype('<f4').reshape(-1,3),3,0);write('yard',A,dict(n=len(P),lo=lo.tolist(),size=(hi-lo).tolist(),uv=[*ul.tolist(),*(uh-ul).tolist()],groups=dict(zip(G,gi)),mats=M,light=top,ages=[0]));print('corners',len(P),'triangles',len(I))
Z2Y=np.array([[1.,0,0],[0,0,1],[0,-1,0]])
def open_sky(P,N,T):
    # how much of an even sky each corner of a plant can see past the rest of it, from both its faces
    import glow,ctypes as Ct
    lib,f4,ptr=glow.lib,glow.f4,glow.ptr;g=np.array([[-9,-.01,-9],[9,-.01,-9],[9,-.01,9],[-9,-.01,9]],float);n=len(P);p=f4(np.concatenate([P,g]));t=np.ascontiguousarray(np.concatenate([T,[[n,n+2,n+1],[n,n+3,n+2]]]),'i4');K=np.zeros(len(t),'i4');al=np.zeros((len(t),3),'f4');fl=np.zeros(len(t),'u1');one=np.ones((4,8,3),'f4');z=f4([0,0,0]);lib.build(ptr(p),ptr(t),ptr(K),len(t));lib.scene(ptr(al),ptr(fl),ptr(z),ptr(glow.SD),ptr(one),8,4);a=glow.faces(P+N*.002,N,96,9.,3)[:,0]+glow.faces(P-N*.002,-N,96,9.,4)[:,0];lib.drop();return np.clip(a,0,1)
def leaves_first(T,n,seed=1):
    # whole leaves shuffled, so that a part of the list is a thinner plant and not half of one
    from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
    e=np.concatenate([T[:,[0,1]],T[:,[1,2]]]);_,l=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)),directed=False);c=l[T[:,0]];r=np.random.default_rng(seed).random(c.max()+1);return T[np.argsort(r[c],kind='stable')]
def kind(A,kinds,k,P,N,C,T,uv=None,side=None,bake=True,up=True,shuffle=True):
    P,N,C,T=np.asarray(P,float),unit(np.asarray(N,float)),np.asarray(C,float).copy(),np.asarray(T,int);side=None if side is None else np.asarray(side,float)
    if up:P,N=P@Z2Y.T,N@Z2Y.T;side=None if side is None else side@Z2Y.T
    if bake:a=open_sky(P,N,T);C[:,3]=np.clip(a,.02,1)
    if shuffle:T=leaves_first(T,len(P))
    T,o=renum(T,len(P));P,N,C=P[o],N[o],C[o];kk=float(np.abs(P).max());A['p_'+k]=(i16(P,kk),3,1);A['n_'+k]=(i8(N),3,1);A['c_'+k]=(np.concatenate([sq(C[:,:3]),u8(C[:,3:])],1),4,1);A['x_'+k]=(T.astype(np.uint16 if len(P)<65536 else np.uint32),3,1);kinds[k]=dict(k=kk,v=len(P),t=len(T))
    if uv is not None:A['u_'+k]=(np.round(np.asarray(uv)[o]*16384).astype(np.int16),2,1)
    if side is not None:A['s_'+k]=(i8(side[o]),3,0)
def sprig_shade(rows,size):
    # how much of the sky the rest of the tree leaves to each shoot, half way through its life
    import glow
    lib,f4,ptr=glow.lib,glow.f4,glow.ptr;v=np.concatenate(rows);mid=np.clip(v[:,10]+(np.minimum(v[:,11],16)-v[:,10])*.5,0,15.9);O=np.ones(len(v));q=v[:,3:7];rot=lambda q,w:(lambda t:w+q[:,3:]*t+np.cross(q[:,:3],t))(2*np.cross(q[:,:3],np.broadcast_to(w,(len(q),3))));c=v[:,:3]+rot(q,np.array([0,.09,.01]))*v[:,13:14];sz=size*v[:,13]
    for a in np.arange(0,16,1.):
        j=np.nonzero((mid>=a)&(mid<a+1))[0]
        if not len(j):continue
        y=a+.5;al=np.nonzero((v[:,10]<=y)&(v[:,11]>y))[0]
        if len(al)<20:O[j]=1;continue
        e=rot(q[al],np.array([1.,0,0]))*sz[al,None];f=rot(q[al],np.array([0,1.,0]))*sz[al,None];h=rot(q[al],np.array([0,0,1.]))*sz[al,None];P=[];k=c[al]
        for x,z in((e,f),(f,h)):P.append(np.stack([k-x*.62,k+z*.62,k+x*.62,k-z*.62],1))
        P=np.concatenate(P).reshape(-1,3);b=np.arange(0,len(P),4);I=np.stack([b,b+1,b+2,b,b+2,b+3],1).reshape(-1,3);n=len(P);g=np.array([[-9,-.01,-9],[9,-.01,-9],[9,-.01,9],[-9,-.01,9]]);p=f4(np.concatenate([P,g]));t=np.ascontiguousarray(np.concatenate([I,[[n,n+2,n+1],[n,n+3,n+2]]]),'i4');K=np.zeros(len(t),'i4');A_=np.zeros((len(t),3),'f4');fl=np.zeros(len(t),'u1');one=np.ones((4,8,3),'f4');lib.build(ptr(p),ptr(t),ptr(K),len(t));lib.scene(ptr(A_),ptr(fl),ptr(f4([0,0,0])),ptr(glow.SD),ptr(one),8,4);out=c[j]+rot(q[j],np.array([0,.03,.05]));a_,_=glow.around(out,110,9.,2);lib.drop();O[j]=np.clip(a_[:,0]*2.3,.03,1)
    return np.split(O,np.cumsum([len(r) for r in rows])[:-1])
def plants():
    import flora,trees,nz,fronds,pohu
    A={};kinds={};F=flora.shapes()
    for k,v in F.items():P,N,C,T=v['s'];kind(A,kinds,k,P,N,C,T,v['uv'],v['side'],bake=v['uv'] is None)
    # what the trees are made of. these keep the way they were drawn: each one's own turn stands it up
    P,N,C,T=[np.asarray(q) for q in nz.several(pohu.leafy(5,7),3,1)];kind(A,kinds,'po_0',P,N,C,T,up=False,bake=False);P,N,C,T=[np.asarray(q) for q in nz.several(pohu.leafy(15,6),3,2)];kind(A,kinds,'po_1',P,N,C,T,up=False,bake=False);P,N,C,T=[np.asarray(q) for q in nz.several(pohu.leafy(5,3,.088,.30,2),3,1)];kind(A,kinds,'ps',P,N,C,T,up=False,bake=False)
    for j in(0,1):P,N,C,T=[np.asarray(q) for q in nz.several(trees.kowhaisprig(1+j*10,6 if j else 4),2,3+j)];kind(A,kinds,'kw_%d'%j,P,N,C,T,up=False,bake=False)
    P,N,C,T=trees.kowhaisprig(4,3);kind(A,kinds,'ks',P,N,C,T,up=False,bake=False)
    for k in('pf','pfd'):P,N,C,T,U=fronds.SHAPES[k];C=C.copy();st=C[:,3]<0;C[:,:3]=np.where(st[:,None],C[:,:3],C[:,:3]*.68);C[:,3]=np.where(st,0,.05+.95*C[:,3]);kind(A,kinds,k,P,N,C,T,U,up=False,bake=False)
    kind(A,kinds,'nk',*nz.SHAPES['nk'],up=False,bake=False);kind(A,kinds,'tk',*nz.tikouka(),up=False,bake=False)
    P=[];N=[];T=[];UV=[] # a brush of pōhutukawa flowers: a round head seen from above and one from the side, crossed
    def quad(o,x,y,n,u0,u1,w,h):
        b=len(P)
        for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1)):P.append(np.array(o)+np.array(x)*sx*w+np.array(y)*sy*h);N.append(unit(np.array(P[-1])*8+np.array(n)*.6));UV.append((u0+(u1-u0)*(sx+1)/2,1-(sy+1)/2))
        T.extend([[b,b+1,b+2],[b,b+2,b+3]])
    quad((0,0,.018),(1,0,0),(0,1,0),(0,0,1),0,.5,.075,.075)
    for w in(0,1.047,2.094):quad((0,0,.022),(np.cos(w),np.sin(w),0),(0,0,1),(0,0,1),.5,1,.078,.078)
    P=np.array(P)[:,[0,2,1]]*[1,1,-1];N=np.array(N)[:,[0,2,1]]*[1,1,-1];kind(A,kinds,'fl',P,N,np.ones((len(P),4)),T,UV,up=False,bake=False,shuffle=False)
    S={}
    for s,t in trees.all_().items():
        o=S[s]=dict(parts={});ks=list(t.I);rows=[np.array(t.I[k],float) for k in ks]
        if s in('pohutukawa','kowhai'):sh=sprig_shade(rows,.15 if s=='pohutukawa' else .115)
        else:sh=[np.ones(len(r)) for r in rows]
        for k,v,a in zip(ks,rows,sh):
            q=np.argsort(v[:,10],kind='stable');v,a=v[q],a[q];g=s[:3]+'_'+k;b=v[:,[0,1,2,7,8,9]];lo,hi=b.min(0),np.maximum(b.max(0),b.min(0)+1e-3);A['i_'+g]=(np.clip((b-lo)/(hi-lo)*65535+.5,0,65535).astype(np.uint16),6,1);A['q_'+g]=(i8(v[:,3:7]),4,0);t_=np.stack([np.clip((v[:,10]+7)/40,0,1),np.clip((v[:,11]+7)/110,0,1),v[:,12]/3,v[:,13]/3,v[:,14]/20,np.clip((v[:,15]+6)/26,0,1)],1);A['t_'+g]=(np.clip(t_*65535+.5,0,65535).astype(np.uint16),6,1);A['a_'+g]=(np.clip(a*200+.5,0,255).astype(np.uint8).reshape(-1,1),1,0);o['parts'][k]=dict(n=len(v),lo=lo.tolist(),size=(hi-lo).tolist())
        rp=np.concatenate([r[0] for r in t.R]);rr=np.concatenate([r[1] for r in t.R]);ry=np.concatenate([r[2] for r in t.R]);rn=np.array([[len(r[0]),r[3]] for r in t.R]);lo,hi=rp.min(0),np.maximum(rp.max(0),rp.min(0)+1e-3);g=s[:3];A['rp_'+g]=(np.clip((rp-lo)/(hi-lo)*65535+.5,0,65535).astype(np.uint16),3,1);A['rr_'+g]=(np.clip(np.sqrt(rr/.5)*65535,0,65535).astype(np.uint16).reshape(-1,1),1,1);A['ry_'+g]=(np.clip((ry+7)/40*65535,0,65535).astype(np.uint16).reshape(-1,1),1,1);A['rn_'+g]=(rn.astype(np.uint16),2,0);o['ring']=dict(lo=lo.tolist(),size=(hi-lo).tolist())
    write('plants',A,dict(kinds=kinds,trees=S));print({k:(v['v'],v['t']) for k,v in kinds.items()})
def bush():
    import place
    keep=np.load;V=np.load('/home/claude/thirty/data/bush.npy',allow_pickle=True);tp.D=D;np.save(D+'bush.npy',V,allow_pickle=True);np.savez(D+'plan.npz',old=place.OLD,new=place.OLD[:1]);tp.trees()
def air():
    F=np.load(D+'air.npz');top=float(max(np.percentile(F['s0'],99.9),np.percentile(F['w0'],99.9)));q=lambda a:u8(np.sqrt(np.clip(a/top,0,1)));d=lambda b:i8(np.clip(b,-1.99,1.99)/2);write('air',{k:((q if k[1]=='0' else d)(F[k]).reshape(-1,3),3,1) for k in('s0','s1','b0','b1','w0','w1')},dict(near=json.loads(str(F['near'])),wide=json.loads(str(F['wide'])),top=top))
def lawn():
    F=np.load(D+'lawn.npz');top=float(F['S'].max());x0,z0,c,nx,nz=F['grid'].tolist();write('lawn',{k:(u8(np.sqrt(np.clip(F[n]/top,0,1))).reshape(-1,3),3,1) for k,n in(('s','S'),('b','B'))},dict(grid=[x0,z0,c,int(nx),int(nz)],top=top))
def mirror():tp.D=D;tp.mirror()
if __name__=='__main__':
    for a in sys.argv[1:] or ['yard','plants','bush','air','lawn','mirror']:print('--',a);globals()[a]()
