# the bare ground as few triangles as will hold it to a quarter of a metre, cut exactly along the shore
import numpy as np,cv2,pickle,shapely,triangle as tr,time
from pydelatin import Delatin
from shapely.geometry import Polygon
from shapely.ops import unary_union
h,w=8080,8640;gd=np.load('ground.npy');land=np.load('land.npy');P=pickle.load(open('shore.pkl','rb'));t0=time.time()
k=land.astype(np.float32);a=np.where(land,gd,0).astype(np.float32);s=(w//4,h//4);A=cv2.resize(a,s,interpolation=cv2.INTER_AREA);K=cv2.resize(k,s,interpolation=cv2.INTER_AREA);v=A/np.maximum(K,1e-3);v[K<.3]=np.nan
import scipy.ndimage as nd
i=nd.distance_transform_edt(np.isnan(v),return_distances=False,return_indices=True);v=v[i[0],i[1]];v=np.maximum(v,1.2);v=cv2.GaussianBlur(v,(0,0),1.5);v2=cv2.copyMakeBorder(v,1,1,1,1,cv2.BORDER_REPLICATE)
H_=lambda x,y:nd.map_coordinates(v2,[np.asarray(y)/2-.5+1,np.asarray(x)/2-.5+1],order=1,mode='nearest')
D=Delatin(v2.astype(np.float32),width=v2.shape[1],height=v2.shape[0],max_error=.42);V=D.vertices;print('free mesh',len(V),'corners',len(D.triangles),round(time.time()-t0),'s')
x=np.clip((V[:,0]-1+.5)*2,0,w/2);y=np.clip((V[:,1]-1+.5)*2,0,h/2);U=unary_union(P);inn=U.buffer(-2.6);shapely.prepare(inn);ok=shapely.contains_xy(inn,x,y);edge=(x<.01)|(y<.01)|(x>w/2-.01)|(y>h/2-.01)
pts=[np.c_[x[ok&~edge],y[ok&~edge]]];seg=[];n=len(pts[0]);rings=[]
for p in P:
    for r in [p.exterior]+list(p.interiors):
        c=np.array(r.coords)[:-1];o=[]
        for j in range(len(c)):
            u,q=c[j],c[(j+1)%len(c)];d=np.hypot(*(q-u));m=max(1,int(np.ceil(d/16)));o+=[u+(q-u)*e/m for e in range(m)]
        o=np.array(o);pts.append(o);seg+=[(n+j,n+(j+1)%len(o)) for j in range(len(o))];rings.append((n,len(o)));n+=len(o)
pts=np.vstack(pts);T=tr.triangulate(dict(vertices=pts,segments=np.array(seg)),'p');assert len(T['vertices'])==len(pts),(len(T['vertices']),len(pts))
t=T['triangles'];c=pts[t].mean(1);shapely.prepare(U);t=t[shapely.contains_xy(U,c[:,0],c[:,1])];z=H_(pts[:,0],pts[:,1]);print(len(pts),'corners',len(t),'triangles, shore',sum(r[1] for r in rings))
# how wrong it is, looked at from the grid
e=H_(c[:len(t),0],c[:len(t),1]);np.savez('tin.npz',p=pts,z=z,t=t,rings=np.array(rings));print(round(time.time()-t0),'s','z',z.min(),z.max())
