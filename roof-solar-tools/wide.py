# wide.py  the land out to the horizon behind the example: roofs and tree tops for 640 m round it, and the islands across the channel
import sys,json;sys.path.insert(0,'/home/claude/solar')
from linz import *
from PIL import Image
from scipy.ndimage import gaussian_filter,median_filter
p=json.load(open('/home/claude/solar/point.json'));E,N=p['e'],p['n'];L='/home/claude/wt/thirty/roof-solar/light/'
half,cell=642,3;n=round(2*half/cell);out=np.full((n,n),np.nan,'f4');T={}
for x in (E-half,E,E+half-1):
    for y in (N-half,N,N+half-1):T[tile(x,y,10000)[0]]=1
for k in T:
    for kind in ('dsm_1m',):
        try:g=grab(EL+f'auckland/auckland-part-1_2024/{kind}/2193/{k}.tiff',E-half,N-half,E+half,N+half,n,n,[1],Resampling.average)
        except Exception as x_:print('no',k,str(x_)[:90]);continue
        if g:(j0,j1,i0,i1),a=g;m=~np.ma.getmaskarray(a)[0];out[j0:j1,i0:i1][m]=a.data[0][m]
print('dsm',n,np.nanmin(out),np.nanmax(out),np.isnan(out).mean())
z=np.where(np.isnan(out),-1,out);z=np.where(z<-.55,-1,z);z=np.clip(z,-2,None);q=np.clip(np.round((z+2)*4),0,255).astype('uint8');Image.fromarray(q).save(L+'tops.webp',lossless=True,method=6,quality=100)
# the islands, forty metres at a time
x0,y0,x1,y1=1761400,5921000,1773400,5933000;c=40;w=round((x1-x0)/c);h=round((y1-y0)/c);I=np.full((h,w),np.nan,'f4');S=set()
for x in np.arange(x0,x1+1,6000):
    for y in np.arange(y0,y1+1,6000):S.add(sheet(min(x,x1-1),min(y,y1-1))[0])
print(S)
for k in S:
    try:g=grab(EL+f'new-zealand/new-zealand/dem_1m/2193/{k}.tiff',x0,y0,x1,y1,w,h,[1],Resampling.average)
    except Exception as x_:print('no',k,str(x_)[:90]);continue
    if g:(j0,j1,i0,i1),a=g;m=~np.ma.getmaskarray(a)[0];I[j0:j1,i0:i1][m]=a.data[0][m]
print('isles',w,h,np.nanmin(I),np.nanmax(I),np.isnan(I).mean());I=np.nan_to_num(I,nan=-1);q=np.clip(np.round(np.clip(I,-1,261)+1)*.97,0,255).astype('uint8');Image.fromarray(q).save(L+'isles.webp',lossless=True,method=6,quality=100)
json.dump({'tops':{'n':n,'cell':cell,'e':E-half,'n1':N+half,'step':.25,'low':-2},'isles':{'w':w,'h':h,'cell':c,'e':x0,'n1':y1,'step':1/.97,'low':-1}},open(L+'land.json','w'));Image.fromarray((np.clip(out,0,40)*6).astype('uint8')).save('look/tops.jpg');Image.fromarray(q).save('look/isles.jpg')
