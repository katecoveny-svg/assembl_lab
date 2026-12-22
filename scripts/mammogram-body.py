"""Builds health/mammograms/body/ from the real slices in health/mammograms/stk/. Run from the repo root: python3 scripts/mammogram-body.py"""
import json,base64,io,sys,numpy as np,cv2
R='health/mammograms/'
W,H,D=320,640,40
def load(k):
    d=json.load(open(R+f'stk/{k}.json'))
    s=np.stack([cv2.imdecode(np.frombuffer(base64.b64decode(x),np.uint8),0) for x in d['slices']])
    return s
def sil(s):
    m=s.max(0).astype(np.uint8); m=cv2.GaussianBlur(m,(5,5),0)
    b=(m>14).astype(np.uint8); b=cv2.morphologyEx(b,cv2.MORPH_OPEN,np.ones((9,9)))
    n,l,st,_=cv2.connectedComponentsWithStats(b); i=1+np.argmax(st[1:,4]); b=(l==i).astype(np.uint8)
    b=cv2.morphologyEx(b,cv2.MORPH_CLOSE,np.ones((15,15)))
    return b
W,H,D=288,768,40; NR,NW=600,262
nips={'2022mlo':885,'2023mlo':850,'2024mlo':795,'2025mlo':930,'2026mlo':835}
from PIL import Image

for k,nr in nips.items():
    s=load(k); b=sil(s); xe=np.array([np.where(r)[0].max() if r.any() else 0 for r in b]); wid=xe[int(nr*.55):].max()
    sc=NW/wid; M=np.float32([[sc,0,0],[0,sc,NR-nr*sc]])
    n=s.shape[0]
    m=cv2.warpAffine(b*255,M,(W,H),flags=cv2.INTER_AREA if sc<1 else cv2.INTER_LINEAR)
    m=cv2.GaussianBlur(m,(0,0),2); q=(m>127); ed=np.array([np.where(r)[0].max()+1 if r.any() else 0 for r in q],np.float32); ed=np.where(ed>0,np.minimum(ed,cv2.GaussianBlur(ed[:,None],(1,0),0) if 0 else ed),0); ed2=cv2.GaussianBlur(ed[:,None],(1,41),9)[:,0]; ed=np.where((np.abs(np.arange(H)-NR)<46)|(ed==0)|(np.arange(H)>NR),ed,np.minimum(ed,ed2)); q=(np.arange(W)[None]<ed[:,None]); m=np.minimum(cv2.GaussianBlur(q.astype(np.uint8)*255,(0,0),1.6),255); mb=(m>127).astype(np.uint8)
    top=np.where(mb.any(1))[0].min()
    S=np.stack([cv2.warpAffine(x,M,(W,H),flags=cv2.INTER_LINEAR) for x in s]).astype(np.float32)
    # resample depth
    z=np.linspace(0,n-1,D); i0=np.floor(z).astype(int); i1=np.minimum(i0+1,n-1); f=(z-i0)[:,None,None]
    S=S[i0]*(1-f)+S[i1]*f
    mf=mb.astype(np.float32); 
    def lo(x,sg): return cv2.GaussianBlur(x*mf,(0,0),sg)/np.maximum(cv2.GaussianBlur(mf,(0,0),sg),1e-3)
    L1=np.stack([lo(x,11) for x in S]); hp=S-L1
    sd=np.sqrt(np.stack([lo(x*x,40) for x in hp]).mean(0))+2.0
    hn=hp/sd                          # local contrast, even across the picture
    zm=hn.mean(0); hn=hn-.35*zm       # keep what belongs to this depth
    L2=np.stack([lo(x,60) for x in S]); band=(L1-L2)/(L1-L2)[:,mb>0].std()
    d=.30+.13*band+.20*hn
    d=.25*np.roll(d,1,0)+.5*d+.25*np.roll(d,-1,0) if n>20 else np.stack([cv2.GaussianBlur(x,(0,0),1.2) for x in d]); d=np.clip(d,0,1)*mf*(m/255.)
    d=np.where(mb>0,np.maximum(d,4/255.),0)
    v=(d*255).astype(np.uint8)
    # thickness: rounded in from the skin
    pad=cv2.copyMakeBorder(mb,0,0,200,0,cv2.BORDER_REPLICATE); pad[:top+1]=pad[top+1]
    dist=cv2.distanceTransform(pad,cv2.DIST_L2,5)[:,200:]
    t=np.sqrt(np.clip(1-(1-np.minimum(dist/150,1))**2,0,1)); t=cv2.GaussianBlur(t,(0,0),3)*mf
    A=np.zeros((5*H,8*W),np.uint8)
    for i in range(D): A[(i//8)*H:(i//8+1)*H,(i%8)*W:(i%8+1)*W]=v[i]
    y=k[:4]; Image.fromarray(A).save(f'health/mammograms/body/{y}.webp',quality=62,method=6)
    Image.fromarray((t*255).round().astype(np.uint8)).save(f'health/mammograms/body/{y}-t.png')
    import os; print(y,'scale',round(sc,3),'top',top,os.path.getsize(f'health/mammograms/body/{y}.webp')//1024,'KB')
