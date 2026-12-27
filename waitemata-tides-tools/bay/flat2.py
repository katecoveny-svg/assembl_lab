# only the beach is kept: five spots on the sand are painted out, and nothing behind it is used
import cv2,numpy as np,subprocess,os
n=cv2.imread('/tmp/n.png');W=1280
X=lambda x:int((x+64)/128*W);F=lambda f:int((f+30)/128*W)
# spots to paint out: metres along, metres out, radius
b=n.copy();m=np.zeros((W,W),np.uint8)
for x,f,r in((45.7,11.9,1.9),(16,27.6,.9),(24.3,25.1,.9),(-63.4,12.8,1.4),(63,-1.4,2.2)):cv2.circle(m,(X(x),F(f)),int(r*10),255,-1)
b=cv2.inpaint(b,m,5,cv2.INPAINT_TELEA);g=np.random.default_rng(1).normal(0,4,(W,W,1));k=cv2.GaussianBlur((m>0).astype(np.float32),(0,0),2)[...,None];b=np.clip(b+g*k,0,255).astype(np.uint8)
top=F(-12);tone=np.median(b[F(-4):F(4),X(-20):X(40)].reshape(-1,3),0)
for y in range(0,top+40):k=min(1,max(0,(y-top)/40));b[y]=(b[y]*k+tone*(1-k)).astype(np.uint8)
m1=m2=m
cv2.imwrite('/tmp/n2.png',b);print('spots',(m1>0).sum(),(m2>0).sum())
f=cv2.imread('/tmp/f.png');h=np.fromfile('/tmp/bay/h.f32',np.float32).reshape(512,768);h=cv2.resize(h,(2048,1365),interpolation=cv2.INTER_LINEAR)
sand=(h>2.2)&(h<4.3);med=cv2.medianBlur(f,9);d=np.abs(f.astype(np.int16)-med).max(2);bad=((d>34)&sand).astype(np.uint8)*255;f=cv2.inpaint(f,cv2.dilate(bad,np.ones((3,3),np.uint8)),3,cv2.INPAINT_TELEA)
# land behind the beach becomes sand too: it is never in view
land=cv2.dilate(((h>4.35)|(np.mgrid[0:1365,0:2048][0]/1365*512-48<-12)).astype(np.uint8),np.ones((5,5),np.uint8));tone=np.array(cv2.mean(f,((h>3)&(h<4)).astype(np.uint8))[:3]);k=cv2.GaussianBlur(land.astype(np.float32),(0,0),3)[...,None];f=(f*(1-k)+tone*k).astype(np.uint8)
dark=(f.max(2)<30).astype(np.uint8);dark=cv2.morphologyEx(dark,cv2.MORPH_OPEN,np.ones((9,9)));k=cv2.GaussianBlur(cv2.dilate(dark,np.ones((25,25),np.uint8)).astype(np.float32),(0,0),6)[...,None];f=(f*(1-k)+f[900:1000,1200:1600].reshape(-1,3).mean(0)*k).astype(np.uint8)
cv2.imwrite('/tmp/f2.png',f)
D='/home/claude/ph/tides/';subprocess.run(['node','-e',"const s=require('/opt/npm-tools/node_modules/sharp');Promise.all([s('/tmp/f2.png').webp({quality:76,effort:6,smartSubsample:true}).toFile('%sflat.webp'),s('/tmp/n2.png').webp({quality:74,effort:6,smartSubsample:true}).toFile('%snear.webp')])"%(D,D)],check=True);print([(q,os.path.getsize(D+q)//1024) for q in('flat.webp','near.webp')])
cv2.imwrite('/tmp/z.jpg',np.hstack([cv2.resize(b[::-1],(1000,1000),interpolation=cv2.INTER_AREA),cv2.resize(f[::-1],(1000,667),interpolation=cv2.INTER_AREA).__array__() if False else np.vstack([cv2.resize(f[::-1],(1000,667),interpolation=cv2.INTER_AREA),np.zeros((333,1000,3),np.uint8)])]),[1,90])
