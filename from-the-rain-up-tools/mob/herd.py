# builds every sheep of the mob where it stands: python3 herd.py -> herd/NN.npz (v world metres, t, col, crack)
import numpy as np,os,fast_simplification as fs
from sheep import mesh
from coat import coat,normals
from place import height
os.makedirs('herd',exist_ok=True);m=np.load('mob.npz');rng=np.random.default_rng(8)
def ease(x,a,b):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
for i in range(len(m['p'])):
    x,z=m['p'][i];dist=np.hypot(x,z);hero=i==0;h=.0062 if hero else .0105;pose=('graze','up','look','walk')[m['pose'][i]]
    v,t,k,info=mesh(pose,int(m['seed'][i]),float(m['head'][i]) if not hero else .25,h);n=normals(v,t);v=v.astype(np.float64)
    # how woolly: 1 on the body, 0 on the face and the shanks, soft between
    from scipy.sparse import coo_matrix
    N=len(v);e=np.r_[t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]];A=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(N,N)).tocsr();A.data[:]=1;dg=np.asarray(A.sum(1)).ravel();w=(k==0).astype(float);s=w.copy()
    for _ in range(10 if hero else 6):s=A@s/dg
    s=np.minimum(s*1.15,1)*ease(v[:,1],.16,.34);d,cr=coat(v,n,s,i,hero);v2=v+n*d[:,None]
    # colour: dust-grey tips on the back, cream where it is cleaner low down and in front, pale face, dark hooves
    from coat import worley
    p1,_,pr=worley(v*np.array([1.1,.8,1.1]),.027,i+5);q1,_,qr=worley(v,.0115,i+9);tone=rng.uniform(.90,1.10);up=np.clip(n[:,1]*.5+.5,0,1)
    dust=np.array([.262,.214,.160])*tone;clean=np.array([.44,.375,.290])*tone;mixk=np.clip(.30+.55*up+(pr-.5)*.55+(qr-.5)*.3,0,1)[:,None];c=clean*(1-mixk)+dust*mixk;c=c*(1-.36*np.clip(cr,0,1)[:,None])
    face=np.array([.50,.405,.335]);nose=ease(((v-info['H'])@info['f']),.150,.185)[:,None];fc=face*(1-nose)+np.array([.33,.23,.20])*nose;eye=np.minimum(*[np.linalg.norm(v-(info['H']+info['f']*.035+info['up']*.028+sd*info['side']*.055),axis=1) for sd in(-1,1)]);fc=np.where((eye<.0135)[:,None],np.array([.02,.016,.012]),fc);leg=np.array([.36,.30,.235]);hoof=np.array([.07,.06,.05]);bare=np.where((k==1)[:,None],fc,np.where((k==3)[:,None],hoof,leg));c=c*s[:,None]+bare*(1-s[:,None])
    a=m['turn'][i];S=m['sc'][i];ca,sa=np.cos(a),np.sin(a);X=v2*S;W=np.stack([X[:,0]*ca-X[:,2]*sa,X[:,1],X[:,0]*sa+X[:,2]*ca],1);nw=normals(v2,t);nw=np.stack([nw[:,0]*ca-nw[:,2]*sa,nw[:,1],nw[:,0]*sa+nw[:,2]*ca],1)
    # stand on the slope: feet follow the ground, the back stays nearly level
    lift=height(x+W[:,0],z+W[:,2]);mid=height(x,z);f=1-ease(W[:,1],.05,.62)*.72;W[:,1]+=(lift-mid)*f-.018;W+=np.array([x,mid,z])
    if hero:lod=None
    else:
        want=26000 if dist<5 else 12000 if dist<12 else 6000;P,F,co=fs.simplify(W.astype(np.float32),t.astype(np.int32),target_count=want,return_collapses=True) if len(t)>want else (W,t,None)
        from scipy.spatial import cKDTree
        j=cKDTree(W).query(P)[1];W,t,c,cr,nw,s=np.asarray(P,float),F,c[j],cr[j],nw[j],s[j]
    np.savez(f'herd/{i:02d}.npz',v=W.astype(np.float32),t=t.astype(np.int32),c=c.astype(np.float32),cr=cr.astype(np.float32),n=nw.astype(np.float32),wool=s.astype(np.float32));print(i,pose,len(W),len(t),end=' | ')
print()
