# The real horizon: what you see from the water off Waiheke's western end, looking back toward Auckland at sunset.
# Heights from the open AWS Terrain Tiles (LINZ data in New Zealand). For each bearing, the highest land in three bands of distance.
import numpy as np,cv2,urllib.request,concurrent.futures as cf,math,os
LAT,LON,EYE=float(os.environ.get('LAT','-36.7885')),float(os.environ.get('LON','174.9725')),2.2
Z=12;N=2**Z;R=6371000.;k=.13
def tile(lat,lon):x=(lon+180)/360*N;s=math.radians(lat);y=(1-math.asinh(math.tan(s))/math.pi)/2*N;return x,y
x0,y0=tile(-36.45,174.40);x1,y1=tile(-37.10,175.10);X0,Y0,X1,Y1=int(x0),int(y0),int(x1),int(y1)
def get(t):
    x,y=t;p=f'/home/claude/ph/terr/{Z}_{x}_{y}.png'
    if not os.path.exists(p):
        os.makedirs(os.path.dirname(p),exist_ok=True);open(p,'wb').write(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png',timeout=60).read())
    a=cv2.imread(p)[:,:,::-1].astype(np.float32);return t,a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
M=np.zeros(((Y1-Y0+1)*256,(X1-X0+1)*256),np.float32)
with cf.ThreadPoolExecutor(8) as ex:
    for (x,y),a in ex.map(get,[(x,y) for x in range(X0,X1+1) for y in range(Y0,Y1+1)]):M[(y-Y0)*256:(y-Y0+1)*256,(x-X0)*256:(x-X0+1)*256]=a
# single bad samples in the open data stand up as needles: anything 25 m above the middle value round it is one
import scipy.ndimage as nd
med=nd.median_filter(M,size=9);bad=np.abs(M-med)>38;print('bad samples',int(bad.sum()));M=np.where(nd.binary_dilation(bad,iterations=2),med,M).astype(np.float32)
print('map',M.shape,'max',M.max())
def h(lat,lon):
    s=np.radians(lat);u=((lon+180)/360*N-X0)*256-.5;v=((1-np.arcsinh(np.tan(s))/np.pi)/2*N-Y0)*256-.5
    return cv2.remap(M,u.astype(np.float32),v.astype(np.float32),cv2.INTER_LINEAR)
B=np.arange(0,360,360/8192.);d=np.concatenate([np.arange(250,6000,12.),np.arange(6000,60000,30.)])
bands=[(250,3500),(3500,13500),(13500,60000)];P=np.zeros((3,len(B)),np.float32);D=np.zeros_like(P)
for i in range(0,len(B),256):
    b=np.radians(B[i:i+256])[:,None];dd=d[None]
    lat=LAT+np.degrees(dd*np.cos(b)/R);lon=LON+np.degrees(dd*np.sin(b)/(R*math.cos(math.radians(LAT))))
    z=h(lat,lon);z=np.where(z>1.5,z,-50);e=np.degrees(np.arctan2(z-EYE-dd**2*(1-k)/(2*R),dd))
    for j,(a,c) in enumerate(bands):
        m=(d>=a)&(d<c);q=e[:,m];P[j,i:i+256]=q.max(1);D[j,i:i+256]=d[m][q.argmax(1)]
np.savez('/home/claude/ph/horizon.npz',B=B,P=P,D=D)
im=np.full((260,2048,3),235,np.uint8);S0=float(os.environ.get('S0','230'))
for j,c in((2,(205,190,180)),(1,(150,130,120)),(0,(90,75,70))):
    for x in range(2048):
        b=(S0+x/2048*150)%360;p=np.interp(b,B,P[j]);y=int(250-p*80)
        if p>0:im[max(y,0):250,x]=c
for b in range(0,150,10):cv2.putText(im,str(int(S0+b)%360),(int(b/150*2048),14),0,.45,(0,0,0),1)
cv2.imwrite('/home/claude/ph/horizon.jpg',im)
for n,la,lo in(('Rangitoto',-36.7867,174.8600),('Sky Tower',-36.8485,174.7622),('Browns Is',-36.831,174.895),('Motuihe',-36.809,174.943)):
    dy=math.radians(la-LAT)*R;dx=math.radians(lo-LON)*R*math.cos(math.radians(LAT));print(n,'bearing %.1f'%(math.degrees(math.atan2(dx,dy))%360),'km %.1f'%(math.hypot(dx,dy)/1000))
