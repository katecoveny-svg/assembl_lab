# the traced pictures of the room and of the things in it, cleaned round their edges, for the page: python3 plates.py OUT [try]
import numpy as np,cv2,sys,os
from PIL import Image
OUT=sys.argv[1];K=1.6
def fill(a): # colours carried out past every edge, so that no edge picks up black
    c,w=a[...,:3].copy(),a[...,3:].copy();c=c/np.maximum(w,1e-4);solid=(w>.55).astype(np.float32);P=[(c*solid,solid)]
    while min(P[-1][0].shape[:2])>4:x,y=P[-1];P.append((cv2.resize(x,(x.shape[1]//2,x.shape[0]//2),interpolation=cv2.INTER_AREA),cv2.resize(y,(y.shape[1]//2,y.shape[0]//2),interpolation=cv2.INTER_AREA)[...,None]))
    up=P[-1][0]/np.maximum(P[-1][1],1e-6)
    for x,y in P[-2::-1]:u=cv2.resize(up,(x.shape[1],x.shape[0]),interpolation=cv2.INTER_LINEAR);k=np.clip(y*3,0,1);up=np.where(y>1e-3,x/np.maximum(y,1e-6),u)*k+u*(1-k)
    return np.where(solid>0,c,up)
def save(a,n,w):
    e=np.clip(cv2.resize(a,(w,round(w/1.65)),interpolation=cv2.INTER_AREA)/K,0,1)**.5;p=f'{OUT}/{n}.webp';Image.fromarray((e*255+.5).astype(np.uint8)).save(p,quality=80,method=6);print(n,w,os.path.getsize(p)//1000,'KB')
for f,n in ((('room_try' if 'try' in sys.argv else 'plate_room'),'room'),(('room_try' if 'try' in sys.argv else 'plate_props'),'things')):
    if not os.path.exists(f+'.npy'):print('no',f);continue
    a=fill(np.load(f+'.npy').astype(np.float32));print(f,a.shape,np.percentile(a,[1,50,99.5]));save(a,n,min(a.shape[1],3072));save(a,n+'-s',1536)
