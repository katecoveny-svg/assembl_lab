# the photographed sky turned so its sun stands where ours does; sun taken out and measured
import numpy as np,cv2
AZ,EL=67.,17.1;f32=np.float32
a=cv2.imread('je4.hdr',-1)[...,::-1].astype(np.float64);H,W=a.shape[:2] # RGB
az=(np.arange(W)+.5)/W*360;el=90-(np.arange(H)+.5)/H*180
j,i=np.unravel_index(cv2.GaussianBlur(a.max(-1).astype(f32),(0,0),2).argmax(),(H,W));sa,se=az[i],el[j];print('sun at u',i/W,'el',se)
A,E=np.meshgrid(np.radians(az),np.radians(el));d=np.stack([np.sin(A)*np.cos(E),np.cos(A)*np.cos(E),np.sin(E)],-1);s=np.array([np.sin(np.radians(sa))*np.cos(np.radians(se)),np.cos(np.radians(sa))*np.cos(np.radians(se)),np.sin(np.radians(se))]);ang=np.degrees(np.arccos(np.clip(d@s,-1,1)));dw=(2*np.pi/W)*(np.pi/H)*np.cos(E)
ring=np.median(a[(ang>5)&(ang<7)],0);m=ang<4;ex=np.clip(a-ring,0,None);sun=(ex*dw[...,None])[m].sum(0);print('sun irradiance',sun,'ring',ring)
b=a.copy();f=np.clip((ang-3)/2.5,0,1)[...,None];b=b*f+np.minimum(b,ring*1.4)*(1-f)
up=E>np.radians(4);skyE=(b*dw[...,None]*np.sin(E)[...,None])[up].sum(0);print('sky irradiance on the flat',skyE,'sun on the flat',sun*np.sin(np.radians(se)))
# below the horizon and the trees: carry the sky at 6 degrees down
k=int((90-6)/180*H);
for q in range(k,H):b[q]=b[k]
# roll so column 0 is world azimuth 0
sh=int(round((sa-AZ)/360*W));b=np.roll(b,-sh,1);o=cv2.resize(b.astype(f32),(1024,512),interpolation=cv2.INTER_AREA);o.tofile('../data/sky.f32');np.save('../data/sun.npy',np.array(sun));print('done',o.shape,o.mean((0,1)))
