# takes the sun out of the photos, so ours can go in: albedo at four sizes
import numpy as np,cv2,sys
L=np.load('data/L.npy');W0,N0=1329000,5069000;f32=np.float32
z2=np.fromfile('data/z2.f32',f32).reshape(7000,7000);z1=np.load('data/z1.npy') # z1: L +-1200 at 1 m
LUT=np.array([c/12.92 if c<=.04045 else((c+.055)/1.055)**2.4 for c in np.arange(256)/255],f32)
def direction(az,el):a,e=np.radians(az),np.radians(el);return np.array([np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)],f32)
def shade(z,cell,s,blur=0):
    q=cv2.GaussianBlur(z,(0,0),blur) if blur else z
    gx=cv2.Sobel(q,cv2.CV_32F,1,0,scale=1/8/cell);gy=cv2.Sobel(q,cv2.CV_32F,0,1,scale=1/8/cell);nz=1/np.sqrt(gx*gx+gy*gy+1);S=np.clip((-gx*s[0]-gy*s[1]+s[2])*nz,0,1)
    k=max(1,int(round(6/cell)));qs=q[::k,::k];H,W=qs.shape;YY,XX=np.mgrid[0:H,0:W].astype(f32);v=np.ones((H,W),f32);c=cell*k
    for t in np.concatenate([np.arange(c*2,260,c*2),np.arange(260,2600,c*6)]):
        h=cv2.remap(qs,XX+f32(s[0]*t/c),YY+f32(s[1]*t/c),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE);v=np.minimum(v,np.clip((qs+s[2]*t+1.5-h)/1.5,0,1))
    return S*cv2.resize(cv2.GaussianBlur(v,(0,0),.8),(z.shape[1],z.shape[0]),interpolation=cv2.INTER_LINEAR),.5+.5*nz
SUN={'a19':direction(19,29),'m21':direction(347,29)}
FIT={'a19':((.340,.241,.160),(.0426,.0389,.0389)),'m21':((.1646,.1551,.0806),(.1052,.1184,.0728))}
TARGET=np.array([.265,.196,.104],f32) # dry tussock
def heights(x0,y1,w,h,cell):
    # window of the 2 m grid (or the 1 m one where it fits) resampled to the photo's cells
    X=(x0-W0+(np.arange(w)+.5)*cell);Y=(N0-y1+(np.arange(h)+.5)*cell)
    if w*cell<=2400 and abs(x0+w*cell/2-L[0])+w*cell/2<=1200:
        mx=((x0+(np.arange(w)+.5)*cell)-(L[0]-1200))/1-.5;my=((L[1]+1200)-(y1-(np.arange(h)+.5)*cell))/1-.5;src=z1
    else:mx=X/2-.5;my=Y/2-.5;src=z2
    return cv2.remap(src,np.tile(mx.astype(f32),(h,1)),np.tile(my.astype(f32)[:,None],(1,w)),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
def delight(photos,z,cell,blur):
    num=np.zeros(z.shape+(3,),f32);den=np.zeros(z.shape,f32)
    for nm,a in photos.items():
        S,V=shade(z,cell,SUN[nm],blur);l=LUT[a];su,sk=FIT[nm];w=(.08+S)*(1.35 if nm=='a19' else 1.)
        for k in range(3):
            m=l[...,k]/(su[k]*S+sk[k]*V) # 1 = the ordinary tussock of that photo
            num[...,k]+=m*w
        den+=w
    return num/den[...,None]
def finish(m):
    # one tint for the hillside; very pale ground keeps its own grey
    Y=m@np.array([.35,.45,.2],f32);t=m/np.maximum(Y,1e-3)[...,None];t=1+(t-1)*.75;c=np.power(np.clip(Y,.03,6),1.12)[...,None]*t;out=c*TARGET;pale=np.clip((Y-1.7)/1.6,0,1)[...,None];g=Y[...,None]*np.array([.235,.205,.165],f32);out=out*(1-pale)+g*pale
    return np.clip(out,.012,.72)
def enc(a):return (np.where(a<=.0031308,a*12.92,1.055*np.power(np.maximum(a,1e-6),1/2.4)-.055)*255+.5).clip(0,255).astype(np.uint8)
def run(name):
    if name=='near':
        z=heights(L[0]-300,L[1]+300,2400,2400,.25);m=delight({k:np.load(f'data/near_{k}.npy') for k in SUN},z,.25,6)
    if name=='mid':
        # in strips, so it fits in memory; the shading is worked out at half size
        z=heights(L[0]-3000,L[1]+3000,4000,4000,1.5);SV={k:shade(z,1.5,SUN[k],1.5) for k in SUN};del z;P={k:np.load(f'data/mid_{k}.npy',mmap_mode='r') for k in SUN};o=np.zeros((8000,8000,3),np.uint8);R=500
        for r in range(0,8000,R):
            num=np.zeros((R,8000,3),f32);den=np.zeros((R,8000),f32)
            for nm in SUN:
                S0,V0=(cv2.resize(q[r//2:(r+R)//2],(8000,R),interpolation=cv2.INTER_LINEAR) for q in SV[nm]);l=LUT[np.asarray(P[nm][r:r+R])];su,sk=FIT[nm];w=(.08+S0)*(1.35 if nm=='a19' else 1.)
                for k in range(3):num[...,k]+=l[...,k]/(su[k]*S0+sk[k]*V0)*w
                den+=w
            o[r:r+R]=enc(finish(num/den[...,None]))
        o.tofile('data/mid.alb');cv2.imwrite('look/alb_mid.jpg',cv2.resize(o,(1000,1000),interpolation=cv2.INTER_AREA)[...,::-1],[1,90]);print('mid',LUT[o[::8,::8]].reshape(-1,3).mean(0));return
    if name=='wide':
        a=np.fromfile('data/n2.rgb',np.uint8).reshape(7000,7000,3);m=delight({'a19':a},z2,2,1.2)
    o=enc(finish(m));o.tofile(f'data/{name}.alb');print(name,o.shape,LUT[o].reshape(-1,3).mean(0));n=max(1,o.shape[0]//1200);cv2.imwrite(f'look/alb_{name}.jpg',cv2.resize(o,(1000,1000),interpolation=cv2.INTER_AREA)[...,::-1],[1,90])
for n in sys.argv[1:]:run(n)
