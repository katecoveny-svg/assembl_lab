import numpy as np,cv2
h,w=8080,8640;C=np.fromfile('C.u8',np.uint8).reshape(h,w);lut=np.array([x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in np.arange(256)/255],np.float32)
N=('24','17','15');P={n:np.load(f'p{n}.npy',mmap_mode='r') for n in N};K={n:np.fromfile(f'm{n}.u8',np.uint8).reshape(h,w) for n in N};R={};ref=None
# how much brighter the sun made things that year, from bare ground in and out of it
for n in N:
    q=slice(3,None,7);a=lut[np.array(P[n][q,q,:3])];m=K[n][q,q]/252.;g=C[q,q]==0;lit=np.median(a[g&(m>.97)],0);sh=np.median(a[g&(m<.03)],0);r=lit/sh;k=m[...,None]+(1-m[...,None])/r*.92;med=np.median((a/k)[C[q,q]!=3],0);ref=med if ref is None else ref;R[n]=(r.astype(np.float32),(ref/med).astype(np.float32));print(n,'lit',lit.round(3),'ratio',r.round(2),'gain',R[n][1].round(2))
s8=np.zeros((h,w,3),np.uint8);pad=16;never=0
for y0 in range(0,h,1010):
    a0=max(0,y0-pad);a1=min(h,y0+1010+pad);out=None
    for n in N:
        r,gain=R[n];a=lut[np.array(P[n][a0:a1,:,:3])];m=cv2.GaussianBlur(K[n][a0:a1].astype(np.float32)/252,(0,0),.8);e=cv2.erode(m,np.ones((3,3),np.uint8));a/=(m[...,None]+(1-m[...,None])/r*.92);a*=gain
        if out is None:out=a;done=cv2.GaussianBlur(np.clip((e-.5)*2.5,0,1),(0,0),1.2)
        else:t=cv2.GaussianBlur(np.clip((e-.6)*2.5,0,1),(0,0),1.2)*(1-done);out=out*(1-t[...,None])+a*t[...,None];done=done+t
    never+=((done<.4)&(C[a0:a1]!=3)).sum();out=np.clip(out,0,1);s=np.where(out<=.0031308,out*12.92,1.055*np.maximum(out,1e-6)**(1/2.4)-.055);k=y0-a0;l=min(1010,h-y0);s8[y0:y0+l]=(s[k:k+l]*255+.5).astype(np.uint8)
print('never in the sun %.3f'%(never/(C!=3).sum()));s8.tofile('P.u8')
cv2.imwrite('/tmp/z.jpg',cv2.resize(s8[1500:4300,2600:5800][...,::-1],(1600,1400),interpolation=cv2.INTER_AREA),[1,90])
