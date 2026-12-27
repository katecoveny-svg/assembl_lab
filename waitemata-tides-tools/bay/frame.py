# the beach in the page's own frame: x to the right along the beach, f straight out towards Rangitoto (bearing 50), metres
import numpy as np,cv2
N=1400;X0,Y0=np.floor(1761383.291-700),np.floor(5923290.352+700);PX,PY=620,710;E0,N0=X0+PX,Y0-PY;B=np.radians(50)
def EN(x,f):return E0+x*np.cos(B)+f*np.sin(B),N0-x*np.sin(B)+f*np.cos(B)
def height(tag,x,f,d=None):
    if d is None:d=np.fromfile(f'/tmp/bay/chelt_{tag}.f32',np.float32).reshape(N,N)+2.096
    e,n=EN(x,f);return cv2.remap(d,(e-X0-.5).astype(np.float32),(Y0-n-.5).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
def photo(im,half,cen,x,f): # im: square north-up picture, half its half width in metres, cen its centre (e,n)
    s=im.shape[0]/(2*half);e,n=EN(x,f);return cv2.remap(im,((e-cen[0]+half)*s-.5).astype(np.float32),((cen[1]+half-n)*s-.5).astype(np.float32),cv2.INTER_AREA if False else cv2.INTER_CUBIC)
CEN=(1761383.291,5923290.352)
