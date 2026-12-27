# corners shut inside a neighbour borrow from the rest of their wall
import numpy as np,gzip
v=np.fromfile('vis.u8',np.uint8).astype(np.float32);I=np.fromfile('idx.u32',np.uint32).reshape(-1,3).astype(np.int64);n=np.fromfile('nrm.f32',np.float32).reshape(-1,3);r=n[:,1]>.5;print('hidden walls',(v[~r]==0).mean().round(3),np.percentile(v[~r],[1,10,50,90]))
E=np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]);E=np.concatenate([E,E[:,::-1]]);k=v>0
for it in range(14):
    if k.all():break
    a,b=E[:,0],E[:,1];q=k[b]&~k[a];s=np.bincount(a[q],v[b[q]],len(v));c=np.bincount(a[q],minlength=len(v));m=(c>0)&~k
    if not m.any():break
    v[m]=s[m]/c[m]*.93;k|=m
print('still',(~k).mean().round(4));v[~k]=70;v=np.clip(v,6,255);np.round(v/4).astype(np.uint8).tofile('vis6.u8');q=np.round(v/4).astype(np.uint8);d=np.diff(q.astype(np.int16),prepend=0).astype(np.uint8);print('KB',len(gzip.compress(q.tobytes(),9))//1024,'delta',len(gzip.compress(d.tobytes(),9))//1024);open('out/light.bin','wb').write(gzip.compress(q.tobytes(),9,mtime=0))
a,b=E[:,0],E[:,1];same=(np.abs(n[a]-n[b]).sum(1)<.05);a,b=a[same],b[same];c=np.bincount(a,minlength=len(v));s=np.bincount(a,v[b],len(v));v=np.where(c>0,.6*v+.4*s/np.maximum(c,1),v)
for st in (6,8,10,13):q=np.round(v/st).astype(np.uint8);print(st,len(gzip.compress(q.tobytes(),9))//1024)
st=10;q=np.round(v/st).astype(np.uint8);open('out/light.bin','wb').write(gzip.compress(q.tobytes(),9,mtime=0));np.clip(q.astype(int)*st,0,255).astype(np.uint8).tofile('vis10.u8')
