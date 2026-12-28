from linz import *;import cv2,time
t=time.time();SH=[a+b for a in('CB','CA','BZ','BY','BX') for b in('10','11','12','13','14','15')]
w,s,e,n=1250000,5030000,1370000,5150000
f,h=patch('e',DEM8,SH,w,s,e,n,40);f=f[0];print(f.shape,h.mean(),np.nanmin(f),np.nanmax(f),round(time.time()-t,1));f=np.nan_to_num(f,nan=0.);f.astype(np.float32).tofile('data/far40.f32')
# colour: 24 m photo on the same square at 40 m; sea and holes filled by height
a=np.load('data/far24.npy');X=(w+(np.arange(3000)+.5)*40-1255008)/24-.5;Y=(5140008-(n-(np.arange(3000)+.5)*40))/24-.5
c=cv2.remap(cv2.GaussianBlur(a,(0,0),.6),np.tile(X.astype(np.float32),(3000,1)),np.tile(Y.astype(np.float32)[:,None],(1,3000)),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=0)
LUT=np.array([q/12.92 if q<=.04045 else((q+.055)/1.055)**2.4 for q in np.arange(256)/255],np.float32);l=LUT[c];ok=c.max(-1)>6
gx=cv2.Sobel(f,cv2.CV_32F,1,0,scale=1/8/40);gy=cv2.Sobel(f,cv2.CV_32F,0,1,scale=1/8/40);nz=1/np.sqrt(gx*gx+gy*gy+1);nx,ny=-gx*nz,-gy*nz
el,az=np.radians(42),np.radians(20);S=np.clip(nx*np.sin(az)*np.cos(el)-ny*np.cos(az)*np.cos(el)+nz*np.sin(el),0,1);k=.35+S;l=l/k[...,None]*1.0
grass=np.array([.20,.165,.09],np.float32);bush=np.array([.028,.04,.02],np.float32);rock=np.array([.17,.16,.15],np.float32)
t1=np.clip((f-900)/300,0,1)[...,None];fill=bush*(1-t1)+grass*t1;t2=np.clip((f-1500)/300,0,1)[...,None];fill=fill*(1-t2)+rock*t2;l=np.where(ok[...,None],l,fill)
# mid September: snow lies on the high ground, lower on the south sides, off the steep faces
rng=np.random.default_rng(3);ns=sum(cv2.resize(rng.standard_normal((3000//q,3000//q)).astype(np.float32),(3000,3000),interpolation=cv2.INTER_CUBIC)*a for q,a in((60,60),(20,40),(6,30)))
line=1330+ns+(-ny)*0+ny*(-260)*-1*-1 # ny<0 faces north, which melts first
south=ny # + = facing south
line=1420+ns-260*south;sn=np.clip((f-line)/170,0,1)*np.clip((nz-.58)/.16,0,1);sn=sn*sn*(3-2*sn);snow=np.array([.80,.82,.86],np.float32);l=l*(1-sn[...,None])+snow*sn[...,None]
o=(np.where(l<=.0031308,l*12.92,1.055*np.maximum(l,1e-6)**(1/2.4)-.055)*255+.5).clip(4,255).astype(np.uint8);o.tofile('data/far.alb');cv2.imwrite('look/alb_far.jpg',cv2.resize(o,(1200,1200),interpolation=cv2.INTER_AREA)[...,::-1],[1,88])
