# The photographed sprays as the page loads them: python3 pack.py FOLDER_WITH_PNGS OUT
# Their greens are brought to what the plants' leaves send back in daylight, the colour is carried on past the edge of every leaf so far-off ones
# don't go dark at the rim, and which way each leaf faces is kept at half the size.
import cv2,numpy as np,sys
from PIL import Image
S,OUT=sys.argv[1:3];lum=np.array([.2126,.7152,.0722],np.float32)
def load(n):
    a=cv2.imread(f'{S}/{n}.png',-1).astype(np.float32)/65535;return a[...,[2,1,0,3]]
srgb=lambda x:np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,1e-6)**(1/2.4)-.055)
def green(c,a,goal,keep=.70):
    # a sheet's leaves to a stated average (red, green, blue sent back), less gaudy than the scans; flowers and wood are left as they are
    leaf=(a>.5)&(c[...,1]>c[...,0]*.80)&(c[...,1]>c[...,2]*1.3);L=(c@lum)[...,None];d=L+(c-L)*keep;m=d[leaf].mean(0);k=np.array(goal,np.float32)/m;w=np.clip((c[...,1:2]/np.maximum(c[...,:1],1e-4)-.62)/.22,0,1);return np.clip(d*k*w+c*(1-w),0,1),leaf.mean()
def spread(c,a):
    # push the colour out past every edge, from coarser and coarser copies
    p=c*a[...,None];w=a.copy();o=p.copy();have=w.copy();size=(c.shape[1],c.shape[0]);q,r=p,w
    while min(q.shape[:2])>4:
        q=cv2.resize(q,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA);r=cv2.resize(r,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA);Q=cv2.resize(q,size,interpolation=cv2.INTER_LINEAR);Rr=cv2.resize(r,size,interpolation=cv2.INTER_LINEAR);t=np.clip(1-have,0,1)*(Rr>1e-4);k=t/np.maximum(Rr,1e-4);o+=Q*k[...,None];have+=t
    return o/np.maximum(have,1e-4)[...,None]
def small(x,a,s):
    # shrunk by area with every pixel counting for as much leaf as it holds
    p=cv2.resize(x*a[...,None],s,interpolation=cv2.INTER_AREA);w=cv2.resize(a,s,interpolation=cv2.INTER_AREA);return p/np.maximum(w,1e-4)[...,None]*(w>1e-4)[...,None],w
def sheet(parts,size,name,quality):
    C=[];F=[];A=[]
    for n,goals in parts:
        c=load(n+'-colour');f=load(n+'-faces');a=c[...,3];c=c[...,:3];h,w=a.shape
        for (x0,y0,x1,y1),goal in goals:
            s=np.s_[int(y0*h):int(y1*h),int(x0*w):int(x1*w)];c[s],k=green(c[s],a[s],goal);print(n,(x0,y0),'leaf',k.round(3),'now',c[s][a[s]>.9].mean(0).round(3))
        v=f[...,:3]*2-1;v/=np.linalg.norm(v,axis=-1,keepdims=True)+1e-6;v[a<.02]=(0,0,1)
        c1,a1=small(c,a,size);v1,_=small(v,a,size);C.append(spread(c1,a1));F.append(spread(v1,a1));A.append(a1)
    c=np.concatenate(C,1);f=np.concatenate(F,1);a=np.concatenate(A,1);f/=np.linalg.norm(f,axis=-1,keepdims=True)+1e-6
    im=np.dstack([srgb(c),a]);Image.fromarray((np.clip(im,0,1)*255+.5).astype(np.uint8),'RGBA').save(f'{OUT}/{name}.webp',quality=quality,alpha_quality=88,method=6,exact=True)
    h,w=a.shape;f=cv2.resize(f,(w//2,h//2),interpolation=cv2.INTER_AREA);f/=np.linalg.norm(f,axis=-1,keepdims=True)+1e-6;Image.fromarray((np.clip(f*.5+.5,0,1)*255+.5).astype(np.uint8)).save(f'{OUT}/{name}-faces.webp',quality=80,method=6)
    # for phones
    c2,a2=small(c,a,(w//2,h//2));Image.fromarray((np.clip(np.dstack([srgb(spread(c2,a2)),a2]),0,1)*255+.5).astype(np.uint8),'RGBA').save(f'{OUT}/{name}-small.webp',quality=quality,alpha_quality=88,method=6,exact=True)
Q=lambda c,r:(c*.5,r*.5,c*.5+.5,r*.5+.5)   # quarters of a sheet, from the top left
sheet([('pohutukawa',[((0,0,1,1),(.056,.086,.036))]),('scrub',[(Q(0,0),(.072,.094,.046)),(Q(1,0),(.058,.104,.032)),(Q(0,1),(.150,.150,.072)),(Q(1,1),(.046,.088,.026))])],(1024,1024),'leaves',80)
sheet([('ponga',[((0,0,1,1),(.052,.092,.030))])],(1024,512),'fronds',80)
