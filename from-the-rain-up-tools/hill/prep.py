import numpy as np,cv2
d=np.load('data/n2_lidar.npy');e=np.load('data/n8.npy') # e covers w-8..e+8 at 8 m => 1752x1752 cells
H,W=d.shape
# sample the 8 m heights at the 2 m cell centres
X=(np.arange(W)*2+1+8)/8-.5;Y=(np.arange(H)*2+1+8)/8-.5
mx,my=np.meshgrid(X.astype(np.float32),Y.astype(np.float32));u=cv2.remap(e,mx,my,cv2.INTER_CUBIC)
ok=np.isfinite(d);diff=np.where(ok,d-u,0).astype(np.float32);print('lidar minus contour',np.median(diff[ok]),np.percentile(diff[ok],[5,95]))
# carry the difference across the seam and fade it out over 400 m
w=cv2.GaussianBlur(ok.astype(np.float32),(0,0),60);k=cv2.GaussianBlur(diff,(0,0),60)/np.maximum(w,1e-4);dist=cv2.distanceTransform((~ok).astype(np.uint8),cv2.DIST_L2,5)*2;f=np.clip(1-dist/400,0,1);f=f*f*(3-2*f)
z=np.where(ok,d,u+np.where(w>1e-3,k,0)*f).astype(np.float32);print(np.isnan(z).sum());z.tofile('data/z2.f32')
f=np.load('data/far80.npy');print(np.isnan(f).mean());np.nan_to_num(f,nan=600.).astype(np.float32).tofile('data/far80.f32');np.transpose(np.load('data/n2_rgb.npy'),(1,2,0)).tofile('data/n2.rgb')
