# The camera's part: one white balance, one film curve and one exposure for the whole sky, so the shading inside a cloud survives; gold
# by the sun, rose further out, no green. The broad brightness and colour lean a little towards the evening the rooms were lit by
# (rooms.npy, 64 x 16), so what is outside agrees with the light inside. Last, it is turned round through the page's own curve, so it
# shows on the screen exactly as developed here.
import numpy as np,cv2,os
HERE=os.path.dirname(os.path.abspath(__file__));LUM=np.array([.30,.55,.15],np.float32)
def soft(a,sx,sy):q=a.shape[1]//3;p=cv2.copyMakeBorder(a,0,0,q,q,cv2.BORDER_WRAP);return cv2.GaussianBlur(p,(0,0),sigmaX=sx,sigmaY=sy,borderType=cv2.BORDER_REPLICATE)[:,q:-q]
def rooms():
    b=np.load(HERE+'/rooms.npy').astype(np.float32);p=cv2.copyMakeBorder(b,0,0,2,2,cv2.BORDER_WRAP);u,v=(np.arange(512)+.5)/8-.5+2,np.clip((np.arange(128)+.5)/8-.5,0,15);return cv2.remap(p,np.repeat(u[None],128,0).astype(np.float32),np.repeat(v[:,None],512,1).astype(np.float32),cv2.INTER_LINEAR)
def undo(d): # from what should be seen (0..1, linear) to the light the page needs to be given
    sp=1-.62;pk=d.max(2,keepdims=True);p=np.minimum(pk,.965);a=np.where(p>.62,sp*sp/(1-p)+.62-sp,p);return d*(a/np.maximum(pk,1e-5))/1.12
def grade(a,wb=(.72,1.,1.75),mid=.48,gam=1.3,sat=.84,rose=.30,mag=1.35,cool=.16,lean=.25,leanc=.15,s=(130,50),gold=.30,wide=26.,sun=(18.,2.2)):
    H,W=a.shape[:2];x=np.maximum(a*np.array(wb,np.float32),1e-5).astype(np.float32);y=np.log(np.maximum(x@LUM,1e-5));l=np.log(x);m=float(np.median(y[int(.35*H):int(.97*H),int(.3*W):int(.72*W)]))
    # how far each part is from the sun, in degrees
    S=(np.arange(W)+.5)/W*2-1;ph=np.pi*np.sinh(2*S)/np.sinh(2);v=1-(np.arange(H)+.5)/H;el=np.radians(np.where(v<.8,v/.8*45,45+(v-.8)/.2*45));az,se=np.radians(sun)
    cs=np.sin(el)[:,None]*np.sin(se)+np.cos(el)[:,None]*np.cos(se)*np.cos(ph-az)[None];near=np.exp(-(np.degrees(np.arccos(np.clip(cs,-1,1)))/wide)**2).astype(np.float32)
    c=(l-y[...,None])*sat;del l,x
    g=np.maximum(0,c[...,0]-c[...,2])*rose*(1-near);c=c+np.stack([0*g,-g*.6,g*1.6],2)+near[...,None]*gold*np.array([.22,.05,-.62],np.float32)
    g=np.maximum(0,c[...,1]-.5*(c[...,0]+c[...,2])+.03)*mag;c=c+np.stack([g*.5,-g,g*.5],2)
    # low down, where the blue is thin, it goes to lilac and not to sea green
    g=np.maximum(0,c[...,2]-c[...,0])*np.exp(-(np.degrees(el)/15)**2)[:,None].astype(np.float32)*cool;c=c+np.stack([g,-g*1.1,g*.2],2);del g
    small=cv2.resize((y-m)[...,None]*gam+c,(512,128),interpolation=cv2.INTER_AREA).astype(np.float32);b=rooms();d=(b-float(np.median(b.mean(2)[45:124,154:368])))-soft(small,s[0]/2,s[1]/2)
    dy=d.mean(2,keepdims=True);d=cv2.resize(dy*lean+(d-dy)*leanc,(W,H),interpolation=cv2.INTER_CUBIC);dy=d.mean(2)
    D=1/(1+(1-mid)/mid*np.exp(-((y-m)*gam+dy)));c=c+(d-dy[...,None]);del d,y
    o=D[...,None]*np.exp(c-np.log(np.exp(c)@LUM)[...,None]);del c;pk=o.max(2,keepdims=True);q=np.where(pk>.80,.80+.165*(1-np.exp(-(pk-.80)/.165)),pk);w=np.clip((pk-.8)/.6,0,1)*.6
    pale=np.array([1.,.955,.93],np.float32)*(1-near[...,None])+np.array([1.,.925,.775],np.float32)*near[...,None]
    return undo(np.clip(o*(q/pk)*(1-w)+q*w*pale,1e-5,.965)).astype(np.float32)
