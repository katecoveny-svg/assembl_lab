# the lawn under the trees: the photograph shows their crowns and what was left of their shadows, and here the trees stand on it themselves, so the grass is put back
import numpy as np,cv2,io
from PIL import Image
X0,Y0,S=2770,2820,256;h0,w0=8080,8640;sl=np.s_[Y0*2:(Y0+S)*2,X0*2:(X0+S)*2];v=np.asarray(Image.open('out/lawn.avif').convert('RGB')).copy() if not __import__('os').path.exists('lawn0.npy') else np.load('lawn0.npy');np.save('lawn0.npy',v);n=v.shape[0]
ids=np.memmap('id.i32',np.int32,'r',shape=(h0,w0))[sl]>0;up=np.memmap('T.f32',np.float32,'r',shape=(h0,w0))[sl]-np.load('ground.npy',mmap_mode='r')[sl];big=lambda m,k=1:cv2.resize(m.astype(np.uint8),(n,n),interpolation=cv2.INTER_NEAREST)>0
E=lambda k:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k));tree=(up>1.6)&~ids;tree=cv2.morphologyEx(tree.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
f=v.astype(np.float32);l=f@np.array([.3,.55,.15],np.float32);green=f[...,1]-np.maximum(f[...,0],f[...,2]);near=cv2.dilate(big(tree).astype(np.uint8),E(121))>0;crown=cv2.dilate(big(tree).astype(np.uint8),E(29))>0
grass=cv2.blur((green>3).astype(np.float32),(65,65))>.55;dark=(l<82)&(near|grass);dark=cv2.morphologyEx(dark.astype(np.uint8),cv2.MORPH_OPEN,E(5));bright=((f[...,0]>150)&(f[...,1]>150)&(f[...,2]<f[...,1]-32)&near).astype(np.uint8)
# keep the road, the cars on it and the museum
road=cv2.dilate(cv2.morphologyEx(((np.abs(f[...,0]-f[...,2])<16)&(green<6)&(l>55)&(l<150)).astype(np.uint8),cv2.MORPH_OPEN,E(23)),E(9))>0;bld=cv2.dilate(big(ids).astype(np.uint8),E(25))>0
m=(crown|(cv2.dilate(dark,E(19))>0)|(cv2.dilate(bright,E(13))>0))&~bld&~(road&~crown);m=cv2.dilate(m.astype(np.uint8),E(7))>0;m&=~bld;ok=(~m&~road&~bld&(green>-14)).astype(np.float32);print('put back',m.mean().round(3))
# the colour of the grass round about, with real blades from elsewhere on the same lawn
low=np.zeros_like(f);w=np.zeros((n,n),np.float32)
for s in(24,60,150,400):
    k=n/ (n//8);a=cv2.resize(f*ok[...,None],(n//8,n//8),interpolation=cv2.INTER_AREA);b=cv2.resize(ok,(n//8,n//8),interpolation=cv2.INTER_AREA);A=cv2.GaussianBlur(a,(0,0),s/8);B=cv2.GaussianBlur(b,(0,0),s/8);g=cv2.resize(A/np.maximum(B,1e-4)[...,None],(n,n),interpolation=cv2.INTER_LINEAR);t=np.clip((cv2.resize(B,(n,n),interpolation=cv2.INTER_LINEAR)-.10)*5,0,1)*(1-w);low+=g*t[...,None];w+=t
low/=np.maximum(w,1e-3)[...,None];p=f[1262:1582,1168:1488];p=np.clip(p-cv2.GaussianBlur(p,(0,0),7),-22,22);p=np.concatenate([p,p[::-1]],0);p=np.concatenate([p,p[:,::-1]],1);r=int(np.ceil(n/p.shape[0]));blades=np.tile(p,(r,r,1))[:n,:n]
q=cv2.GaussianBlur(m.astype(np.float32),(0,0),4)[...,None];o=np.clip(f*(1-q)+(low+blades)*q,0,255).astype(np.uint8);b=io.BytesIO();Image.fromarray(o).save(b,'AVIF',quality=50,speed=4);open('out/lawn.avif','wb').write(b.getvalue());print(len(b.getvalue())//1024,'KB');cv2.imwrite('/tmp/z.jpg',cv2.resize(o[...,::-1],(1000,1000),interpolation=cv2.INTER_AREA),[1,90])
