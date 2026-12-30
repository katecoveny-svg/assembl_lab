"""The page's own evening as light for Blender: the same two pictures moonrise/dusk.js is drawn from, laid out all the way round, and turned the way the boat lies.
   around(heading) gives a float picture (height 1024, width 2048, 3) for a World environment texture. Boat measure in Blender: x forward, y to port, z up."""
import numpy as np,cv2,math,os
HERE=os.path.dirname(os.path.abspath(__file__));SKY=os.path.join(HERE,'../../showcase/moonrise/sky/')
HOME,LAB=.42,2.566
def bearing():
    c,s=math.cos(.375),math.sin(.375);local=lambda x,z:(x*c+z*s,-38-x*s+z*c);a,b=local(-13.4,31),local(-2.2,2.2);return math.atan2(b[0]-a[0],-(b[1]-a[1]))
def seen(X,Y,Z,lod=0):
    """the colour of the sky in a world direction (x right, y up, z towards you), as dusk.js works it out"""
    pic=cv2.imread(SKY+'dusk.webp')[:,:,::-1].astype(np.float32)/255;lum=(np.fromfile(SKY+'dusk.bin',np.uint16).reshape(64,256,3)/65535.)**2*32;land=np.fromfile(SKY+'land.bin',np.uint16).reshape(-1,4)/65535*8-1
    if lod:pic=cv2.GaussianBlur(pic,(0,0),lod,borderType=cv2.BORDER_WRAP if False else cv2.BORDER_REFLECT)
    K=2;SK=math.sinh(K);phi=(np.arctan2(X,-Z)-bearing()+np.pi*3)%(2*np.pi)-np.pi;el=np.degrees(np.arcsin(np.clip(Y,-1,1)));e=np.maximum(np.abs(el),.12)
    s=np.arcsinh(phi*SK/np.pi)/K;t=np.where(e<45,e/45*.8,.8+(e-45)/45*.2);u=s*.5+.5;v=1-t
    def tap(im,u,v):
        h,w=im.shape[:2];return cv2.remap(np.pad(im,((0,0),(2,2),(0,0)),mode='wrap').astype(np.float32),(u*w-.5+2).astype(np.float32),np.clip(v*h-.5,0,h-1).astype(np.float32),cv2.INTER_LINEAR)
    c=tap(lum.astype(np.float32),u,v)*2**((tap(pic,u,v)-.5)*4*1.0)
    n=len(land);p=((phi/(2*np.pi)+.5)*n).astype(int)%n
    for k,tone in((2,(.128,.120,.160)),(1,(.060,.064,.092)),(0,(.036,.042,.056))):
        a=np.clip((land[p,k]-el)/.10+.5,0,1)[...,None]*(el>=0)[...,None];c=c*(1-a)+(np.array(tone)*.7+c*.12)*a
    return c
def around(heading,h=1024,sea=True):
    w=2*h;u=(np.arange(w)+.5)/w;v=1-(np.arange(h)+.5)/h
    a=(.5-u)*2*np.pi;b=(v-.5)*np.pi;ca=np.cos(b)[:,None];x=np.cos(a)[None]*ca;y=np.sin(a)[None]*ca;z=np.repeat(np.sin(b)[:,None],w,1)
    # boat (x forward, y port, z up) to the scene's world: S(x,y,z)=[x c + z s, y, -x s + z c] with z to starboard
    c,s=math.cos(heading),math.sin(heading);st=-y;X=x*c+st*s;Z=-x*s+st*c;return seen(X,z,Z).astype(np.float32)
if __name__=='__main__':
    im=around(HOME,512);print(im.shape,np.percentile(im,[5,50,95,99.9]));cv2.imwrite('/tmp/around.jpg',np.clip((im[:,:,::-1]*1.1)**(1/2.2)*255,0,255).astype(np.uint8))
