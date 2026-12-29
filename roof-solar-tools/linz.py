# linz.py  LINZ's open photographs and heights, straight from its public bucket (CC BY 4.0), by place
import numpy as np,rasterio,os
from rasterio.warp import transform
from rasterio.windows import from_bounds
from rasterio.enums import Resampling
for _k in ('CURL_CA_BUNDLE','GDAL_CURL_CA_BUNDLE','SSL_CERT_FILE','PROJ_CURL_CA_BUNDLE'):os.environ[_k]='/root/.ccr/ca-bundle.crt'
os.environ.setdefault('GDAL_DISABLE_READDIR_ON_OPEN','EMPTY_DIR');os.environ.setdefault('GDAL_HTTP_MAX_RETRY','4');os.environ.setdefault('GDAL_HTTP_RETRY_DELAY','1');os.environ.setdefault('CPL_VSIL_CURL_ALLOWED_EXTENSIONS','.tiff')
IM='/vsicurl/https://nz-imagery.s3.ap-southeast-2.amazonaws.com/';EL='/vsicurl/https://nz-elevation.s3.ap-southeast-2.amazonaws.com/'
def nztm(lat,lon):
    e,n=transform('EPSG:4326','EPSG:2193',[lon],[lat]);return e[0],n[0]
# the map sheets: 24 km across, 36 km down, lettered from the north
R='AS AT AU AV AW AX AY AZ BA BB BC BD BE BF BG BH BJ BK BL BM BN BP BQ BR BS BT BU BV BW BX BY BZ CA CB CC CD CE CF CG CH CJ CK'.split()
def sheet(e,n):
    c=int((e-988000)//24000);r=int((6234000-n)//36000);return R[r]+'%02d'%c,988000+c*24000,6234000-r*36000
def tile(e,n,scale):
    s,l,t=sheet(e,n);w,h=24000*scale/50000,36000*scale/50000;c=int((e-l)//w);r=int((t-n)//h);d=3 if scale==500 else 2
    return f'{s}_{scale}_{r+1:0{d}d}{c+1:0{d}d}',l+c*w,t-r*h,w,h
def grab(url,x0,y0,x1,y1,nx,ny,bands,rs=Resampling.average,dtype='float32'):
    with rasterio.open(url) as d:
        b=d.bounds;ox0,oy0,ox1,oy1=max(x0,b.left),max(y0,b.bottom),min(x1,b.right),min(y1,b.top)
        if ox0>=ox1 or oy0>=oy1:return None
        i0,i1=round((ox0-x0)/(x1-x0)*nx),round((ox1-x0)/(x1-x0)*nx);j0,j1=round((y1-oy1)/(y1-y0)*ny),round((y1-oy0)/(y1-y0)*ny)
        if i1<=i0 or j1<=j0:return None
        a=d.read(bands,window=from_bounds(ox0,oy0,ox1,oy1,d.transform),out_shape=(len(bands),j1-j0,i1-i0),resampling=rs,masked=True);return (j0,j1,i0,i1),a
def photo(e,n,half,px,prefix,scale):
    N=round(2*half/px);out=np.zeros((N,N,3),np.uint8);T={}
    x=e-half
    while True:
        y=n-half
        while True:
            t=tile(min(x,e+half-1e-3),min(y,n+half-1e-3),scale);T[t[0]]=t
            if y>=n+half:break
            y=min(y+t[4],n+half)
        if x>=e+half:break
        x=min(x+t[3],e+half)
    for k in T:
        try:g=grab(IM+prefix+'/rgb/2193/'+k+'.tiff',e-half,n-half,e+half,n+half,N,N,[1,2,3])
        except Exception as x_:print('no',k,str(x_)[:80]);continue
        if g:(j0,j1,i0,i1),a=g;m=~np.ma.getmaskarray(a).any(0);out[j0:j1,i0:i1][m]=np.moveaxis(a.data,0,2)[m]
    return out
