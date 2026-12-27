# levels into clean shapes: straight walls, square where the building is square, roofs that slope where the laser says they slope
import pickle,numpy as np,cv2,math,sys,time,json
from shapely.geometry import Polygon,MultiPolygon,Point,LineString,box
from shapely import make_valid,prepare,contains_xy
import triangle as tr
O=pickle.load(open('feet2.pkl','rb'));h,w=8080,8640;hs=np.fromfile('hs.f32',np.float32).reshape(h,w);lab=np.fromfile('lab.i32',np.int32).reshape(h,w);gd=np.load('ground.npy');ID=np.fromfile('id.i32',np.int32).reshape(h,w)
def polys(g):
    if g.is_empty:return []
    if g.geom_type=='Polygon':return [g]
    return [k for k in g.geoms if k.geom_type=='Polygon'] if hasattr(g,'geoms') else []
def main_angle(p):
    c=np.array(p.exterior.coords);d=np.diff(c,axis=0);l=np.hypot(*d.T);a=np.degrees(np.arctan2(d[:,1],d[:,0]))%90;best=0;ba=0
    for t in a[l>1.2] if (l>1.2).any() else a:
        q=np.abs((a-t+45)%90-45);s=(l*np.exp(-(q/4)**2)).sum()
        if s>best:best=s;ba=t
    k=np.abs((a-ba+45)%90-45)<7;off=(a[k]-ba+45)%90-45;return ba+(off*l[k]).sum()/max(l[k].sum(),1e-6)
def square(p,th):
    c=np.array(p.exterior.coords)[:-1];n=len(c)
    if n<4:return p
    E=[]
    for i in range(n):
        a,b=c[i],c[(i+1)%n];d=b-a;l=np.hypot(*d)
        if l<1e-6:continue
        an=math.degrees(math.atan2(d[1],d[0]));q=(an-th+45)%90-45
        if abs(q)<24 or l<2.2:an=round((an-th)/90)*90+th;k=round((an-th)/90)%2
        else:k=2
        r=math.radians(an);E.append([k,(a+b)/2,np.array([math.cos(r),math.sin(r)]),l,b])
    # neighbours that run the same way become one
    ch=True
    while ch and len(E)>3:
        ch=False
        for i in range(len(E)):
            a,b=E[i],E[(i+1)%len(E)]
            if a[0]==b[0]!=2:
                nrm=np.array([-a[2][1],a[2][0]]);o=abs(np.dot(b[1]-a[1],nrm))
                if o<1.3 or min(a[3],b[3])<1.0:
                    m=(a[1]*a[3]+b[1]*b[3])/(a[3]+b[3]);j=(i+1)%len(E);E[i]=[a[0],m,a[2],a[3]+b[3],b[4]];E.pop(j);ch=True;break
                # a real step: join them with a short piece across
                v=a[4];E.insert(i+1,[1-a[0],v,nrm,o,v]);ch=True;break
    P=[]
    for i in range(len(E)):
        a,b=E[i-1],E[i];x=a[2][0]*b[2][1]-a[2][1]*b[2][0]
        if abs(x)<.2:P.append(a[4]);continue
        d=b[1]-a[1];t=(d[0]*b[2][1]-d[1]*b[2][0])/x;q=a[1]+a[2]*t
        P.append(q if np.hypot(*(q-a[4]))<4.5 else a[4])
    if len(P)<3:return p
    q=Polygon(P)
    if not q.is_valid:q=make_valid(q);k=polys(q);q=max(k,key=lambda t:t.area) if k else p
    return q if .7<q.area/max(p.area,1e-6)<1.35 else p
def region(l,x0,y0,L):
    m=(L==l).astype(np.uint8);m=cv2.copyMakeBorder(m,2,2,2,2,cv2.BORDER_CONSTANT);m=cv2.resize(m,None,fx=2,fy=2,interpolation=cv2.INTER_NEAREST);cs,hi=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE);o=[]
    if hi is None:return o
    for i,c in enumerate(cs):
        if hi[0][i][3]>=0 or len(c)<3:continue
        ring=lambda c:((c[:,0].astype(float)+.5)/2-2+[x0,y0])/2
        ho=[];k=hi[0][i][2]
        while k>=0:
            if cv2.contourArea(cs[k])>160:ho.append(ring(cs[k]))
            k=hi[0][k][0]
        q=Polygon(ring(c),ho).buffer(.13,join_style=2)
        o+=polys(q if q.is_valid else make_valid(q))
    return [q for q in o if q.area>5]
PATH=LineString([(700,-600),(1250,250),(1750,1000),(2300,1700),(2760,2500),(2960,2950)])
OUT=[];t0=time.time();stat=dict(flat=0,plane=0,tin=0,lost=0)
for bi,(p,nom,mn) in enumerate(O):
    if not p.is_valid:
        k=polys(make_valid(p))
        if not k:continue
        p=max(k,key=lambda t:t.area)
    b=p.bounds;x0=max(0,int(b[0]*2)-6);y0=max(0,int(b[1]*2)-6);x1=min(w,int(b[2]*2)+7);y1=min(h,int(b[3]*2)+7)
    if x1-x0<4 or y1-y0<4:continue
    I=ID[y0:y1,x0:x1]==bi+1
    if I.sum()<18 or (p.area<26 and far>700) or I.sum()/4<.3*p.area:stat['lost']+=1;continue
    L=np.where(I,lab[y0:y1,x0:x1],0);S=hs[y0:y1,x0:x1];G=gd[y0:y1,x0:x1];ls,ct=np.unique(L[L>0],return_counts=True);th=main_angle(p)
    ring=cv2.dilate(I.astype(np.uint8),np.ones((5,5),np.uint8))>0;ring&=~I;gs=G[ring] if ring.any() else G.ravel();g0=float(np.percentile(gs,25));g1=float(gs.min())
    # each level reaches out past the wall, then the outline trims it
    dist,idx=cv2.distanceTransformWithLabels((L==0).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);look=np.zeros(idx.max()+1,np.int32);look[idx[L>0]]=L[L>0];LX=np.where((L==0)&(dist<3.2),look[idx],L)
    R=[]
    for l,c in zip(ls,ct):
        z=S[L==l];mz=float(np.median(z))
        if c/I.sum()>.93 and c/4>.8*p.area:R.append((p.simplify(.5) if p.area>150 else p,l,mz));continue
        for q in region(l,x0,y0,LX):
            s=q.simplify(.75 if q.area>40 else .55);k=polys(s if s.is_valid else make_valid(s))
            if not k:continue
            s=square(max(k,key=lambda t:t.area),th) if not q.interiors else max(k,key=lambda t:t.area)
            try:u=s.intersection(p.buffer(.3,join_style=2))
            except Exception:continue
            for a in polys(u):
                a=a.simplify(.25)
                if a.geom_type=='Polygon' and a.area>6:R.append((a,l,mz))
    if not R:stat['lost']+=1;continue
    far=PATH.distance(p.centroid);loose=.62 if far<500 else .95 if far<1100 else 1.5;lev=[]
    for a,l,mz in R:
        my,mx=np.nonzero(L==l);z=S[my,mx];X=(mx+x0+.5)/2;Y=(my+y0+.5)/2;cx,cy=X.mean(),Y.mean();A=np.c_[X-cx,Y-cy,np.ones(len(X))]
        for _ in range(2):
            co=np.linalg.lstsq(A,z,rcond=None)[0];r=z-A@co;k=np.abs(r)<max(.4,2.2*np.std(r));
            if k.sum()<9:break
            A2=A[k];co=np.linalg.lstsq(A2,z[k],rcond=None)[0]
            break
        r=z-A@co;sl=math.hypot(co[0],co[1]);res=float(np.percentile(np.abs(r),82));fres=float(np.percentile(np.abs(z-mz),80));ex=np.array(a.exterior.coords)[:-1]
        if fres<.42*(1 if far<500 else 1.6) or (sl<.03 and res<.5):lev.append((a,0,round(float(np.percentile(z,58)),2),None,None));stat['flat']+=1;continue
        if res<.36*(1 if far<500 else 1.5) and sl<1.3:
            lev.append((a,1,(ex[:,0]-cx)*co[0]+(ex[:,1]-cy)*co[1]+co[2],None,None));stat['plane']+=1;continue
        # a roof with a shape: start from the walls and add the point that is most wrong until none is
        P=[];n=len(ex)
        for i in range(n):
            u,v=ex[i],ex[(i+1)%n];d=np.hypot(*(v-u));k=max(1,int(d/(9 if far<700 else 18))) if a.area>400 else 1
            for j in range(k):P.append(u+(v-u)*j/k)
        P=np.array(P);
        def at(q,rad=1.1):
            d=(X-q[0])**2+(Y-q[1])**2;k=d<rad*rad
            return float(np.median(z[k])) if k.sum()>2 else float(z[d.argmin()])
        zp=np.array([at(q) for q in P]);seg=np.c_[np.arange(len(P)),(np.arange(len(P))+1)%len(P)];tol=loose if a.area<600 else loose+.15;mx_=(12 if far<1100 else 5) if a.area<600 else 40 if far<700 else 18;V,Zv=P.copy(),zp.copy();ok=True;T=None
        for it in range(mx_):
            try:T=tr.triangulate(dict(vertices=V,segments=seg),'p')
            except Exception:ok=False;break
            if 'triangles' not in T or len(T['vertices'])!=len(V):ok=False;break
            t=T['triangles'];e=np.full(len(X),0.);
            for a_,b_,c_ in t:
                p0,p1,p2=V[a_],V[b_],V[c_];D=(p1[0]-p0[0])*(p2[1]-p0[1])-(p2[0]-p0[0])*(p1[1]-p0[1])
                if abs(D)<1e-9:continue
                l1=((X-p0[0])*(p2[1]-p0[1])-(p2[0]-p0[0])*(Y-p0[1]))/D;l2=((p1[0]-p0[0])*(Y-p0[1])-(X-p0[0])*(p1[1]-p0[1]))/D;k=(l1>=0)&(l2>=0)&(l1+l2<=1);e[k]=z[k]-(Zv[a_]*(1-l1[k]-l2[k])+Zv[b_]*l1[k]+Zv[c_]*l2[k])
            near=np.min(np.hypot(X[:,None]-V[None,:,0],Y[:,None]-V[None,:,1]),1)<1.3 if len(X)*len(V)<4e6 else np.zeros(len(X),bool);ee=np.where(near,0,np.abs(e));k=ee.argmax()
            if ee[k]<tol or (ee>tol).sum()<6:break
            q=np.array([X[k],Y[k]]);V=np.vstack([V,q]);Zv=np.append(Zv,at(q,.8))
        if ok and T is not None:
            try:t=tr.triangulate(dict(vertices=V,segments=seg),'p')['triangles'];lev.append((a,2,None,(V,Zv,len(P)),t.astype(np.int32)));stat['tin']+=1;continue
            except Exception:pass
        lev.append((a,0,round(float(np.percentile(z,58)),2),None,None));stat['flat']+=1
    OUT.append(dict(id=bi+1,g0=g0,g1=g1,lev=lev,far=far,area=p.area,c=(p.centroid.x,p.centroid.y),top=float(np.percentile(S[I],99)),nom=nom))
    if bi%2000==0:print(bi,round(time.time()-t0),'s',stat,flush=True)
pickle.dump(OUT,open('mesh.pkl','wb'));print(len(OUT),'buildings',sum(len(o['lev']) for o in OUT),'levels',stat,round(time.time()-t0),'s','roof tris',sum(len(l[4]) if l[4] is not None else len(l[0].exterior.coords)-3 for o in OUT for l in o['lev']),'corners',sum(len(l[0].exterior.coords)-1 for o in OUT for l in o['lev']))
