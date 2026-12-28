# peep.py  a quick traced picture of plants, to judge their shape and colour. python3 peep.py out.jpg kind kind ...
import sys,math,time;sys.path.insert(0,'/home/claude/garden/make');sys.path.insert(0,'/home/claude/thirty/make')
import numpy as np,glow,ctypes as C
from glow import lib,f4,ptr,SKY,SL,SD
KEEP=[]
def build(P,I,A,F):
    global KEEP
    P=f4(P);I=np.ascontiguousarray(I,'i4');A=f4(A);F=np.ascontiguousarray(F,'u1');K=np.zeros(len(I),'i4')
    if KEEP:lib.drop()
    lib.build(ptr(P),ptr(I),ptr(K),len(I));lib.scene(ptr(A),ptr(F),ptr(SL),ptr(SD),ptr(SKY),SKY.shape[1],SKY.shape[0]);KEEP=[P,I,A,F,K]
def shot(eye,to,up,w,h,m=24,seed=1,shift=0.):
    e=np.array(eye,float);d=np.array(to,float)-e;d/=np.linalg.norm(d);r=np.cross(d,[0,1.,0]);r/=np.linalg.norm(r);u=np.cross(r,d);t=math.tan(math.radians(up/2));y,x=np.meshgrid((1-2*(np.arange(h)+.5)/h)*t+shift,(2*(np.arange(w)+.5)/w-1)*t*w/h,indexing='ij');D=d+r*x[...,None]+u*y[...,None];D/=np.linalg.norm(D,axis=-1,keepdims=True);D=f4(D.reshape(-1,3));P=f4(np.broadcast_to(e,D.shape));O=np.zeros_like(D);V=np.zeros(len(D),'f4');lib.gaze(ptr(P),ptr(D),len(D),m,C.c_float(t/h*1.1),C.c_float(12.),ptr(O),ptr(V),seed);return O.reshape(h,w,3)
def tone(c,ex=1.):
    x=np.maximum(c*ex*.62,0);y=np.clip(x*(x*2.51+.03)/(x*(x*2.43+.59)+.14),0,1);l=(y@[.2126,.7152,.0722])[...,None];y=np.clip(l+(y-l)*1.10,0,1);y=y*.85+y*y*(3-2*y)*.15;return (np.where(y<.0031,y*12.92,1.055*np.power(np.maximum(y,1e-6),1/2.4)-.055)*255+.5).astype('u1')
Z=np.array([[1.,0,0],[0,0,1],[0,-1,0]])
def ground(y=0.,half=14,al=(.105,.066,.042),cell=.5):
    P=np.array([[-half,y,-half],[half,y,-half],[half,y,half],[-half,y,half]],float);return P,np.array([[0,2,1],[0,3,2]]),np.tile(al,(2,1)),np.zeros(2,'u1')
if __name__=='__main__':
    import flora;from PIL import Image,ImageDraw
    O=flora.shapes();ks=sys.argv[2:] or list(O);W=460;cols=4;tiles=[];t0=time.time()
    for k in ks:
        P,N,Cc,T=O[k]['s'];p=P@Z.T;al=(Cc[T,:3].mean(1) if O[k]['uv'] is None else np.tile([.075,.115,.035],(len(T),1)));g=ground();n=len(p);build(np.concatenate([p,g[0]]),np.concatenate([T,g[1]+n]),np.concatenate([al,g[2]]),np.concatenate([np.ones(len(T),'u1'),g[3]]));H=max(.35,min(P[:,2].max(),3.2));S=max(H,1.2*np.abs(P[:,:2]).max());im=shot((S*1.0,H*.55+S*.55,S*2.1),(0,H*.46,0),34,W,W,28);im=Image.fromarray(tone(im,1.15));ImageDraw.Draw(im).text((8,8),k,fill='white');tiles.append(im)
    r=(len(tiles)+cols-1)//cols;S=Image.new('RGB',(cols*W,r*W))
    for i,t in enumerate(tiles):S.paste(t,(i%cols*W,i//cols*W))
    S.save(sys.argv[1],quality=88);print(S.size,round(time.time()-t0,1),'s')
