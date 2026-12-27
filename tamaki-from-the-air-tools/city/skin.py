# the pictures the page wears: the city's own ground, the suburbs, and everything past them, all in one tone
import numpy as np,cv2,io
from PIL import Image
h,w=8080,8640;lin=np.array([x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in np.arange(256)/255],np.float32)
def srgb(o):o=np.clip(o,0,1);return np.where(o<=.0031308,o*12.92,1.055*np.maximum(o,1e-6)**(1/2.4)-.055)
P=np.fromfile('P2.u8',np.uint8).reshape(h,w,3);land=np.load('land.npy')
mid=np.load('mid_p.npz');M=lin[mid['a']];MK=mid['k'];far=np.load('far_p.npz');F=lin[far['a']];near=np.load('near_p.npz');NR=lin[near['a']]
W0,N0=1755520,5921960;E,N,HM,HF=1757680,5919940,6400,40000
# the city, as the eight metre picture would have it
small=lin[cv2.resize(P,(w//16,h//16),interpolation=cv2.INTER_AREA)];ls=cv2.resize(land.astype(np.float32),(w//16,h//16),interpolation=cv2.INTER_AREA)>.99
x0=(W0-(E-HM))/8;y0=((N+HM)-N0)/8;m=M[int(y0):int(y0)+h//16,int(x0):int(x0)+w//16];g=np.median(small[ls],0)/np.median(m[ls],0);print('suburbs x',g.round(2));M*=g
# past the photographs, the satellite, brought to the same tone where they overlap
nr=cv2.resize(NR,(1600,1600),interpolation=cv2.INTER_LINEAR);z=np.fromfile('mid8.f32',np.float32).reshape(1600,1600);dry=np.isfinite(z)&(z>1.5)&MK;q=np.median(M[dry],0)/np.median(nr[dry],0);print('satellite x',q.round(2));g_=float(np.exp(np.log(q).mean()))*.88;q=g_*(q/g_)**.30;print('kept',q.round(2));nr*=q;F*=q;a=cv2.GaussianBlur(MK.astype(np.float32),(0,0),6);a=np.clip((a-.55)*2.4,0,1)[...,None];M=M*a+nr*(1-a)
soft=lambda o:np.where(o>.42,.42+(o-.42)/(1+(o-.42)*2.6),o) # nothing on a roof is as white as snow
def save(name,o,size,q,alpha=None):
    v=(srgb(soft(o))*255+.5).astype(np.uint8) if o.dtype!=np.uint8 else o
    v=cv2.resize(v,size,interpolation=cv2.INTER_AREA);im=Image.fromarray(v if alpha is None else np.dstack([v,cv2.resize(alpha,size,interpolation=cv2.INTER_AREA)]))
    for ext,k in (('webp',dict(quality=q,method=6,alpha_quality=80)),('avif',dict(quality=q-14,speed=4))):
        b=io.BytesIO();im.save(b,ext.upper(),**k);print(name,size,ext,len(b.getvalue())//1024,'KB');open(f'out/{name}.{ext}','wb').write(b.getvalue())
import os;os.makedirs('out',exist_ok=True)
# under the water the picture only needs to carry on from the edge
ii=__import__('scipy.ndimage',fromlist=['x']).distance_transform_edt(~cv2.resize(land.astype(np.uint8),(w//2,h//2),interpolation=cv2.INTER_AREA).astype(bool),return_distances=False,return_indices=True);Q=cv2.resize(P,(w//2,h//2),interpolation=cv2.INTER_AREA)[ii[0],ii[1]]
wl=cv2.resize(land.astype(np.uint8),(w//2,h//2),interpolation=cv2.INTER_AREA)>0;blur=cv2.GaussianBlur(Q,(0,0),12);Q[~wl]=blur[~wl];lut=(srgb(soft(lin))*255+.5).astype(np.uint8);Q=lut[Q];np.save('city1.npy',Q)
save('city',Q,(4096,3830),66);save('city-s',Q,(2048,1915),64)
np.save('midc.npy',M.astype(np.float16));np.save('farc.npy',F.astype(np.float16))
cv2.imwrite('/tmp/z.jpg',np.hstack([(srgb(soft(M))*255).astype(np.uint8)[...,::-1][::2,::2],(srgb(soft(F))*255).astype(np.uint8)[...,::-1][600:1400,600:1400]]),[1,88])
