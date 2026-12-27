# two finer pieces of ground for where the page comes in low: the Viaduct at 25 cm and the lawn in the Domain at 12 cm
import re,sys,io,numpy as np,cv2
from PIL import Image
src=open('photo.py').read();src=src[:src.index('W0,S0,E0,N0')];exec(src)
import rasterio;from rasterio.windows import from_bounds
CA='/root/.ccr/ca-bundle.crt';h0,w0=8080,8640;C=np.fromfile('C.u8',np.uint8).reshape(h0,w0);land=np.load('land.npy');lut=np.array([x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in np.arange(256)/255],np.float32)
SETS={'24':('auckland/auckland_2024_0.075m',1000),'17':('auckland/auckland_2017_0.075m',1000),'15':('auckland/auckland_2015-2016_0.075m',1000)}
import urllib.request,ssl
def listing(p):
    u=f'https://nz-imagery.s3.ap-southeast-2.amazonaws.com/?list-type=2&prefix={p}/&delimiter=/';return re.findall('<Prefix>([^<]*)',urllib.request.urlopen(u,context=ssl.create_default_context(cafile=CA)).read().decode())
def grab(SET,SCALE,X0,Y0,S,PX):
    w,h=(480,720) if SCALE==1000 else (240,360);n=round(S/PX);o=np.zeros((n,n,3),np.uint8);E0,N0=1755520+X0,5921960-Y0;jobs=[]
    for sh,l in {'BA32':1756000,'BA31':1732000}.items():
        for c in range(int(24000/w)):
            for r in range(int(36000/h)):
                x=l+c*w;y=5946000-r*h
                if x+w>E0 and x<E0+S and y>N0-S and y-h<N0:jobs.append((f'{sh}_{SCALE}_{r+1:02d}{c+1:02d}' if SCALE!=500 else f'{sh}_{SCALE}_{r+1:03d}{c+1:03d}',x,y))
    def one(j):
        nme,x,y=j
        try:
            with rasterio.Env(GDAL_CURL_CA_BUNDLE=CA,CURL_CA_BUNDLE=CA,GDAL_HTTP_CAINFO=CA,GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'),rasterio.open(f'/vsicurl/https://nz-imagery.s3.ap-southeast-2.amazonaws.com/{SET}/rgb/2193/{nme}.tiff') as d:
                a=max(x,E0);b=min(x+w,E0+S);t=min(y,N0);u=max(y-h,N0-S);k=d.read([1,2,3],out_shape=(3,round((t-u)/PX),round((b-a)/PX)),window=from_bounds(a,u,b,t,d.transform),resampling=rasterio.enums.Resampling.average);r=round((N0-t)/PX);q=round((a-E0)/PX);v=np.moveaxis(k,0,2);o[r:r+v.shape[0],q:q+v.shape[1]]=v;return 1
        except Exception as e:return str(e)[:80]
    with cf.ThreadPoolExecutor(8) as ex:R=list(ex.map(one,jobs))
    print(SET,len(jobs),sum(r==1 for r in R),set(r for r in R if r!=1));return o
srgb=lambda o:np.where(o<=.0031308,o*12.92,1.055*np.maximum(o,1e-6)**(1/2.4)-.055);soft=lambda o:np.where(o>.42,.42+(o-.42)/(1+(o-.42)*2.6),o)
base=np.fromfile('P2.u8',np.uint8).reshape(h0,w0,3)
def tile(name,X0,Y0,S,PX,q):
    n=round(S/PX);A=[];E=[];ref=None;sl=np.s_[round(Y0*2):round((Y0+S)*2),round(X0*2):round((X0+S)*2)]
    for k,(st,sc) in SETS.items():
        a=lut[grab(st,sc,X0,Y0,S,PX)];m=np.fromfile(f'm{k}.u8',np.uint8).reshape(h0,w0)[sl].astype(np.float32)/252;g=C[sl]==0;s=cv2.resize(a,(m.shape[1],m.shape[0]),interpolation=cv2.INTER_AREA)
        r=np.median(s[g&(m>.97)],0)/np.median(s[g&(m<.03)],0) if (g&(m<.03)).sum()>400 else np.array([4,3.2,2.6],np.float32);m=cv2.resize(cv2.GaussianBlur(m,(0,0),.8),(n,n),interpolation=cv2.INTER_LINEAR);e=cv2.erode(m,np.ones((5,5),np.uint8));a/=(m[...,None]+(1-m[...,None])/r.astype(np.float32)*.92);A.append(a);E.append(np.clip((e-.5)*2.5,0,1))
    # the same tone as the picture of the whole city underneath it
    big=cv2.resize(lut[base[sl]],(n//16,n//16),interpolation=cv2.INTER_AREA)
    out=A[0].copy();done=cv2.GaussianBlur(E[0],(0,0),2)
    for a,e in zip(A[1:],E[1:]):t=cv2.GaussianBlur(e,(0,0),2)*(1-done);gn=np.median(A[0][::9,::9].reshape(-1,3),0)/np.median(a[::9,::9].reshape(-1,3),0);out=out*(1-t[...,None])+a*gn.astype(np.float32)*t[...,None];done=done+t
    sm=cv2.resize(out,(n//16,n//16),interpolation=cv2.INTER_AREA);f=np.clip(cv2.GaussianBlur(big,(0,0),6)/np.maximum(cv2.GaussianBlur(sm,(0,0),6),1e-3),.6,1.7);out*=cv2.resize(f,(n,n),interpolation=cv2.INTER_LINEAR)
    v=(srgb(np.clip(soft(out),0,1))*255+.5).astype(np.uint8);L=cv2.resize(land[sl].astype(np.uint8),(n,n),interpolation=cv2.INTER_NEAREST)>0;bl=cv2.GaussianBlur(v,(0,0),14);v[~L]=bl[~L];im=Image.fromarray(v);b=io.BytesIO();im.save(b,'AVIF',quality=q,speed=4);open(f'out/{name}.avif','wb').write(b.getvalue());print(name,v.shape,len(b.getvalue())//1024,'KB');cv2.imwrite(f'/tmp/{name}.jpg',cv2.resize(v[...,::-1],(1000,1000),interpolation=cv2.INTER_AREA),[1,88])
tile('viaduct',920,370,1024,.25,50);tile('lawn',2770,2820,256,.125,50)
