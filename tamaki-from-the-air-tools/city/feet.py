# the outlines (OpenStreetMap, by way of OpenFreeMap) in metres from the north-west corner of the survey: x east, y south
import pickle,numpy as np,math,json
from shapely.geometry import shape,Polygon,MultiPolygon
from shapely.ops import unary_union
from shapely import affinity,make_valid
from pyproj import Transformer
T=Transformer.from_crs(4326,2193,always_xy=True);W0,N0=1755520,5921960;D=pickle.load(open('ofm.pkl','rb'));P=[];Z=2**14
def ll(tx,ty,px,py,e):
    x=(tx+px/e)/Z;y=(ty+py/e)/Z;lon=x*360-180;lat=np.degrees(np.arctan(np.sinh(np.pi*(1-2*y))));return lon,lat
def conv(poly,tx,ty,e):
    def r(c):a=np.asarray(c,float);lo,la=ll(tx,ty,a[:,0],a[:,1],e);E,N=T.transform(lo,la);return np.c_[E-W0,N0-N]
    return Polygon(r(poly.exterior.coords),[r(i.coords) for i in poly.interiors])
for (tx,ty),d in D.items():
    L=d['building'];e=L['extent']
    for f in L['features']:
        g=shape(f['geometry']);pr=f['properties'];gs=g.geoms if isinstance(g,MultiPolygon) else [g]
        for p in gs:
            if p.is_empty or p.area<4:continue
            q=conv(p,tx,ty,e)
            if not q.is_valid:q=make_valid(q)
            for k in (q.geoms if hasattr(q,'geoms') else [q]):
                if k.geom_type=='Polygon' and k.area>9:
                    b=k.bounds
                    if b[2]>0 and b[0]<4320 and b[3]>0 and b[1]<4040:P.append((k,pr.get('render_height',0),pr.get('render_min_height',0),(tx,ty)))
print(len(P),'outlines before joining across tile edges')
# a building cut in two by the edge of a map tile is put back together
from shapely.strtree import STRtree
G=[p[0] for p in P];tree=STRtree(G);par=list(range(len(G)))
def fd(i):
    while par[i]!=i:par[i]=par[par[i]];i=par[i]
    return i
for i,g in enumerate(G):
    for j in tree.query(g):
        if j>i and P[i][3]!=P[j][3] and g.intersection(G[j]).area>.4:par[fd(i)]=fd(j)
K={}
for i in range(len(G)):K.setdefault(fd(i),[]).append(i)
O=[]
for k,v in K.items():
    u=unary_union([G[i].buffer(.02) for i in v]) if len(v)>1 else G[v[0]]
    for q in (u.geoms if hasattr(u,'geoms') else [u]):O.append((q.simplify(.35),max(P[i][1] for i in v),min(P[i][2] for i in v)))
# parts drawn inside a whole: keep the whole, let the laser find the levels
A=sorted(O,key=lambda t:-t[0].area);tree=STRtree([a[0] for a in A]);drop=set()
for i,a in enumerate(A):
    if i in drop:continue
    for j in tree.query(a[0]):
        if j>i and j not in drop and A[j][0].intersection(a[0]).area>.72*A[j][0].area:drop.add(j)
O=[a for i,a in enumerate(A) if i not in drop];print(len(O),'buildings');pickle.dump(O,open('feet.pkl','wb'))
