# Says which part of the build each piece of the house belongs to, so it can go up in order: the hearth, the rooms, the roof, the floor
# above, and last the lamps that hang from the ceiling. Kept in the spare fourth number of every corner's tone.
import json,gzip,sys,numpy as np
from collections import Counter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
sys.path.insert(0,'/home/claude/house')
D='/home/claude/assembl_lab/agency-home/showcase/moonrise/house/'
SITE,HEARTH,ROOMS,ROOF,ABOVE,HUNG=0,1,2,3,4,5
def unfold(b,L):
    b=bytearray(b);a=np.frombuffer(b,np.uint8)
    for at,n,c,w in L:
        f=a[at:at+n*c*w].copy();q=0;out=np.zeros((n,c),np.int64)
        for k in range(c):
            z=np.zeros(n,np.int64)
            for j in range(w):z|=f[q+j*n:q+j*n+n].astype(np.int64)<<(8*j)
            q+=n*w;out[:,k]=np.cumsum((z>>1)^-(z&1))
        t={1:np.uint8,2:np.uint16,4:np.uint32}[w];np.frombuffer(b,t,n*c,at)[:]=(out&((1<<(8*w))-1)).astype(t).reshape(-1)
    return b
def fold(b,L):
    b=bytearray(b)
    for at,n,c,w in L:
        t={1:np.int8,2:np.int16,4:np.int32}[w];v=np.frombuffer(bytes(b[at:at+n*c*w]),t).reshape(n,c).astype(np.int64);bits=8*w;out=[]
        for k in range(c):
            d=np.diff(v[:,k],prepend=0);d=((d+(1<<(bits-1)))&((1<<bits)-1))-(1<<(bits-1));z=((d<<1)^(d>>63))&((1<<bits)-1)
            for j in range(w):out.append(((z>>(8*j))&255).astype(np.uint8))
        b[at:at+n*c*w]=np.concatenate(out).tobytes()
    return b
# it starts from the file pack3.py wrote, kept beside this one, so it can be run again and again
m=json.load(open(D+'house.json'));raw=gzip.decompress(open('/home/claude/house/house.base.pack','rb').read());b=unfold(raw,m['fold'])
assert bytes(fold(b,m['fold']))==bytes(raw),'folding does not come back the same'
A={}
for q,f in enumerate(m['finishes']):
    n=f['count'];P=np.frombuffer(bytes(b[f['pos']:f['pos']+n*8]),np.int16).reshape(-1,4)[:,:3]*m['scale'];I=np.frombuffer(bytes(b[f['idx']:f['idx']+f['index']*(4 if f['wide'] else 2)]),np.uint32 if f['wide'] else np.uint16).reshape(-1,3).astype(int)
    # corners at the same place are the same corner
    _,w=np.unique(np.round(P*1000/2).astype(int),axis=0,return_inverse=True);w=w.reshape(-1);g=coo_matrix((np.ones(len(I)*2),(np.r_[w[I[:,0]],w[I[:,1]]],np.r_[w[I[:,1]],w[I[:,2]]])),shape=(w.max()+1,)*2)
    _,lab=connected_components(g,directed=False);lab=lab[w];k=lab.max()+1
    lo=np.full((k,3),1e9);hi=-lo
    for a in range(3):np.minimum.at(lo[:,a],lab,P[:,a]);np.maximum.at(hi[:,a],lab,P[:,a])
    kind=np.full(k,ROOMS);nm=f['name']
    for i in range(k):
        l,h=lo[i],hi[i];mid=(l+h)/2
        flat=h[1]<1.115 and nm in('oak','deck','stone','bronze','core')
        if nm in('concrete','bluestone') or l[1]<.99 or h[1]<1.06 or flat and nm!='bronze' and nm!='core':kind[i]=SITE
        elif nm=='core' and h[1]<1.07:kind[i]=SITE
        elif -4.62<l[0] and h[0]<-2.3 and -2.75<l[2] and h[2]<1.95 and nm in('boardmark','black','core','log','stone') and not(nm=='black' and l[1]>2.6):kind[i]=HEARTH
        elif nm=='log' and l[0]>-3.6 and h[0]<-2.5 and l[1]>1.5 and h[1]<2.2:kind[i]=HEARTH
        elif l[1]>=4.485:kind[i]=ABOVE
        elif l[1]>=4.10 and h[1]<=4.52:kind[i]=ROOF
        elif h[1]>4.6 and l[1]>4.3:kind[i]=ABOVE
        elif l[1]>2.6 and h[1]<4.2 and (abs(mid[0]+6.95)<1.2 and abs(mid[2]-.4)<.35 or 5.7<l[0] and h[0]<8.3 and abs(mid[2]+.53)<.2):kind[i]=HUNG
    if nm=='glass':kind=np.where(lo[:,1]>4.4,ABOVE,ROOMS)
    if nm in('shade','bulb'):
        # the lamp over the sofa has a smaller, shallower shade than it was first given
        for i in range(k):
            c=(lo[i]+hi[i])/2
            if abs(c[0]-2.1)<.1 and abs(c[2]+1.45)<.1 and c[1]<4:
                z=lab==i;v=np.frombuffer(b,np.int16,n*4,f['pos']).reshape(-1,4);t=np.array([2.1,3.18,-1.45]);v[z,:3]=np.round((t+(P[z]-t)*([.74,.80,.74] if nm=='shade' else [.8,.8,.8]))/m['scale']).astype(np.int16)
    A[nm+str(q)]=(lo,hi,kind)
    t=np.frombuffer(b,np.uint8,n*4,f['tone']).reshape(-1,4);t[:,3]=kind[lab]*40
    c=Counter(kind.tolist());print(f"{nm:14s}",{['site','hearth','rooms','roof','above','hung'][j]:c[j] for j in sorted(c)},'spans' if ((hi[:,1]>4.6)&(lo[:,1]<4.1)&(kind==ROOMS)).any() else '')
if 'write' in sys.argv:
    out=gzip.compress(bytes(fold(b,m['fold'])),9,mtime=0);open(D+'house.pack','wb').write(out);print('written',len(out)//1024,'KB')
