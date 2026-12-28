# writes the page's picture files: python3 pack.py OUT
import numpy as np,cv2,sys,gzip,os
from PIL import Image
OUT=sys.argv[1];os.makedirs(OUT,exist_ok=True);D='/home/claude/rain/data/'
def webp(a,n,q):Image.fromarray(a).save(f'{OUT}/{n}.webp',quality=q,method=6);print(n,a.shape,os.path.getsize(f'{OUT}/{n}.webp')//1000,'KB')
def pack(a,n):
    open(f'{OUT}/{n}.pack','wb').write(gzip.compress(a.tobytes(),9));print(n,a.shape,a.dtype,os.path.getsize(f'{OUT}/{n}.pack')//1000,'KB')
what=sys.argv[2:] or ['hill','sky','mesh']
if 'hill' in what:
    a=np.fromfile(D+'polar.rgb',np.uint8).reshape(4096,4096,3);s=np.fromfile(D+'polar.sun',np.uint8).reshape(4096,4096);webp(a,'hill',74);webp(cv2.resize(a,(2048,2048),interpolation=cv2.INTER_AREA),'hill-s',72);b=np.fromfile(D+'disc.rgb',np.uint8).reshape(2048,2048,3);t=np.fromfile(D+'disc.sun',np.uint8).reshape(2048,2048);webp(b,'disc',76);webp(cv2.resize(b,(1024,1024),interpolation=cv2.INTER_AREA),'disc-s',74)
    webp(np.dstack([cv2.resize(s,(1024,1024),interpolation=cv2.INTER_AREA),cv2.resize(t,(1024,1024),interpolation=cv2.INTER_AREA),np.zeros((1024,1024),np.uint8)]),'sunlit',70)
if 'sky' in what:
    p=np.load(D+'panel.npy').astype(np.float32);e=np.sqrt(np.clip(p,0,1.05)/1.05);webp((e*255+.5).astype(np.uint8),'sky',84);webp((cv2.resize(e,(2048,656),interpolation=cv2.INTER_AREA)*255+.5).astype(np.uint8),'sky-s',84)
    f=np.fromfile(D+'sky.f32',np.float32).reshape(512,1024,3);g=cv2.resize(f,(256,128),interpolation=cv2.INTER_AREA);pack(np.dstack([g,np.ones((128,256,1),np.float32)]).astype(np.float16),'dome')
if 'mesh' in what:
    W,H=1024,768;h=np.fromfile(D+'polar.hgt',np.float32).reshape(H+1,W+1);deg=np.fromfile(D+'deg.f32',np.float32);rad=np.fromfile(D+'rad.f32',np.float32)
    # heights as whole decimetres near and coarser far off would show steps: keep 16 bits against the row's own range
    lo=h.min(1);hi=h.max(1);q=np.round((h-lo[:,None])/(hi-lo)[:,None]*65535).astype(np.uint16);d=np.diff(q.astype(np.int32),axis=1,prepend=0).astype(np.int16).view(np.uint8).reshape(H+1,W+1,2);pack(np.concatenate([d[...,0],d[...,1]]),'land')
    np.concatenate([np.interp(np.arange(W+1)/W*4096,np.arange(4097),deg),np.interp(np.arange(H+1)/H*4096,np.arange(4097),rad),lo,hi]).astype(np.float32).tofile(D+'axes.f32');pack(np.fromfile(D+'axes.f32',np.float32),'axes')
    g=np.fromfile(D+'disc.hgt',np.float32);q=np.round((g+80)/160*65535).astype(np.int32).reshape(281,281);d=np.diff(q,axis=1,prepend=0).astype(np.int16).view(np.uint8).reshape(281,281,2);pack(np.concatenate([d[...,0],d[...,1]]),'slope')
