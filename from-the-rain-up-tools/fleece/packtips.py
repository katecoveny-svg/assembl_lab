import numpy as np,cv2,os,sys
from PIL import Image
a=np.load('tips.npy')[...,::-1].astype(np.float32);h=np.load('tips_h.npy');n=int(sys.argv[2]) if len(sys.argv)>2 else 1024
a=np.minimum(a,np.percentile(a,99.6));a=a/a.mean((0,1));N=a.shape[0];mm=N/60
wrap=lambda g,s:cv2.GaussianBlur(np.tile(g,(3,3)),(0,0),s)[N:2*N,N:2*N]
# how bright, split into what the eye sees as hairs, as locks, as staples, and as slow drift; the drift goes, the staples stay
l=np.log(np.maximum(a@np.array([.3,.55,.15],np.float32),.03));b1,b2,b3=wrap(l,.35*mm),wrap(l,1.5*mm),wrap(l,7*mm);L=(l-b1)*.50+(b1-b2)*.62+(b2-b3)*1.15
# cracks between the staples, from how the tops stand
H=cv2.resize(h,(N,N),interpolation=cv2.INTER_CUBIC);d=wrap(H,.5*mm)-wrap(H,3.2*mm);L=L+np.clip(d,-3.2,.8)*.21
g=np.exp(L);tint=a/np.maximum((a@np.array([.3,.55,.15],np.float32)),.03)[...,None];tint=np.stack([wrap(tint[...,k],.25*mm) for k in range(3)],-1);tint=1+(tint-tint.mean((0,1)))*.55
o=g[...,None]*tint;o=o/o.mean((0,1));o=cv2.resize(o.astype(np.float32),(n,n),interpolation=cv2.INTER_AREA);z=np.clip((cv2.resize(h,(n,n),interpolation=cv2.INTER_CUBIC)-70)/20,0,1);e=np.clip(o/8,0,1)**.5
Image.fromarray(np.dstack([e*255+.5,z*255]).astype(np.uint8)).save(sys.argv[1]+'/tips.webp',quality=78,method=6,exact=True);print(os.path.getsize(sys.argv[1]+'/tips.webp')//1000,'KB',np.percentile(o,[1,50,99]),z.mean());cv2.imwrite('/home/claude/rain/look/tipso.jpg',np.clip((o[...,::-1]*.16)**.45*255,0,255).astype(np.uint8))
