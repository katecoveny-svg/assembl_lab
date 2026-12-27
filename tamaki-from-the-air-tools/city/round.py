# the land round the city: heights at the corners of a grid that opens out, and its colour with the sea cut away
import numpy as np,cv2,io,gzip,json
from PIL import Image
import scipy.ndimage as nd
srgb=lambda o:np.where(np.clip(o,0,1)<=.0031308,np.clip(o,0,1)*12.92,1.055*np.maximum(np.clip(o,0,1),1e-6)**(1/2.4)-.055)
E,N,HM,HF=1757680,5919940,6400,40000;W0,S0,E0,N0=1755520,5917920,1759840,5921960
z=np.fromfile('mid8.f32',np.float32).reshape(1600,1600);
# BRIDGE: the survey's surface has the Harbour Bridge in it as a ridge. The page has a model of it, so the water goes back underneath
yy,xx=np.mgrid[0:1600,0:1600];be,bn,bt=1755633.3,5922424.5,1.0642;ee=1757680-6400+(xx+.5)*8-be;nn=5919940+6400-(yy+.5)*8-bn;a_=ee*np.cos(bt)+nn*np.sin(bt);c_=-ee*np.sin(bt)+nn*np.cos(bt);z[(np.abs(c_)<34)&(np.abs(a_)<470)]=-1.1
f=np.fromfile('far64.f32',np.float32).reshape(1250,1250);fe,fn,fh=E,N,40000
def at(a,e,n,e0,n0,px,blur=0):
    b=np.where(np.isfinite(a)&(a>.35),a,np.where(np.isfinite(a),np.minimum(a,-1.1),-1.1)).astype(np.float32)
    if blur:b=cv2.blur(b,(blur,blur))
    return nd.map_coordinates(b,[(n0-n)/px-.5,(e-e0)/px-.5],order=1,mode='nearest')
# heights in the scene's own level: the photograph's block sits exactly in the hole
xm=np.r_[W0-32.*np.arange(132,0,-1),np.linspace(W0,E0,136),E0+32.*np.arange(1,133)];ym=np.r_[N0+32.*np.arange(135,0,-1),np.linspace(N0,S0,127),S0-32.*np.arange(1,137)];xm=xm[(xm>=E-HM)&(xm<=E+HM)];ym=ym[(ym>=N-HM)&(ym<=N+HM)]
X,Y=np.meshgrid(xm,ym);zm=at(z,X,Y,E-HM,N+HM,8,3)
t=np.load('tin.npz');P=t['p'];zz=t['z'];edge=(P[:,0]<.02)|(P[:,1]<.02)|(P[:,0]>4319.98)|(P[:,1]>4039.98);print('edge corners',edge.sum())
bx=(X>=W0-.1)&(X<=E0+.1)&(Y<=N0+.1)&(Y>=S0-.1);on=bx&((np.abs(X-W0)<.1)|(np.abs(X-E0)<.1)|(np.abs(Y-N0)<.1)|(np.abs(Y-S0)<.1));gd=np.load('ground.npy');zm[on]=np.where(zm[on]>.4,gd[np.clip(((N0-Y[on])*2).astype(int),0,8079),np.clip(((X[on]-W0)*2).astype(int),0,8639)],zm[on])
def ring(a,b,half,step,c):return None
m0,m1,m2,m3=xm[0],xm[-1],ym[0],ym[-1];s=320.;xf=np.r_[m0-s*np.arange(int((m0-(E-HF))/s),0,-1),np.linspace(m0,m1,41),m1+s*np.arange(1,int((E+HF-m1)/s)+1)];yf=np.r_[m2+s*np.arange(int((N+HF-m2)/s),0,-1),np.linspace(m2,m3,41),m3-s*np.arange(1,int((m3-(N-HF))/s)+1)]
XF,YF=np.meshgrid(xf,yf);zf=at(f,XF,YF,fe-fh,fn+fh,64,5);print(zm.shape,zf.shape,'far beyond the heights',((XF<fe-fh)|(YF<fn-fh)).mean())
def z16(a):a=np.asarray(a,np.int32).ravel();u=((a<<1)^(a>>31)).astype(np.uint16);return (u&255).astype(np.uint8).tobytes()+(u>>8).astype(np.uint8).tobytes()
def grid(v,q):
    a=np.round(v/q).astype(np.int32);d=a.copy();d[:,1:]-=a[:,:-1];d[1:,0]-=a[:-1,0];d[1:,1:]=a[1:,1:]-(a[1:,:-1]+a[:-1,1:]-a[:-1,:-1]);return z16(d)
x0=lambda e:[round(float(v)-1757500,1) for v in e];y0=lambda n:[round(5920300-float(v),1) for v in n]
hd=dict(mid=dict(w=len(xm),h=len(ym),q=.2,x=x0(xm),z=y0(ym)),far=dict(w=len(xf),h=len(yf),q=.5,x=x0(xf),z=y0(yf)));b1=grid(zm,.2);b2=grid(zf,.5);j=json.dumps(hd,separators=(',',':')).encode();raw=len(j).to_bytes(4,'little')+j+b1+b2;g=gzip.compress(raw,9,mtime=0);open('out/round.bin','wb').write(g);print('heights',len(g)//1024,'KB')
# colour
M=np.load('midc.npy').astype(np.float32);F=np.load('farc.npy').astype(np.float32)
def pic(name,o,a,size,q):
    a8=(np.clip(a,0,1)*255).astype(np.uint8);k=a>.5;i=nd.distance_transform_edt(~k,return_distances=False,return_indices=True);o=np.where(k[...,None],o,o[i[0],i[1]]);v=(srgb(o)*255+.5).astype(np.uint8);v=cv2.resize(v,size,interpolation=cv2.INTER_AREA);a8=cv2.resize(a8,size,interpolation=cv2.INTER_AREA);im=Image.fromarray(np.dstack([v,a8]))
    for ext,kw in (('webp',dict(quality=q,method=6,alpha_quality=70)),('avif',dict(quality=q-14,speed=4))):b=io.BytesIO();im.save(b,ext.upper(),**kw);print(name,size,ext,len(b.getvalue())//1024,'KB');open(f'out/{name}.{ext}','wb').write(b.getvalue())
am=cv2.GaussianBlur((np.isfinite(z)&(z>.35)).astype(np.float32),(0,0),.6);pic('suburbs',M,am,(1600,1600),58);pic('suburbs-s',M,am,(800,800),58)
yy,xx=np.mgrid[0:2000,0:2000];e=E-HF+(xx+.5)*40;n=N+HF-(yy+.5)*40;zl=nd.map_coordinates((np.isfinite(f)&(f>.6)).astype(np.float32),[(fn+fh-n)/64-.5,(e-(fe-fh))/64-.5],order=1,mode='constant',cval=0);pic('hills',F,zl,(1400,1400),52);pic('hills-s',F,zl,(700,700),52)
