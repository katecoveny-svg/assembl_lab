import OpenEXR,numpy as np,cv2,sys
def load(p):
    f=OpenEXR.File(p);ch=f.parts[0].channels if len(f.parts)==1 else {k:v for q in f.parts for k,v in q.channels.items()}
    d={}
    for q in f.parts:
        for k,v in q.channels.items(): d[k]=v.pixels
    rgb=[v for k,v in d.items() if 'Combined' in k];z=[v for k,v in d.items() if 'Depth' in k or k.endswith('.Z') or k=='Z']
    if not rgb: print(d.keys())
    c=rgb[0].astype(np.float32);
    zz=z[0].astype(np.float32); return c,(zz if zz.ndim==2 else zz[...,0])
def strips(base,n,full):
    ppd=full/148;Wd=round(full);C=None
    for k in range(n):
        st=148/n;a0=max(-74,-74+k*st-1);c,z=load(f'{base}_{k}of{n}.exr');x0=int(round((a0+74)*ppd));h,w=z.shape;x1=min(Wd,x0+w)
        if C is None: C=np.zeros((h,Wd,4),np.float32);Z=np.zeros((h,Wd),np.float32);S_=np.zeros((1,Wd,1),np.float32)
        ov=max(2,int(2*ppd));wt=np.ones(w,np.float32)
        if k: wt[:ov]=np.linspace(0,1,ov)
        if k<n-1: wt[-ov:]=np.linspace(1,0,ov)
        wt=np.maximum(wt,1e-4)[None,:x1-x0,None];H_=min(h,C.shape[0]);C[:H_,x0:x1]+=c[:H_,:x1-x0]*wt;S_[:,x0:x1]+=wt;m=wt[0,:,0]>.5;Z[:H_,x0:x1][:,m]=z[:H_,:x1-x0][:,m]
    return C/np.maximum(S_,1e-5),Z
def tone(x,ev=0.0,sat=1.08):
    x=np.maximum(x,0)*2**ev;L=(x@np.array([.2126,.7152,.0722],np.float32))[...,None];x=np.maximum(L+(x-L)*sat,0)
    a,b,c,d,e=2.51,.03,2.43,.59,.14;y=x*.6;y=np.clip((y*(a*y+b))/(y*(c*y+d)+e),0,1)
    return np.where(y<.0031308,y*12.92,1.055*y**(1/2.4)-.055)
HAZE=np.array([.52,.66,.80],np.float32)
def plate(p,k,ev,far=None):
    c,z=strips(p[:-4],4,5600) if p.endswith('near_5600.exr') else load(p);a=c[...,3:4];bad=(z>1e5)|(z<=0);zi=np.where(bad,0,z);k9=np.ones((9,9),np.uint8);zi=np.where(bad,cv2.dilate(zi,k9),zi);z=zi;T=np.exp(-np.maximum(z-60,0)*k)[...,None]
    rgb=c[...,:3]*T+HAZE*(1-T)*a;un=rgb/np.maximum(a,1e-3);return tone(un,ev),a,z
if __name__=='__main__':
    W=sys.argv[1]
    n,na,nz=plate(f'out/near_{W}.exr',.00055,.25);f,fa,fz=plate(f'out/far_{W}.exr',.00055,.25)
    sky=cv2.imread('sky/k48.jpg')[...,::-1].astype(np.float32)/255;H,Wk=sky.shape[:2];print(sky.shape,n.shape,f.shape,nz[na[...,0]>.5].min(),nz[na[...,0]>.5].max())
    h,w=n.shape[:2];ppd=w/148;lon=(np.arange(w)/ppd-74);lat=23-np.arange(h)/ppd
    ro=float(sys.argv[2]) if len(sys.argv)>2 else 0
    u=((lon+90+ro)/360*Wk)%Wk;v=(90-lat)/180*H;m1,m2=np.meshgrid(u.astype(np.float32),v.astype(np.float32));bg=cv2.remap(sky,m1,m2,cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
    out=bg.copy();y0=int((23-10)*ppd);ff=f;hh=min(f.shape[0],h-y0);out[y0:y0+hh]=out[y0:y0+hh]*(1-fa[:hh])+f[:hh]*fa[:hh]
    out=out*(1-na)+n*na;cv2.imwrite('out/comp.png',(np.clip(out,0,1)[...,::-1]*255).astype(np.uint8))
