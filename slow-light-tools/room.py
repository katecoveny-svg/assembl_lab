# The room as the tracer needs it, shared by the bake and by anything that looks at its results.
import numpy as np,ctypes as C,json
import os,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent;WORK=Path(os.environ.get('WORK','/tmp/slow-light'));WORK.mkdir(parents=True,exist_ok=True)
z=np.load(WORK/'room.npz');parts=json.load(open(WORK/'room.json'));P,N,VC,U,I,W,K=[z[k] for k in('P','N','C','U','I','W','K')];I=I.astype(np.int32)
L=C.CDLL(str(WORK/'trace.so'));f32=np.float32;i32=np.int32;ptr=lambda a:a.ctypes.data_as(C.c_void_p)
SEE,BULB,GLOBE,PAPER,DOME,ABOVE,PEND=1,2,4,8,16,32,64
name=np.array([p['name'] for p in parts]);tn=name[K];cen=P[I].mean(1);mask=np.zeros(len(I),i32);near=lambda c,r:np.linalg.norm(cen-np.array(c),axis=1)<r
mask[np.isin(tn,['glass','d_crystal','d_wine','glassware'])]=SEE
arc=(abs(cen[:,0]-2.1)<.4)&(abs(cen[:,2]+1.45)<.4)&(cen[:,1]<3.3)&(cen[:,1]>2.8)
mask[arc&(tn=='bulb')]=BULB;mask[arc&(tn=='shade')]=DOME
mask[(near((-1.44,2.79,-2.84),.16)|near((-1.20,2.347,-2.67),.13))&(tn=='shade')]=GLOBE
mask[near((5.02,1.455,-3.78),.40)&np.isin(tn,['shade','print'])]=PAPER
mask[(abs(cen[:,2]-.4)<.1)&(cen[:,0]<-5.5)&(cen[:,1]<3.1)&(tn=='bulb')]=PEND
mask[(mask==0)&(cen[:,1]>4.0)]=ABOVE
# what is painted on the canvas is paint: it throws no shadow on it
mask[(cen[:,2]>-4.248)&(cen[:,2]<-4.23)&(cen[:,0]>5.6)&(cen[:,0]<8.4)&(cen[:,1]>1.75)&(cen[:,1]<3.55)&np.isin(tn,['linen_blue','linen_rust','brass','walnut'])]=SEE
P=np.ascontiguousarray(P,f32);N=np.ascontiguousarray(N,f32);VC=np.ascontiguousarray(VC,f32);L.build(ptr(P),ptr(I),ptr(mask),len(I));nrm=np.zeros((len(I),3),f32);L.flat(ptr(nrm))
none=np.isin(tn,['core','led','led_soft','bulb','shade','spot','glass']);TL=np.zeros((len(I),2),i32)
for w,q in((0,0),(1,1),(3,2)):TL[(W==w)&~none]=(1,q)
TL[(W==2)&~none]=(2,0)
wt=np.zeros(len(P),i32)
for p in parts:wt[p['base']:p['base']+p['count']]=p['where']
inside=lambda p:(abs(p[:,0])<12.6)&(p[:,1]>1.0)&(p[:,1]<4.35)&(p[:,2]>-4.7)&(p[:,2]<6.6)
def shapes(PIC):
    uvp=np.zeros((len(P),2),f32)
    for p in parts:
        s=slice(p['base'],p['base']+p['count']);w=p['where']
        if w in(0,1):uvp[s]=U[s]*PIC[w][0]
        if w==3:uvp[s]=np.stack([(P[s][:,0]-5.5)/3*PIC[2][0],(-P[s][:,2]-.02)/1.022*PIC[2][1]],1)
    return uvp
keep={}
def stores(z):
    PIC=z['PIC'];uvp=shapes(PIC);RP=np.ascontiguousarray(z['RP'],f32);RN=np.ascontiguousarray(z['RN'],f32);maps=[np.ascontiguousarray(m,i32) for m in z['maps']];corner=np.ascontiguousarray(z['corner'],i32);PW=np.array([p[0] for p in PIC],i32);PH=np.array([p[1] for p in PIC],i32);PM=(C.c_void_p*len(maps))(*[m.ctypes.data for m in maps])
    keep.update(uvp=uvp,RP=RP,RN=RN,maps=maps,corner=corner,PW=PW,PH=PH,PM=PM);L.places(ptr(RP),ptr(RN),len(RP),ptr(TL),ptr(uvp),ptr(corner),ptr(VC));L.pictures(len(PIC),ptr(PW),ptr(PH),PM)

# faces narrower than this are the edges of boards: they borrow their light from the board
e0=P[I[:,1]]-P[I[:,0]];e1=P[I[:,2]]-P[I[:,0]];e2=P[I[:,2]]-P[I[:,1]];area2=np.linalg.norm(np.cross(e0,e1),axis=1);thin=(area2/np.maximum(np.max([np.linalg.norm(e,axis=1) for e in(e0,e1,e2)],0),1e-9)<.034)&np.isin(tn,['oak','cedar','deck','walnut','boardmark','bluestone','concrete','render'])
