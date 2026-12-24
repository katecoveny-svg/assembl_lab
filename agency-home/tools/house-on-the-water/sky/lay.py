# develops a finished sky and writes it the way the page reads it: python3 lay.py in.f32 W H ../../../showcase/moonrise/sky [84,82]
#   dusk.bin    the broad light, 256 x 64 in 16 bits. It has no cloud in it, so the clouds can be carried over it.
#   dusk.webp   how much brighter or darker, and what colour, everything finer is. dusk-s.webp: the same for a phone.
import numpy as np,cv2,sys,os,subprocess,json
from grade import grade
f,W,H,D=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]+'/';Q=json.loads(sys.argv[5]) if len(sys.argv)>5 else [84,82];os.makedirs(D,exist_ok=True)
full=grade(np.fromfile(f,np.float32).reshape(H,W,3));BW,BH,k,P=256,64,W/6144,360
b=cv2.GaussianBlur(cv2.copyMakeBorder(full,0,0,P,P,cv2.BORDER_WRAP),(0,0),sigmaX=80*k,sigmaY=30*k,borderType=cv2.BORDER_REPLICATE)[:,P:-P];b=cv2.resize(b,(BW,BH),interpolation=cv2.INTER_AREA)
q=np.clip(np.sqrt(b/32)*65535,0,65535).round().astype(np.uint16);q.tofile(D+'dusk.bin');b=(q.astype(np.float32)/65535)**2*32
def up(w,h):
    u=((np.arange(w)+.5)/w*BW-.5).astype(np.float32)+2;v=np.clip((np.arange(h)+.5)/h*BH-.5,0,BH-1).astype(np.float32);p=cv2.copyMakeBorder(b,0,0,2,2,cv2.BORDER_WRAP);return cv2.remap(p,np.repeat(u[None],h,0),np.repeat(v[:,None],w,1),cv2.INTER_LINEAR)
rng=np.random.default_rng(1)
for name,w,h,qv in(('dusk',W,H,Q[0]),('dusk-s',min(W,3072),min(H,768),Q[1])):
    c=full if w==W else cv2.resize(full,(w,h),interpolation=cv2.INTER_AREA);r=np.log2(np.maximum(c,1e-5)/np.maximum(up(w,h),1e-5));e=np.clip((.5+r/4)*255+rng.uniform(-.5,.5,r.shape[:2]+(1,)),0,255).round().astype(np.uint8)
    cv2.imwrite('/tmp/ratio.png',e[:,:,::-1],[cv2.IMWRITE_PNG_COMPRESSION,1])
    # sharp: soft edges between blocks matter more here than anywhere, a sky shows every one
    subprocess.run(['node','-e',"require(process.env.SHARP||'sharp')('/tmp/ratio.png').webp({quality:%d,effort:6,smartSubsample:true,smartDeblock:true}).toFile('%s')"%(qv,D+name+'.webp')],check=True)
    print(name,w,'x',h,os.path.getsize(D+name+'.webp')//1024,'KB, beyond range',float((np.abs(r)>1.98).mean()),'spread',round(float(r.std()),3))
