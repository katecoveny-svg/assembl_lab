# skins.py  surfaces photographed flat (Poly Haven, CC0), cut to single boards and evened out so nothing shows where they repeat
import cv2,numpy as np
T='/home/claude/thirty/tex/';O='/home/claude/wt/thirty/year-thirty/light/'
rd=lambda n,r='2k':cv2.imread(f'{T}{n}_diffuse_{r}.jpg').astype('f4')/255
lin=lambda v:np.where(v<=.04045,v/12.92,((np.maximum(v,0)+.055)/1.055)**2.4)
enc=lambda v:np.where(v<=.0031308,v*12.92,1.055*np.maximum(v,1e-9)**(1/2.4)-.055)
def save(n,im,q=82,a=None):
    im=np.clip(im*255+.5,0,255).astype('u1')
    if a is not None:im=np.dstack([im,np.clip(a*255+.5,0,255).astype('u1')])
    cv2.imwrite(O+n+'.webp',im,[cv2.IMWRITE_WEBP_QUALITY,q-14]);import os;print(n,im.shape,os.path.getsize(O+n+'.webp')>>10,'KB')
def even(l,s,keep=0.):
    # take out the slow changes, leave the grain. l is linear light
    w=lambda k:cv2.GaussianBlur(np.concatenate([l[-3*s:],l,l[:3*s]]),(0,0),s)[3*s:-3*s];return l/np.maximum(w(0),1e-4)
# new cedar: seven real boards, side by side, grain only, about one on average
a=lin(rd('japanese_cedar_planks'));ed=[7,152,298,443,588,733,880,1029,1176,1321,1474,1620,1765,1910];best=[(ed[i]+4,ed[i+1]-4) for i in(0,1,3,4,6,9,11)];C=[]
for x0,x1 in best:
    b=a[:,x0:x1];g=(b@np.array([.0722,.7152,.2126]))[...,None];g=even(np.repeat(g,3,2),90)[...,:1];hue=even(b,60);m=g*.72+hue*.28;C.append(cv2.resize(m.astype('f4'),(146,2048),interpolation=cv2.INTER_AREA))
c=np.hstack(C);c=np.hstack([c,c[:,:1024-c.shape[1]]]) if c.shape[1]<1024 else c[:,:1024];save('cedar',enc(np.clip(c*.40,0,1)),80)
# old wood gone grey: the same for boards that have stood in the weather. the brightness of the grain is kept as well, for how deep it is worn
b=lin(rd('wood_planks_grey'));S=[]
for x0 in(30,455,870,1275):
    q=b[392:392+1536,x0+30:x0+30+276];g=even(q,120);S.append(cv2.resize(g.astype('f4'),(256,1536),interpolation=cv2.INTER_AREA))
s=np.hstack(S);save('silver',enc(np.clip(s*.36,0,1)),80)
for n,k,z,q in(('mulch','wood_chip_path',800,78),('litter','forest_leaves_03',800,78),('soil','brown_mud_dry',800,76),('sprout','brown_mud_leaves_01',800,74)):
    im=cv2.resize(lin(rd(k)),(z,z),interpolation=cv2.INTER_AREA);m=im.mean((0,1));im=even(im,int(z*.29) if z>700 else 90)*m;save(n,enc(np.clip(im,0,1)),q)
m=lin(rd('moss_wood'))[100:1124,120:1144];m=even(cv2.resize(m,(512,512),interpolation=cv2.INTER_AREA),60)*m.mean((0,1));save('moss',enc(np.clip(m,0,1)),80)
for n,k,w,h in(('bark','bark_brown_02',768,768),('fibre','palm_bark',512,512),('stringy','bark_willow',512,512)):
    im=cv2.resize(lin(rd(k)),(w,h),interpolation=cv2.INTER_AREA);mm=im.mean((0,1));print(n,'mean',mm[::-1].round(3));save(n,enc(np.clip(even(im,160)*mm,0,1)),78)
o=cv2.resize(lin(rd('oak_veneer_01')),(1024,1024),interpolation=cv2.INTER_AREA);o=even(o,200);save('oak',enc(np.clip(o*.42,0,1)),78)
k=cv2.resize(cv2.imread(T+'kanuka.png',-1),(768,768),interpolation=cv2.INTER_AREA).astype('f4')/255;save('kanuka',k[...,:3],82,k[...,3])
import shutil;shutil.copy('/home/claude/wt/thirty/agency-home/showcase/moonrise/garden/flower.webp',O+'flower.webp')
