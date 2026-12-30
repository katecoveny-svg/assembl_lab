"""Bark for the trunks, from CC0 scans (ambientCG, Poly Haven). Two small pictures each: its colour, and its relief (which way it leans, and how high)."""
import cv2,numpy as np,os,sys
D='/home/claude/gdn/dl/bark/';OUT=os.environ.get('OUT','/home/claude/wt/scene-garden/agency-home/showcase/moonrise/garden/')
lin=lambda x:np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
srgb=lambda x:np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,1e-6)**(1/2.4)-.055)
rd=lambda f:cv2.imread(f).astype(np.float32)/255
def blur(a,s):
    h=a.shape[0];p=int(s*3);b=cv2.copyMakeBorder(a,p,p,p,p,cv2.BORDER_WRAP);return cv2.GaussianBlur(b,(0,0),s)[p:p+h,p:p+a.shape[1]].reshape(a.shape)
def make(name,colour,height,mean,size=512,sat=.45,even=.8,relief=1.,cavity=.9,tint=(1,1,1),grey=.0,q=(74,80)):
    c=lin(rd(colour));h=rd(height)[:,:,:1];n=c.shape[0]
    # evened out, so no part of it stands out where it repeats, then pulled towards the colour this bark has here
    low=blur(c,n/9);c=c*(low.mean((0,1))/np.maximum(low,1e-3))**even;g=c.mean(2,keepdims=True);c=g+(c-g)*sat;hl=h-blur(h,n/14);hl=np.clip((hl-np.percentile(hl,2))/(np.percentile(hl,98)-np.percentile(hl,2)),0,1)
    c=c*(1-cavity+cavity*np.clip(hl*1.5+.12,0,1.15));r=np.random.default_rng(3);patch=blur(cv2.resize(r.random((8,8,1)).astype(np.float32),(n,n),interpolation=cv2.INTER_CUBIC).reshape(n,n,1),n/30);patch=(patch-patch.mean())/patch.std();c=c*(1+.10*patch);c=c*(1-grey)+c.mean(2,keepdims=True)*grey;c=c*np.array(mean[::-1],np.float32)/c.mean((0,1));c=cv2.resize(c,(size,size),interpolation=cv2.INTER_AREA)
    H=cv2.resize(hl,(size,size),interpolation=cv2.INTER_AREA);H=blur(H.reshape(size,size,1),.6)[:,:,0];gx=(np.roll(H,-1,1)-np.roll(H,1,1))*size/160*relief;gy=(np.roll(H,-1,0)-np.roll(H,1,0))*size/160*relief;N=np.stack([-gx,-gy],-1);N=N/np.sqrt(1+(N**2).sum(-1,keepdims=True))
    cv2.imwrite(OUT+name+'.webp',(np.clip(srgb(c),0,1)*255+.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,q[0]]);cv2.imwrite(OUT+name+'-lie.webp',(np.clip(np.dstack([H,N[...,1]*.5+.5,N[...,0]*.5+.5]),0,1)*255+.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,q[1]]);print(name,[os.path.getsize(OUT+name+x)//1024 for x in('.webp','-lie.webp')],'KB');return c
def fibres(name,mean,size=256):
    """the smooth green shaft of a nīkau: fine lines running up it, a little brown scurf, a paler bloom"""
    r=np.random.default_rng(5);n=size;line=np.zeros((n,n),np.float32)
    for w,a in((n,.5),(n//3,.35),(n//9,.25)):k=cv2.resize(r.random((6,w)).astype(np.float32),(n,n),interpolation=cv2.INTER_CUBIC);line+=a*(k-k.mean())/k.std()
    line=blur(line.reshape(n,n,1),.6)[:,:,0];line=(line-line.min())/np.ptp(line);cloud=blur(r.random((n,n,1)).astype(np.float32),n/14)[:,:,0];cloud=(cloud-cloud.mean())/cloud.std();scurf=np.clip(cloud*.9-.9+line*.5,0,1)[...,None];c=np.array(mean,np.float32)*(.72+.56*line[...,None])*(1+.10*cloud[...,None]);c=c*(1-scurf*.55)+np.array([.16,.125,.075])*scurf*.55
    gx=(np.roll(line,-1,1)-np.roll(line,1,1))*1.6;N=-gx/np.sqrt(1+gx*gx);cv2.imwrite(OUT+name+'.webp',(np.clip(srgb(c[:,:,::-1]),0,1)*255+.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,80]);cv2.imwrite(OUT+name+'-lie.webp',(np.clip(np.dstack([line*.4+.6,np.full_like(N,.5),N*.5+.5]),0,1)*255+.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,80]);print(name,[os.path.getsize(OUT+name+x)//1024 for x in('.webp','-lie.webp')],'KB')
def rings(name,mean,size=512):
    """nīkau trunk, from a CC0 scan of a ringed palm: the clean half of it, joined to itself"""
    R='/home/claude/ph/assets/skin/palm_tree_bark_';c=lin(cv2.resize(rd(R+'Diffuse.jpg'),(1024,1024),interpolation=cv2.INTER_AREA));n=1024;w=488;x0=n-w-4;m=40;cut=c[:,x0-m:x0+w].copy();k=np.linspace(0,1,m)[None,:,None];cut[:,-m:]=cut[:,-m:]*(1-k)+cut[:,:m]*k;c=cut[:,m:];low=blur(c,n/12);c=c*(low.mean((0,1))/np.maximum(low,1e-3))**.55;g=c.mean(2,keepdims=True);c=g+(c-g)*.55;h=blur(g,2.2);h=h/np.maximum(blur(g,40),1e-3);h=np.clip((h-np.percentile(h,2))/(np.percentile(h,98)-np.percentile(h,2)),0,1);c=c*np.array(mean[::-1],np.float32)/c.mean((0,1))
    r=np.random.default_rng(8);moss=blur(cv2.resize(r.random((9,6,1)).astype(np.float32),(c.shape[1],n),interpolation=cv2.INTER_CUBIC).reshape(n,-1,1),18);moss=np.clip((moss-moss.mean())/moss.std()-.35,0,1);c=c*(1-.30*moss)+c.mean(2,keepdims=True)*np.array([.55,1.12,.92])*.30*moss
    c=cv2.resize(c,(size//2,size),interpolation=cv2.INTER_AREA);H=cv2.resize(h,(size//2,size),interpolation=cv2.INTER_AREA);gx=(np.roll(H,-1,1)-np.roll(H,1,1))*1.3;gy=(np.roll(H,-1,0)-np.roll(H,1,0))*2.4;N=np.stack([-gx,-gy],-1);N=N/np.sqrt(1+(N**2).sum(-1,keepdims=True));cv2.imwrite(OUT+name+'.webp',(np.clip(srgb(c),0,1)*255+.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,78]);cv2.imwrite(OUT+name+'-lie.webp',(np.clip(np.dstack([H,N[...,1]*.5+.5,N[...,0]*.5+.5]),0,1)*255+.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,78]);print(name,[os.path.getsize(OUT+name+x)//1024 for x in('.webp','-lie.webp')],'KB')
A=D+'Bark012/Bark012_1K-JPG_'
if __name__=='__main__':
    make('bark-tk',A+'Color.jpg',A+'Displacement.jpg',(.385,.342,.285),512,.42,.9,1.0,.70)
    make('bark-pt',D+'willow02_Diffuse.jpg',D+'willow02_Displacement.jpg',(.285,.245,.205),512,.55,.8,1.1,.75)
    rings('bark-nk',(.300,.295,.235));fibres('bark-ns',(.135,.190,.066))
    # and half as large, for a phone
    for n in('bark-tk','bark-pt','bark-nk','bark-ns'):
        for x in('','-lie'):a=cv2.imread(OUT+n+x+'.webp');cv2.imwrite(OUT+n+'-s'+x+'.webp',cv2.resize(a,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,76])
    print('small ones',sum(os.path.getsize(OUT+n+'-s'+x+'.webp') for n in('bark-tk','bark-pt','bark-nk','bark-ns') for x in('','-lie'))//1024,'KB')
    o=[]
    for n in('bark-tk','bark-pt','bark-nk','bark-ns'):o+= [np.vstack([cv2.resize(cv2.imread(OUT+n+x),(360,360),interpolation=cv2.INTER_AREA) for x in('.webp','-lie.webp')])]
    cv2.imwrite('/home/claude/gdn/look/bk3.jpg',np.hstack(o),[1,90])
