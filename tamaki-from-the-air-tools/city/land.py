# the edge of the land, wharves and all, and what floats beside it
import numpy as np,cv2,pickle
from shapely.geometry import Polygon,box
from shapely import make_valid
h,w=8080,8640;C=np.fromfile('C.u8',np.uint8).reshape(h,w);gd=np.load('ground.npy');gn=np.load('grid_gn.npy',mmap_mode='r');o=np.load('grid_o.npy');rf=np.load('roof.npy')
E=lambda n:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n))
g=np.load('grid_g.npy',mmap_mode='r');gz=np.where(np.array(gn)>0,np.array(g)/np.maximum(np.array(gn),1),-9);firm=cv2.boxFilter((gz>.25).astype(np.float32),-1,(9,9))>.12
up=(C==1)|(C==2);has=o>-50;lo=cv2.erode(np.where(has,o,99).astype(np.float32),np.ones((5,5),np.uint8));hi=cv2.dilate(np.where(has,o,-99).astype(np.float32),np.ones((5,5),np.uint8))
deck=has&(o>1.9)&(o<5.2)&(hi-lo<.5);deck=cv2.morphologyEx(cv2.morphologyEx(deck.astype(np.uint8),cv2.MORPH_CLOSE,E(9)),cv2.MORPH_OPEN,E(9));n,lab,st,_=cv2.connectedComponentsWithStats(deck);k=np.zeros(n,bool);k[1:]=st[1:,4]>900;deck=k[lab]
wet=C==3;land=(firm|(up&(gd>.2))|deck)&~wet;land=cv2.morphologyEx(cv2.morphologyEx(land.astype(np.uint8),cv2.MORPH_CLOSE,E(11)),cv2.MORPH_OPEN,E(11));n,lab,st,_=cv2.connectedComponentsWithStats(land);k=np.zeros(n,bool);k[1:]=st[1:,4]>3000;land=k[lab]
# a gap in the land is only water if the photo and the laser both say so
inv=(~land).astype(np.uint8);n,lab,st,_=cv2.connectedComponentsWithStats(inv);c3=np.bincount(lab.ravel(),wet.ravel().astype(np.float64),minlength=n)
sea=np.zeros(n,bool);sea[1:]=(st[1:,4]>1600)&(c3[1:]>.45*st[1:,4])
for i in np.argsort(-st[1:,4])[:14]+1:print('gap',st[i],round(c3[i]/st[i,4],2),sea[i])
land=~sea[lab];np.save('land.npy',land);print('land %.3f'%land.mean())
# outlines, straight where a wharf is straight
m=cv2.copyMakeBorder(land.astype(np.uint8),2,2,2,2,cv2.BORDER_REPLICATE);cs,hi_=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE);ring=lambda c:((c[:,0].astype(float)+.5)-2)/2;P=[]
frame=box(0,0,w/2,h/2)
for i,c in enumerate(cs):
    if hi_[0][i][3]>=0 or cv2.contourArea(c)<2500:continue
    ho=[];q=hi_[0][i][2]
    while q>=0:
        if cv2.contourArea(cs[q])>1200:ho.append(ring(cs[q]))
        q=hi_[0][q][0]
    p=Polygon(ring(c),ho);p=p if p.is_valid else make_valid(p);p=p.buffer(.25,join_style=2).simplify(.9).intersection(frame);P+=[t for t in ([p] if p.geom_type=='Polygon' else p.geoms) if t.geom_type=='Polygon' and t.area>300]
print(len(P),'pieces of land',sum(len(p.exterior.coords)+sum(len(i.coords) for i in p.interiors) for p in P),'corners',[round(p.area) for p in P][:12]);pickle.dump(P,open('shore.pkl','wb'))
a=np.fromfile('P.u8',np.uint8).reshape(h,w,3)[...,::-1].copy()
for p in P:
    for r in [p.exterior]+list(p.interiors):cv2.polylines(a,[np.round(np.array(r.coords)*2).astype(np.int32)],True,(0,0,255),2)
s=cv2.resize(a[150:2600,1200:8640],None,fx=.27,fy=.27,interpolation=cv2.INTER_AREA);cv2.imwrite('/tmp/z.jpg',s,[1,88])
