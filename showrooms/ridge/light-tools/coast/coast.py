# The land across the water: python3 coast.py [look]. Two halves, the bay the house looks over and the channel behind it, seen from two places a
# few hundred metres apart on the same ridge. Needs heights (wide.mjs from waitemata-tides-tools) and photos (photo.mjs) in WORK.
import numpy as np,cv2,os,subprocess,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent;WORK=Path(os.environ.get('WORK','/tmp/coast'));os.chdir(WORK);f32=np.float32
FRONT=(1790500,5920760,274.);BACK=(1792420,5921050,94.);EYE=19.5;W,H=4096,384;TOP,TALL=7.6,16.4
def grid(n,size):
    a=np.fromfile(n+'.f32',f32).reshape(size,size);q=np.nan_to_num(a,nan=-1.);k=max(3,int(round({'w1':9,'e1':9,'w4':3,'e4':3}.get(n,3)))|1);cv2.GaussianBlur(q,(0,0),k).astype(f32).tofile(n+'b.f32')
def colour(n,w,h,cell):
    # the photo's own sun and shade are taken half out, so the page's sun can put its own in
    p=np.fromfile(n+'.rgb',np.uint8).reshape(h,w,3).astype(f32)/255;l=np.where(p<=.04045,p/12.92,((p+.055)/1.055)**2.4).astype(f32);Y=l@np.array([.25,.65,.10],f32)+.002;s=5./cell;B=cv2.GaussianBlur(Y,(0,0),max(.8,s));l*=((B/Y)**.62)[...,None]*1.55
    sr=np.where(l<=.0031308,l*12.92,1.055*np.maximum(l,1e-6)**(1/2.4)-.055);np.clip(sr*255+.5,0,255).astype(np.uint8).tofile(n+'a.rgb')
def prepare():
    for n,s in(('w1',4800),('e1',5200),('w4',3300),('e4',3300)):grid(n,s)
    far=np.fromfile('/tmp/bay/far16.f32',f32).reshape(5250,5250);far.tofile('far.f32');cv2.GaussianBlur(np.nan_to_num(far,nan=-1.),(0,0),2).astype(f32).tofile('farb.f32')
    colour('w1',6800,6800,.5);colour('e1',6000,6800,.5);colour('w4',3300,3300,4);colour('e4',3300,3300,4)
def half(side,out,w=W,h=H):
    e,n,b=FRONT if side=='w' else BACK
    near={'w':['w1.f32','w1b.f32',4800,1788700-2400,5920900+2400,1,'w1a.rgb',6800,6800,1787300,5922700,.5],'e':['e1.f32','e1b.f32',5200,1793300-2600,5920900+2600,1,'e1a.rgb',6000,6800,1790900,5922900,.5]}[side]
    mid={'w':['w4.f32','w4b.f32',3300,1784500-6600,5920500+6600,4,'w4a.rgb',3300,3300,1777900,5927100,4],'e':['e4.f32','e4b.f32',3300,1797000-6600,5921000+6600,4,'e4a.rgb',3300,3300,1790400,5927600,4]}[side]
    far=['far.f32','farb.f32',5250,1783000-42000,5937000+42000,16,'-',0,0,0,0,1]
    subprocess.run(['./coast',str(w),str(h),str(b),'180',str(TOP),str(TALL),str(e),str(n),str(EYE),str(FRONT[2]-33.7),'32.9','3.5',out]+[str(x) for x in near+mid+far],check=True,env={**os.environ,'FROM':'110' if side=='w' else '950'});return np.fromfile(out,f32).reshape(h,w,8)
def fill(a,ok):
    # every pixel with no land in it takes the colour of the nearest that has, so the edges of the hills never pick up a halo
    _,lab=cv2.distanceTransformWithLabels((~ok).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);idx=np.zeros(lab.max()+1,np.int64);y,x=np.where(ok);idx[lab[y,x]]=y*a.shape[1]+x;return a.reshape(-1,a.shape[-1])[idx[lab]].reshape(a.shape)
def pack():
    import json
    from PIL import Image
    OUT=HERE.parent.parent/'light';A=[];most=[]
    for s in 'we':
        a=np.fromfile(s+'.strip',f32).reshape(H,W,8);al=a[...,6];w=np.maximum(al,1e-4)[...,None];ok=al>.35;day,dusk,far=(fill(q,ok) for q in(a[...,:3]/w,a[...,3:6]/w,a[...,7:]/w));A.append((day,dusk,al,far[...,0]))
    for k,n in((0,'day'),(1,'dusk')):
        c=np.vstack([q[k] for q in A]);m=float(np.percentile(c.max(-1),99.9));most.append(round(m,4));im=Image.fromarray(np.clip((np.clip(c/m,0,1)**(1/2.2))*255+.5,0,255).astype(np.uint8));im.save(OUT/f'coast-{n}.avif','AVIF',quality=62,subsampling='4:2:0',speed=4);im.save(OUT/f'coast-{n}.webp','WEBP',quality=80,method=6);print(n,'most',m,[os.path.getsize(OUT/f'coast-{n}.{e}')//1024 for e in('avif','webp')],'KB')
    al=np.vstack([q[2] for q in A]);far=(np.vstack([q[3] for q in A])-np.log(110))/(np.log(48000)-np.log(110));o=np.dstack([al,far,np.zeros_like(al)]);im=Image.fromarray(np.clip(o*255+.5,0,255).astype(np.uint8));im.save(OUT/'coast-shape.avif','AVIF',quality=84,subsampling='4:4:4',speed=4);im.save(OUT/'coast-shape.webp','WEBP',quality=92,method=6);print('shape',[os.path.getsize(OUT/f'coast-shape.{e}')//1024 for e in('avif','webp')],'KB');json.dump({'most':most},open(OUT/'coast.json','w'))
if __name__=='__main__':
    if 'ready' not in sys.argv and 'pack' not in sys.argv:prepare()
    if 'pack' not in sys.argv:
        for s in 'we':half(s,s+'.strip')
    pack()
