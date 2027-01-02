# Puts the small things in one file for the browser: the numbers they are made from, the light at their crossings, which way most of it comes
# from, and which faces of the plain versions they take the place of.   python3 pack.py   ->   showcase/moonrise/house/near.pack, top.webp, top-s.webp
# Nothing in the house's own files is touched, so a page that only knows those still draws everything it did.
import json,gzip,struct,os,sys,numpy as np
HERE=os.environ.get('NEAR','/home/claude/near/');D=os.path.join(os.path.dirname(os.path.realpath(__file__)),'../../../showcase/moonrise/house/');sys.path[:0]=[os.path.join(os.path.dirname(os.path.realpath(__file__)),'..')]
from fold import fold
F=json.load(open(HERE+'forms.json'));A=json.load(open(HERE+'points.json'));n=A['points'];raw=open(HERE+'points.bin','rb').read();P,N,C=(np.frombuffer(raw,np.float32,n*3,i*n*12).reshape(n,3).astype(float) for i in range(3));L=np.load(HERE+'light.npz');TINT=np.array([1.035,1.01,.95])
sky,lamp=L['sky'].astype(float)*TINT,L['lamp'].astype(float);SM,LM=.5,12.
for f,o,k,nu,nv in A['about']:
    if 'given' in F[f]:lamp[o:o+k]=F[f]['given'];sky[o:o+k]=.0015
# --- clean it --------------------------------------------------------------------------------------------------------------------------------
from scipy.spatial import cKDTree as KD
dark=(sky.sum(1)+lamp.sum(1))<2e-3;print('points',n,'dark',int(dark.sum()))
for f,o,k,nu,nv in A['about']:
    r=F[f]['op'] in('lathe','tube');g=slice(o,o+k)
    for a in(sky,lamp):
        q=a[g].reshape(nu+1,nv+1,3).copy();d=dark[g].reshape(nu+1,nv+1)
        if r:m=(q[:,0]+q[:,-1])/2;q[:,0]=q[:,-1]=m
        # a crossing that lies inside something else has no light of its own: it takes a little of its neighbours', so an edge goes dim and not black
        w=(~d).astype(float)[...,None]
        for _ in range(2):
            p_=np.pad(q*w,((1,1),(1,1),(0,0)),'edge');pw=np.pad(w,((1,1),(1,1),(0,0)),'edge')
            if r:p_[:,0]=p_[:,-3];p_[:,-1]=p_[:,2];pw[:,0]=pw[:,-3];pw[:,-1]=pw[:,2]
            s=p_[:-2,1:-1]+p_[2:,1:-1]+p_[1:-1,:-2]+p_[1:-1,2:];c=pw[:-2,1:-1]+pw[2:,1:-1]+pw[1:-1,:-2]+pw[1:-1,2:];near=s/np.maximum(c,1e-6);fill=near*.30*(c>0);q=np.where(w>0,q*.72+np.where(c>0,near,q)*.28 if _==0 else q,fill);w=np.maximum(w,(c>0).astype(float))
        a[g]=q.reshape(-1,3)
# a leaf lets through some of what falls on its other side, yellower than it went in
at={}
for f,o,k,nu,nv in A['about']:at.setdefault(f,[]).append((o,k))
for f,q in enumerate(F):
    if q['op'] not in('heart','greens','frond'):continue
    (a,k),(b,_)=at[f]
    for x in(sky,lamp):u,v=x[a:a+k].copy(),x[b:b+k].copy();x[a:a+k]=u+v*[.42,.40,.16];x[b:b+k]=v+u*[.50,.48,.18]
# How deep in a fern or a flower each point is: what is near the heart of it, or under the fronds above, sees less.
near_={}
for f,q in enumerate(F):
    if q['op'] in('frond','brush'):near_.setdefault(q['op'] if q['op']=='frond' else (q['op'],f),[]).append(f)
for l in near_.values():
    i=np.concatenate([np.arange(o,o+k) for f in l for o,k in at[f]]);p_=P[i];lo,hi=p_.min(0),p_.max(0);h=(p_[:,2]-lo[2])/max(hi[2]-lo[2],1e-6);c=(lo+hi)/2;r=np.hypot(p_[:,0]-c[0],p_[:,1]-c[1])/max(hi[0]-lo[0],hi[1]-lo[1],1e-6)*2;k=np.clip(.34+.50*h+.42*np.clip(r,0,1)**1.3,.3,1.)*np.where(N[i][:,2]<0,.72,1.)
    for x in(sky,lamp):x[i]*=k[:,None]
# --- which way most of the light comes from: what a face gets, against the way it looks ------------------------------------------------------
E=(sky+lamp)@[.3,.55,.15];strong=[]
for f,q in enumerate(F):
    g=np.concatenate([np.arange(o,o+k) for o,k in at[f]]);e=E[g];X=np.concatenate([np.ones((len(g),1)),N[g]],1);R=np.diag([0,.02,.02,.02])*len(g);b=np.linalg.solve(X.T@X+R+1e-9*np.eye(4),X.T@e);l=np.linalg.norm(b[1:]);k=min(1.,l/max(b[0],l*.5,1e-6))
    w=b[1:]/max(l,1e-9);q['way']=[round(float(x),2) for x in w];q['pull']=round(float(k),2);strong.append(k)
print('one-sidedness',np.percentile(strong,[5,50,95]).round(2));print('light',np.percentile(sky,[50,99,100]).round(3),np.percentile(lamp,[50,99,100]).round(2))
# --- what they take the place of -------------------------------------------------------------------------------------------------------------
def unfold(b,lists):
    b=bytearray(b)
    for o,m,c,w in lists:
        p=np.frombuffer(bytes(b[o:o+m*c*w]),np.uint8).reshape(c,w,m).astype(np.uint32);z=sum(p[:,j]<<(8*j) for j in range(w));d=(z>>1).astype(np.int64)^-(z&1).astype(np.int64);v=(np.cumsum(d,1)&((1<<(8*w))-1)).T;b[o:o+m*c*w]=v.astype({1:np.uint8,2:np.uint16,4:np.uint32}[w]).tobytes()
    return bytes(b)
import bpy
from mathutils.bvhtree import BVHTree
m=json.load(open(D+'house.json'));B=[unfold(gzip.open(D+f'house{s}.pack').read(),m[k]) for s,k in(('','fold'),('-in','near'))];old={**np.load(HERE+'old.npz'),**np.load(HERE+'lit.npz')};HIDE={};had=0
for i,f in enumerate(m['finishes']):
    k=f['name']
    if k not in old:continue
    b=B[1 if f.get('in') else 0];v=np.frombuffer(b,np.int16,f['count']*4,f['pos']).reshape(-1,4)[:,:3]*m['scale'];t=np.frombuffer(b,np.uint32 if f.get('wide') else np.uint16,f['index'],f['idx']).reshape(-1,3);v=np.stack([v[:,0],-v[:,2],v[:,1]],1);T=old[k].reshape(-1,3).astype(float);tree=BVHTree.FromPolygons(T.tolist(),np.arange(len(T)).reshape(-1,3).tolist());a=v[t]
    hit=np.array([all((lambda r:r[3] is not None and r[3]<(.007 if k=='brass' else .0016))(tree.find_nearest(q.tolist(),.01)) for q in(x.mean(0),x[0]*.8+x[1]*.1+x[2]*.1,x[1]*.8+x[2]*.1+x[0]*.1)) for x in a]);r=[];j=0;ix=np.nonzero(hit)[0]
    for s in np.split(ix,np.nonzero(np.diff(ix)>1)[0]+1) if len(ix) else []:r+=[int(s[0]-j),len(s)];j=int(s[-1])+1
    HIDE[('i' if f.get('in') else '')+str(f['pos'])]=r;had+=len(ix);print(' ',k,len(ix),'of',len(t),'asked',len(T)//3)
# --- the table top ---------------------------------------------------------------------------------------------------------------------------
import cv2
from pyoidn.denoise import denoise
T=np.load(HERE+'top.npz');S=T['sky'].shape[0];yy,xx=np.mgrid[:S,:S];inside=np.hypot(xx+.5-S/2,yy+.5-S/2)<S/2*.985*.535/.56+1.2;flat=np.zeros((S,S,3),np.float32);flat[...,2]=1;TOP={}
for k in('sky','lamp'):
    a=T[k].astype(np.float32);ok=inside&(a.sum(2)>1e-5);_,lab=cv2.distanceTransformWithLabels((~ok).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);ys,xs=np.nonzero(ok);t=np.zeros((lab.max()+1,2),np.int32);t[lab[ys,xs]]=np.stack([ys,xs],1);p=t[lab];a=a[p[...,0],p[...,1]];TOP[k]=np.maximum(denoise(np.ascontiguousarray(a),hdr=True),0)*(TINT.astype(np.float32) if k=='sky' else 1)
R={k:float(np.percentile(TOP[k],99.9)*1.05) for k in TOP};im=np.concatenate([TOP['sky'][::-1]/R['sky'],TOP['lamp'][::-1]/R['lamp']])
for nme,s in(('top',S),('top-s',S*5//8)):a=cv2.resize(im,(s,2*s),interpolation=cv2.INTER_AREA);cv2.imwrite(D+nme+'.webp',np.round(np.clip(a,0,1)**.375*255).astype(np.uint8)[:,:,::-1],[cv2.IMWRITE_WEBP_QUALITY,90])
print('top',R,os.path.getsize(D+'top.webp')//1024,os.path.getsize(D+'top-s.webp')//1024,'KB')
# --- the file --------------------------------------------------------------------------------------------------------------------------------
# a step of light the eye can't see is a step that need not be sent
enc=lambda a,M,k:np.minimum(255,np.round(np.sqrt(np.clip(a/M,0,1))*255/k)*k).astype(np.uint8);l1,s1=fold(enc(sky,SM,5));l2,s2=fold(enc(lamp,LM,2))
for q in F:
    q.pop('in',None);q.pop('given',None)
    for k in('rough','metal'):q[k]=round(q[k],2)
head=json.dumps({'points':n,'sky':SM,'lamp':LM,'hide':HIDE,**({'laid':json.load(open(HERE+'laid.json'))} if os.path.exists(HERE+'laid.json') else {}),'glows':json.load(open(HERE+'glows.json')),'slate':{'range':[round(R['sky'],4),round(R['lamp'],4)],'about':T['about'].round(4).tolist()},'forms':F},separators=(',',':')).encode();body=struct.pack('<I',len(head))+head;body+=bytes(-len(body)%4);o1=len(body);body+=l1;body+=bytes(-len(body)%4);o2=len(body);body+=l2
body=struct.pack('<III',o1,o2,n)+body;open(D+'near.pack','wb').write(gzip.compress(body,9,mtime=0));print('near.pack',os.path.getsize(D+'near.pack')//1024,'KB','numbers',len(gzip.compress(head,9))//1024,'light',len(gzip.compress(l1+l2,9))//1024,'hides',had)
