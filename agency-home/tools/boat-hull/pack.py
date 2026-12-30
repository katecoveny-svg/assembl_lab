"""python3 pack.py SIZE     cleans the traced light (bake.py) and writes what the page loads: showcase/moonrise/boat/light.webp, a half-size one for phones, and the place of
every sheet in it (the table CHARTS at the end of showcase/boat.js). Two pictures, one above the other: [above, ahead, astern] and [near side, far side, her lamps]."""
import sys,os,json,re,numpy as np,cv2
from pyoidn.denoise import denoise
SIZE=int(sys.argv[1]);HERE=os.path.dirname(os.path.abspath(__file__));SHOW=os.path.join(HERE,'../../showcase/');OUT=SHOW+'moonrise/boat/';os.makedirs(OUT,exist_ok=True)
Q=np.load(f'light-{SIZE}.npz');uv=Q['uv'].reshape(-1,3,2);z=Q['z'].reshape(-1,3)[:,0]
def cover(t,k=4,least=.55):
    m=np.zeros((SIZE*k,SIZE*k),np.uint8)
    for p in np.round((t*SIZE*k-.5)*16).astype(np.int32):cv2.fillConvexPoly(m,p,255,cv2.LINE_8,4)
    return cv2.resize(m,(SIZE,SIZE),interpolation=cv2.INTER_AREA)>255*least
L={n:np.minimum(Q[n].astype(np.float32),60) for n in('above','ahead','astern','starboard','port','lamps')}
ok=cover(uv,least=.02);port=cover(uv[z<-1e-4],least=.4);hit=sum(L[n] for n in list(L)[:5])>.010;keep=ok&hit   # what lies under something else is dark, and must not bleed into the edge that shows
near=np.where(port,L['port'],L['starboard']);far=np.where(port,L['starboard'],L['port'])
def fill(a,m):
    _,lab=cv2.distanceTransformWithLabels((~m).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);ys,xs=np.nonzero(m);t=np.zeros((lab.max()+1,2),np.int32);t[lab[ys,xs]]=np.stack([ys,xs],1);p=t[lab];return a[p[...,0],p[...,1]]
def clean(a,lamp=False):
    a=fill(np.stack(a,2),keep)
    if lamp:a[...,2]=np.minimum(a[...,2],12)
    # single texels that the rays kept finding a lamp from
    e=np.sqrt(np.clip(a,0,None));med=np.stack([cv2.medianBlur(e[...,i].astype(np.float32),5) for i in range(3)],2);hot=e>med*1.6+.06;e=np.where(hot,med,e);a=e*e
    return np.maximum(denoise(np.ascontiguousarray(a.astype(np.float32)),filter_type='RTLightmap'),0)
A=clean([L['above'],L['ahead'],L['astern']]);B=clean([near,far,np.zeros_like(near)]);C=clean([L['lamps']]*3,True)[...,2];B[...,2]=C
R,LAMP=.62,10.;code=np.concatenate([np.sqrt(np.clip(A/R,0,1)),np.concatenate([np.sqrt(np.clip(B[...,:2]/R,0,1)),np.cbrt(np.clip(B[...,2:]/LAMP,0,1))],2)])
for name,s,q in(('light',1024,90),('light-s',512,86)):
    a=code if s==SIZE else cv2.resize(code,(s,2*s),interpolation=cv2.INTER_AREA if s<SIZE else cv2.INTER_CUBIC);cv2.imwrite(OUT+name+'.webp',np.round(np.clip(a,0,1)*255).astype(np.uint8)[:,:,::-1],[cv2.IMWRITE_WEBP_QUALITY,q]);print(name,round(os.path.getsize(OUT+name+'.webp')/1024),'KB')
cv2.imwrite('/tmp/light.jpg',np.round(np.clip(code,0,1)*255).astype(np.uint8)[:,:,::-1])
T=json.load(open('charts.json'));table={p:[v for i in range(max(map(int,t))+1) for v in(t.get(str(i)) or [0,0,0,0,0])] for p,t in T.items()}
f=SHOW+'boat.js';s=open(f).read();line='const CHARTS='+json.dumps(table,separators=(',',':'))+'\n';mark='// where each sheet lies in the picture of light, written by tools/boat-hull/pack.py: x, y, wide, high, turned\n'
s=(s[:s.index(mark)] if mark in s else s.rstrip('\n')+'\n')+mark+line;open(f,'w').write(s);print('covered',ok.mean().round(3),'never lit',(ok&~hit).mean().round(4),'table',round(len(line)/1024,1),'KB')
