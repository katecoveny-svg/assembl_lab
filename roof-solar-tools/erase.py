# erase.py  takes the cars, boats and people out of the example's photograph, as they are put back in the round (or left out: people are)
import json,numpy as np,cv2
from PIL import Image
from scipy.ndimage import median_filter,binary_dilation,gaussian_filter,label
T=json.load(open('/home/claude/wt/thirty/roof-solar/light/things.json'));LEN={'h':4.5,'s':4.8,'u':5.4,'v':5.0};WID={'h':1.95,'s':2.05,'u':2.05,'v':2.1}
EXTRA=[[-18,7.3,42,3.2,1.1],[-16.2,11.4,34,3.2,1.1],[19,12.9,85,5.2,1.6],[-.6,12.5,20,4,2.6],[-45.8,23.9,20,2.6,1.6],[-4,9,40,4.6,3.2],[-90,32,50,4.5,2],[-7.4,-12.1,-30,2.4,1.8],[-5.3,-17.4,-50,5,2.6],[-7.1,-2.1,-60,3,1.5],[-6,-1,-60,3,1.5],[2.6,6.2,30,3.4,2],[6.4,8.6,30,2.6,2]]
def run(src,dst,half):
    im=cv2.imread(src);W=im.shape[0];s=W/(2*half);m=np.zeros((W,W),np.uint8)
    def box(x,z,a,l,w,shade):
        a=np.radians(a);u=np.array([np.cos(a),np.sin(a)]);v=np.array([-u[1],u[0]]);P=[]
        for k in np.linspace(0,1,9):
            c=np.array([x,z])+np.array([shade*k,.12*shade*k]);q=np.array([c+u*l/2+v*w/2,c+u*l/2-v*w/2,c-u*l/2-v*w/2,c-u*l/2+v*w/2]);cv2.fillConvexPoly(m,np.round((q+half)*s).astype(int),255)
    for x,z,a,k,_ in T['cars']:box(x,z,a,LEN[k]+.5,WID[k]+.35,2.7 if k in 'suv' else 2.4)
    for x,z,a,k,_ in T['boats']:box(x,z,a,4.6*k,1.75*k,1.5)
    for x,z,a,l,w in EXTRA:box(x,z,a,l,w,1.4)
    # people on the sand and in the shallows: small marks that do not belong to the ground round them
    f=im[...,::-1].astype('f4')/255;L=f@[.3,.6,.1];k=max(3,round(3.6*s)|1);small=cv2.resize(f,(W//2,W//2),interpolation=cv2.INTER_AREA);med=np.stack([cv2.resize(cv2.medianBlur((small[...,c]*255).astype('uint8'),min(255,(k//2)|1)),(W,W)) for c in range(3)],-1).astype('f4')/255
    sand=(med[...,0]>med[...,2]*1.06)&(med@[.3,.6,.1]>.47);sea=(med[...,1]>med[...,0]*1.12)&(med[...,2]>med[...,0]*1.05)&(med@[.3,.6,.1]>.22);g=np.mgrid[0:W,0:W]/s-half;north=g[1]*.55-g[0]*.83>28  # north-east of the promenade
    odd=(np.abs(f-med).max(-1)>.13)&north&(sand|sea);lab,n=label(binary_dilation(odd,iterations=2));cnt=np.bincount(lab.ravel());ok=(cnt<(3.4*s)**2)&(cnt>4);ok[0]=False;p=binary_dilation(ok[lab],iterations=max(2,round(.35*s)));m2=(p*255).astype('uint8')
    # the shade beside each person
    m=np.maximum(m,m2);k=0.5;h=cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_AREA);hm=(cv2.resize(m,(h.shape[1],h.shape[0]))>10).astype('uint8')*255;r=cv2.inpaint(h,cv2.dilate(hm,np.ones((3,3))),7,cv2.INPAINT_TELEA);r=cv2.resize(r,(W,W),interpolation=cv2.INTER_CUBIC).astype('f4')
    hi=im.astype('f4')-cv2.GaussianBlur(im.astype('f4'),(0,0),3);far=np.roll(hi,(round(6*s),round(-7*s)),(0,1));bad=np.roll(cv2.dilate(m,np.ones((9,9))),(round(6*s),round(-7*s)),(0,1))>0;far=np.clip(np.where(bad[...,None],0,far),-9,9);w=cv2.GaussianBlur((cv2.dilate(m,np.ones((3,3)))/255).astype('f4'),(0,0),1.6)[...,None];w=np.clip(w*1.6,0,1);o=im*(1-w)+(r+far*.8)*w;cv2.imwrite(dst,np.clip(o,0,255).astype('uint8'));print(src,(m>0).mean(),(m2>0).mean())
import sys
run('near.png','near1.png',122.88);run('close.png','close1.png',38.4)
Image.open('near1.png').resize((1400,1400),Image.LANCZOS).save('look/erased.jpg',quality=86)
