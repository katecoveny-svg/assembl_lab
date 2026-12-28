from linz import *;import cv2,time
t=time.time();SH=['CA14','CA13','CB13','CB14','BZ13','BZ14','BZ15','CA15','CB15','CA12','BZ12','CB12']
w,s,e,n=1329000,5055000,1343000,5069000
d,h=patch('e',DEM,['CA14'],w,s,e,n,2);d=d[0];print('lidar',h.mean(),round(time.time()-t,1))
d8,h8=patch('e',DEM8,SH,w-8,s-8,e+8,n+8,8);d8=d8[0];print('8m',h8.mean(),round(time.time()-t,1))
np.save('data/n2_lidar.npy',d);np.save('data/n8.npy',d8)
f,hf=patch('e',DEM8,['CA14','CA13','CB13','CB14','BZ13','BZ14','BZ15','CA15','CB15','CA12','BZ12','CB12','BY13','BY14','BY15','BY12','CA11','BZ11','BY16','BZ16','CA16','CB16','BX13','BX14','BX15','BX16','BX12','CC13','CC14','CC15','CC12','CB11'],1280000,5000000,1400000,5120000,80);print('far',hf.mean(),np.nanmax(f),round(time.time()-t,1));np.save('data/far80.npy',f[0])
