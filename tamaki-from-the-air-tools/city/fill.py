import numpy as np,cv2,scipy.ndimage as nd,time
L=lambda k:np.load(f'/tmp/city/grid_{k}.npy');t=time.time()
g,gn=L('g'),L('gn');G=np.where(gn>0,g/np.maximum(gn,1),np.nan).astype(np.float32)
# the ground under buildings and trees is drawn across from what the laser did reach
def across(a,m,rounds=9):
    # pull-push: average what is known at ever coarser cells, then hand it back down
    lv=[(np.where(m,a,0).astype(np.float32),m.astype(np.float32))]
    for _ in range(rounds):
        v,k=lv[-1];s=(max(1,v.shape[1]//2),max(1,v.shape[0]//2));lv.append((cv2.resize(v,s,interpolation=cv2.INTER_AREA),cv2.resize(k,s,interpolation=cv2.INTER_AREA)))
    o=lv[-1][0]/np.maximum(lv[-1][1],1e-6)
    for v,k in lv[-2::-1]:
        u=cv2.resize(o,(v.shape[1],v.shape[0]),interpolation=cv2.INTER_LINEAR);a_=np.clip(k,0,1);o=v+u*(1-a_)if a_.max()<=1 else u
    return o
gd=across(G,~np.isnan(G));np.save('ground.npy',gd)
b,bn=L('b'),L('bn');B=np.where(bn>0,b,np.nan)
m=~np.isnan(B);n=cv2.boxFilter(m.astype(np.float32),-1,(3,3));solid=cv2.morphologyEx((n>.34).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))>0
i=nd.distance_transform_edt(~m,return_distances=False,return_indices=True);Bf=np.where(solid,B[i[0],i[1]],np.nan);Bf=np.where(np.isnan(Bf),-99,Bf).astype(np.float32);Bf=np.where(solid,cv2.medianBlur(Bf,3),-99);np.save('roof.npy',Bf)
v,vn=L('v'),L('vn');np.save('veg.npy',np.where(vn>0,v,-99).astype(np.float32))
print('ground',gd.min(),gd.max(),'roof cells %.1f%%'%(solid.mean()*100),round(time.time()-t),'s')
top=np.maximum(gd,np.maximum(Bf,np.where(vn>0,v,-99)));np.save('top.npy',top)
s=top[2000:6800:2,2900:7100:2];gx,gy=np.gradient(s);hs=np.clip(.62+.16*(gx+gy),0,1);cv2.imwrite('/tmp/z.jpg',(hs*255).astype(np.uint8),[1,90])
