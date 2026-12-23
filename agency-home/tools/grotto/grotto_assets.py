import numpy as np,cv2,math,json,sys,os
from PIL import Image
sys.argv=['x']+sys.argv[1:]
what=(sys.argv[1] if len(sys.argv)>1 else 'all').split(',')
D='/home/claude/assembl_lab/agency-home/showcase/grotto/';os.makedirs(D,exist_ok=True)
src=open('cave.py').read();pre=src[src.index('import glob'):src.index('def mesh(')];pre='\n'.join(l for l in pre.split('\n'));exec('import math\n'+pre)
from grade import tone
def save(rgb,name,q=82,a=None,w=None):
    x=(np.clip(rgb,0,1)*255+.5).astype(np.uint8)
    if a is not None: x=np.dstack([x,(np.clip(a,0,1)*255+.5).astype(np.uint8)])
    im=Image.fromarray(x)
    if w: im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    im.save(D+name,quality=q,method=6);print(name,im.size,os.path.getsize(D+name)//1024,'KB')
do=lambda k:'all' in what or k in what
if do('sky'):
    s=cv2.imread('sky/lr.jpg')[...,::-1].astype(np.float32)/255;H,Wk=s.shape[:2];g=cv2.GaussianBlur(s.sum(-1),(0,0),9);y,x=np.unravel_index(g.argmax(),g.shape);ro=x/Wk*360-90-SUNLON
    lon=np.linspace(-100,100,2048);lat=np.linspace(70,-2,738);m1,m2=np.meshgrid((((lon+90+ro)/360*Wk)%Wk).astype(np.float32),((90-np.maximum(lat,.2)[:])/180*H).astype(np.float32));o=cv2.remap(s,m1,m2,cv2.INTER_AREA,borderMode=cv2.BORDER_WRAP)
    o=np.clip(o,0,1)**.62;L=o.mean(-1,keepdims=True);LO,LA=np.meshgrid(lon,lat);d=np.hypot(LO-SUNLON,(LA-9)*1.15)[...,None]
    top=np.array([.22,.66,.86]);low=np.array([.84,.95,.98]);k=np.clip(LA/58,0,1)[...,None]**.62;grad=low*(1-k)+top*k
    o=o*.12+grad*.88;gold=np.array([1.,.90,.77]);o=o+(gold-o)*np.clip(.90*np.exp(-d/8.5)+.24*np.exp(-d/34),0,1);o=o+(1-o)*np.exp(-(d/3.1)**2)
    o+=np.random.default_rng(1).normal(0,.0035,o.shape);save(o,'sky.webp',90)
if do('isles'):
    im=Image.open('/home/claude/assembl_lab/agency-home/showcase/cove/far.webp');im=im.resize((2048,155),Image.LANCZOS);im.save(D+'isles.webp',quality=80,method=6);print('isles',os.path.getsize(D+'isles.webp')//1024)
    import shutil;shutil.copy('/home/claude/assembl_lab/agency-home/showcase/cove/sand.webp',D+'sand.webp')
if do('mesh'):
    r=np.random.default_rng(3);W_=[]
    while len(W_)<4400:
        s=r.random((40,100));t=r.random((40,100));x,y,z=[q.ravel() for q in shape(s,t,True)];s=s.ravel();t=t.ravel();cl=fbm(s*13,t*9,3,77)*.7+fbm(s*37,t*21,2,78)*.3
        ok=(y>2.4)&(z<20.5)&(z>-3.2)&(r.random(4000)<np.clip((cl-.44)*6.5,0,1))
        for i in np.where(ok)[0]: W_.append((x[i]*.995,y[i]-r.random()**3*.16,z[i]))
    P=np.array(W_[:4400]);r.shuffle(P);(P*800).astype(np.int16).tofile(D+'worms.bin')
    info={}
    for key,nx,nz in (('desk',360,220),('phone',220,130)):
        s,t=np.meshgrid(np.linspace(0,1,nx),np.linspace(0,1,nz));x,y,z=shape(s,t,True);V=np.stack([x,y,z],-1).reshape(-1,3);g=np.zeros(len(V))
        for c in range(0,len(P),400):
            d2=((V[:,None]-P[None,c:c+400])**2).sum(-1);g+=np.exp(-d2/(2*.55**2)).sum(1)+.25*np.exp(-d2/(2*1.5**2)).sum(1)
        g=np.clip(g/9,0,1)**.8;name='cave'+('' if key=='desk' else '-m')+'.bin';open(D+name,'wb').write((V*800).clip(-32000,32000).astype(np.int16).tobytes()+(g*255).astype(np.uint8).tobytes());info[key]={'cols':nx,'rows':nz};print(name,os.path.getsize(D+name)//1024,'KB glow',g.mean())
    json.dump(info,open(D+'cave.json','w'))
if do('tex'):
    col=np.load('out/bake_col.npy').astype(np.float32);irr=np.load('out/bake_irr.npy').astype(np.float32);print('irr',irr.mean((0,1)),np.percentile(irr,[1,50,99]))
    try:
        import oidn
        out=np.zeros_like(irr);sc=np.maximum(np.percentile(irr,99.7),1);a=np.ascontiguousarray(np.clip(irr/sc,0,1)**.5);dev=oidn.NewDevice();oidn.CommitDevice(dev);f=oidn.NewFilter(dev,'RT');oidn.SetSharedFilterImage(f,'color',a,oidn.FORMAT_FLOAT3,a.shape[1],a.shape[0]);oidn.SetSharedFilterImage(f,'output',out,oidn.FORMAT_FLOAT3,a.shape[1],a.shape[0]);oidn.SetFilter1b(f,'hdr',True) if hasattr(oidn,'SetFilter1b') else None;oidn.CommitFilter(f);oidn.ExecuteFilter(f);print('oidn',out.mean((0,1)));irr2=np.maximum(out,0)**2*sc if out.mean()>0 else irr
    except Exception as e: print('no oidn',e);irr2=cv2.bilateralFilter(np.log1p(irr*4),9,.25,5);irr2=np.expm1(irr2)/4
    irr2=cv2.resize(irr2,(4096,2048),interpolation=cv2.INTER_CUBIC);np.save('out/irr_dn.npy',irr2.astype(np.float16))
if do('tex') or do('grade'):
    col=np.load('out/bake_col.npy').astype(np.float32);irr=np.load('out/irr_dn.npy').astype(np.float32)
    s,t=np.meshgrid(np.linspace(0,1,4096),np.linspace(0,1,2048));z0=34*t**1.35;dim=1-.62*np.clip((z0-3)/17,0,1)**.8
    L=irr.mean(-1,keepdims=True);c=col*np.maximum(irr,0)*dim[...,None];np_=tone(c,float(os.environ.get('EV','.2')),1.12)
    save(np_,'cave.webp',80);save(np_,'cave-m.webp',78,w=2048)
    cv2.imwrite('out/tex.jpg',cv2.resize((np_[...,::-1]*255).astype(np.uint8),(1600,800)))
