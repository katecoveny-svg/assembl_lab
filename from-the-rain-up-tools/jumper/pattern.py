# the jumper, laid flat: front and back on one set of seams. mm, y up from the top of the shoulder
import numpy as np
from scipy.spatial import Delaunay
from shapely.geometry import Polygon,Point,LineString
from shapely import contains_xy
import json
H=8.0
def curve(a,b,bul,n):# bowed line
    t=np.linspace(0,1,n+1)[:,None];p=np.array(a)*(1-t)+np.array(b)*t;d=np.array([b[1]-a[1],a[0]-b[0]],float);d/=np.linalg.norm(d);return p+d*bul*4*t*(1-t)
N=(92,0);S=(222,-44);d=np.array([np.cos(np.radians(55)),-np.sin(np.radians(55))]);p=np.array([-d[1],d[0]]);M=np.array([236,-142]);cu=M+d*534;Co=tuple(cu+p*43);Ci=tuple(cu-p*43);A=(247,-252);Hm=(232,-640)
def along(a,b,bul=0):L=np.hypot(b[0]-a[0],b[1]-a[1]);return curve(a,b,bul,max(2,int(round(L/H))))
seams=[along(N,S,2),along(S,Co,14),along(Ci,A,-10),along(A,Hm,-6)] # right-hand side
cuff=along(Co,Ci);hem=along(Hm,(0,-644),0);mir=lambda q:np.stack([-q[:,0],q[:,1]],1)[::-1]
def neck(drop,k):
    t=np.linspace(0,1,int(round((92+drop)*1.05/H))+1);x=92*np.cos(t*np.pi/2)**k;y=-drop*np.sin(t*np.pi/2)**.9;return np.stack([x,y],1)
def outline(drop,k):
    n=neck(drop,k)[::-1] # from the middle out to N
    r=np.vstack([n[:-1],seams[0][:-1],seams[1][:-1],cuff[:-1],seams[2][:-1],seams[3][:-1],hem[:-1]]);l=mir(np.vstack([n,seams[0][1:],seams[1][1:],cuff[1:],seams[2][1:],seams[3][1:],hem[1:]]));return np.vstack([r,l[:-1]])
def side(drop,k):
    o=outline(drop,k);P=Polygon(o);x0,y0,x1,y1=P.bounds;g=[];j=0
    for y in np.arange(y0+H*.5,y1,H*.866):
        for x in np.arange(-x1-H+(j%2)*H*.5,x1+H,H):g.append((x,y))
        j+=1
    g=np.array(g);g=g[contains_xy(P.buffer(-H*.52),g[:,0],g[:,1])];q=np.vstack([o,g]);t=Delaunay(q).simplices;c=q[t].mean(1);t=t[contains_xy(P,c[:,0],c[:,1])]
    a=q[t];ar=(a[:,1,0]-a[:,0,0])*(a[:,2,1]-a[:,0,1])-(a[:,1,1]-a[:,0,1])*(a[:,2,0]-a[:,0,0]);t[ar<0]=t[ar<0][:,[0,2,1]];return q,t[np.abs(ar)>1.0],len(o)
F,Tf,nf=side(88,1.0);B,Tb,nb=side(22,.75)
# join where the two outlines run along the same seam
seam=np.vstack(seams+[mir(s) for s in seams]);from scipy.spatial import cKDTree
onF=cKDTree(seam).query(F[:nf])[0]<.01;kd=cKDTree(F[:nf][onF]);idF=np.where(onF)[0];mp=np.full(len(B),-1);dd,ii=kd.query(B[:nb]);ok=(dd<.01)&(cKDTree(seam).query(B[:nb])[0]<.01);mp[np.where(ok)[0]]=idF[ii[ok]]
new=np.where(mp<0)[0];mp[new]=len(F)+np.arange(len(new));V=np.vstack([F,B[new]]);T=np.vstack([Tf,mp[Tb][:,[0,2,1]]]);print('verts',len(V),'tris',len(T),'seam',ok.sum())
z=np.concatenate([np.full(len(F),1.),np.full(len(new),-1.)]);z[idF]=0
# flat place of every corner, front and back told apart
np.savez('flat.npz',V=V,T=T,z=z,nf=len(Tf),F=F,B=B,Tf=Tf,Tb=Tb,mp=mp,seams=np.vstack(seams),A=A,S=S,d=d,p=p,M=M)
b=np.array([Polygon(outline(88,1)).area,Polygon(outline(22,.75)).area]).sum()/1e6;print('cloth',b,'m2')
