# delight.py  takes a photograph's own shadows out of it, using the laser heights: finds where the sun was, works out what it shaded, lines that up with the
# picture's own edges and lifts it back to daylight; and fills the ground under each tree from the ground beside it
import json,numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter,gaussian_filter,map_coordinates,binary_dilation,zoom
H=json.load(open('/home/claude/wt/thirty/roof-solar/light/home.json'))
def grid(g):
    v=0;o=[]
    for x in g['d']:
        if x is None:o.append(np.nan)
        else:v+=x;o.append(v/100)
    return np.array(o).reshape(g['n'],g['n']),g['originE'],g['originN']
S,e0,n0=grid(H['dsm']);G,_,_=grid(H['dem']);G=np.where(np.isnan(G),0,G);S=np.where(np.isnan(S),G,S);E,N=H['point']['e'],H['point']['n']
def shadow(az,el,step=.5,reach=60,res=1.0,half=120,lift=.35):
    n=int(2*half/res);ys,xs=np.mgrid[0:n,0:n];x=E-half+(xs+.5)*res;y=N+half-(ys+.5)*res;ci=lambda a,X,Y:map_coordinates(a,[n0-Y,X-e0],order=1,mode='nearest');z=ci(S,x,y)+lift;m=np.zeros((n,n),bool);t=np.tan(np.radians(el));dx,dy=np.sin(np.radians(az)),np.cos(np.radians(az))
    for s in np.arange(step,reach,step):
        h=ci(S,x+dx*s,y+dy*s);m|=h>z+s*t
        if s*t>S.max()-z.min():break
    return m
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4);srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055)
def sun(photo,half):
    n=240;a=np.asarray(photo.resize((n,n),Image.BOX).crop((0,0,n,n))).astype(float)/255;L=np.log(lin(a)@[.21,.72,.07]+.01);res=2*half/n;ys,xs=np.mgrid[0:n,0:n];x=E-half+(xs+.5)*res;y=N+half-(ys+.5)*res;ci=lambda q:map_coordinates(q,[n0-y,x-e0],order=1,mode='nearest');ground=(ci(S)-ci(G)<.5);best=(-9,)
    for az in range(-110,111,10):
        for el in range(20,76,8):
            m=shadow(az,el,1,45,res,half)[:n,:n];g=ground;a_,b_=m[g],L[g];s=a_.mean()
            if s<.01 or s>.6:continue
            c=-np.corrcoef(a_,b_)[0,1]
            if c>best[0]:best=(c,az,el)
    for d in (5,2):
        c0,a0,e_=best
        for az in (a0-d,a0,a0+d):
            for el in (e_-d,e_,e_+d):
                m=shadow(az,el,1,45,res,half)[:n,:n];c=-np.corrcoef(m[ground],L[ground])[0,1]
                if c>best[0]:best=(c,az,el)
    return best
def guided(I,p,r,eps):
    f=lambda a:uniform_filter(a,r*2+1,mode='nearest');mI,mp=f(I),f(p);cov=f(I*p)-mI*mp;var=f(I*I)-mI*mI;a=cov/(var+eps);b=mp-a*mI;return f(a),f(b)
def run(path,half,out,sunat=None,ex=(0,0)):
    im=Image.open(path).convert('RGB');n=im.size[0];A=lin(np.asarray(im).astype(float)/255);L=np.log(A@[.21,.72,.07]+.006);c=sunat or sun(im,half);print('sun',c)
    k=1024 if n>1024 else n;res=2*half/k;M=shadow(c[1],c[2],.25,60,res,half,.30)[:k,:k].astype(float);Ls=np.asarray(Image.fromarray(L.astype('f4')).resize((k,k),Image.BOX));r=max(2,round(2.2/res));a,b=guided(Ls,gaussian_filter(M,.6/res),r,.02);up=lambda q:np.asarray(Image.fromarray(q.astype('f4')).resize((n,n),Image.BICUBIC));m=np.clip(up(a)*L+up(b),0,1);near=up(uniform_filter(M,round(1.6/res)*2+1));m=m*np.clip(near*4,0,1);m=np.clip((m-.18)/.55,0,1);m=m*m*(3-2*m)
    ys,xs=np.mgrid[0:k,0:k];x=E-half+(xs+.5)*res;y=N+half-(ys+.5)*res;ci=lambda q:map_coordinates(q,[n0-y,x-e0],order=1,mode='nearest');can=ci(S)-ci(G)
    # how much darker the shade is, colour by colour: shade against the lit ground within a few metres of it
    small=np.stack([np.asarray(Image.fromarray(A[...,i].astype('f4')).resize((k,k),Image.BOX)) for i in range(3)],-1);ms=np.asarray(Image.fromarray(m.astype('f4')).resize((k,k),Image.BOX));flat=can<.5;R=[]
    ls=(ms<.05)&flat;sh=(ms>.95)&flat;w=round(5/res)*2+1;f=lambda q:uniform_filter(q.astype(float),w,mode='nearest');nl,ns=f(ls),f(sh);ok=(nl>.12)&(ns>.12)
    for i in range(3):l=f(np.log(small[...,i]+.004)*ls)/np.maximum(nl,1e-6);s=f(np.log(small[...,i]+.004)*sh)/np.maximum(ns,1e-6);R.append(float(np.exp(np.median((l-s)[ok]))))
    R=[min(max(v,1.6),4.6) for v in R];print('lift',[round(v,2) for v in R],'shade',round(ms[flat].mean(),3))
    # a fleck of sun inside the shade is already as bright as it should be: how each dot compares with the lit ground round it decides how far it is lifted
    lum=small@[.21,.72,.07];wide=lambda q,q_w,sg:gaussian_filter(q*q_w,sg/res)/np.maximum(gaussian_filter(q_w.astype(float),sg/res),1e-5);ref=np.stack([np.where(gaussian_filter(ls.astype(float),2.5/res)>.05,wide(small[...,i],ls,2.5),wide(small[...,i],ls,9)) for i in range(3)],-1);ref=np.stack([up(ref[...,i]) for i in range(3)],-1);q=(A@[.21,.72,.07])/np.maximum(ref@[.21,.72,.07],.01)
    # inside the shade: the colour of the lit ground beside it, with the shade's own light and dark laid over that
    from scipy.ndimage import maximum_filter
    zone=up(gaussian_filter(maximum_filter(ms,round(.7/res)*2+1),.35/res));zone=np.clip(zone*1.25,0,1);t=np.clip((q-.50)/.34,0,1);t=t*t*(3-2*t);w=zone*(1-t);dark=np.exp(up(wide(np.log(np.maximum(lum/np.maximum(np.asarray(Image.fromarray((ref@[.21,.72,.07]).astype('f4')).resize((k,k),Image.BOX)),.01),.02)),np.maximum(sh,.0005),2.0)));d=np.clip(q/np.maximum(dark,.05),.80,1.10)[...,None];B=A*(1-w[...,None])+np.minimum(ref*d,1)*w[...,None];m=w
    if out:
        # the ground under a tree is filled from the ground beside it
        T=up(gaussian_filter((can>1.6).astype(float),.5/res))
        bld=np.zeros((k,k),bool)
        from PIL import ImageDraw
        q=Image.new('1',(k,k));d=ImageDraw.Draw(q)
        for h in H['buildings']:
            for g in h['rings'][:1]:d.polygon([((p[0]-E+half)/res,(N+half-p[1])/res) for p in g],fill=1)
        bl=up(gaussian_filter(np.asarray(q).astype(float),.5/res));T=np.clip(T*2,0,1)*np.clip(1-bl*3,0,1);W=np.clip(1-T*1.4,0,1)*np.clip(1-bl*2,0,1);acc=B*W[...,None];w_=W.copy();fill=np.zeros_like(B);have=np.zeros((n,n))
        for s in (1.2,3,7,16,40):
            sg=s/(2*half/n);ds=max(1,int(sg/3));z=lambda q:np.asarray(Image.fromarray(q.astype('f4')).resize((n//ds,n//ds),Image.BOX));u=lambda q:np.asarray(Image.fromarray(q.astype('f4')).resize((n,n),Image.BICUBIC));ww=np.maximum(u(gaussian_filter(z(w_),sg/ds)),0);col=np.stack([u(gaussian_filter(z(acc[...,i]),sg/ds)) for i in range(3)],-1)/np.maximum(ww,1e-4)[...,None];t=np.clip(ww*6,0,1)*(1-have);fill+=col*t[...,None];have+=t
        B=B*(1-T[...,None])+np.clip(fill,0,1)*T[...,None];Image.fromarray((np.clip(srgb(np.clip(B,0,1)),0,1)*255+.5).astype('uint8')).save(out)
    return c,R,m
if __name__=='__main__':
    c,R,m=run('near1.png',122.88,'near2.png',sunat=(.53,-85,33));Image.fromarray((m*255).astype('uint8')).save('mask.png')
    a=Image.open('near1.png').crop((524,524,1524,1524));b=Image.open('near2.png').crop((524,524,1524,1524));W=Image.new('RGB',(2010,1000));W.paste(a,(0,0));W.paste(b,(1010,0));W.save('de.jpg',quality=88)
    c2,_,_=run('close1.png',38.4,'close2.png',sunat=c)
    L='/home/claude/wt/thirty/roof-solar/light/'
    Image.open('near2.png').save(L+'near.webp',quality=78,method=6);Image.open('close2.png').save(L+'close.webp',quality=80,method=6);Image.open('near.png').resize((256,256),Image.BOX).save(L+'crowns.webp',quality=85,method=6)
    # out at sea there is no photograph: carry the water on
    f=np.asarray(Image.open('far.png')).astype(float);gone=f.sum(-1)<6;w=(~gone).astype(float);sea=(f[...,2]>f[...,0]*1.25)&(f[...,1]>f[...,0]*1.2)&~gone;s=sea.astype(float);g=np.zeros_like(f);h=np.zeros(gone.shape)
    for sg in (12,40,120,300):
        ww=gaussian_filter(s,sg);t=np.clip(ww*8,0,1)*(1-h)
        for i in range(3):g[...,i]+=gaussian_filter(f[...,i]*s,sg)/np.maximum(ww,1e-4)*t
        h+=t
    e=gaussian_filter(gone.astype(float),2)[...,None];rng=np.random.default_rng(1);f=f*(1-e)+(g+rng.normal(0,1.2,gone.shape)[...,None])*e;f=np.where(gone[...,None],g+rng.normal(0,1.2,gone.shape)[...,None],f);Image.fromarray(np.clip(f,0,255).astype('uint8')).save(L+'far.webp',quality=78,method=6)
    H['sun']=[int(c[1]),int(c[2])];json.dump(H,open(L+'home.json','w'),separators=(',',':'))
