import numpy as np,cv2,pickle
h,w=8080,8640;land=np.load('land.npy');o=np.load('grid_o.npy');vg=np.load('veg.npy',mmap_mode='r');rf=np.load('roof.npy',mmap_mode='r');sea=~cv2.dilate(land.astype(np.uint8),np.ones((3,3),np.uint8)).astype(bool)
z=np.maximum(o,np.maximum(np.array(vg),np.array(rf)));z[~sea]=-99;has=z>-50
q=z[has&(z<4)];hh,e=np.histogram(q,np.arange(-1.6,4,.2));print({round(float(a),1):int(b) for a,b in zip(e,hh)})
# fill single missing cells, take off the odd high point (a mast, a wire)
v=np.where(has,z,-9).astype(np.float32);near=cv2.dilate(v,np.ones((3,3),np.uint8));f=np.where(has,v,near);cnt=cv2.boxFilter(has.astype(np.float32),-1,(3,3),normalize=False);solid=cnt>=4;f=np.where(solid,f,-9).astype(np.float32);med=cv2.medianBlur(f,3)
np.save('afl.npy',med);mast=has&(z>med+4);np.save('mast.npy',mast)
b=(med>.75).astype(np.uint8);b=cv2.morphologyEx(b,cv2.MORPH_OPEN,np.ones((3,3),np.uint8));n,lab,st,ce=cv2.connectedComponentsWithStats(b,connectivity=4);a=st[1:,4]*.25;print(n-1,'things afloat, areas',np.percentile(a,[10,50,90,99,100]).round(),(a>8).sum())
P=np.fromfile('P.u8',np.uint8).reshape(h,w,3)
y,x=slice(850,1750),slice(1250,2750);s=P[y,x,::-1].copy();c=np.random.RandomState(3).randint(80,255,(n,3),np.uint8);c[0]=0;k=lab[y,x]>0;s[k]=c[lab[y,x]][k];p=(med[y,x]>-.7)&(med[y,x]<=.75)&~k;s[p]=(255,255,0);cv2.imwrite('/tmp/z.jpg',s,[1,90])
