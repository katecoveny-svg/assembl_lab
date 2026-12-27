import numpy as np,cv2,scipy.ndimage as nd
gd=np.load('ground.npy');rf=np.load('roof.npy');vg=np.load('veg.npy');gn=np.load('grid_gn.npy');o=np.load('grid_o.npy');p=np.load('p24.npy')[...,:3]
h,w=gd.shape
# water: low, and the laser had nothing back from it (it swallows the light) or the photo is dark and blue-green there
rgb=p.astype(np.float32);bn=np.load('grid_bn.npy');vn=np.load('grid_vn.npy');any_=((gn>0)|(bn>0)|(vn>0)).astype(np.float32)
none=cv2.boxFilter(any_,-1,(7,7))<.42;teal=(rgb[...,1]-rgb[...,0]>12)&(rgb[...,2]-rgb[...,0]>8)&(rgb.sum(2)<390);deep=(gd<1.2)&none
cand=((none&teal)|deep)&(rf<gd+1.5)
c=cv2.morphologyEx(cand.astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5),np.uint8));c=cv2.morphologyEx(c,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))
n,lab,st,_=cv2.connectedComponentsWithStats(c);keep=np.zeros(n,bool);keep[1:]=st[1:,4]>5000;water=keep[lab];print('water',water.mean(),[int(x) for x in sorted(st[1:,4])[-6:]])
np.save('water.npy',water)
sea=-.55
roof=(rf>gd+2.2)&~water;veg=(vg>gd+1.6)&~water&~(roof&(rf>vg-1.5))
top=gd.copy();top[roof]=rf[roof];top[veg]=vg[veg];top[water]=sea
cls=np.zeros((h,w),np.uint8);cls[roof]=1;cls[veg]=2;cls[water]=3
np.save('T.npy',top.astype(np.float32));np.save('C.npy',cls)
# which way each wall faces, from the shape of the roof it belongs to, smoothed so a slanting street stays a slanting street
m=cv2.GaussianBlur(np.where(roof,np.minimum(rf-gd,40),0).astype(np.float32),(0,0),3.2);gx=cv2.Sobel(m,cv2.CV_32F,1,0);gy=cv2.Sobel(m,cv2.CV_32F,0,1);l=np.hypot(gx,gy)+1e-6
np.save('NX.npy',(-gx/l).astype(np.float16));np.save('NY.npy',(-gy/l).astype(np.float16))
cv2.imwrite('/tmp/z.jpg',cv2.resize(np.dstack([np.where(water,220,p[...,2]),np.where(roof,200,p[...,1]),np.where(veg,60,p[...,0])]).astype(np.uint8),(1296,1212),interpolation=cv2.INTER_AREA))
