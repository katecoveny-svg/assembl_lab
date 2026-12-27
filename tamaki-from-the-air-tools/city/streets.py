# street lamps along the real roads (OpenStreetMap, by way of OpenFreeMap): where the light falls of an evening, two metres to a dot
import pickle,numpy as np,cairocffi as cairo,cv2
from shapely.geometry import shape,LineString,MultiLineString,Polygon,MultiPolygon
from pyproj import Transformer
T=Transformer.from_crs(4326,2193,always_xy=True);W0,N0=1755520,5921960;Z=2**14;D=pickle.load(open('ofm.pkl','rb'));W,H=2160,2020
def conv(c,tx,ty,e):a=np.asarray(c,float);x=(tx+a[:,0]/e)/Z;y=(ty+a[:,1]/e)/Z;E,N=T.transform(x*360-180,np.degrees(np.arctan(np.sinh(np.pi*(1-2*y)))));return np.c_[E-W0,N0-N]
# how bright, how far apart, how wide the pool: by the kind of road
K={'motorway':(1.0,38,11),'trunk':(1.0,34,11),'primary':(1.0,28,10),'secondary':(.95,28,9.5),'tertiary':(.85,30,9),'minor':(.62,34,8.5),'busway':(.8,30,9),'service':(.24,40,7),'path':(.13,42,5),'pier':(.30,26,6)}
g=np.zeros((H,W),np.float32);n=0;seen=set()
def pool(x,y,a,r):
    s=r/2;R=int(3*s)+2;cx,cy=x/2,y/2;i0,j0=int(cx)-R,int(cy)-R
    if i0<0 or j0<0 or i0+2*R+1>=W or j0+2*R+1>=H:return
    yy,xx=np.mgrid[j0:j0+2*R+1,i0:i0+2*R+1];d2=((xx+.5-cx)**2+(yy+.5-cy)**2)/(s*s);g[j0:j0+2*R+1,i0:i0+2*R+1]=np.maximum(g[j0:j0+2*R+1,i0:i0+2*R+1],a/(1+d2*1.15)**1.7+0) if False else g[j0:j0+2*R+1,i0:i0+2*R+1]+a*np.exp(-d2*.9)
for (tx,ty),d in D.items():
    L=d['transportation'];e=L['extent']
    for f in L['features']:
        p=f['properties'];k=p.get('class')
        if k not in K or p.get('brunnel')=='tunnel':continue
        q=shape(f['geometry'])
        if isinstance(q,(Polygon,MultiPolygon)):continue
        for l in(q.geoms if isinstance(q,MultiLineString) else [q]):
            if not isinstance(l,LineString):continue
            m=LineString(conv(l.coords,tx,ty,e));a,s,r=K[k];t=(hash((round(m.coords[0][0]),round(m.coords[0][1])))%97)/97*s*.5+s*.25;side=1
            while t<m.length:
                c=m.interpolate(t);u=m.interpolate(min(m.length,t+1));dx,dy=u.x-c.x,u.y-c.y;l_=np.hypot(dx,dy) or 1;off=3.2*side;x,y=c.x-dy/l_*off,c.y+dx/l_*off;key=(round(x/9),round(y/9))
                if 0<x<4320 and 0<y<4040 and key not in seen:seen.add(key);pool(x,y,a,r);n+=1
                t+=s;side=-side
print(n,'lamps',g.max(),np.percentile(g[g>.02],[50,90,99]))
# the light stays off roofs: a building in the way keeps it on the road side
import os
ids=np.memmap('id.i32',np.int32,'r',shape=(8080,8640));b=(ids[::4,::4]>0)
g=np.clip(g,0,1.6);soft=cv2.GaussianBlur(g,(0,0),1.0);soft[b]*=.0;out=np.clip(np.sqrt(soft/1.6)*255,0,255).astype(np.uint8);cv2.imwrite('/tmp/city/out/lamps.png',out);print(out.shape,(out>8).mean())
from PIL import Image
im=Image.fromarray(out);im.save('/tmp/city/out/lamps.webp',quality=62,method=6);print(os.path.getsize('/tmp/city/out/lamps.webp')//1024,'KB webp')
try:
    im.save('/tmp/city/out/lamps.avif',quality=48,speed=2);print(os.path.getsize('/tmp/city/out/lamps.avif')//1024,'KB avif')
except Exception as x:print(x)
