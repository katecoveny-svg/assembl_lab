# tones.py  the colour of each roof round the example, from the part of the photograph where the sun is on it. Written into home.json
import json,numpy as np
from PIL import Image,ImageDraw
L='/home/claude/wt/thirty/roof-solar/light/home.json';d=json.load(open(L));im=np.asarray(Image.open('/home/claude/solar/near.png').convert('RGB')).astype('f4')/255;W=im.shape[0];s=W/245.76;p=d['point'];lin=np.where(im<=.04045,im/12.92,((im+.055)/1.055)**2.4);T=[]
for b in d['buildings']:
    m=Image.new('L',(W,W));dr=ImageDraw.Draw(m)
    for r in b['rings']:dr.polygon([((e-p['e']+122.88)*s,(122.88-(n-p['n']))*s) for e,n in r],fill=1)
    q=lin[np.asarray(m)>0]
    if len(q)<300:T.append(None);continue
    l=q@[.2126,.7152,.0722];h,e=np.histogram(np.log(np.maximum(l,.004)),60);k=np.convolve(h,[1,2,3,2,1],'same').astype(float);c=(e[1:]+e[:-1])/2;k*=np.clip((np.exp(c)-.03)/.05,.05,1);t=c[k.argmax()];w=np.abs(np.log(np.maximum(l,.004))-t)<.22;T.append([round(float(v),4) for v in q[w].mean(0)])
T=[None if t is None else t+[2] for i,t in enumerate(T)];d['tones']=T;json.dump(d,open(L,'w'),separators=(',',':'));print([None if t is None else [round(255*(1.055*v**(1/2.4)-.055)) for v in t[:3]] for t in T],d['chosen'])
