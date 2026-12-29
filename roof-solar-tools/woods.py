# woods.py  the trees further out than the example's own street: where the laser says something tall stands and the photograph says it is green
import sys,json;sys.path.insert(0,'/home/claude/solar')
from linz import *
from PIL import Image
from scipy.ndimage import uniform_filter,gaussian_filter
p=json.load(open('/home/claude/solar/point.json'));E,N=p['e'],p['n'];L='/home/claude/wt/thirty/roof-solar/light/';half=642;n2=round(2*half/1.5)
def read(kind,cell):
    n=round(2*half/cell);out=np.full((n,n),np.nan,'f4');T={}
    for x in (E-half,E,E+half-1):
        for y in (N-half,N,N+half-1):T[tile(x,y,10000)[0]]=1
    for k in T:
        g=grab(EL+f'auckland/auckland-part-1_2024/{kind}/2193/{k}.tiff',E-half,N-half,E+half,N+half,n,n,[1],Resampling.average)
        if g:(j0,j1,i0,i1),a=g;m=~np.ma.getmaskarray(a)[0];out[j0:j1,i0:i1][m]=a.data[0][m]
    return out
S,D=read('dsm_1m',1.5),read('dem_1m',1.5);D=np.where(np.isnan(D),-1,D);S=np.where(np.isnan(S),D,S);H=np.maximum(S-D,0);n=S.shape[0]
f=np.asarray(Image.open('far.png').convert('RGB')).astype('f4');sm=np.stack([uniform_filter(f[...,k],3) for k in range(3)],-1);yy,xx=np.mgrid[0:n,0:n];cx=(xx+.5)*1.5-half;cz=(yy+.5)*1.5-half;I=np.clip((cx+640).astype(int),0,1279);J=np.clip((cz+640).astype(int),0,1279);r,g,b=[sm[J,I,k] for k in range(3)];q=.3*r+.6*g+.1*b
V=(H>2.2)&(g>=r*.985)&(g>b*.985)&(q<112);V&=uniform_filter(V.astype('f4'),3)>.40;print('green',V.mean())
# the country under the trees is the bare ground; roofs keep their height
c3=3;m=n//2;h=lambda a:a[:m*2,:m*2].reshape(m,2,m,2).mean((1,3));G=D;z=h(G);z=np.where(z<-.55,-1,z);z=np.clip(z,-2,None);qv=np.clip(np.round((z+2)*4),0,255).astype('uint8');Image.fromarray(qv).save(L+'tops.webp',lossless=True,method=6,quality=100);print('tops',z.shape,z.max())
rng=np.random.default_rng(3);R=119.5;P=[];occ={};order=rng.permutation(np.flatnonzero(V.ravel()));sH=np.where(V,H,0)
for k in order:
    j,i=divmod(int(k),n);x,zz=cx[j,i]+rng.uniform(-.6,.6),cz[j,i]+rng.uniform(-.6,.6);m_=max(abs(x),abs(zz));d=np.hypot(x,zz)
    if m_<R or m_>620 or d>560:continue
    t=float(H[j,i]);far=1+max(0,d-150)/190;rad=min(2.6,.8+t*.12)*(.85+.35*rng.random())*far;key=(int(x//4),int(zz//4));hit=False
    for a in (-1,0,1):
        for c in (-1,0,1):
            for u in occ.get((key[0]+a,key[1]+c),()):
                if np.hypot(u[0]-x,u[1]-zz)<(u[2]+rad)*.60:hit=True;break
            if hit:break
        if hit:break
    if hit:continue
    occ.setdefault(key,[]).append((x,zz,rad));base=float(D[j,i]);top=base+t;P.append((x,zz,top-rad*.6,rad,base+t*.25))
    # the outside of a wood goes down to the ground
    for a in range(5):
        th=a/5*6.283+k;ii,jj=int(np.clip(i+np.cos(th)*rad*1.3/1.5,0,n-1)),int(np.clip(j+np.sin(th)*rad*1.3/1.5,0,n-1))
        if sH[jj,ii]<t*.4:
            y=top-rad*1.5
            while y>base+t*.22:P.append((x+np.cos(th)*rad*.45,zz+np.sin(th)*rad*.45,y,rad*.8,base+t*.2));y-=rad*1.1
P=np.array(P);P=P[np.argsort(np.hypot(P[:,0],P[:,1]))];a=np.round(P*[20,20,20,100,20]).astype('<i2');open(L+'woods.bin','wb').write(a.tobytes());print(len(P),a.nbytes)
