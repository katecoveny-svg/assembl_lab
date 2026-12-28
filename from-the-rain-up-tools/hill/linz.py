# Reads LINZ's open heights and aerial photos (CC BY 4.0) for any square of the South Island, straight from their public store.
import os,re,sys,subprocess,json,numpy as np
from concurrent.futures import ThreadPoolExecutor
os.environ.update(CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tiff,.tif',GDAL_HTTP_MULTIRANGE='YES',GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES',VSI_CACHE='TRUE',GDAL_HTTP_MAX_RETRY='4',GDAL_HTTP_RETRY_DELAY='2',GDAL_NUM_THREADS='2')
import rasterio
CA='/root/.ccr/ca-bundle.crt'
from rasterio.windows import from_bounds
from rasterio.enums import Resampling
B={'e':'https://nz-elevation.s3-ap-southeast-2.amazonaws.com/','i':'https://nz-imagery.s3-ap-southeast-2.amazonaws.com/'}
IDX='/home/claude/rain/data/index.json'
_idx=json.load(open(IDX)) if os.path.exists(IDX) else {}
def keys(kind,prefix):
    k=kind+prefix
    if k not in _idx:
        o=subprocess.run(['curl','-s','-m','90',f'{B[kind]}?list-type=2&prefix={prefix}'],capture_output=True,text=True).stdout
        _idx[k]=[x for x in re.findall(r'<Key>([^<]+)</Key>',o) if x.endswith(('.tiff','.tif'))];json.dump(_idx,open(IDX,'w'))
    return _idx[k]

BND='/home/claude/rain/data/bounds.json'
_bnd=json.load(open(BND)) if os.path.exists(BND) else {}
def bounds(kind,key):
    if key not in _bnd:
        with rasterio.Env(GDAL_CURL_CA_BUNDLE=CA),rasterio.open('/vsicurl/'+B[kind]+key) as d:_bnd[key]=[*d.bounds,d.res[0],d.nodata if d.nodata is not None else None,d.count]
    return _bnd[key]
def patch(kind,sets,sheets,w,s,e,n,res,bands=(1,),nod=np.nan):
    """a picture of the square w,s,e,n at res metres; the first set that has a value wins"""
    W,H=int(round((e-w)/res)),int(round((n-s)/res));out=np.full((len(bands),H,W),nod,np.float32);have=np.zeros((H,W),bool)
    for st in sets:
        ks=[k for sh in sheets for k in keys(kind,f'{st}{sh}'+('.' if 'dem_8m' in st else '_'))]
        with ThreadPoolExecutor(12) as p:list(p.map(lambda k:bounds(kind,k),ks))
        json.dump(_bnd,open(BND,'w'))
        hit=[k for k in ks if bounds(kind,k)[0]<e and bounds(kind,k)[2]>w and bounds(kind,k)[1]<n and bounds(kind,k)[3]>s]
        def one(k):
            b=bounds(kind,k);x0,x1=max(w,b[0]),min(e,b[2]);y0,y1=max(s,b[1]),min(n,b[3])
            c0,c1=int(round((x0-w)/res)),int(round((x1-w)/res));r0,r1=int(round((n-y1)/res)),int(round((n-y0)/res))
            if c1<=c0 or r1<=r0:return None
            with rasterio.Env(GDAL_CURL_CA_BUNDLE=CA),rasterio.open('/vsicurl/'+B[kind]+k) as d:
                a=d.read(list(bands),window=from_bounds(x0,y0,x1,y1,d.transform),out_shape=(len(bands),r1-r0,c1-c0),resampling=Resampling.average if d.res[0]<res else Resampling.bilinear,boundless=False).astype(np.float32)
                ok=(a[0]!=d.nodata) if d.nodata is not None else (a.sum(0)>0)
            return r0,r1,c0,c1,a,ok&np.isfinite(a[0])&(a[0]>-900)
        with ThreadPoolExecutor(8) as p:
            for g in p.map(one,hit):
                if g is None:continue
                r0,r1,c0,c1,a,ok=g;m=ok&~have[r0:r1,c0:c1]
                for i in range(len(bands)):out[i,r0:r1,c0:c1][m]=a[i][m]
                have[r0:r1,c0:c1]|=m
        if have.all():break
    return out,have
DEM=['otago/central-otago_2022-2023/dem_1m/2193/','canterbury/canterbury_2020-2023/dem_1m/2193/']
DEM8=['new-zealand/new-zealand-contour/dem_8m/2193/']
