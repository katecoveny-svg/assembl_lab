# shows a traced picture through the page's own exposure curve
import os;os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import sys,numpy as np,cv2
os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import importlib
def show(c,ex=1.12):
    x=np.maximum(c,0)*ex;pk=x.max(-1,keepdims=True);span=1-.62;to=np.where(pk>.62,1-span*span/(pk-.62+span),pk);y=x*(to/np.maximum(pk,1e-4));k=np.clip((pk-1.4)/5.6,0,1);k=k*k*(3-2*k)*.55;y=np.clip(y*(1-k)+to*k,0,1)
    return (np.where(y<.0031308,12.92*y,1.055*np.power(np.maximum(y,1e-6),1/2.4)-.055)*255+.5).astype(np.uint8)
if __name__=='__main__':
    im=cv2.imread(sys.argv[1],cv2.IMREAD_UNCHANGED)[:,:,:3].astype(np.float32);cv2.imwrite(sys.argv[2],show(im,float(sys.argv[3]) if len(sys.argv)>3 else 1.12),[1,92])
