# the ground's own colour: three summers side by side. Where the sun reached all three, the middle one wins, so parked cars and leaning towers drop out
import numpy as np,cv2
h,w=8080,8640;C=np.fromfile('C.u8',np.uint8).reshape(h,w);land=np.load('land.npy');lut=np.array([x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in np.arange(256)/255],np.float32)
N=('24','17','15');P={n:np.load(f'p{n}.npy',mmap_mode='r') for n in N};K={n:np.fromfile(f'm{n}.u8',np.uint8).reshape(h,w) for n in N};R={};ref=None
for n in N:
    q=slice(3,None,7);a=lut[np.array(P[n][q,q,:3])];m=K[n][q,q]/252.;g=C[q,q]==0;lit=np.median(a[g&(m>.97)],0);sh=np.median(a[g&(m<.03)],0);r=lit/sh;k=m[...,None]+(1-m[...,None])/r*.92;med=np.median((a/k)[C[q,q]!=3],0);ref=med if ref is None else ref;R[n]=(r.astype(np.float32),(ref/med).astype(np.float32))
s8=np.zeros((h,w,3),np.uint8);pad=24;W3=np.array([.3,.55,.15],np.float32)
for y0 in range(0,h,1010):
    a0=max(0,y0-pad);a1=min(h,y0+1010+pad);A=[];E=[]
    for n in N:
        r,gain=R[n];a=lut[np.array(P[n][a0:a1,:,:3])];m=cv2.GaussianBlur(K[n][a0:a1].astype(np.float32)/252,(0,0),.8);e=cv2.erode(m,np.ones((3,3),np.uint8));a/=(m[...,None]+(1-m[...,None])/r*.92);a*=gain;A.append(a);E.append(np.clip((e-.5)*2.5,0,1))
    # newest where the sun reached it, then the others
    out=A[0].copy();done=cv2.GaussianBlur(E[0],(0,0),1.2)
    for a,e in zip(A[1:],E[1:]):t=cv2.GaussianBlur(e,(0,0),1.2)*(1-done);out=out*(1-t[...,None])+a*t[...,None];done=done+t
    # streets and yards: the middle of the three by brightness
    L=np.stack([a@W3 for a in A]);e=np.stack(E);all3=(e>.7).all(0);mid=np.argsort(L,0)[1];md=np.take_along_axis(np.stack(A),mid[None,...,None],0)[0]
    # where only two saw the sun, the one that is less far from what is round it
    two=((e>.7).sum(0)==2);bl=cv2.medianBlur((np.clip(out,0,1)*255).astype(np.uint8),5).astype(np.float32)/255@W3;d=np.where(e>.7,np.abs(L-cv2.GaussianBlur(bl,(0,0),4)),9);nd=np.take_along_axis(np.stack(A),d.argmin(0)[None,...,None],0)[0]
    c=C[a0:a1];ground=cv2.erode(((c==0)&land[a0:a1]).astype(np.uint8),np.ones((3,3),np.uint8))>0;k=cv2.GaussianBlur((ground&all3).astype(np.float32),(0,0),.7)[...,None];out=out*(1-k)+md*k;k=cv2.GaussianBlur((ground&two).astype(np.float32),(0,0),.7)[...,None];out=out*(1-k)+nd*k
    out=np.clip(out,0,1);s=np.where(out<=.0031308,out*12.92,1.055*np.maximum(out,1e-6)**(1/2.4)-.055);k=y0-a0;l=min(1010,h-y0);s8[y0:y0+l]=(s[k:k+l]*255+.5).astype(np.uint8)
old=np.fromfile('P.u8',np.uint8).reshape(h,w,3);y,x=slice(2100,2900),slice(3300,4300);a=np.hstack([old[y,x],s8[y,x]])[...,::-1];cv2.imwrite('/tmp/z.jpg',a,[1,92]);s8.tofile('P2.u8')
