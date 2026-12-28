# the shapes the pictures are laid on, and the jumper: python3 export.py OUT
import sys,gzip,os
from room import *
import fast_simplification as fs
OUT=sys.argv[1];S=reset(64,64,1);build(S,jumper=False);dg=bpy.context.evaluated_depsgraph_get()
def grab(o):
    e=o.evaluated_get(dg);me=e.to_mesh();me.calc_loop_triangles();v=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',v);t=np.empty(len(me.loop_triangles)*3,np.int32);me.loop_triangles.foreach_get('vertices',t);v=v.reshape(-1,3);M=np.array(o.matrix_world);v=v@M[:3,:3].T+M[:3,3];return np.stack([v[:,0],v[:,2],-v[:,1]],1)*1000,t.reshape(-1,3)
skip={'floor','ceiling','left','back','right a','right b','right c','door bar','door bar.001','ball'}
want={'jug':3000,'mug':1800,'stems':None,'jug handle':700,'mug handle':600,'rail':200,'hook':700,'hanger':900,'tail':900,'needle-1':400,'needle1':400}
out={'room':[],'props':[]}
for n,(o,p) in OBJ.items():
    if n in skip or n.startswith('right') or n.startswith('door'):continue
    if n=='ball core':continue
    v,t=grab(o)
    n0=n.rstrip('+')
    if n0 in want and want[n0] and len(t)>want[n0]:v,t=fs.simplify(v.astype(np.float32),t.astype(np.int32),target_count=want[n0])
    out[p].append((v,t));print(n,len(t),end='; ')
# the ball as one round thing; the wound yarn is in the picture
import trimesh
s=trimesh.creation.icosphere(3,58.6);out['props'].append((s.vertices+np.array([-430.,SILL_+57,-292.]) if 'SILL_' in globals() else s.vertices+np.array([-430.,640+57,-292.]),s.faces))
print()
def pack(b,n):open(f'{OUT}/{n}.pack','wb').write(gzip.compress(b,9));print(n,os.path.getsize(f'{OUT}/{n}.pack')//1000,'KB')
zz=lambda d:((d<<1)^(d>>31)).astype(np.uint32);planes=lambda a,k:b''.join(((a>>(8*i))&255).astype(np.uint8).tobytes() for i in range(k));dl=lambda a:np.diff(a,axis=0,prepend=0)
def order(v,t):
    q=((v[t].mean(1)-v.min(0))/(np.ptp(v,axis=0).max()+1e-6)*1023).astype(np.uint64);o=np.zeros(len(t),np.uint64)
    for b in range(10):
        for k in range(3):o|=((q[:,k]>>np.uint64(b))&np.uint64(1))<<np.uint64(3*b+k)
    t=t[np.argsort(o)];u,f=np.unique(t.ravel(),return_index=True);od=u[np.argsort(f)];new=np.full(len(v),-1);new[od]=np.arange(len(od));return od,new[t]
def mesh(v,t,extra=(),step=.05):
    od,t=order(v,t);v=v[od];lo=v.min(0);q=np.round((v-lo)/step).astype(np.int64);assert q.max()<65536*8;hi=np.maximum.accumulate(np.r_[-1,t.ravel()])[:-1];code=(hi+1-t.ravel()).astype(np.uint32)
    b=np.array([len(v),len(t)],np.uint32).tobytes()+np.r_[lo,step].astype(np.float32).tobytes()+planes(zz(dl(q).T.ravel()),3)+planes(code,3)
    for e in extra:b+=planes(zz(dl(e[od]).T.ravel()),2)
    return b
def join(L):n=0;V=[];T=[];[ (V.append(v),T.append(t+k)) for (v,t),k in zip(L,np.cumsum([0]+[len(v) for v,_ in L])[:-1]) ];return np.concatenate(V),np.concatenate(T)
a=mesh(*join(out['room']),step=.1);b=mesh(*join(out['props']));pack(np.array([len(a),len(b)],np.uint32).tobytes()+a+b,'room')
d=np.load('/home/claude/rain/jumper/jumper.npz');L=np.load('jumper_light.npy');v=d['v'].astype(float)-d['chest'];cf=d['cf'];uv=d['uv'];n=d['n']
# the light, smoothed a little over the cloth
from scipy.sparse import coo_matrix
t=d['t'];e=np.r_[t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]];A=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(len(v),)*2).tocsr();A.data[:]=1;dgr=np.asarray(A.sum(1)).ravel()[:,None]
# dark where cloth lies against cloth: let it take its neighbours' light, dimmed, so no black shows at a gap
low=L.max(1)<.02;K=L.copy();k=(~low).astype(float)
for _ in range(60):
    if not (k==0).any():break
    s_=A@(K*k[:,None]);w_=A@k;new=(k==0)&(w_>0);K[new]=s_[new]/w_[new][:,None]*.93;k[new]=1
L=np.where(low[:,None],np.maximum(K*.55,.03),L)
for _ in range(2):L=(L+(A@L)/dgr)/2
lt=np.round(np.sqrt(np.clip(L/1.3,0,1))*4095).astype(np.int64);uq=np.round((uv-np.array([cf[0]/1.62,cf[1]/1.17]))*64).astype(np.int64);nq=np.round(n*511).astype(np.int64);rq=np.round(d['rib']*255).astype(np.int64)
pack(mesh(v,t,[lt,uq,nq,rq[:,None]],step=.02),'jumper');print('jumper',len(v),len(t),'chest light',L[np.argsort(np.linalg.norm(v,axis=1))[:40]].mean(0),'at',(HANG+turn(d['chest'])).round(1),'normal',d['cn'],'flat',cf)
