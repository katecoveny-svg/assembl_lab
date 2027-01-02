# the boat's five photos, the picture without her, and her outline, for the ad
import cv2,numpy as np,os
S='/home/claude/ad/tall-';D='/home/claude/assembl_lab/playable-ad/img/';W,H=1080,1620
rd=lambda n:cv2.imread(S+n+'.png').astype(np.float32)/255
lin=lambda x:np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4);srgb=lambda x:np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,1e-9)**(1/2.4)-.055)
paint=rd('mask-paint')[...,0];whole=rd('mask-whole')[...,0];water=rd('mask-water')[...,0];h,w=paint.shape;print(w,h)
# the outlines come out of the renderer stepped: round the steps off
even=lambda m:np.clip((cv2.GaussianBlur(m,(0,0),2.0)-.5)*2.4+.5,0,1)
paint=np.maximum(even(paint),0);solid=cv2.erode(whole,np.ones((7,7)));solid=cv2.dilate(solid,np.ones((9,9)));whole=np.where(solid>.5,even(whole),whole)
# what of her shows: the hull goes on under the water, and there the sea is in front
clear=1-cv2.GaussianBlur(water,(0,0),.8);whole=whole*clear;paint=paint*clear
yy,xx=np.mgrid[:h,:w]
# She lies with the sun behind her. As a photographer would, a little light is put back on the side that faces us: warm, from the left and above.
ys,xs=np.nonzero(paint>.5);top=np.zeros(w)+h;bot=np.zeros(w);np.minimum.at(top,xs,ys);np.maximum.at(bot,xs,ys);up=np.clip((yy-top[None])/np.maximum(bot-top,1)[None],0,1)
soft=cv2.GaussianBlur(whole,(0,0),1.2);key=(1.15-.55*up)*(1-.25*np.clip((xx/w-.2)/.8,0,1))*cv2.GaussianBlur(paint,(0,0),1.0)+.35*np.clip(soft-paint,0,1)
fill=key[...,None]*np.array([.80,.95,1.10])
LIFT={'pearl':(1.0,1.06,1.10),'red':(1.02,.94,1.42),'jade':(1.15,1.15,1.0),'bronze':(1.0,1.08,1.16)};pp=cv2.GaussianBlur(paint,(0,0),.8)[...,None]
F={}
for n in('pearl','red','midnight','jade','bronze'):
    x=lin(rd(n));x=x*(1+fill*1.75)*(1+pp*(np.array(LIFT.get(n,(1,1,1)))-1));g=(x@np.array([.07,.72,.21]))[...,None];x=np.maximum(0,g+(x-g)*(1+pp*{'red':.2,'jade':.2,'bronze':.12}.get(n,0)));p=np.maximum(x.max(2,keepdims=True),1e-6);x=x*np.where(p>.8,(.8+.2*np.tanh((p-.8)/.2))/p,1);F[n]=np.clip(srgb(x),0,1)
plate=rd('plate');small=lambda a:cv2.resize(a,(W,H),interpolation=cv2.INTER_AREA)
for n,a in F.items():cv2.imwrite(D+f'boat-{n}.jpg',np.round(small(a)*255).astype(np.uint8),[1,84,cv2.IMWRITE_JPEG_PROGRESSIVE,1]);print(n,os.path.getsize(D+f'boat-{n}.jpg')//1024)
cv2.imwrite(D+'boat-plate.jpg',np.round(cv2.resize(plate,(720,1080),interpolation=cv2.INTER_AREA)*255).astype(np.uint8),[1,76])
# where the colour differs: on her, exactly; in the water, as much as the photos differ
A=np.stack(list(F.values()));d=(A.max(0)-A.min(0)).mean(2);d=cv2.GaussianBlur(d,(0,0),5);refl=np.clip((d-.035)/.07,0,1)*(water>.5)*(yy>top.min());r=np.maximum(paint,refl)
m=np.stack([cv2.GaussianBlur(water*(1-whole),(0,0),1),whole,r],2);m=cv2.resize(m.astype(np.float32),(720,1080),interpolation=cv2.INTER_AREA);m=np.round(np.clip(m,0,1)*255).astype(np.uint8);m=np.where(m<8,0,np.where(m>247,255,(m+4)//8*8)).clip(0,255).astype(np.uint8);cv2.imwrite(D+'boat-shape.png',m,[cv2.IMWRITE_PNG_COMPRESSION,9])
g=whole>.5;ys,xs=np.nonzero(cv2.morphologyEx(g.astype(np.uint8),cv2.MORPH_OPEN,np.ones((9,9),np.uint8)));print('bounds',[round(float(v),4) for v in(xs.min()/w,ys.min()/h,(xs.max()+1)/w,(ys.max()+1)/h)],os.path.getsize(D+'boat-shape.png')//1024,os.path.getsize(D+'boat-plate.jpg')//1024,'KB')
cv2.imwrite('/home/claude/ad/a.jpg',np.hstack([cv2.resize((small(F[n])*255).astype(np.uint8),(480,720)) for n in('pearl','midnight','jade','bronze')]+[cv2.resize(m,(480,720))]))
