# The light in the garden: python3 garden.py [quick], after bake.py. A box of air round the house is cut into cells of a metre, and rays go out
# from the middle of each: to the sky, the ground, the leaves and the lit house, until the light has settled. Leaves, stones, steps and ground
# then look up the air they stand in, so a fern under the trees is dark and one by a lit window is warm. Writes light/air.pack.
# python3 garden.py pack only writes the file again, from the light it kept last time.
import sys,time,gzip,json
from house import *
from around import around
from scipy import ndimage
from scipy.interpolate import LinearNDInterpolator,NearestNDInterpolator
QUICK='quick' in sys.argv;AGAIN='pack' in sys.argv;t0=time.time();log=lambda *a:print('##',round(time.time()-t0,1),*a,flush=True);z=np.load(WORK/('light-quick.npz' if QUICK else 'light.npz'))
# the house, with the light already in it
m=np.ascontiguousarray(z['m'],i32);corner=np.ascontiguousarray(z['corner'],i32);uv=np.ascontiguousarray(z['uv'],f32);TL=np.ascontiguousarray(z['TL'],i32);RP=np.ascontiguousarray(z['RP'],f32);RN=np.ascontiguousarray(z['RN'],f32);E=np.ascontiguousarray(z['E'],f32)
PW=np.array([int(z['W'])],i32);PH=np.array([int(z['H'])],i32);PM=(C.c_void_p*1)(m.ctypes.data);L.places(ptr(RP),ptr(RN),len(RP),ptr(TL),ptr(uv),ptr(corner),ptr(V));L.pictures(1,ptr(PW),ptr(PH),PM)
# plants. How much of each card is leaf, what a leaf sends back, what comes through it
cover=np.ones(len(I),f32);send=np.zeros((len(I),3),f32);let=np.zeros((len(I),3),f32);vc=V[I].mean(1)
KINDS=[('Branch sprays',.42,(.056,.086,.036),(.034,.062,.012)),('Ponga',.42,(.052,.092,.030),(.040,.080,.014)),('Coastal canopy',.38,(.058,.092,.038),(.036,.066,.014)),('branches and buttresses',1,(.150,.125,.100),None),('Mulch',1,(.070,.072,.040),None)]
for i,q in enumerate(shapes):
    s=K==i
    if q['where']!='land':
        if name[i] in('leaf','sheer'):cover[s]=.6
        continue
    for n,c,a,b in KINDS:
        if n in q['name']:cover[s]=c;send[s]=a;let[s]=b or 0;break
    else:
        blade=not any(w in q['name'] for w in('limestone','Greywacke'));send[s]=vc[s]*(.62 if blade else 1);let[s]=vc[s]*np.array([.36,.42,.20]) if blade else 0
import cv2;clear=[np.ascontiguousarray(cv2.resize(around(n),(48,24),interpolation=cv2.INTER_AREA),f32) for n in('day-clear','dusk-clear')];L.leaves(ptr(cover),ptr(send),ptr(let),clear[0].shape[1],clear[0].shape[0],ptr(clear[0]),ptr(clear[1]))
# the box of air
lo=np.array([-27,-14.6,-17],f32);step=np.array([1,.9,1],f32);n=np.array([55,30,45],i32);z_,y_,x_=np.meshgrid(*[np.arange(n[k]) for k in(2,1,0)],indexing='ij');X=np.ascontiguousarray(np.stack([x_,y_,z_],-1).reshape(-1,3)*step+lo,f32)
soil=next(i for i,q in enumerate(shapes) if 'Mulch' in q['name']);g=P[first[soil]:first[soil]+shapes[soil]['n']];high=LinearNDInterpolator(g[:,[0,2]],g[:,1]);H=high(X[:,[0,2]]);H=np.where(np.isfinite(H),H,-99)
box=lambda a,b:((X>np.array(a))&(X<np.array(b))).all(1)
shut=(X[:,1]<H+.03)|box((-9.4,3.05,-3.45),(10.5,5.97,2.92))|box((-10.45,6.1,-3.45),(-1.5,9.3,3.4))|box((2.85,.6,-2.85),(8.5,3.05,2.15));ok=np.where(~shut)[0].astype(np.int64);log('cells',len(X),'in the open',len(ok))
from lamps import lamps;G=lamps();N3=36;A=np.zeros((len(X),N3),f32);S=np.zeros((len(X),2),f32);sun=np.ascontiguousarray(SUN[:2],f32);p=np.ascontiguousarray(X[ok],f32);a=np.zeros((len(ok),N3),f32);s=np.zeros((len(ok),2),f32);inn=np.zeros(len(ok),f32);shape=(n[2],n[1],n[0])
def fill(v,good):
    # a cell that is shut in takes after the nearest one in the open
    k=ndimage.distance_transform_edt(~good.reshape(shape),sampling=(step[2],step[1]*1.0,step[0]),return_distances=False,return_indices=True);j=((k[0]*n[1]+k[1])*n[0]+k[2]).ravel();return v[j]
good=np.zeros(len(X),bool);rays=(96,96,128) if QUICK else (160,256,640)
lum=np.array([.2126,.7152,.0722],f32)
if AGAIN:
    k=np.load(WORK/'air.npz');mean,lean,S,good=k['mean'],k['lean'],k['S'],k['good'].ravel()
else:
    for t,r in enumerate(rays):
        L.grid(ptr(n),ptr(lo),ptr(step),ptr(A));L.air_(len(p),ptr(p),r,ptr(dirs),ptr(sun),ptr(E),len(G),ptr(G),ptr(a),ptr(s),ptr(inn));good[:]=False;fine=inn<.30;good[ok[fine]]=True;B=np.zeros_like(A);B[ok]=a;q=np.zeros_like(S);q[ok]=s;A=np.ascontiguousarray(fill(B,good),f32);S=fill(q,good);log('round',t,r,'rays; stuck in something',int((~fine).sum()),'mean light',a[fine][:,[4,16,28]].mean(0).round(4))
    R=A.reshape(*shape,N3);R=ndimage.gaussian_filter(R,(.45,.35,.45,0));S=ndimage.gaussian_filter(S.reshape(*shape,2),(.4,.3,.4,0))
    R=R.reshape(*shape,3,3,4);mean=R[...,0];lean=2*np.einsum('...lcd,c->...ld',R[...,1:],lum)/np.maximum(mean@lum,1e-5)[...,None];log('lean',np.abs(lean).max(),np.percentile(np.abs(lean),[50,90,99]).round(2))
most=[float(np.percentile(mean[...,l,:].max(-1).ravel()[good],99.8)) for l in range(3)]
# Rounded to what can be told apart: light to a part in 128, its lean to a part in 32, the sun to a part in 32.
near=lambda v,k:np.clip(np.round(v/k)*k,0,255);q=lambda v,k:near(np.sqrt(np.maximum(v,0)/most[k])*255,2);w=lambda v:near(v/1.6*127+128,8);one=lambda v:near(v*255,8)
slab=np.stack([np.concatenate([q(mean[...,0,:],0),one(S[...,:1])],-1),np.concatenate([w(lean[...,0,:]),np.full((*shape,1),255.)],-1),np.concatenate([q(mean[...,1,:],1),one(S[...,1:])],-1),np.concatenate([w(lean[...,1,:]),q((mean[...,2,:]@lum)[...,None],2)],-1)]).astype(np.uint8)
# A cell that nothing in the garden touches says the same as the one before it, and so takes up no room.
g=np.floor((P[np.unique(I[tw=='land'])]-lo)/step).astype(int);used=np.zeros(shape,bool)
for k in range(8):
    e=np.clip(g+[k&1,k>>1&1,k>>2],0,n-1);used[e[:,2],e[:,1],e[:,0]]=True
used[...,0]=True;keep=np.maximum.accumulate(np.where(used,np.arange(n[0]),0),axis=2);pack=np.take_along_axis(slab,keep[None,...,None].repeat(4,0).repeat(4,-1),axis=3)
d=pack.astype(np.int16);d=np.diff(d,axis=3,prepend=np.zeros((*d.shape[:3],1,4),np.int16)).astype(np.uint8);head=json.dumps({'n':n.tolist(),'lo':lo.round(3).tolist(),'step':step.round(3).tolist(),'most':[round(x,4) for x in most]},separators=(',',':')).encode()
raw=len(head).to_bytes(2,'little')+head+np.moveaxis(d,-1,1).tobytes();out=gzip.compress(raw,9,mtime=0);(HERE.parent/'light'/'air.pack').write_bytes(out);log('cells that something touches',used.mean().round(3),'air.pack',len(raw)//1024,'KB, packed',len(out)//1024,'KB',head.decode())
np.savez(WORK/'air.npz',mean=mean,lean=lean,S=S,good=good.reshape(shape),lo=lo,step=step,n=n)
if __name__=='__main__':
    from PIL import Image
    t=lambda e:(np.clip(e/(1+e*.5),0,1)**(1/2.2)*255).astype(np.uint8);k=[int((y-lo[1])/step[1]) for y in(-4,0,2.2,4,7)];Image.fromarray(np.vstack([np.hstack([np.kron(t(mean[:,j,:,l]),np.ones((7,7,1),np.uint8)) for j in k]) for l in range(3)])).save('/tmp/air.jpg',quality=90)
