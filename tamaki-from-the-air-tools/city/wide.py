# colour for the land round the city: aerial photos for the suburbs, one satellite summer for everything past them
import os;CA='/root/.ccr/ca-bundle.crt';os.environ.update(GDAL_CURL_CA_BUNDLE=CA,CURL_CA_BUNDLE=CA,SSL_CERT_FILE=CA,GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MULTIPLEX='YES')
import rasterio,numpy as np,cv2,concurrent.futures as cf
from rasterio.windows import from_bounds
ENV=dict(GDAL_CURL_CA_BUNDLE=CA,CURL_CA_BUNDLE=CA,GDAL_HTTP_CAINFO=CA,GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR')
def mosaic(names,E,N,half,px,cov=True):
    n=round(2*half/px);o=np.zeros((n,n,3),np.float32);k=np.zeros((n,n),np.float32);x0,y0=E-half,N+half
    def one(u):
        try:
            with rasterio.Env(**ENV),rasterio.open('/vsicurl/https://nz-imagery.s3.ap-southeast-2.amazonaws.com/'+u) as d:
                b=d.bounds;l,r,t,m=max(b.left,x0),min(b.right,x0+2*half),min(b.top,y0),max(b.bottom,y0-2*half)
                if l>=r or m>=t:return 0
                c0,c1,r0,r1=round((l-x0)/px),round((r-x0)/px),round((y0-t)/px),round((y0-m)/px)
                if c1<=c0 or r1<=r0:return 0
                a=d.read(out_shape=(d.count,r1-r0,c1-c0),window=from_bounds(l,m,r,t,d.transform),resampling=rasterio.enums.Resampling.average);v=np.moveaxis(a[:3],0,2).astype(np.float32);al=(a[3]>127).astype(np.float32) if d.count>3 else (v.sum(2)>0).astype(np.float32);return r0,r1,c0,c1,v,al
        except Exception as e:return None if '404' in str(e) or 'not exist' in str(e) else str(e)[:90]
    with cf.ThreadPoolExecutor(12) as ex:R=list(ex.map(one,names))
    bad={r for r in R if isinstance(r,str)};c=0
    for r in R:
        if isinstance(r,tuple):r0,r1,c0,c1,v,al=r;s=o[r0:r1,c0:c1];q=al>k[r0:r1,c0:c1];s[q]=v[q];k[r0:r1,c0:c1][q]=al[q];c+=1
    print(c,'sheets',bad,'covered %.2f'%(k>0).mean());return o,k
E,N=1757680,5919940;h=6400;T=[]
for sh,l in (('BA32',1756000),('BA31',1732000)):
    for c in range(50):
        for r in range(50):
            x=l+c*480;y=5946000-r*720
            if x+480>E-h and x<E+h and y>N-h and y-720<N+h:T.append(f'auckland/auckland_2024_0.075m/rgb/2193/{sh}_1000_{r+1:02d}{c+1:02d}.tiff')
a,k=mosaic(T,E,N,h,8);np.savez('mid_p.npz',a=a.astype(np.uint8),k=k>0);cv2.imwrite('/tmp/a.jpg',a[...,::-1][::2,::2],[1,88])
S=[f'new-zealand/new-zealand_2024-2025_10m/rgb/2193/{x}{y}.tiff' for x in ('AY','AZ','BA','BB') for y in range(30,36)]
b,k=mosaic(S,E,N,40000,40);np.savez('far_p.npz',a=b.astype(np.uint8),k=k>0);cv2.imwrite('/tmp/b.jpg',b[...,::-1][::2,::2],[1,88])
b,k=mosaic(S,E,N,12800,16);np.savez('near_p.npz',a=b.astype(np.uint8),k=k>0)
