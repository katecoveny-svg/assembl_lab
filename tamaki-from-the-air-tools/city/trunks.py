# where the trunks stand: the high point of each crown, near enough to the way the page flies to be seen from the side
import numpy as np,cv2,gzip,json,shapely
from shapely.geometry import LineString
from scipy.ndimage import maximum_filter
h,w=8080,8640;gd=np.load('ground.npy');vg=np.load('veg.npy');ID=np.fromfile('id.i32',np.int32).reshape(h,w)
c=np.where((vg>-50)&(ID==0),vg-gd,0).astype(np.float32);c=np.clip(c,0,45);s=cv2.resize(c,(w//2,h//2),interpolation=cv2.INTER_AREA);b=cv2.GaussianBlur(s,(0,0),2.0);m=(b==maximum_filter(b,size=9))&(b>4.2);y,x=np.nonzero(m);H=np.array([s[max(0,j-2):j+3,max(0,i-2):i+3].max() for j,i in zip(y,x)]);X=x+.5;Y=y+.5
P=LineString([(0,200),(830,390),(1380,700),(1220,1140),(1780,1240),(2450,2420),(2830,2910),(2882,2947)]);d=shapely.distance(P,shapely.points(X,Y));one=np.hypot(X-2881.5,Y-2947.5);k=((d<330)|(one<420))&(one>5);X,Y,H,d=X[k],Y[k],H[k],d[k]
X=np.r_[2881.5,X];Y=np.r_[2947.5,Y];H=np.r_[16.2,H];g=np.array([gd[min(h-1,int(q*2)),min(w-1,int(p*2))] for p,q in zip(X,Y)]);print(len(X),'trunks, height',np.percentile(H,[5,50,95]).round(1))
o=np.r_[0,1+np.lexsort((X[1:],np.floor(Y[1:]/60)))];X,Y,H,g=X[o],Y[o],H[o],g[o]
def z16(a):a=np.asarray(a,np.int64).ravel().astype(np.int32);assert np.abs(a).max()<32768;u=((a<<1)^(a>>31)).astype(np.uint16);return (u&255).astype(np.uint8).tobytes()+(u>>8).astype(np.uint8).tobytes()
dl=lambda a,s:np.diff(np.round(np.asarray(a)*s).astype(np.int64),prepend=0);pr=[('x',z16(dl(X,5))),('z',z16(dl(Y,5))),('y',z16(dl(g,10))),('h',np.clip(H*5,0,255).astype(np.uint8).tobytes())];j=json.dumps(dict(parts=[[a,len(b)] for a,b in pr]),separators=(',',':')).encode();r=len(j).to_bytes(4,'little')+j+b''.join(b for _,b in pr);z=gzip.compress(r,9,mtime=0);open('out/trunks.bin','wb').write(z);print(len(z)//1024,'KB')
