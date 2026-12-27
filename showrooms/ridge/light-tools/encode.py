# Writes what the page loads from what the tracer found: python3 encode.py [quick]
import numpy as np,json,gzip,os,sys,cv2
from house import *
QUICK='quick' in sys.argv;z=np.load(WORK/('light-quick.npz' if QUICK else 'light.npz'));OUT=HERE.parent/'light';OUT.mkdir(exist_ok=True)
E=z['E'].astype(f32);W,H_=int(z['W']),int(z['H']);m=z['m'].astype(np.int64);n0=len(z['at']);NAMES=('day','dusk','lamp')
code=lambda e,most:np.clip(np.maximum(e,0)/most,0,1)**.375*255
def spread(a,ok):
    # every empty pixel takes the nearest full one, so nothing dark creeps in from between the pieces
    _,lab=cv2.distanceTransformWithLabels((~ok).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);idx=np.zeros(lab.max()+1,np.int64);yy,xx=np.where(ok);idx[lab[yy,xx]]=yy*a.shape[1]+xx;return a.reshape(-1,a.shape[-1])[idx[lab]].reshape(a.shape)
ok=(m>=0).reshape(H_,W);picture=[];corner=[]
for l,name_ in enumerate(NAMES):
    e=E[:n0,l];most=float(np.percentile(e.max(1),99.93));picture.append(round(most,4));a=np.zeros((H_*W,3),f32);a[m>=0]=e;a=code(spread(a.reshape(H_,W,3),ok),most);im=Image.fromarray(np.clip(a+.5,0,255).astype(np.uint8));f=str(OUT/name_)
    im.save(f+'.webp','WEBP',quality=86,method=6);im.save(f+'.avif','AVIF',quality=72,subsampling='4:4:4',speed=4);back=np.asarray(Image.open(f+'.avif').convert('RGB')).astype(f32);print(name_,im.size,'most',round(most,3),os.path.getsize(f+'.avif')//1024,'KB, WebP',os.path.getsize(f+'.webp')//1024,'KB; off by',np.abs(back-a)[ok].mean(0).round(2))
    corner.append(round(min(4.,float(np.percentile(E[n0:,l].max(1),99.9))),4))   # right beside a bulb it is off the scale
# Twelve numbers for every corner of the house, in the order the page builds it.
own=np.where((where[K]!='land'))[0];count=[m_['n'] for m_ in shapes if m_['where']!='land'];N_=sum(count);assert first[len(count)]==N_ if len(first)>len(count) else True
out=np.zeros((N_,12),np.uint8);cr=z['corner'][:N_];TL=z['TL'];pic=np.zeros(len(P),bool);pic[I[TL[:,0]==1].ravel()]=True;pic=pic[:N_];has=(cr>=0)&~pic
for l in range(3):
    c=np.clip(np.sqrt(np.maximum(E[cr[has],l],0)/corner[l])*255+.5,0,255).astype(np.uint8);out[has,4*l:4*l+3]=c
u=np.clip(z['uv'][:N_][pic]/np.array([W,H_])*65535+.5,0,65535).astype(np.int64);out[pic,0]=u[:,0]>>8;out[pic,1]=u[:,0]&255;out[pic,2]=u[:,1]>>8;out[pic,3]=u[:,1]&255;out[pic,7]=255
step=np.diff(out.astype(np.int16),axis=0,prepend=np.zeros((1,12),np.int16)).astype(np.uint8);raw=step.T.tobytes();open(OUT/'corners.pack','wb').write(gzip.compress(raw,9,mtime=0))
json.dump({'corners':N_,'picture':picture,'corner':corner,'meshes':[[m_['name'],m_['n']] for m_ in shapes if m_['where']!='land']},open(OUT/'house.json','w'),separators=(',',':'))
print('corners',N_,'in the picture',int(pic.sum()),'pack',os.path.getsize(OUT/'corners.pack')//1024,'KB; brightest',picture,corner)
