# one flat picture of the city from a set of LINZ aerial photos: photo.py set scale out  (0.5 m to the pixel, 8-bit, row 0 at the north)
import os;os.environ['GDAL_CURL_CA_BUNDLE']='/root/.ccr/ca-bundle.crt';os.environ['CURL_CA_BUNDLE']=os.environ['SSL_CERT_FILE']='/root/.ccr/ca-bundle.crt'
import rasterio,numpy as np,sys,cv2,concurrent.futures as cf,os
from rasterio.windows import from_bounds
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tiff',GDAL_HTTP_MULTIPLEX='YES',CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt')
W0,S0,E0,N0=1755520,5917920,1759840,5921960;PX=float(sys.argv[4]) if len(sys.argv)>4 else .5
SET,SCALE,OUT=sys.argv[1],int(sys.argv[2]),sys.argv[3];w,h=(480,720) if SCALE==1000 else (240,360) if SCALE==500 else (960,1440)
S={'BA32':1756000,'BA31':1732000};jobs=[]
for sh,l in S.items():
    for c in range(int(24000/w)):
        for r in range(int(36000/h)):
            x=l+c*w;y=5946000-r*h
            if x+w>W0 and x<E0 and y>S0 and y-h<N0:jobs.append((f'{sh}_{SCALE}_{r+1:02d}{c+1:02d}' if SCALE!=500 else f'{sh}_{SCALE}_{r+1:03d}{c+1:03d}',x,y))
H=round((N0-S0)/PX);W=round((E0-W0)/PX);o=np.zeros((H,W,4),np.uint8)
def one(j):
    n,x,y=j
    try:
        with rasterio.Env(GDAL_CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt',CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt',GDAL_HTTP_CAINFO='/root/.ccr/ca-bundle.crt',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'),rasterio.open(f'/vsicurl/https://nz-imagery.s3.ap-southeast-2.amazonaws.com/{SET}/rgb/2193/{n}.tiff') as d:
            a=max(x,W0);b=min(x+w,E0);t=min(y,N0);u=max(y-h,S0);k=d.read(out_shape=(d.count,round((t-u)/PX),round((b-a)/PX)),window=from_bounds(a,u,b,t,d.transform),resampling=rasterio.enums.Resampling.average)
            r=round((N0-t)/PX);q=round((a-W0)/PX);v=np.moveaxis(k[:3],0,2);al=k[3] if d.count>3 else np.full(v.shape[:2],255,np.uint8);o[r:r+v.shape[0],q:q+v.shape[1],:3]=v;o[r:r+v.shape[0],q:q+v.shape[1],3]=al;return 1
    except Exception as e:return str(e)[:80] if 'does not exist' not in str(e) and '404' not in str(e) else 0
with cf.ThreadPoolExecutor(12) as ex:R=list(ex.map(one,jobs))
print(SET,len(jobs),'sheets',sum(1 for r in R if r==1),'read',set(r for r in R if r not in(0,1)),o.shape,'covered',round(float((o[...,3]>0).mean()),3));np.save(OUT,o)
