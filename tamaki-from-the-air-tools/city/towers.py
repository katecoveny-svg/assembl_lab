# the tall ones again, as clean floors stacked from the ground up: a laser goes through glass, so their tops came out ragged
import pickle,numpy as np,cv2,math
src=open('mesh.py').read();exec(src[:src.index("PATH=LineString")])   # the same helpers, and the same grids
M=pickle.load(open('mesh.pkl','rb'));SKY={635,1232,8347};KEY=set();n=0;TOP={}
from shapely.geometry import Point as Pt_
for q,(X_,Y_) in dict(Museum=(2958,2858),).items():
    c_=[m['id'] for m in M if O[m['id']-1][0].buffer(3).contains(Pt_(X_,Y_)) or np.hypot(m['c'][0]-X_,m['c'][1]-Y_)<30];print(q,c_);KEY|=set(c_)
E3=lambda k:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k))
for m in M:
    big=m['id'] in KEY or (m['top']-m['g0']>=19 and m['area']>=380)
    if (m['top']-m['g0']<48 and not big) or m['id'] in SKY:continue
    bi=m['id']-1;p=O[bi][0]
    if not p.is_valid:p=max(polys(make_valid(p)),key=lambda t:t.area)
    b=p.bounds;x0=max(0,int(b[0]*2)-8);y0=max(0,int(b[1]*2)-8);x1=min(w,int(b[2]*2)+9);y1=min(h,int(b[3]*2)+9);I=ID[y0:y1,x0:x1]==bi+1;S=np.where(I,hs[y0:y1,x0:x1],-99).astype(np.float32)
    full=np.zeros(I.shape,np.uint8);cv2.fillPoly(full,[np.round((np.array(p.exterior.coords)*2-[x0,y0]-.5)*16).astype(np.int32)],1,cv2.LINE_8,4);full=full>0
    # where it saw nothing, take the taller of what is beside it
    F=S.copy();gap=full&(S<-50)
    for _ in range(14):
        if not gap.any():break
        d=cv2.dilate(F,np.ones((3,3),np.uint8));q=gap&(d>-50);F[q]=d[q];gap&=~q
    F=np.where(full,cv2.medianBlur(F,5),-99);v=F[full&(F>-50)]
    if len(v)<60:continue
    A=full.sum();th=main_angle(p);hh,e=np.histogram(v,np.arange(m['g0'],v.max()+2,1.0));c=np.convolve(hh,[1,1,1],'same');Z=[]
    # its floors are the heights a good part of the roof shares
    for i in np.argsort(-c):
        if c[i]<max(60,.028*A):break
        z=float(np.median(v[np.abs(v-e[i]-.5)<1.6]))
        if all(abs(z-q)>3.2 for q in Z):Z.append(z)
        if len(Z)>=9:break
    t=float(np.percentile(v,99.2))
    if not Z or t-max(Z)>4:
        q=(F>=t-3.5)
        if q.sum()>40:Z.append(t-1)
    Z=sorted(Z);lev=[];prev=None;R0=None
    for z in Z:
        k=(F>=z-1.4)&full;k=cv2.morphologyEx(k.astype(np.uint8),cv2.MORPH_CLOSE,E3(9));k=cv2.morphologyEx(k,cv2.MORPH_OPEN,E3(7));inv=(k==0).astype(np.uint8);cn,lb,st,_=cv2.connectedComponentsWithStats(inv,connectivity=4)
        for i in range(1,cn):
            if st[i,4]<260:k[lb==i]=1
        k=k*full.astype(np.uint8)
        if z==Z[0] and k.sum()>.8*A:lev.append((p.simplify(.4),0,round(z,2),None,None));continue
        for q in region(1,x0,y0,k.astype(np.int32)):
            if q.area<14:continue
            s=q.simplify(1.1);u=polys(s if s.is_valid else make_valid(s))
            if not u:continue
            s=max(u,key=lambda t_:t_.area);round_=s.area/(s.length**2)*12.566>.86;s=q.simplify(.5) if round_ else square(Polygon(s.exterior),th)
            for a in polys(s.intersection(p.buffer(.2,join_style=2))):
                a=Polygon(a.exterior).simplify(.3)
                if a.geom_type=='Polygon' and a.area>12:lev.append((a,0,round(z,2),None,None))
    if not lev:continue
    if max(l[0].area for l in lev)<.55*p.area:lev.insert(0,(p.simplify(.4),0,round(max(m['g0']+4,min(Z[0],float(np.percentile(v,6)))),2),None,None))
    m['lev']=lev;m['tower']=True;n+=1
# the museum's dome, from its own heights: a glass drum with a shallow copper wave on it
for m in M:
    if m['id']!=7:continue
    cx,cy=2956.1,2888.6;m['lev']=[l for l in m['lev'] if not (np.hypot(l[0].centroid.x-cx,l[0].centroid.y-cy)<14 and l[0].area<2300)]
    ring=lambda r,n:np.c_[cx+r*np.cos(np.arange(n)/n*2*np.pi),cy+r*np.sin(np.arange(n)/n*2*np.pi)]
    m['lev'].append((Polygon(ring(23.6,40)),0,99.6,None,None));P=ring(20.6,36);V=[P];Zv=[np.full(36,100.4)]
    for r,z,q in((16.5,101.5,24),(12,102.5,18),(7,103.4,12)):V.append(ring(r,q));Zv.append(np.full(q,z))
    V.append(np.array([[cx,cy]]));Zv.append(np.array([103.9]));V=np.vstack(V);Zv=np.concatenate(Zv);seg=np.c_[np.arange(36),(np.arange(36)+1)%36];t=tr.triangulate(dict(vertices=V,segments=seg),'p')['triangles'];m['lev'].append((Polygon(P),2,None,(V,Zv,36),t.astype(np.int32)));print('museum',[(round(l[0].area),l[1],l[2]) for l in m['lev']])
pickle.dump(M,open('mesh2.pkl','wb'));print(n,'towers restacked, floors each',np.mean([len(m['lev']) for m in M if m.get('tower')]).round(1))
