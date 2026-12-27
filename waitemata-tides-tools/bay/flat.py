import sys;sys.path.insert(0,'/tmp/bay')
from frame import *
import subprocess,os
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4);sr=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.maximum(a,1e-6)**(1/2.4)-.055)
def grid(x0,x1,f0,f1,w,h):x=(x0+(np.arange(w)+.5)*(x1-x0)/w).astype(np.float32);f=(f0+(np.arange(h)+.5)*(f1-f0)/h).astype(np.float32);return np.meshgrid(x,f)
H1=np.fromfile('h.f32',np.float32).reshape(512,768)
def hh(X,F):return cv2.remap(H1,X+384-.5,F+48-.5,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
W,H=2048,1365;X,F=grid(-384,384,-48,464,W,H);h=hh(X,F)
a=lin(photo(cv2.imread('hi6.png'),480,CEN,X,F)[...,::-1].astype(np.float32)/255);b=lin(photo(cv2.imread('hi7.png'),480,CEN,X,F)[...,::-1].astype(np.float32)/255)
ok=(h>.68)&(h<1.2);print('means',a[ok].mean(0),b[ok].mean(0),'dry beach',a[(h>2.6)&(h<4)&(F>-20)].mean(0))
b2=np.exp((np.log(np.maximum(b,1e-3))-np.log(np.maximum(b[ok],1e-3)).mean(0))*(np.log(np.maximum(a[ok],1e-3)).std(0)/np.log(np.maximum(b[ok],1e-3)).std(0))+np.log(np.maximum(a[ok],1e-3)).mean(0))
def ss(a,b,x):x=np.clip((x-a)/(b-a),0,1);return x*x*(3-2*x)
g=cv2.GaussianBlur(h,(0,0),5);k=ss(.70,.55,g)[...,None];c=a*(1-k)+b2*k
# past the lowest tide neither photo shows the bed: the tone of the outer bar goes on under the water
m=ss(.50,.34,g)[...,None];t=c[(h>.5)&(h<.62)].mean(0);n=cv2.GaussianBlur(np.random.default_rng(2).normal(0,1,(H,W)).astype(np.float32),(0,0),6);n/=n.std();c=c*(1-m)+t*(1+.05*n[...,None])*m
c=np.where((h>1.4)[...,None],a,c)
o=(np.clip(sr(np.clip(c,0,1)),0,1)*255).round().astype(np.uint8);cv2.imwrite('/tmp/f.png',o[...,::-1])
W2=1280;X2,F2=grid(-64,64,-30,98,W2,W2)
s=cv2.imread('near6.png');import math
e,n_=EN(X2,F2);ce,cn=EN(0.,34.);q=s.shape[0]/190;nr=cv2.remap(s,((e-ce+95)*q-.5).astype(np.float32),((cn+95-n_)*q-.5).astype(np.float32),cv2.INTER_CUBIC);cv2.imwrite('/tmp/n.png',nr)
D='/home/claude/ph/tides/';subprocess.run(['node','-e',"const s=require('/opt/npm-tools/node_modules/sharp');Promise.all([s('/tmp/f.png').webp({quality:76,effort:6,smartSubsample:true}).toFile('%sflat.webp'),s('/tmp/n.png').webp({quality:74,effort:6,smartSubsample:true}).toFile('%snear.webp')])"%(D,D)],check=True);print([(f,os.path.getsize(D+f)//1024) for f in('flat.webp','near.webp')])
cv2.imwrite('/tmp/z.jpg',np.vstack([cv2.resize(o[::-1,:,::-1],(1400,933),interpolation=cv2.INTER_AREA),cv2.resize(nr[::-1],(1400,1400),interpolation=cv2.INTER_AREA)]),[1,90])
