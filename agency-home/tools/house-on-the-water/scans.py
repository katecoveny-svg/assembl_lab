# Real surfaces for the rooms, from Poly Haven (CC0): oak, looped wool, curled bouclé, linen, leather and concrete cast against boards. Each is evened out, so that no part of it
# stands out where it repeats, and kept as how much lighter or darker it is than its own average. The colour of a thing stays its own.
#   python3 scans.py [folder with the downloads] [moonrise folder]      writes house/oak, oak-s, pile, curl, linen, hide, cast .webp, and their averages into weave.js
import cv2,numpy as np,os,re,sys
S=sys.argv[1] if len(sys.argv)>1 else '/home/claude/ph/tex';D=sys.argv[2] if len(sys.argv)>2 else os.path.join(os.path.dirname(__file__),'../../showcase/moonrise')
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4);srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055)
def read(n,gray=False):
    a=cv2.imread(f'{S}/{n}.jpg').astype(np.float32)[...,::-1]/255;return a@np.float32([.2126,.7152,.0722]) if gray else a
def soft(a,k):      # an average over the neighbourhood that knows the picture carries on past its edges
    h,w=a.shape[:2];q=max(1,int(k*w/6));s=cv2.resize(a,(w//q,h//q),interpolation=cv2.INTER_AREA);m,n=s.shape[:2];p=min(m,n)//2
    s=cv2.GaussianBlur(cv2.copyMakeBorder(s,p,p,p,p,cv2.BORDER_WRAP),(0,0),k*n);return cv2.resize(s,(w+2*p*q,h+2*p*q),interpolation=cv2.INTER_LINEAR)[p*q:p*q+h,p*q:p*q+w]
def even(a,k,much):return a/(soft(a,k)/a.mean((0,1)))**much
def put(name,a,size,q):
    a=cv2.resize(a.astype(np.float32),(size,size),interpolation=cv2.INTER_AREA);b=np.clip(srgb(a)*255+.5,0,255).astype(np.uint8)
    f=f'{D}/house/{name}.webp';cv2.imwrite(f,b[...,::-1] if b.ndim==3 else b,[cv2.IMWRITE_WEBP_QUALITY,q]);c=cv2.imread(f).astype(np.float32)[...,::-1]/255
    print(name,size,os.path.getsize(f)//1024,'KB');return [round(float(x),4) for x in lin(c).mean((0,1))]
out={}
# Two oaks in one: the pores and the fine lines of one cut, over the broad figure of another, which is held back so that a floor stays calm.
fine=even(lin(np.rot90(read('red_oak_veneer_Diffuse'))),.06,.9);fine=np.tile(fine/fine.mean((0,1)),(2,2,1));fine=cv2.resize(fine.astype(np.float32),(2048,2048),interpolation=cv2.INTER_AREA)
broad=even(lin(read('oak_veneer_01_Diffuse')),.10,.8);oak=broad.mean((0,1))*(broad/broad.mean((0,1)))**.42*fine**1.5
out['oak']=put('oak',oak,2048,78);put('oak-s',oak,1536,76)
pile=lin(read('dirty_carpet_AO',True));hue=lin(read('dirty_carpet_Diffuse',True));pile=even(even(pile,.05,.9),.012,.55)*even(even(hue,.05,1),.012,.6)**.25;out['pile']=put('pile',pile/pile.mean()*.3,512,70)[:1]
curl=even(lin(read('curly_teddy_natural_Diffuse',True)),.08,.9)*even(lin(read('curly_teddy_natural_AO',True))+.12,.08,.9)**.55;out['curl']=put('curl',curl/curl.mean()*.36,512,72)[:1]
weft=even(lin(read('rough_linen_AO',True))+.05,.08,.9);out['linen']=put('linen',weft/weft.mean()*.34,512,68)[:1]
# Leather, without the seam that runs through the scan, its edges worked into each other so that it repeats.
hide=lin(read('fabric_leather_02_Diffuse',True))*(lin(read('fabric_leather_02_AO',True))+.1)**.8;a=hide[210:804,424:1018];n=80;w=np.linspace(0,1,n)[:,None]
def join(a):b=a[:-n].copy();b[:n]=a[:n]*w+a[-n:]*(1-w);return b
hide=even(join(join(a).T).T,.12,.8);out['hide']=put('hide',hide/hide.mean()*.33,512,76)[:1]
# Concrete cast against sawn boards that lay flat: the stains of one wall, and the print and the air holes of another.
cast=even(lin(read('concrete_layers_02_Diffuse',True)),.14,.75)*even(lin(np.rot90(read('wood_textured_concrete_AO',True)))+.02,.10,.8)**.9;out['cast']=put('cast',cast/cast.mean()*.34,1024,72)[:1]
w=f'{D}/weave.js';js=open(w).read();mean='const MEAN={'+','.join(f"{k}:[{','.join(str(x).lstrip('0') for x in v)}]" for k,v in out.items())+'}'
open(w,'w').write(re.sub(r'const MEAN=\{.*\}',mean,js));print(mean)
