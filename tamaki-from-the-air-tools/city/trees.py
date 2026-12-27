# the crowns, in tiles of 540 m so what is out of sight is not drawn, each tile shuffled so half of it is still an even half
import numpy as np,gzip,json
def z16(a):a=np.asarray(a,np.int64).ravel().astype(np.int32);u=((a<<1)^(a>>31)).astype(np.uint16);return (u&255).astype(np.uint8).tobytes()+(u>>8).astype(np.uint8).tobytes()
SZ=[1.0,2.3,3.3,4.8,6.6,.6]
import cv2 as cv_
GD=np.load('ground.npy',mmap_mode='r');ID_=np.fromfile('id.i32',np.int32).reshape(8080,8640);HS=np.fromfile('hs.f32',np.float32).reshape(8080,8640);RF=cv_.dilate(np.where(ID_>0,HS,-99).astype(np.float32),np.ones((7,7),np.uint8));RG=cv_.dilate(np.where(ID_>0,HS,-99).astype(np.float32),cv_.getStructuringElement(cv_.MORPH_ELLIPSE,(17,17)))
for k in 'AB':
    a=np.load(f'crown{k}.npy');v=np.fromfile(f'crown{k}.vis',np.uint8).astype(np.float32)
    # a clump with nothing round it is a lamp post or a wire. The rest share their light with their neighbours, so a crown is lit as one
    from scipy.spatial import cKDTree
    kt=cKDTree(a[:,:3]);d,i=kt.query(a[:,:3],k=9,workers=2);lone=d[:,4]>np.maximum(a[:,3],.9)*2.3;w_=np.exp(-(d/(a[:,3:4]*1.6))**2);v=(v[i]*w_).sum(1)/w_.sum(1);
    # leaves the laser thinks it saw on a wall or a roof are washing, railings and window cleaners
    yy=np.clip((a[:,1]*2).astype(int),0,8079);xx=np.clip((a[:,0]*2).astype(int),0,8639);wall=(RF[yy,xx]>a[:,2]-1.2)&(RF[yy,xx]-GD[yy,xx]>10.5);roofy=(ID_[yy,xx]>0)&(HS[yy,xx]-GD[yy,xx]>10.5);edge=(a[:,3]>1.5)&(RG[yy,xx]-GD[yy,xx]>14)&(a[:,2]>RG[yy,xx]-3.5)&(a[:,2]<RG[yy,xx]+9);bad=wall|roofy|edge;print('over a high roof',(edge&~wall&~roofy).sum());print('on a wall',bad.sum());lone|=bad;a=a[~lone];v=v[~lone];print('alone',lone.sum())
    tx=np.clip((a[:,0]/540).astype(int),0,7);tz=np.clip((a[:,1]/540).astype(int),0,7);tile=tz*8+tx;s=np.array([int(np.argmin(np.abs(np.array(SZ)-q))) for q in np.unique(a[:,3])]);u,inv=np.unique(a[:,3],return_inverse=True);si=s[inv]
    # two halves: even and odd cells, so the first half alone still covers every crown
    half=((np.floor(a[:,0]/a[:,3]).astype(int)+np.floor(a[:,1]/a[:,3]).astype(int))&1)|(a[:,4]>.1).astype(int)
    row=np.floor(a[:,1]/a[:,3]).astype(int);o=np.lexsort((np.where(row&1,-a[:,0],a[:,0]),row,si,half,tile));a=a[o];v=v[o];si=si[o];tile=tile[o];half=half[o]
    n=np.bincount(tile,minlength=64);first=np.bincount(tile,half==0,64).astype(int);q=.25;X=np.round(a[:,0]/q);Z=np.round(a[:,1]/q);Y=np.round(a[:,2]/.25);d=lambda t:np.diff(t,prepend=0)
    lt=np.round(np.clip(v,0,255)/8.23).astype(np.uint8)|(si.astype(np.uint8)<<5);parts=[('x',z16(d(X))),('z',z16(d(Z))),('y',z16(d(Y))),('l',lt.tobytes())]
    j=json.dumps(dict(n=n.tolist(),first=first.tolist(),q=q,parts=[[p,len(b)] for p,b in parts]),separators=(',',':')).encode();raw=len(j).to_bytes(4,'little')+j+b''.join(b for _,b in parts);g=gzip.compress(raw,9,mtime=0);nm='trees' if k=='A' else 'trees-s';open(f'out/{nm}.bin','wb').write(g);print(nm,len(a),len(g)//1024,'KB',{p:len(gzip.compress(b,9))//1024 for p,b in parts})
# the light on the open ground, three metres to the cell
import cv2
g=np.fromfile('gvis.u8',np.uint8).reshape(2020,2160);land=cv2.resize(np.load('land.npy').astype(np.uint8),(2160,2020),interpolation=cv2.INTER_AREA);
import scipy.ndimage as nd
bad=(g==0);i=nd.distance_transform_edt(bad,return_distances=False,return_indices=True);f=g[i[0],i[1]].astype(np.float32);f=cv2.GaussianBlur(f,(0,0),.8);f=cv2.resize(f,(1440,1347),interpolation=cv2.INTER_AREA);from PIL import Image;im=Image.fromarray(np.clip(f,0,255).astype(np.uint8));im.save('out/shade.webp',quality=62,method=6);im.save('out/shade.avif',quality=50,speed=4);import os;print('shade',os.path.getsize('out/shade.webp')//1024,os.path.getsize('out/shade.avif')//1024)
