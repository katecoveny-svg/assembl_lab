# Two photographed skies (Poly Haven, CC0) laid out the way the page reads them: all the way round, finest near the horizon. The light is kept
# as a small 16-bit picture and the clouds as how much brighter or darker than it they are, so neither bands nor blocks.
# python3 sky.py FOLDER_WITH_HDRS
import cv2,numpy as np,os,subprocess,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent;OUT=HERE.parent.parent/'light';W,H,BW,BH=4096,1024,128,32;SUN=np.degrees(np.arctan2(18,27))
el=lambda h:np.where((v:=1-(np.arange(h)+.5)/h)<.8,v/.8*45,45+(v-.8)/.2*45)
def turn(a,yaw):
    phi=(np.arange(W)+.5)/W*2*np.pi-np.pi;e=np.radians(el(H*2));h,w=a.shape[:2];u=(((phi+np.radians(yaw))/(2*np.pi)+.5)%1)*w-.5;v=(.5-e/np.pi)*h-.5;b=cv2.copyMakeBorder(a,0,0,4,4,cv2.BORDER_WRAP)
    q=cv2.remap(b,np.repeat(u[None].astype(np.float32)+4,H*2,0),np.repeat(v[:,None].astype(np.float32),W,1),cv2.INTER_LINEAR);return q.reshape(H,2,W,3).mean(1)
def blur(a,sx,sy):p=cv2.copyMakeBorder(a,0,0,400,400,cv2.BORDER_WRAP);return cv2.GaussianBlur(p,(0,0),sigmaX=sx,sigmaY=sy,borderType=cv2.BORDER_REPLICATE)[:,400:-400]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def day(b,e,phi):
    # the haze low down: pale towards the sun, a clearer blue on the far side of the sky
    w=ss(13,1.5,e)[...,None];away=(.5-.5*np.cos(np.radians(phi-SUN)))[...,None].astype(np.float32);t=np.array([.62,.74,.86],np.float32)*(1-ss(0,8,e))[...,None]+np.array([.40,.57,.82],np.float32)*ss(0,8,e)[...,None]
    t=t*(1-away)+away*(np.array([.60,.80,1.02],np.float32)*(1-ss(0,9,e))[...,None]+np.array([.34,.60,1.0],np.float32)*ss(0,9,e)[...,None]);return b*(1-w*.78)+t*.62*w*.78
def dusk(b,e,phi):
    near=np.exp(-((phi+SUN+180)%360-180)**2/(2*46**2))[...,None];w=ss(8,.6,e)[...,None];t=np.array([.60,.335,.185],np.float32)*near+np.array([.245,.215,.235],np.float32)*(1-near);return b*(1-w*.6)+t*.62*w*.6
def go(name,src,mean,mood,tint=(1,1,1),lid=9.,vivid=1.):
    a=cv2.imread(src,-1)[...,::-1].astype(np.float32);h,w=a.shape[:2];Y=a@np.array([.2126,.7152,.0722],np.float32);q=np.unravel_index(cv2.GaussianBlur(Y,(0,0),3).argmax(),Y.shape);az=(q[1]+.5)/w*360-180
    c=np.minimum(turn(a,az+SUN),lid*np.median(Y[h//5:h//2]));e=el(H);g=c@np.array([.2126,.7152,.0722],np.float32);c=np.maximum(0,g[...,None]+(c-g[...,None])*vivid);k=np.sin(np.radians(e))*np.cos(np.radians(e));k/=k.sum();lum=(c@np.array([.2126,.7152,.0722],np.float32)).mean(1);c*=mean/(lum*k).sum();c*=np.array(tint,np.float32);print(name,'sun in the photo at',round(90-q[0]/h*180,1),'degrees; sky',np.round((c.mean(1)*k[:,None]).sum(0),3),'brightest',c.max((0,1)).round(2))
    phi=((np.arange(W)+.5)/W*360-180)[None];E=np.repeat(e[:,None],W,1).astype(np.float32);c=mood(c,E,np.repeat(phi,H,0));b=blur(c,40,16);r=np.log2(np.maximum(c,1e-4)/np.maximum(b,1e-4))
    small=cv2.resize(b.astype(np.float32),(BW,BH),interpolation=cv2.INTER_AREA);q=np.clip(np.sqrt(small/8)*65535,0,65535).round().astype(np.uint16);q.tofile(OUT/f'sky-{name}.bin')
    k=(q.astype(np.float32)/65535)**2*8;u=((np.arange(W)+.5)/W*BW-.5).astype(np.float32)+2;v=np.clip((np.arange(H)+.5)/H*BH-.5,0,BH-1).astype(np.float32);up=cv2.remap(cv2.copyMakeBorder(k,0,0,2,2,cv2.BORDER_WRAP),np.repeat(u[None],H,0),np.repeat(v[:,None],W,1),cv2.INTER_LINEAR)
    r=np.log2(np.maximum(c,1e-5)/np.maximum(up,1e-5));rng=np.random.default_rng(1);p=np.clip((.5+r/5)*255+rng.uniform(-.5,.5,r.shape[:2]+(1,)),0,255).round().astype(np.uint8);cv2.imwrite('/tmp/ratio.png',p[:,:,::-1],[cv2.IMWRITE_PNG_COMPRESSION,1])
    subprocess.run(['node','-e',f"require('/opt/npm-tools/node_modules/sharp')('/tmp/ratio.png').webp({{quality:80,effort:6,smartSubsample:true}}).toFile('{OUT}/sky-{name}.webp')"],check=True);print(' ',os.path.getsize(OUT/f'sky-{name}.webp')//1024,'KB; beyond its range',round(float((np.abs(r)>2.45).mean()),5));return c
def show(c,ex,phi0,fov=75,w=1300,h=640):
    f=w/2/np.tan(np.radians(fov/2));X,Y=np.meshgrid(np.arange(w)+.5-w/2,h*.93-(np.arange(h)+.5));phi=phi0+np.arctan2(X,f);E=np.degrees(np.arctan2(Y,np.hypot(X,f)));u=(phi/(2*np.pi)+.5)%1*W-.5;t=np.where(E<45,E/45*.8,.8+(E-45)/45*.2);p=cv2.remap(cv2.copyMakeBorder(c.astype(np.float32),0,0,4,4,cv2.BORDER_WRAP),(u+4).astype(np.float32),((1-t)*H-.5).clip(0,H-1).astype(np.float32),cv2.INTER_LINEAR);p[E<0]=0
    M=np.array([[.856627153315983,.0951212405381588,.0482516061458583],[.137318972929847,.761241990602591,.101439036467562],[.11189821299995,.0767994186031903,.811302368396859]],np.float32);l=np.clip((np.log2(np.maximum(p*ex@M.T,1e-10))+12.47393)/16.5,0,1);l2=l*l;l4=l2*l2;y=15.5*l4*l2-40.14*l4*l+31.96*l4-6.868*l2*l+.4298*l2+.1191*l-.00232;y=np.maximum(y,0)**1.3;g=y@np.array([.2126,.7152,.0722]);y=g[...,None]+(y-g[...,None])*1.12
    O=np.array([[1.1271005818144368,-.11060664309660323,-.016493938717834573],[-.1413297634984383,1.157823702216272,-.016493938717834257],[-.14132976349843826,-.11060664309660294,1.2519364065950405]],np.float32);return (np.clip(y@O.T,0,1)*255).astype(np.uint8)[...,::-1]
if __name__=='__main__':
    d=sys.argv[1];a=go('day',d+'/kloofendal_48d_partly_cloudy_puresky.hdr',.41,day,(.95,1.,1.03),9.,1.12);b=go('dusk',d+'/industrial_sunset_02_puresky.hdr',.165,dusk,(1.05,.985,.99),14.,1.18)
    cv2.imwrite('/tmp/skies.jpg',np.vstack([np.hstack([show(a,1.85,0),show(a,1.85,np.pi)]),np.hstack([show(b,2.15,0),show(b,2.15,np.pi)])]),[1,92])
    from PIL import Image
    for n in('day','dusk'):Image.open(OUT/f'sky-{n}.webp').convert('RGB').save(OUT/f'sky-{n}.avif','AVIF',quality=66,subsampling='4:4:4',speed=4)   # what most browsers load
