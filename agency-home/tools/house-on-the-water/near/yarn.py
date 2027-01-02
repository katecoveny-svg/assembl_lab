# Cloth made in code, as height: how far each point stands up. The browser takes both the light and dark of it and its relief from that
# (showcase/moonrise/weave.js).   python3 yarn.py   ->   showcase/moonrise/house/boucle.webp, slub.webp   and prints the average of each
import numpy as np,cv2,os,math
D=os.path.join(os.path.dirname(os.path.realpath(__file__)),'../../../showcase/moonrise/house/');R=np.random.default_rng(5)
def boucle(S=640,W=.115,K=2):
    # A bouclé: a fine yarn thrown up in small uneven curls, thousands of them lying over one another. W: how wide the tile is, in metres.
    n=S*K;mm=n/(W*1000);H=np.full((n,n),-9.,np.float32);count=int((W*1000)**2/2.3)
    for i in range(count):
        x,y=R.uniform(0,n,2);r=R.uniform(.85,2.0)*mm;q=R.uniform(.62,1.);t0=R.uniform(0,6.283);a=R.uniform(2.6,5.4);b1,b2=R.uniform(0,6.28,2);turn=R.uniform(0,3.1416);w=R.uniform(.50,.74)*mm;z=R.normal(0,.34)*mm+i/count*.5*mm;tilt=R.normal(0,.28,2);m=int(r*1.4+w+3);gx,gy=np.meshgrid(np.arange(-m,m+1),np.arange(-m,m+1));ix=np.floor(x).astype(int);iy=np.floor(y).astype(int);u=gx-(x-ix);v=gy-(y-iy);c,s=math.cos(turn),math.sin(turn);p=(u*c+v*s);o=(-u*s+v*c)/q
        rr=np.hypot(p,o);r=r*(1+.22*np.sin(2*np.arctan2(o,p)+b1)+.14*np.sin(3*np.arctan2(o,p)+b2));th=(np.arctan2(o,p)-t0)%6.2832;on=th<a;e=np.where(on,0,np.minimum(th-a,6.2832-th)*r);d=np.hypot(rr-r,e);h=np.sqrt(np.maximum(0,w*w-d*d));ply=np.sin(th*r/(.42*mm)+(rr-r)/w*1.9);h=h*(1+.16*ply)+z+tilt[0]*p*.5+tilt[1]*o*.5+np.sin(np.clip(th/a,0,1)*3.1416)*.35*mm;h=np.where(d<w,h,-9);yy=(iy+np.arange(-m,m+1))%n;xx=(ix+np.arange(-m,m+1))%n;b=H[np.ix_(yy,xx)];H[np.ix_(yy,xx)]=np.maximum(b,h)
    H=np.where(H<-8,H[H>-8].min(),H);wrap=lambda f,A,k:f(np.pad(A,k,'wrap'))[k:-k,k:-k]
    # stray fibres: a soft fuzz over everything
    f=wrap(lambda A:cv2.GaussianBlur(A,(0,0),K*.7),R.normal(0,1,(n,n)).astype(np.float32),8);H=H+f*.10*mm;H=wrap(lambda A:cv2.GaussianBlur(A,(0,0),K*.45),H.astype(np.float32),8);H=cv2.resize(H,(S,S),interpolation=cv2.INTER_AREA);return H/mm*K/K*(1.)   # in millimetres
def slub(S=512,W=.090):
    # A heavy linen: threads of uneven thickness, one over, one under.
    n=S*2;N=116;u=(np.arange(n)+.5)/n*N;X,Y=np.meshgrid(u,u);i,j=np.floor(X).astype(int),np.floor(Y).astype(int);thick=lambda k:1+.22*R.normal(0,1,N)[k%N]
    def along(a,b,seed):
        r=np.random.default_rng(seed);g=r.normal(0,1,(N,24)).astype(np.float32);g=cv2.GaussianBlur(np.pad(g,((0,0),(8,8)),'wrap'),(0,0),sigmaX=1.2,sigmaY=.01)[:,8:-8];q=(b/N*24);k=np.floor(q).astype(int);t=q-k;return (g[a%N,k%24]*(1-t)+g[a%N,(k+1)%24]*t)*1.5
    wa,we=1+.26*along(i,Y,3),1+.26*along(j,X,4);over=((i+j)%2)*2-1;ca=np.cos((X-i-.5)*np.pi),0
    hw=np.sqrt(np.clip(1-((X-i-.5)/(.52*wa))**2,0,1))*.5*wa+.20*over*np.cos((Y-j-.5)*np.pi);hf=np.sqrt(np.clip(1-((Y-j-.5)/(.52*we))**2,0,1))*.5*we-.20*over*np.cos((X-i-.5)*np.pi);tw=.05*np.sin((Y*5+X*3)*2*np.pi/1.)*(hw>hf)+.05*np.sin((X*5+Y*3)*2*np.pi)*(hf>=hw)
    H=np.maximum(hw,hf)+tw+R.normal(0,.05,(n,n));H=cv2.GaussianBlur(np.pad(H,8,'wrap').astype(np.float32),(0,0),1.5)[8:-8,8:-8];return cv2.resize(H,(S,S),interpolation=cv2.INTER_AREA)*(W*1000/N)
def curls():
    # How far a curl stands above what is right beside it matters more to the eye than how high it is altogether.
    H=boucle();k=40;b=cv2.GaussianBlur(np.pad(H,k,'wrap'),(0,0),7)[k:-k,k:-k];return H*.45+(H-b)*1.0
for name,H,q in(('boucle',curls(),76),('slub',slub(),74)):
    lo,hi=np.percentile(H,[.5,99.7]);a=np.clip((H-lo)/(hi-lo),0,1);cv2.imwrite(D+name+'.webp',np.round(a*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,q]);b=cv2.imread(D+name+'.webp',0)/255.;print(name,b.shape,'mean',b.mean().round(4),'height',round(float(hi-lo),3),'mm',os.path.getsize(D+name+'.webp')//1024,'KB')
