# every boat the laser saw, as a length, a beam, a height and a way it points
import numpy as np,cv2,pickle,math
h,w=8080,8640;med=np.load('afl.npy');mast=np.load('mast.npy');o=np.load('grid_o.npy',mmap_mode='r')
b=(med>.35).astype(np.uint8);b=cv2.morphologyEx(b,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(3,3)));n,lab,st,ce=cv2.connectedComponentsWithStats(b,connectivity=4);B=[];BIG=[];skip=0
def fit(xs,ys,zs):
    c=np.array([xs.mean(),ys.mean()]);p=np.c_[xs,ys]-c;u,s,vt=np.linalg.svd(p-p.mean(0),full_matrices=False);a=vt[0];t=p@a;v=p@np.array([-a[1],a[0]]);t0,t1=np.percentile(t,[.5,99.5]);v0,v1=np.percentile(v,[1.5,98.5]);L=t1-t0+.5;W=v1-v0+.5;m=(t0+t1)/2;q=(v0+v1)/2;c=c+a*m+np.array([-a[1],a[0]])*q;t=t-m;v=v-q
    # the bow is the end that comes to a point
    e=L*.18;f=np.ptp(v[t>L/2-e]) if (t>L/2-e).sum()>2 else 0;r=np.ptp(v[t<-L/2+e]) if (t<-L/2+e).sum()>2 else 0
    if f>r:a=-a
    return c,a,L,W,abs(f-r)/max(W,.1)
def add(xs,ys,zs,depth=0):
    if len(xs)<22:return
    c,a,L,W,sharp=fit(xs,ys,zs)
    if L<4.2 or W<1.2:return
    if L/W<1.75 and depth<2 and len(xs)*.25>26:
        # two side by side: cut across the long way of the pair
        p=np.c_[xs,ys]-c;t=p@a if L>W else p@np.array([-a[1],a[0]]);k=t>0;add(xs[k],ys[k],zs[k],depth+1);add(xs[~k],ys[~k],zs[~k],depth+1);return
    H=float(np.percentile(zs,96));m=float(np.median(zs));B.append((c[0],c[1],a[0],a[1],L,W,H,m,len(xs)*.25/(L*W),sharp))
for i in range(1,n):
    x,y,ww,hh,A=st[i]
    if A<22:continue
    s=lab[y:y+hh,x:x+ww]==i;ys,xs=np.nonzero(s);zs=med[y:y+hh,x:x+ww][s];X=(xs+x+.5)/2;Y=(ys+y+.5)/2
    c,a,L,W,sh=fit(X,Y,zs)
    if A*.25>420 and L>34:BIG.append((i,L,W,float(np.percentile(zs,98)),A*.25,tuple(c)));continue
    if L/W>9 and np.percentile(zs,90)<1.6:skip+=1;continue
    add(X,Y,zs)
B=np.array(B);print(len(B),'boats',len(BIG),'ships',skip,'long thin things');print('length',np.percentile(B[:,4],[5,25,50,75,95,100]).round(1),'beam',np.percentile(B[:,5],[5,50,95]).round(1),'height',np.percentile(B[:,6],[5,50,95]).round(1))
for t in sorted(BIG,key=lambda t:-t[1]):print([round(v,1) if isinstance(v,float) else v for v in t[:5]],[round(q) for q in t[5]])
mz=[];
for q in B:
    x,y=int(q[0]*2),int(q[1]*2);r=6;m=mast[max(0,y-r):y+r,max(0,x-r):x+r].sum();mz.append(m)
print('with a mast',(np.array(mz)>0).sum());np.save('boats.npy',np.c_[B,np.array(mz)]);pickle.dump(BIG,open('ships.pkl','wb'));np.save('blab.npy',lab)
P=np.fromfile('P.u8',np.uint8).reshape(h,w,3);y0,y1,x0,x1=20,1700,0,1700;s=(P[y0:y1,x0:x1,::-1]//2).copy()
for q in B:
    c=q[:2]*2;a=q[2:4];v=np.array([-a[1],a[0]]);L,W=q[4],q[5];g=[c+a*L,c+a*L*.55+v*W*.98,c-a*L+v*W*.85,c-a*L-v*W*.85,c+a*L*.55-v*W*.98];cv2.polylines(s,[np.round((np.array(g)-[x0,y0])).astype(np.int32)],True,(80,255,255) if q[6]<4 else (120,120,255),1,cv2.LINE_AA)
cv2.imwrite('/tmp/z.jpg',s,[1,90])
