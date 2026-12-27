# the beach the page draws: heights above Auckland chart datum from LINZ's 1 m survey of 2016-18, flown near the lowest of the tide
import sys;sys.path.insert(0,'/tmp/bay')
from frame import *
import subprocess,gzip,scipy.ndimage as nd
CD=2.096 # chart datum is 5.233 m below benchmark DD1N, which stands 3.137 m above NZVD2016 (LINZ): 2.096 m below NZVD2016
raw=np.fromfile('/tmp/bay/chelt_y16n.f32',np.float32).reshape(N,N)+CD
raw=np.where(np.isnan(raw),.17,raw)
sea=nd.binary_opening(raw<.215,iterations=2);lab,k=nd.label(sea);big=np.argmax(np.bincount(lab.ravel())[1:])+1;sea=lab==big
# single returns off a post or a bird, then the noise of the scanner itself
m=nd.median_filter(raw,3);d=np.where(np.abs(raw-m)>.12,m,raw);d=np.where(raw<3.2,cv2.GaussianBlur(d,(0,0),.85),d)
# beyond the lowest water the survey saw only the sea. The bed goes on down at the slope it left with
far=cv2.distanceTransform(sea.astype(np.uint8),cv2.DIST_L2,5);bed=np.where(sea,.19-far*.012-np.clip(far-60,0,None)*.004,d);bed=np.maximum(bed,-7)
bed=np.where(sea&(far<14),cv2.GaussianBlur(bed.astype(np.float32),(0,0),3),bed).astype(np.float32)
bed.tofile('bed.f32');subprocess.run(['./flood','bed.f32',str(N),str(N),'.10','fill.f32'],check=True);fill=np.fromfile('fill.f32',np.float32).reshape(N,N)
W,H=768,512;x=(np.arange(W)+.5-384).astype(np.float32);f=(-48+np.arange(H)+.5).astype(np.float32);X,F=np.meshgrid(x,f) # row 0 is behind you, the last row furthest out
h=height(None,X,F,bed);p=np.clip(height(None,X,F,fill)-h,0,.5)
h=np.minimum(h,5.4);h=np.where(F<-26,np.minimum(5.0,np.maximum(h,4.6)),h);p=np.where(h>3.6,0,p)
q=np.round((h+8)*100).astype(np.int32) # centimetres
# each number is told as the difference from what its neighbours would make you expect
def lean(a):
    b=np.zeros_like(a);b[1:,1:]=a[1:,:-1]+a[:-1,1:]-a[:-1,:-1];b[0,1:]=a[0,:-1];b[1:,0]=a[:-1,0];r=a-b;return ((r<<1)^(r>>31)).astype(np.uint16)
r=lean(q);pp=lean(np.round(p*200).astype(np.int32));o=np.array([W,H],np.uint16).tobytes()+(r&255).astype(np.uint8).tobytes()+(r>>8).astype(np.uint8).tobytes()+(pp&255).astype(np.uint8).tobytes()+(pp>>8).astype(np.uint8).tobytes()
z=gzip.compress(o,9,mtime=0);open('beach.bin.gz','wb').write(z);print('packed',len(z)//1024,'KB; heights',h.min(),h.max(),'ponds deeper than 2 cm %.1f%% of the flat'%(100*((p>.02)&(h<1.3)).sum()/(h<1.3).sum()))
h.astype(np.float32).tofile('h.f32');p.astype(np.float32).tofile('p.f32')
