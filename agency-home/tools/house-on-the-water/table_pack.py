# writes the laid table for the browser: house/table.json, table.pack and table.webp
import numpy as np,json,gzip,cv2,math
sys.path.insert(0,'/home/claude/house')
from scipy.spatial import cKDTree as KD
import scipy.sparse as sp
import house,everyday,dinner,scene
from dinner import TABLE,X0,X1,Y0,Y1,FLAMES,FIN_DINNER
from kit import parts
from fold import packer,fold
from pyoidn.denoise import denoise
WIDE=int(ARG[0]);D='/home/claude/assembl_lab/agency-home/showcase/moonrise/house/';Q=np.load(f'/home/claude/house/table{WIDE}.npz');F=house.F
three=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1);S=1/16000;O=np.array([7.,TABLE,-.53])   # measured from the middle of the table, finely: a fork is only two millimetres thick
meta={'scale':S,'origin':O.tolist(),'finishes':[],'top':[X0,X1,Y0,Y1]};buf,put=packer(meta);SM,LM=2.5,8.;SPAN=1.25
enc=lambda a,M:np.round(np.sqrt(np.clip(a/M,0,1))*255)
def add(name,P,N,C,idx,like=None,fin=None,sky=None,lamp=None,mid=None):
    n=len(P);pad=lambda a,v:np.concatenate([a,np.full((n,1),v)],1);e={'name':name,'count':int(n),'index':int(idx.size)}
    if like:e['like']=like
    q=np.round((three(P)-O)/S);assert np.abs(q).max()<32767,name;e['pos']=put(pad(q,0).astype(np.int16))
    e['nor']=put(pad(np.round(three(N)*127),0).astype(np.int8));e['tone']=put(pad(np.clip(np.round(C*128),0,255),255).astype(np.uint8))
    if sky is not None:e['corner']=1;e['sky']=put(pad(enc(sky,SM),0).astype(np.uint8));e['lamp']=put(pad(enc(lamp,LM),0).astype(np.uint8))
    if mid is not None:e['mid']=put(np.concatenate([np.round(three(mid[:,:3])*1000),np.round(mid[:,3:]*1000)],1).astype(np.int16))
    e['wide']=bool(n>65535);e['idx']=put(idx.astype(np.uint32 if n>65535 else np.uint16));e['color'],e['rough'],e['metal']=list(fin[0]),fin[1],fin[2];meta['finishes'].append(e)
FEET=dinner.feet();LIKE={'d_plate':'ceramic','d_linen':'cloth','d_wood':'oak'}
for k in dinner.NAMES:
    P,N,T,C=[Q[f'{k}_{x}'].astype(np.float64) if x!='t' else Q[f'{k}_t'] for x in 'pntc'];sky=lamp=None
    assert len(P)==len(FEET[k]),k
    if k!='d_crystal':
        sky,lamp=Q[k+'_sky'].astype(np.float64)*np.array([1.035,1.01,.95]),Q[k+'_lamp'].astype(np.float64);dark=(sky.sum(1)+lamp.sum(1))<4e-3
        # a corner tucked under something never sees light: it takes a little of what is beside it
        X=np.concatenate([P,N*.02],1)
        if dark.any() and not dark.all():
            _,j=KD(X[~dark]).query(X[dark],k=4)
            for a in(sky,lamp):a[dark]=a[~dark][j].mean(1)*.30
        E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);E=np.concatenate([E,E[:,::-1]]);W=sp.csr_matrix((np.ones(len(E)),(E[:,0],E[:,1])),(len(P),len(P)));dg=np.maximum(np.asarray(W.sum(1)).ravel(),1)[:,None]
        for a in(sky,lamp):a[:]=a*.6+(W@a)/dg*.4
    else:sky,lamp=np.full((len(P),3),.05),np.tile([.9,.55,.30],(len(P),1))
    # corners that are never used leave the file
    u,T2=np.unique(T,return_inverse=True);add(k,P[u],N[u],C[u],T2.reshape(-1),LIKE.get(k),FIN_DINNER[k],sky[u],lamp[u],FEET[k][u])
# the boards of the top, and the runner lying on them, take their light from one picture seen from above
P=[];N=[];C=[]
p=parts['oak'];base=0
for v,f,c in zip(p.v,p.f,p.c):
    if v[:,0].min()>5.49 and v[:,0].max()<8.51 and v[:,1].min()>.01 and v[:,1].max()<1.05 and v[:,2].min()>F+.69 and v[:,2].max()<F+.745:
        for q in f:
            a=v[[i-base for i in q]];n=np.cross(a[1]-a[0],a[2]-a[0]);l=np.linalg.norm(n)
            if l<1e-12:continue
            n/=l
            if n[2]<-.5:continue
            # the sides of the gaps between boards are in shadow
            side=abs(n[2])<.6;edge=a[:,1].mean()<Y0+.006 or a[:,1].mean()>Y1-.006;k=(.78 if edge or abs(n[0])>.5 else .22) if side else 1
            for i in range(1,len(q)-1):P+=[a[0],a[i],a[i+1]];N+=[n]*3;C+=[c[q[0]-base]*k,c[q[i]-base]*k,c[q[i+1]-base]*k]
    base+=len(v)
P,N,C=map(np.array,(P,N,C));print('boards',len(P)//3);key=np.round(np.concatenate([P*4000,N*100,C*128],1)).astype(np.int64);_,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);add('tabletop',P[first],N[first],C[first],inv.reshape(-1),'oak',scene.FIN['oak'])
xs=np.array([5.5010,*np.linspace(5.62,8.38,15),8.4990]);ys=np.array([.368,.374,.392,.402,.53,.658,.668,.686,.692]);P=np.array([(x,y,TABLE+.0024) for x in xs for y in ys]);C=np.tile([1.04,.69,.60],(len(P),1)).reshape(len(xs),len(ys),3);C[:,[2,3,6,7]]=[.14,.052,.10];C=C.reshape(-1,3)
I=np.arange(len(P)).reshape(len(xs),len(ys));q=np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,4);T=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]);add('runner',P,np.tile([0,0,1.],(len(P),1)),C,T.reshape(-1),'cloth',everyday.FIN_EXTRA['cloth'])
# the light: laid (sky, lamps) one above the other, then bare (sky, lamps) side by side below
clean=lambda a:np.maximum(denoise(np.ascontiguousarray(np.minimum(a,40).astype(np.float32)),filter_type='RTLightmap'),0)
A={n:clean(Q[n]) for n in('laid_sky','laid_lamp','bare_sky','bare_lamp')}
for n in A:print(n,A[n].shape,np.round(np.percentile(A[n],[1,50,99,99.9,100]),3))
for n in('laid_sky','bare_sky'):A[n]=A[n]*np.array([1.035,1.01,.95],np.float32)
TH,TW=A['laid_sky'].shape[:2];BH,BW=A['bare_sky'].shape[:2];RS,RL=float(max(.2,np.percentile(A['laid_sky'],99.95)*1.1)),float(np.percentile(A['laid_lamp'],99.9)*1.1);full=np.zeros((TH*2+BH,TW,3),np.float32)
full[:TH]=A['laid_sky']/RS;full[TH:2*TH]=A['laid_lamp']/RL;full[2*TH:,:BW]=A['bare_sky']/RS;full[2*TH:,BW:2*BW]=A['bare_lamp']/RL
cv2.imwrite(D+'table.webp',np.round(np.clip(np.sqrt(np.clip(full,0,1)),0,1)**.75*255).astype(np.uint8)[:,:,::-1],[cv2.IMWRITE_WEBP_QUALITY,90])
whens=[t for k in('d_wax',) for a,b,t,i in dinner.WHEN[k]]
# flames in the order the candles were made
order=[t for a,b,t,i in dinner.WHEN['d_wax']];assert len(order)==len(FLAMES),(len(order),len(FLAMES))
meta.update(light=[RS,RL],picture=[TW,TH,BH],span=SPAN,flames=[[round(x,4),round(z,4),round(-y,4),round(h,4),round(t+.36,3)] for (x,y,z,h),t in zip(FLAMES,order)])
import os
open(D+'table.pack','wb').write(gzip.compress(bytes(buf),9));json.dump(meta,open(D+'table.json','w'),separators=(',',':'))
print({f:os.path.getsize(D+f)//1024 for f in('table.json','table.pack','table.webp')},'KB',sum(e['index'] for e in meta['finishes'])//3,'tris','light',RS,RL)
