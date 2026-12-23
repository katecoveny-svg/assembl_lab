import os;os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import numpy as np,cv2,sys
from PIL import Image
D='/home/claude/assembl_lab/agency-home/showcase/grotto/'
what=sys.argv[1] if len(sys.argv)>1 else 'all'
def save(rgb,name,q=86,w=None):
    x=(np.clip(rgb,0,1)*255+np.random.default_rng(2).random(rgb.shape)).clip(0,255).astype(np.uint8);im=Image.fromarray(x)
    if w: im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    im.save(D+name,quality=q,method=6);print(name,im.size,os.path.getsize(D+name)//1024,'KB')
if what in('all','sky'):
    s=cv2.imread('dusk/s0.hdr',-1)[...,::-1].astype(np.float32);H,W=s.shape[:2]
    g=cv2.GaussianBlur(s.sum(-1),(0,0),25);y,x=np.unravel_index(g[:H//2+20].argmax(),g[:H//2+20].shape);az=x/W*360;print('glow az',az,'lat',90-y/H*180)
    lon=np.linspace(-100,100,2048);lat=np.linspace(70,-2,738)
    m1,m2=np.meshgrid((((lon-14+az)/360*W)%W).astype(np.float32),((90-np.maximum(lat,1.2))/180*H).astype(np.float32))
    o=cv2.remap(s,m1,m2,cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
    L=o.mean(-1,keepdims=True);p=np.percentile(L,99.6);n=o/p
    # Dusk: keep the hue of the real sky, hold the glow well under white, and let the top fall to ink.
    Ln=n.mean(-1,keepdims=True);T=Ln*1.9/(1+Ln*1.9);T=T/T.max();hue=n/np.maximum(Ln,1e-5)
    hue=1+(hue-1)*.72
    b=cv2.GaussianBlur(hue*T,(0,0),sigmaX=60,sigmaY=1);LO,LA=np.meshgrid(lon,lat);m=np.clip((5-LA)/3,0,1)[...,None];hue=hue*(1-m)+b/np.maximum(T,1e-4)*m;k=np.clip(LA/40,0,1)[...,None]**.50
    ink=np.array([.10,.74,.98],np.float32);warm=np.array([1.16,.96,.74],np.float32)
    lin=T**1.7*hue*(warm*(1-k)+ink*k)*.56
    lin*=1-.55*np.clip(np.abs(LO-14)/95,0,1)[...,None]**1.3
    out=np.clip(lin,0,None);out=1-np.exp(-out*1.35);out=out**(1/2.2)
    save(out,'sky.webp',92)
    cv2.imwrite('out/sky.jpg',(out[...,::-1]*255).astype(np.uint8))
if what in('all','cave'):
    col=np.load('out/bake_col.npy').astype(np.float32);irr=np.load('out/irr_dn.npy').astype(np.float32)
    lum=np.array([.2126,.7152,.0722],np.float32)
    al=col@lum;al=al[...,None];al=al+(col-al)*.35                      # muted stone
    al=np.clip(al/.5,0,None)**1.45*.5                                # more bite in the scan
    li=np.maximum(irr,0)@lum;li=li[...,None]
    li=li**.95;li=li/(1+li*.55)                                      # low sky, no direct sun
    t=np.clip(li/1.1,0,1)
    tint=np.array([.46,.70,.84],np.float32)*(1-t)+np.array([.86,.92,.86],np.float32)*t
    c=al*li*tint*np.array([.72,.92,.86],np.float32)*float(os.environ.get('EV','.185'))
    c=c/(1+c*.6);save(np.clip(c,0,1)**(1/2.2),'cave.webp',82);save(np.clip(c,0,1)**(1/2.2),'cave-m.webp',80,2048)
    cv2.imwrite('out/tex.jpg',cv2.resize((np.clip(c,0,1)[...,::-1]**(1/2.2)*255).astype(np.uint8),(1600,800),interpolation=cv2.INTER_AREA))
