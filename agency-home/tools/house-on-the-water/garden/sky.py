# The photographed dusk that lit the rooms, the garden and the boat, and was the picture behind them until ../sky/ took its place.
# Re-laid for the page: more pixels where the camera looks, height straight up to 45 degrees, then squeezed.
import numpy as np,cv2,sys
AZ=float(sys.argv[1]) if len(sys.argv)>1 else 28.;EV=float(sys.argv[2]) if len(sys.argv)>2 else .415
im=cv2.imread('/home/claude/ph/hdr/belfast_16k.hdr',cv2.IMREAD_UNCHANGED)
H,W=im.shape[:2];print(W,H,im.dtype);im=im[:H//2+8].astype(np.float32)
K=2.0;SK=np.sinh(K)
def lay(w,h,ss):
    out=np.zeros((h,w,3),np.float32);bw=w*ss
    s=(np.arange(bw)+.5)/bw*2-1;phi=np.pi*np.sinh(K*s)/SK;u=((phi+np.radians(AZ))/(2*np.pi)+.5)%1*W-.5
    y=(np.arange(h*ss)+.5)/(h*ss);v=1-y;el=np.where(v<.8,v/.8*45,45+(v-.8)/.2*45);vy=(.5-el/180)*H-.5
    U=np.broadcast_to(u.astype(np.float32),(ss*64,bw))
    pad=cv2.copyMakeBorder(im,0,0,64,64,cv2.BORDER_WRAP)
    for j in range(0,h,64):
        n=min(64,h-j);V=np.repeat(vy[j*ss:(j+n)*ss,None].astype(np.float32),bw,1)
        c=cv2.remap(pad,U[:n*ss]+64,V,cv2.INTER_LINEAR);out[j:j+n]=cv2.resize(c,(w,n),interpolation=cv2.INTER_AREA)
    return out
D='/home/claude/assembl_lab/agency-home/showcase/moonrise/sky/';import os
# Two layers: the light itself, small and in 16 bits, and the detail of the cloud on top of it. Smooth sky stays perfectly smooth.
TINT=np.array([.95,1.01,1.035],np.float32);BW,BH=256,64
full=lay(6144,1536,2)*EV*TINT;b=cv2.resize(cv2.GaussianBlur(cv2.copyMakeBorder(full,0,0,96,96,cv2.BORDER_WRAP),(0,0),14)[:,96:-96],(BW,BH),interpolation=cv2.INTER_AREA)
q=np.clip(np.sqrt(b/32)*65535,0,65535).round().astype(np.uint16);q[:,:,::-1].tofile(D+'dusk.bin');b=(q.astype(np.float32)/65535)**2*32;assert (q<65535).all(),b.max()
def up(w,h):
    u=((np.arange(w)+.5)/w*BW-.5).astype(np.float32)+2;v=np.clip((np.arange(h)+.5)/h*BH-.5,0,BH-1).astype(np.float32);p=cv2.copyMakeBorder(b,0,0,2,2,cv2.BORDER_WRAP);return cv2.remap(p,np.repeat(u[None],h,0),np.repeat(v[:,None],w,1),cv2.INTER_LINEAR)
rng=np.random.default_rng(1)
for name,w,h,qv in(('dusk',6144,1536,88),('dusk-s',3072,768,84)):
    c=full if w==6144 else cv2.resize(full,(w,h),interpolation=cv2.INTER_AREA);r=np.log2(np.maximum(c,1e-5)/np.maximum(up(w,h),1e-5));print('beyond range',float((np.abs(r)>1.98).mean()),'std',r.std())
    e=np.clip((.5+r/4)*255+rng.uniform(-.5,.5,r.shape[:2]+(1,)),0,255).round().astype(np.uint8);cv2.imwrite(D+name+'.webp',e,[cv2.IMWRITE_WEBP_QUALITY,qv]);print(name,os.path.getsize(D+name+'.webp')//1024,'KB')
