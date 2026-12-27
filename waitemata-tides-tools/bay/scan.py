# close-up sand, from scans (Poly Haven, CC0): red how much lighter or darker, green and blue which way it leans
import cv2,numpy as np,subprocess,os
S='/home/claude/ph/shore/';D='/home/claude/ph/tides/'
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def one(n,out,size,crop=1.,gain=1.,flat=40,q=78):
    f=[x for x in os.listdir(S) if x.lower().startswith(n+'_diffuse')][0];g=[x for x in os.listdir(S) if x.lower().startswith(n+'_nor_gl')][0]
    a=lin(cv2.imread(S+f)[...,::-1].astype(np.float32)/255);b=cv2.imread(S+g)[...,::-1].astype(np.float32)/127.5-1;l=a@np.array([.3,.55,.15],np.float32)
    big=cv2.GaussianBlur(cv2.copyMakeBorder(l,400,400,400,400,cv2.BORDER_WRAP),(0,0),flat)[400:-400,400:-400];r=np.log2(np.maximum(l,1e-3)/np.maximum(big,1e-3))
    r=cv2.resize(r,(size,size),interpolation=cv2.INTER_AREA);nn=cv2.resize(b[...,:2],(size,size),interpolation=cv2.INTER_AREA);nn-=nn.mean((0,1))
    o=np.dstack([np.clip(.5+r*gain/2.4,0,1),np.clip(nn[...,0]*.5*1.4+.5,0,1),np.clip(nn[...,1]*.5*1.4+.5,0,1)]);o=(o*255).round().astype(np.uint8);cv2.imwrite('/tmp/s.png',o[...,::-1])
    subprocess.run(['node','-e',"require('/opt/npm-tools/node_modules/sharp')('/tmp/s.png').webp({quality:%d,effort:6,smartSubsample:true}).toFile('%s')"%(q,D+out)],check=True);print(out,os.path.getsize(D+out)//1024,'KB','spread',float(r.std()),float(nn.std()));return o
A=[one('damp_beach_sand_02','wet.webp',512),one('sand_03','dry.webp',512),one('aerial_beach_01','rippled.webp',512,flat=60),one('shell_floor_01','shell.webp',512)]
cv2.imwrite('/tmp/z.jpg',np.hstack(A)[...,::-1],[1,92])
