import numpy as np,cv2,math,json,sys
from PIL import Image
from grade import load,tone,plate
D='/home/claude/assembl_lab/agency-home/showcase/cove/';import os;os.makedirs(D,exist_ok=True)
what=sys.argv[1].split(',');W=sys.argv[2] if len(sys.argv)>2 else '5600'
def save(rgb,name,q=82,a=None,w=None):
    x=(np.clip(rgb,0,1)*255+.5).astype(np.uint8)
    if a is not None: x=np.dstack([x,(np.clip(a,0,1)*255+.5).astype(np.uint8)])
    im=Image.fromarray(x)
    if w: im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    im.save(D+name,quality=q,method=6,alpha_quality=88) ;print(name,im.size,os.path.getsize(D+name)//1024,'KB')
if 'sky' in what:
    s=cv2.imread('sky/k48.jpg')[...,::-1].astype(np.float32)/255;H,Wk=s.shape[:2]
    lon=np.linspace(-100,100,4096);lat=np.linspace(70,-2,1475)
    m1,m2=np.meshgrid((((lon+90)/360*Wk)%Wk).astype(np.float32),((90-lat)/180*H).astype(np.float32));o=cv2.remap(s,m1,m2,cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)
    o=np.clip(o,0,1);L=o.mean(-1,keepdims=True);blue=np.clip((o[...,2:3]-o[...,0:1])*2.2,0,1)
    o=o**.78;o=o*(1-blue)+blue*(o*np.array([.86,1.09,1.12]));o=np.clip(o*1.03,0,1)
    save(o,'sky.webp',80);save(o,'sky-m.webp',78,w=2048)
if 'bed' in what:
    src=open('cove.py').read();exec(src[src.index('# ---------- noise'):src.index('X=np.linspace(-330')])
    x,z=np.meshgrid(np.linspace(-340,340,512),np.linspace(60,-480,408));h,d,b=height(x,z)
    dep=np.maximum(-h,0);dep=np.where(d<0,np.maximum(dep*(.55+.45*b),0),0)
    open_=3.2+5.2*sm(0,-60,z)+9*sm(-20,-130,x)*sm(-60,-160,z)+3*(fbm(x*.02,z*.02,4,9)-.45)
    # soft minimum of the slope off the land and the open floor of the bay; clear shallows under the branches
    k=1.2;dep=-np.log(np.exp(-dep/k)+np.exp(-np.maximum(open_,.4)/k))*k+k*np.log(1+0*x)+0
    dep=np.clip(dep,0,26);front=sm(-26,26,z);dep=dep*(1-front)+front*np.minimum(dep,1.5+.5*fbm(x*.09,z*.09,3,4))
    im=Image.fromarray((np.sqrt(dep/26)*255).astype(np.uint8));im.save(D+'bed.webp',lossless=True);print('bed',dep.min(),dep.max(),os.path.getsize(D+'bed.webp')//1024)
if 'sand' in what:
    import glob
    s=Image.open([p for p in glob.glob('as/coast_sand_05/**/*',recursive=True) if 'diff' in p][0]).convert('RGB').resize((1024,1024),Image.LANCZOS);a=np.asarray(s).astype(np.float32)/255;a=(a-a.mean((0,1)))*1.6+.55;save(a,'sand.webp',78)
if 'near' in what:
    n,a,z=plate(f'out/near_{W}.exr',.0004,.22);H,Wd=a.shape[:2];ppd=Wd/148
    LAT=(-6,21);y0,y1=int((23-LAT[1])*ppd),int((23-LAT[0])*ppd);n,a,z=n[y0:y1],a[y0:y1],z[y0:y1];LAT=(23-y1/ppd,23-y0/ppd)
    al=a[...,0];C,R=260,60
    zz=np.where(al>.5,z,np.nan);bh,bw=zz.shape[0]/(R-1),zz.shape[1]/(C-1);g=np.full((R,C),np.nan)
    import warnings;warnings.simplefilter('ignore')
    for j in range(R):
        for i in range(C):
            b=zz[max(0,int((j-.6)*bh)):int((j+.6)*bh)+1,max(0,int((i-.6)*bw)):int((i+.6)*bw)+1];g[j,i]=np.nanmedian(b) if b.size and np.isfinite(b).any() else np.nan
    bad=~np.isfinite(g)
    for _ in range(400):
        p=np.pad(g,1,mode='edge');s=np.nanmean(np.stack([p[:-2,1:-1],p[2:,1:-1],p[1:-1,:-2],p[1:-1,2:]]),0);upd=~np.isfinite(g)&np.isfinite(s);g[upd]=s[upd]
        if not upd.any(): break
    g=cv2.GaussianBlur(g.astype(np.float32),(0,0),.7);(np.clip(g*20,0,65535)).astype(np.uint16).tofile(D+'near.bin');print('depth',g.min(),g.max())
    n=n*(a>0);k=np.ones((5,5),np.uint8);fill=cv2.dilate(n,k);n=np.where(a>.02,n,fill)
    save(n,'near.webp',80,al,w=min(Wd,5600));save(n,'near-m.webp',78,al,w=2800);info={'near':{'cols':C,'rows':R,'lon':[-74,74],'lat':list(LAT)}}
    json.dump(info,open('web/near.json','w'))
if 'far' in what:
    f,a,z=plate(f'out/far_{W}.exr',.0004,.22);al=a[...,0];H,Wd=al.shape;k=np.ones((5,5),np.uint8);f=np.where(a>.02,f,cv2.dilate(f*(a>0),k));save(f,'far.webp',78,al,w=min(Wd,4096));save(f,'far-m.webp',76,al,w=2048)
    ppd=Wd/148;json.dump({'far':{'cols':80,'rows':3,'lon':[-74,74],'lat':[10-H/ppd,10],'far':1000}},open('web/far.json','w'))
for s in ('left','right'):
    if s in what:
        w=sys.argv[3] if len(sys.argv)>3 else '2816';c,z=load(f'out/{s}_{w}.exr');a=c[...,3:4];n=tone(c[...,:3]/np.maximum(a,1e-3),.25,1.12);n=np.where(a>.02,n,cv2.dilate(n*(a>0),np.ones((5,5),np.uint8)));save(n,s+'.webp',80,a[...,0]);save(n,s+'-m.webp',78,a[...,0],w=1500)
if os.path.exists('web/near.json') and os.path.exists('web/far.json'): json.dump({**json.load(open('web/near.json')),**json.load(open('web/far.json'))},open(D+'plates.json','w'))
