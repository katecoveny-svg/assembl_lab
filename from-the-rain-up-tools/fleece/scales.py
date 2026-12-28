# the scales on a wool fibre, unrolled: across = once round (58 thousandths of a mm), down = 200 thousandths. Which way the surface leans, and how much shade a scale's edge throws
import numpy as np,cv2
from PIL import Image
rng=np.random.default_rng(11);W,H=1536,4096;C,LEN,PITCH=58.1,200.,10.2;a=(np.arange(W)+.5)/W;y=(np.arange(H)+.5)/H*LEN
def ring(n,seed): # smooth closed wave round the fibre
    r=np.random.default_rng(seed);k=np.arange(1,n+1);A=r.normal(0,1,n)/k**1.05;p=r.uniform(0,6.283,n);return (A[:,None]*np.cos(2*np.pi*k[:,None]*a[None]+p[:,None])).sum(0)
N=int(LEN/PITCH);E=[]
for k in range(N):
    e=ring(7,100+k);e=e/np.abs(e).max()*rng.uniform(2.6,4.6);e+=.35*ring(22,500+k)*.5;c=(k+.5+rng.uniform(-.16,.16))*PITCH;E.append(c+e)
E=np.array(E) # free edges, rising; where two cross, the higher scale covers the lower
Y=y[:,None]
lo=np.full((H,W),-1e9);hi=np.full((H,W),1e9);ident=np.zeros((H,W),np.int32)
for s in(-LEN,0,LEN):
    for k in range(N):
        e=E[k][None]+s;b=(e<=Y)&(e>lo);lo=np.where(b,e,lo);ident=np.where(b,k+1,ident);hi=np.where((e>Y)&(e<hi),e,hi)
up=hi-Y;down=Y-lo;L=hi-lo;f=down/L
lift=.52*f**1.4+.20*np.exp(-up/1.1) # it rises to its tip
grain=cv2.GaussianBlur(rng.standard_normal((H,W)).astype(np.float32),(0,0),sigmaX=9,sigmaY=60);grain/=grain.std();g2=cv2.GaussianBlur(rng.standard_normal((H,W)).astype(np.float32),(0,0),sigmaX=30,sigmaY=34);g2/=g2.std()
hgt=lift*(1-.35*np.exp(-L/3))+.035*grain+.07*g2
def blur(m,sx,sy):q=np.vstack([m[-64:],m,m[:64]]);q=np.hstack([q[:,-64:],q,q[:,:64]]);return cv2.GaussianBlur(q.astype(np.float32),(0,0),sigmaX=sx,sigmaY=sy)[64:-64,64:-64]
hgt=blur(hgt,4.2,3.4) # a lip a third of a thousandth of a millimetre wide
dx=(np.roll(hgt,-1,1)-np.roll(hgt,1,1))/(2*C/W);dy=(np.roll(hgt,-1,0)-np.roll(hgt,1,0))/(2*LEN/H)
shade=blur(1-.75*np.exp(-down/.75)*np.clip(L/4,0,1)-.28*np.exp(-down/2.6),2,2);lip=blur(np.exp(-up/.55),2,2)
s=lambda v,m:np.clip(np.sign(v)*np.sqrt(np.minimum(np.abs(v)/m,1))*.5+.5,0,1)
o=np.dstack([s(dx,1.6),s(dy,1.6),np.clip(shade,0,1)]);o=cv2.resize(o.astype(np.float32),(768,2048),interpolation=cv2.INTER_AREA)
Image.fromarray((o*255+.5).astype(np.uint8)).save('/home/claude/wt/rain/from-the-rain-up/light/scales.webp',quality=88,method=6)
import os;print(os.path.getsize('/home/claude/wt/rain/from-the-rain-up/light/scales.webp')//1000,'KB',np.abs(dy).max(),np.abs(dx).max());cv2.imwrite('look/scales.jpg',(o[:900,:,::-1]*255).astype(np.uint8))
