# Numbers for the browser, packed small: each list keeps the step from one entry to the next, a byte-plane at a time, which gzip then
# squeezes far tighter than the raw values. unfold() in fold.js puts them back.
import numpy as np
def fold(a):
    a=np.ascontiguousarray(a);n=len(a);b=a.reshape(n,-1);w=b.dtype.itemsize;u,s={1:(np.uint8,np.int8),2:(np.uint16,np.int16),4:(np.uint32,np.int32)}[w];v=b.view(u).reshape(n,-1);d=np.empty_like(v);d[0]=v[0];d[1:]=v[1:]-v[:-1]
    z=(d<<np.array(1,u))^(d.view(s)>>(8*w-1)).view(u);return np.concatenate([((z[:,k]>>np.array(8*j,u))&np.array(255,u)).astype(np.uint8) for k in range(v.shape[1]) for j in range(w)]).tobytes(),[n,v.shape[1],w]
def packer(meta):
    buf=bytearray();meta['fold']=[]
    def put(a):
        while len(buf)%4:buf.append(0)
        o=len(buf);a=np.asarray(a)
        if a.dtype.kind=='f' or len(a)<24:buf.extend(a.tobytes());return o
        b,shape=fold(a);buf.extend(b);meta['fold'].append([o,*shape]);return o
    return buf,put
def strata(P,k=12,seed=5):
    # an order in which any first part is spread over the whole, and neighbours in the list are still neighbours on the ground
    n=len(P);r=np.random.default_rng(seed).permutation(n);g=np.empty(n,int);g[r]=np.arange(n)*k//max(n,1);q=np.clip((P-P.min(0))/np.maximum(np.ptp(P,axis=0),1e-6)*1023,0,1023).astype(np.int64);m=np.zeros(n,np.int64)
    for b in range(10):
        for a in range(3):m|=((q[:,a]>>b)&1)<<(3*b+a)
    return np.lexsort((m,g))
