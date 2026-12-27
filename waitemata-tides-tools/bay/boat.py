# the homepage's boat, made light enough to lie at anchor a few hundred metres off
import json,numpy as np,fast_simplification as fs
J=json.load(open('/tmp/bay/boat.json'));F=J['fin'];S={}
for q in J['parts']:
    P=np.array(q['p'],np.float32).reshape(-1,3);I=np.array(q['i'],np.int64).reshape(-1,3);M=np.array(q['m']).reshape(4,4).T
    groups=q['g'] or [dict(start=0,count=I.size,materialIndex=0)]
    insts=[np.array(q['inst'][k:k+16]).reshape(4,4).T for k in range(0,len(q['inst']),16)] if q['inst'] else [np.eye(4)]
    for g in groups:
        f=q['f'][g['materialIndex']] if q['g'] else q['f'][0];T=I[g['start']//3:(g['start']+g['count'])//3]
        if not len(T):continue
        for N in insts:
            W=M@N;v=(np.c_[P,np.ones(len(P))]@W.T)[:,:3];S.setdefault(f,[]).append((v,T))
tot=0;V=[];C=[];X=[];base=0
for f,L in sorted(S.items()):
    v=np.concatenate([a for a,_ in L]);o=np.cumsum([0]+[len(a) for a,_ in L[:-1]]);t=np.concatenate([b+k for (_,b),k in zip(L,o)])
    # weld, then thin out
    g_=.02 if F[f].get('h') else .055;v=np.round(v/g_)*g_ if not F[f].get('h') else v;k=np.round(v/g_*(1 if not F[f].get('h') else 4)).astype(np.int64);u,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);v=v[ix];t=inv.reshape(-1)[t];t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
    n=len(t);keep=.16 if F[f].get('h') else min(1,.10*(9000/max(n,1))**.25)
    if n>150:v,t=fs.simplify(v.astype(np.float32),t.astype(np.int32),target_reduction=1-keep,agg=8,lossless=False) if False else fs.simplify(v.astype(np.float32),t.astype(np.int32),target_count=max(60,int(n*keep)),agg=8)
    c=np.array(F[f]['c']);print(f,F[f]['k'],np.round(c,2),n,'->',len(t));tot+=len(t)
    if F[f].get('t') and F[f]['k']!='basic':c=np.array([.02,.03,.04])
    # flat corners: each face keeps its own normal
    a=v[t].reshape(-1,3);nn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]);l=np.linalg.norm(nn,axis=1,keepdims=True);ok=l[:,0]>1e-7;nn=nn/np.maximum(l,1e-9)
    if F[f].get('h'): # the hull is one smooth skin
        vn=np.zeros_like(v);[np.add.at(vn,t[:,i],nn*l) for i in range(3)];vn/=np.maximum(np.linalg.norm(vn,axis=1,keepdims=True),1e-9);N=vn[t].reshape(-1,3)
    else:N=np.repeat(nn,3,0)
    m=np.repeat(ok,3);V.append(a[m]);C.append(np.repeat(np.r_[c,1 if F[f].get('h') else (.5 if (F[f].get('r') or 1)<.3 else 0)][None],m.sum(),0));X.append(N[m])
V=np.concatenate(V);C=np.concatenate(C);X=np.concatenate(X);q=np.round(V/.01).astype(np.int16);rec=np.concatenate([q,(np.round(X*7)*18).astype(np.int16),np.round(np.clip(C,0,1)*255).astype(np.int16)],1)
key,ix,inv=np.unique(rec,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);print('triangles',tot,'corners',len(rec),'kept',len(key))
assert len(key)<65536
out=np.array([len(key),len(inv)],np.uint32).tobytes()+key[:,:3].astype(np.int16).tobytes()+key[:,3:6].astype(np.int8).tobytes()+key[:,6:10].astype(np.uint8).tobytes()+inv.astype(np.uint16).tobytes()
import gzip;z=gzip.compress(out,9,mtime=0);open('/home/claude/ph/tides/boat.bin','wb').write(z);print(len(out),len(z))
