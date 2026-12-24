# looks at a sky the way the page shows it: python3 view.py out.jpg in.f32 W H     left the homepage's first view, right the lab's
import numpy as np,cv2,sys
from grade import grade
K=2.;SK=np.sinh(K)
def page(x):
    x=x*1.12;pk=x.max(2,keepdims=True);sp=1-.62;to=np.where(pk>.62,1-sp*sp/(pk-.62+sp),pk);y=x*(to/np.maximum(pk,1e-4));s=np.clip((pk-1.4)/5.6,0,1);s=s*s*(3-2*s)*.22;y=y*(1-s)+to*s
    y=np.where(y<=.0031308,y*12.92,1.055*np.maximum(y,1e-6)**(1/2.4)-.055);return np.clip(y*255+.5,0,255).astype(np.uint8)
def cam(a,w=1400,h=560,fov=46,line=.10,yaw=0):
    H,W=a.shape[:2];f=(h/2)/np.tan(np.radians(fov/2));X,Y=np.meshgrid(np.arange(w)+.5-w/2,(1-line)*h-(np.arange(h)+.5));phi=np.arctan2(X,f)+np.radians(yaw);el=np.degrees(np.arctan2(Y,np.hypot(X,f)));e=np.maximum(el,.05)
    s=np.arcsinh(phi*SK/np.pi)/K;u=(s*.5+.5)*W-.5;t=np.where(e<45,e/45*.8,.8+(e-45)/45*.2);v=(1-t)*H-.5;p=cv2.remap(a,u.astype(np.float32),v.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE);p[el<0]*=0;return p
if __name__=='__main__':
    a=grade(np.fromfile(sys.argv[2],np.float32).reshape(int(sys.argv[4]),int(sys.argv[3]),3));cv2.imwrite(sys.argv[1],np.concatenate([page(cam(a)),page(cam(a,fov=40,yaw=31))],1)[:,:,::-1],[1,92])
