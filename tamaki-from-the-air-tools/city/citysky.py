# three photographed skies (Poly Haven, CC0) laid out the way the page reads them: finest where the page looks, light and cloud kept apart
import cv2,numpy as np,subprocess,os,sys
from look import full,persp
OUT='/tmp/city/out/sky/';W,H,BW,BH=int(__import__('os').environ.get('SW','4096')),1024,128,32;K=.9
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4);srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.maximum(a,1e-6)**(1/2.4)-.055)
el=lambda h:np.where((v:=1-(np.arange(h)+.5)/h)<.8,v/.8*45,45+(v-.8)/.2*45)
def turn(a,yaw,flip):
    s=(np.arange(W*2)+.5)/(W*2)*2-1;phi=np.pi*np.sinh(K*s)/np.sinh(K);phi=-phi if flip else phi;e=np.radians(el(H*2));h,w=a.shape[:2]
    u=(((phi+np.radians(yaw))/(2*np.pi)+.5)%1)*w-.5;v=(.5-e/np.pi)*h-.5
    o=np.zeros((H,W,3),np.float32)
    for y0 in range(0,H*2,256):
        q=cv2.remap(a,np.repeat(u[None].astype(np.float32),256,0),np.repeat(v[y0:y0+256,None].astype(np.float32),W*2,1),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP);o[y0//2:y0//2+128]=cv2.resize(lin(q[...,::-1].astype(np.float32)/255).astype(np.float32),(W,128),interpolation=cv2.INTER_AREA)
    return o
def blur(a,sx,sy):p=cv2.copyMakeBorder(a,0,0,400,400,cv2.BORDER_WRAP);return cv2.GaussianBlur(p,(0,0),sigmaX=sx,sigmaY=sy,borderType=cv2.BORDER_REPLICATE)[:,400:-400]
def ss(a,b,x):x=np.clip((x-a)/(b-a),0,1);return x*x*(3-2*x)
def go(name,src,yaw,flip,tint):
    c=turn(cv2.imread(full(src)),yaw,flip);b=blur(c,56*W/4096,22);e=el(H)[:,None,None].astype(np.float32);r=np.log2(np.maximum(c,1e-4)/np.maximum(b,1e-4));b=tint(b,e,((np.arange(W)+.5)/W*2-1)[None,:,None])
    small=cv2.resize(b.astype(np.float32),(BW,BH),interpolation=cv2.INTER_AREA);q=np.clip(np.sqrt(small/8)*65535,0,65535).round().astype(np.uint16);q.tofile(OUT+name+'.bin')
    k=(q.astype(np.float32)/65535)**2*8;u=((np.arange(W)+.5)/W*BW-.5).astype(np.float32)+2;v=np.clip((np.arange(H)+.5)/H*BH-.5,0,BH-1).astype(np.float32);up=cv2.remap(cv2.copyMakeBorder(k,0,0,2,2,cv2.BORDER_WRAP),np.repeat(u[None],H,0),np.repeat(v[:,None],W,1),cv2.INTER_LINEAR)
    want=b*2**r;r=np.log2(np.maximum(want,1e-5)/np.maximum(up,1e-5));rng=np.random.default_rng(1);p=np.clip((.5+r/4)*255+rng.uniform(-.5,.5,r.shape[:2]+(1,)),0,255).round().astype(np.uint8);cv2.imwrite('/tmp/ratio.png',p[:,:,::-1],[cv2.IMWRITE_PNG_COMPRESSION,1])
    subprocess.run(['node','-e',"require('/opt/npm-tools/node_modules/sharp')('/tmp/ratio.png').webp({quality:%d,effort:6,smartSubsample:true,smartDeblock:true}).toFile('%s')"%(80,OUT+name+'.webp')],check=True)
    print(name,os.path.getsize(OUT+name+'.webp')//1024,'KB beyond',float((np.abs(r)>1.98).mean()));return want
def day(b,e,s):
    w=ss(15,2.5,e);t=np.array([.60,.735,.875],np.float32)*(1-ss(0,9,e))+np.array([.40,.58,.85],np.float32)*ss(0,9,e);b=b*(1-w*.80)+t*w*.80;return b*np.array([.97,1.0,1.03],np.float32)
def gold(b,e,s):
    w=ss(9,1.5,e);t=np.array([.86,.70,.60],np.float32);return b*(1-w*.62)+t*w*.62
def dusk(b,e,s):
    w=ss(11,0,e);t=np.array([.62,.42,.46],np.float32);g=b*(1-w*.45)+t*w*.45;return g*1.12
if __name__=='__main__':
    V=[]
    for a in (('gold','kloppenheim_06',40.6,0,gold),('dusk','belfast_sunset',54,0,dusk),('day','kloofendal_48d_partly_cloudy',35,0,day)):
        c=go(*a)
        # as the page will see it
        w,h=1500,520;f=(h/2)/np.tan(np.radians(40/2));X,Y=np.meshgrid(np.arange(w)+.5-w/2,(1-.1)*h-(np.arange(h)+.5));phi=np.arctan2(X,f);E=np.degrees(np.arctan2(Y,np.hypot(X,f)));phi=phi-np.radians(75);s=np.arcsinh(phi*np.sinh(K)/np.pi)/K;t=np.maximum(E,.05)/45*.8;p=cv2.remap(c.astype(np.float32),((s*.5+.5)*W-.5).astype(np.float32),((1-t)*H-.5).astype(np.float32),cv2.INTER_LINEAR);p[E<0]*=0
        V.append((np.clip(srgb(np.clip(p,0,1)),0,1)*255).astype(np.uint8)[...,::-1])
    cv2.imwrite('/tmp/z.jpg',np.vstack(V),[1,92])
