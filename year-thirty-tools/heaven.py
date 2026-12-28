# heaven.py  one real summer sky (Poly Haven, CC0), turned so that its sun stands where ours does, with the sun itself taken out: that is put back as light
import cv2,numpy as np,sys,os
D='/home/claude/thirty/';O='/home/claude/wt/thirty/year-thirty/light/';im=cv2.imread(D+'sky/kloofendal_48d_partly_cloudy_puresky_8k.hdr',-1)[:,:,:3][:,:,::-1].astype('f4');h,w=im.shape[:2];print(im.shape)
s=cv2.resize(im,(1024,512),interpolation=cv2.INTER_AREA);k=np.unravel_index(s.sum(2).argmax(),(512,1024));saz=(k[1]+.5)/1024*360;sel=90-(k[0]+.5)/512*180;print('sun at',saz,sel)
# our directions: azimuth from the way the camera frame counts it, atan2(x,-z). the sun stands at
az,el=np.radians(87),np.radians(45.4);N=np.array([.8956,.4448]);E=np.array([-.4448,.8956]);d=N*np.cos(az)+E*np.sin(az);ours=np.degrees(np.arctan2(d[0],-d[1]))%360;print('ours',ours)
roll=int(round((ours-saz)/360*w))%w;im=np.roll(im,roll,1)
# take the sun's own disc and the worst of its glare down to the brightness of the cloud round it
lum=im@np.array([.2126,.7152,.0722]);top=np.percentile(lum[:h//2],99.0);f=np.minimum(1,(top*1.0/np.maximum(lum,1e-6))**.85);im*=f[...,None];up=im[:h//2]
L=up.shape[0];el_=np.radians(90-(np.arange(L)+.5)/L*90);E_=(up*(np.sin(el_)*np.cos(el_))[:,None,None]).sum((0,1))*(np.pi/2/L)*(2*np.pi/w);print('light on the flat',E_/np.pi)
K=.86/((E_/np.pi)@np.array([.2126,.7152,.0722]));up=up*K;print('scale',K,'now',E_*K/np.pi)
np.save(D+'data/sky.npy',cv2.resize(up,(1024,256),interpolation=cv2.INTER_AREA).astype('f4'))
W,H=6144,1536;a=cv2.resize(up,(W,H),interpolation=cv2.INTER_AREA);pad=256;q=cv2.resize(up,(512,128),interpolation=cv2.INTER_AREA);q=np.concatenate([q[:,-32:],q,q[:,:32]],1);b=cv2.resize(cv2.GaussianBlur(q,(0,0),5)[:,32:-32],(128,32),interpolation=cv2.INTER_AREA);bb=cv2.resize(np.concatenate([b[:,-4:],b,b[:,:4]],1),(W+W*8//128,H),interpolation=cv2.INTER_LINEAR)[:,W*4//128:W*4//128+W]
r=a/np.maximum(bb,1e-4);r8=np.clip(np.sqrt(np.clip(r/4,0,1))*255+.5,0,255).astype('u1');cv2.imwrite(O+'cloud.webp',r8[:,:,::-1],[cv2.IMWRITE_WEBP_QUALITY,78]);half=np.concatenate([b,np.ones_like(b[...,:1])],-1).astype(np.float16);import gzip;open(O+'blue.pack','wb').write(gzip.compress(half.tobytes(),9));print(os.path.getsize(O+'cloud.webp')>>10,os.path.getsize(O+'blue.pack')>>10,'KB')
t=np.clip(a*.62,0,None);t=np.clip(t*(2.51*t+.03)/(t*(2.43*t+.59)+.14),0,1)**(1/2.2);cv2.imwrite(D+'look/sky.jpg',cv2.resize((t[:,:,::-1]*255).astype('u1'),(1536,384),interpolation=cv2.INTER_AREA))
