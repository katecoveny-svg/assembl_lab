import pickle,numpy as np,cv2,scipy.ndimage as nd
from shapely.geometry import Polygon
O=pickle.load(open('feet.pkl','rb'));gd=np.load('ground.npy');rf=np.load('roof.npy');h,w=gd.shape;ID=np.zeros((h,w),np.int32)
# roofs the map does not know yet, from the laser alone
M=np.zeros((h,w),np.uint8)
def fill(a,p,v):
    c=[np.round((np.array(p.exterior.coords)*2-.5)*16).astype(np.int32)]+[np.round((np.array(i.coords)*2-.5)*16).astype(np.int32) for i in p.interiors];cv2.fillPoly(a,c,v,cv2.LINE_8,4)
for p,_,_ in O:fill(M,p,1)
R=rf>gd+2.4;out=(R&~(cv2.dilate(M,np.ones((5,5),np.uint8))>0)).astype(np.uint8);out=cv2.morphologyEx(out,cv2.MORPH_OPEN,np.ones((9,9),np.uint8));cs,hi=cv2.findContours(out,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);k=0
for c in cs:
    if cv2.contourArea(c)>240:
        q=Polygon((c[:,0].astype(float)+.5)/2).buffer(.25).simplify(1.0)
        if q.is_valid and q.area>60:O.append((q,0,0));k+=1
print(k,'more from the laser')
for i,(p,_,_) in enumerate(O):fill(ID,p,i+1)
ID[(~R)]=0
# small gaps in a roof belong to it
hs=np.where(R,rf,0).astype(np.float32);hole=np.zeros((h,w),np.int32)
for i,(p,_,_) in enumerate(O):fill(hole,p,i+1)
gap=((hole>0)&~R).astype(np.uint8);n,l,s,_=cv2.connectedComponentsWithStats(gap,connectivity=4);sm=np.zeros(n,bool);sm[1:]=s[1:,4]<120;sm=sm[l]
i=nd.distance_transform_edt(~R,return_distances=False,return_indices=True);near=rf[i[0],i[1]];hs[sm]=near[sm];ID[sm]=hole[sm];hs=cv2.medianBlur(hs,3)
hs.tofile('hs.f32');ID.tofile('id.i32');pickle.dump(O,open('feet2.pkl','wb'));print(len(O),'roofs',(ID>0).mean())
