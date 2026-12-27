# what is not a building but stands up all the same: bridges and viaducts, ships, stacked containers, floating pontoons
import numpy as np,cv2,pickle,subprocess,math,os
from shapely.geometry import Polygon
from shapely import make_valid
import shapely,triangle as tr
h,w=8080,8640;gd=np.load('ground.npy');br=np.load('bridge.npy');un=np.load('un.npy');land=np.load('land.npy');E=lambda n:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n));X=[]
def outline(mask,simp,minA,holes=0):
    m=cv2.copyMakeBorder(mask.astype(np.uint8),2,2,2,2,cv2.BORDER_CONSTANT);cs,hi=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE);o=[];r=lambda c:((c[:,0].astype(float)+.5)-2)/2
    for i,c in enumerate(cs):
        if hi[0][i][3]>=0 or cv2.contourArea(c)<minA*4:continue
        ho=[];q=hi[0][i][2]
        while holes and q>=0:
            if cv2.contourArea(cs[q])>holes*4:ho.append(r(cs[q]))
            q=hi[0][q][0]
        p=Polygon(r(c),ho);p=p if p.is_valid else make_valid(p);p=p.buffer(.25,join_style=2).simplify(simp);o+=[t for t in ([p] if p.geom_type=='Polygon' else getattr(p,'geoms',[])) if t.geom_type=='Polygon' and t.area>minA*.8]
    return o
# 1. decks: the survey labels them. Their height is smooth along the road, so it is drawn through what the laser hit
has=br>-50;z=np.where(has,br,0).astype(np.float32);k=has.astype(np.float32);zs=cv2.GaussianBlur(z,(0,0),2.6)/np.maximum(cv2.GaussianBlur(k,(0,0),2.6),1e-4);m=cv2.morphologyEx(has.astype(np.uint8),cv2.MORPH_CLOSE,E(7));m=cv2.morphologyEx(m,cv2.MORPH_OPEN,E(5));nb=0;np_=0
for p in outline(m,.6,60,20):
    if p.interiors:p=Polygon(p.exterior,[i for i in p.interiors if Polygon(i).area>20])
    ex=np.array(p.exterior.coords)[:-1];P=[]
    for i in range(len(ex)):
        u,v=ex[i],ex[(i+1)%len(ex)];d=np.hypot(*(v-u));n=max(1,int(d/11));P+=[u+(v-u)*j/n for j in range(n)]
    P=np.array(P);b=p.bounds;gx,gy=np.meshgrid(np.arange(b[0]+4,b[2],11),np.arange(b[1]+4,b[3],11));q=np.c_[gx.ravel(),gy.ravel()];q=q[shapely.contains_xy(p.buffer(-2.5),q[:,0],q[:,1])] if len(q) else q
    V=np.vstack([P,q]) if len(q) else P;zz=np.array([zs[min(h-1,max(0,int(y*2))),min(w-1,max(0,int(x*2)))] for x,y in V]);seg=np.c_[np.arange(len(P)),(np.arange(len(P))+1)%len(P)]
    try:t=tr.triangulate(dict(vertices=V,segments=seg),'p')
    except Exception:continue
    if 'triangles' not in t or len(t['vertices'])!=len(V):continue
    g=np.array([gd[min(h-1,max(0,int(y*2))),min(w-1,max(0,int(x*2)))] for x,y in V])
    if np.median(zz-g)<.6:continue
    c=p.centroid;X.append(dict(kind='deck',g0=float(g.min()),lev=[(p,2,None,(V,zz,len(P)),t['triangles'].astype(np.int32))],c=(c.x,c.y),area=p.area,st=(8,0),drop=1.5));nb+=1
    # legs, where the deck is well clear of the ground
    if p.area>300:
        r=p.minimum_rotated_rectangle;rc=np.array(r.exterior.coords);line=p.buffer(-2.2)
        s0=np.arange(0,p.length/2,1);sk=[]
        for i in range(0,len(q),1):
            if zz[len(P)+i]-g[len(P)+i]>3.2:sk.append((q[i],zz[len(P)+i],g[len(P)+i]))
        last=[]
        for u,zt,gz in sk:
            if any(np.hypot(*(u-l))<21 for l in last):continue
            last.append(u);a=.9;pp=Polygon([(u[0]-a,u[1]-a),(u[0]+a,u[1]-a),(u[0]+a,u[1]+a),(u[0]-a,u[1]+a)]);X.append(dict(kind='leg',g0=float(gz),lev=[(pp,0,round(float(zt-1.1),2),None,None)],c=tuple(u),area=3,st=(8,1),drop=float(zt-1.1-gz)+.5));np_+=1
print(nb,'decks',np_,'legs')
# 2. ships and stacks: cut into flat levels the way the roofs were
med=np.load('afl.npy');blab=np.load('blab.npy');S=pickle.load(open('ships.pkl','rb'));hs=np.zeros((h,w),np.float32);ID=np.zeros((h,w),np.int32);keep=[];feet=pickle.load(open('feet2.pkl','rb'));bid=np.fromfile('id.i32',np.int32).reshape(h,w)
for i,L,W,H,A,c in S:
    m=blab==i
    if (bid[m]>0).mean()>.3:print('already a building',L,W);continue
    if H<4.2 or A/(L*W)<.33:print('pier',round(L),round(W),round(H,1),c);continue
    keep.append((len(keep)+1,L,W,H,c));SIZE=None;m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,E(5))>0;ID[m]=len(keep);v=np.clip(med,-1,60);hs[m]=np.where(v[m]>-.5,v[m],2)
ns=len(keep);print(ns,'ships')
r=np.where((un>-50)&land,un-gd,0);C=np.fromfile('C.u8',np.uint8).reshape(h,w);st=((r>2.0)&(r<17)&(C!=1)&(bid==0)).astype(np.uint8);yard=np.zeros((h,w),bool);yard[1000:2720,4300:8000]=True;st&=yard.astype(np.uint8);st=cv2.morphologyEx(st,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8));st=cv2.morphologyEx(st,cv2.MORPH_OPEN,np.ones((3,3),np.uint8));n,lab,sst,_=cv2.connectedComponentsWithStats(st,connectivity=4);k=np.zeros(n,np.int32);j=0
for i in range(1,n):
    if sst[i,4]*.25>22:j+=1;k[i]=ns+j
q=k[lab];m=q>0;ID[m]=q[m];rr=cv2.medianBlur(np.where(r>1,r,0).astype(np.float32),3);hs[m]=(np.round(rr/2.6)*2.6)[m];print(j,'stacks and trucks',m.sum()*.25,'m2')
hs.tofile('ex/hs.f32');ID.tofile('ex/id.i32');subprocess.run(['../seg'],cwd='ex',check=True);L=np.fromfile('ex/lab.i32',np.int32).reshape(h,w)
sl=cv2 and __import__('scipy.ndimage',fromlist=['x']).find_objects(ID)
nl=0
for i,s in enumerate(sl):
    if s is None:continue
    ship=i<ns;y0,x0=s[0].start,s[1].start;I=ID[s]==i+1;l=np.where(I,L[s],0);g=-.55 if ship else float(np.percentile(gd[s][I],20));lev=[]
    for q in np.unique(l[l>0]):
        mm=(l==q)
        if mm.sum()*.25<(14 if ship else 9):continue
        z_=float(np.median(hs[s][mm]));z_=z_ if ship else z_+g
        if z_-g<1.2:continue
        for p in outline(np.pad(mm,1),.8 if ship else .7,9):
            p=shapely.affinity.translate(p,x0/2-.5,y0/2-.5);lev.append((p,0,round(z_,2),None,None));nl+=1
    if not lev:continue
    if ship:
        # one hull under it all, to the height of its lowest deck
        lo=min(t[2] for t in lev);hull=[p for p in outline(np.pad(I,1),.9,40)]
        lev+=[(shapely.affinity.translate(p,x0/2-.5,y0/2-.5),0,round(max(1.6,min(lo,6.5)),2),None,None) for p in hull]
    c=max(lev,key=lambda t:t[0].area)[0].centroid;X.append(dict(kind='ship' if ship else 'stack',g0=g,lev=lev,c=(c.x,c.y),area=sum(t[0].area for t in lev),st=(10,0 if keep[i][1]>150 and keep[i][3]>16 else 1 if keep[i][1]>85 else 2) if ship else (9,i%16),drop=None))
print(nl,'levels');
# 3. pontoons
p=(med>-.66)&(med<=.35)&~land;ps=cv2.morphologyEx(p.astype(np.uint8),cv2.MORPH_CLOSE,E(3));ps=cv2.morphologyEx(ps,cv2.MORPH_OPEN,np.ones((2,2),np.uint8));P=outline(ps,.55,14,30);print(len(P),'pontoons',sum(len(p.exterior.coords) for p in P),'corners',round(sum(p.area for p in P)),'m2')
pickle.dump(dict(X=X,pont=P),open('extras.pkl','wb'));print(len(X),'extras')
