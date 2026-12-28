# what lies between the tussocks: short dry grass, straw, hawkweed, moss, chips of schist. 3 m square, joins to itself; seen from straight above
import bpy,numpy as np,math,mathutils,cv2,sys
from scene import B,mat
A=3.0;r=np.random.default_rng(12)
import scene
D=scene.D
S,q,sh,G=scene.make(grass=False,sheep=False,samples=int(sys.argv[1]) if len(sys.argv)>1 else 48,res=(int(sys.argv[2]),)*2 if len(sys.argv)>2 else (2048,2048));bpy.data.objects.remove(G)
from scipy.ndimage import gaussian_filter
def field(n,s,seed):f=gaussian_filter(np.random.default_rng(seed).normal(0,1,(n,n)),s,mode='wrap');return f/f.std()
N=256;cover=field(N,9,1)+.7*field(N,3.2,2);wet=field(N,12,3)+.5*field(N,4,4);rough=field(N,2.0,5)
at=lambda F,p:F[(np.floor(p[:,1]/A*N).astype(int))%N,(np.floor(p[:,0]/A*N).astype(int))%N]
def add(V,F,C,wrap=.16):
    # copy whatever stands near an edge to the far side too
    pass
P=[];T=[];C=[];nv=0
def put(v,f,c):
    global nv
    P.append(v);T.append(f+nv);C.append(c);nv+=len(v)
def copies(root):
    o=[np.zeros(2)];m=.22;ex=[0]+([A] if root[0]<m else [])+([-A] if root[0]>A-m else []);ez=[0]+([A] if root[1]<m else [])+([-A] if root[1]>A-m else []);return [(a,b) for a in ex for b in ez]
def blades(root,L,az,lean,bend,w,col,seg=3):
    n=len(root);keep=[(i,o) for i in range(n) for o in copies(root[i])];idx=np.array([k[0] for k in keep]);off=np.array([k[1] for k in keep]);root,L,az,lean,bend,w,col=root[idx]+off,L[idx],az[idx],lean[idx],bend[idx],w[idx],col[idx];n=len(root)
    p=np.c_[root[:,0],np.zeros(n),root[:,1]];pts=[p];d=np.c_[np.cos(az),np.zeros(n),np.sin(az)]
    for j in range(seg):th=np.minimum(lean+bend*(j+.5)/seg,1.62);p=p+(np.sin(th)[:,None]*d+np.cos(th)[:,None]*np.array([0,1,0]))*(L/seg)[:,None];p=p*np.array([1,0,1])+np.array([0,1,0])*np.maximum(p[:,1:2],.002+.004*r.random((n,1)));pts.append(p)
    Q=np.stack(pts,1);side=np.c_[-np.sin(az),np.zeros(n),np.cos(az)];t=np.linspace(0,1,seg+1)[None,:,None];W=w[:,None,None]*(1-.7*t**2);v=np.stack([Q-side[:,None]*W/2,Q+side[:,None]*W/2],2).reshape(-1,3);b=np.arange(n)[:,None]*(seg+1)*2;tt=[]
    for j in range(seg):a=b+j*2;tt.append(np.concatenate([a,a+1,a+2],1));tt.append(np.concatenate([a+1,a+3,a+2],1))
    c=np.repeat(np.repeat(col[:,None],seg+1,1)*(.62+.5*t),2,1).reshape(-1,3);put(v,np.concatenate(tt),c)
def rnd(n):return np.c_[r.uniform(0,A,n),r.uniform(0,A,n)]
# short grass in little tufts
c0=rnd(5200);c0=c0[at(cover,c0)>-.75+r.normal(0,.4,len(c0))];k=r.integers(9,26,len(c0));root=np.repeat(c0,k,0)+r.normal(0,.013,(k.sum(),2));n=len(root);tone=np.repeat(r.random(len(c0)),k);g=np.clip(np.repeat(at(wet,c0),k)*.28+.22,0,.8)*(r.random(n)<.7)
straw=np.array([.36,.270,.145]);green=np.array([.150,.150,.066]);pale=np.array([.50,.40,.25]);col=(straw*(1-g[:,None])+green*g[:,None])*(.72+.5*tone[:,None])*r.uniform(.8,1.2,(n,1));pl=r.random(n)<.12;col[pl]=pale*r.uniform(.7,1.1,(pl.sum(),1))
blades(root,np.repeat(r.uniform(.035,.105,len(c0)),k)*r.uniform(.6,1.2,n),r.uniform(0,2*np.pi,n),r.uniform(.05,.8,n),r.uniform(.2,1.7,n),r.uniform(.0014,.0026,n),col)
# straw lying about
n=17000;blades(rnd(n),r.uniform(.03,.14,n),r.uniform(0,2*np.pi,n),r.uniform(1.35,1.58,n),r.uniform(-.1,.2,n),r.uniform(.0012,.0028,n),np.array([.43,.34,.21])*r.uniform(.5,1.15,(n,1)),2);print('blades',nv)
# hawkweed: flat grey-green rosettes
n=150;c=rnd(n);c=c[at(cover,c)<.9]
for p in c:
    m=r.integers(6,11);R=r.uniform(.025,.055);a0=r.uniform(0,6.3);root=np.repeat(p[None],m,0);blades(root,R*r.uniform(.8,1.2,m),a0+np.arange(m)/m*2*np.pi+r.normal(0,.15,m),r.uniform(1.15,1.4,m),r.uniform(.1,.35,m),np.full(m,R*.30),np.array([.20,.215,.145])*r.uniform(.7,1.15,(m,1)),4)
# chips of schist
import trimesh
for p in rnd(210):
    if at(cover,p[None])[0]>.5:continue
    s=r.uniform(.006,.030)*(1 if r.random()<.93 else 2.0);t=trimesh.creation.icosphere(1);v=t.vertices*(1+r.normal(0,.16,(len(t.vertices),1)));a=r.uniform(0,6.3);v=v*np.array([1.25,.42,.9])*s;v=np.c_[v[:,0]*np.cos(a)-v[:,2]*np.sin(a),v[:,1]+s*.18,v[:,0]*np.sin(a)+v[:,2]*np.cos(a)]
    for o in copies(p):put(v+np.array([p[0]+o[0],0,p[1]+o[1]]),t.faces.copy(),np.tile(np.array([.215,.195,.165])*r.uniform(.55,1.2),(len(v),1)))
V=np.concatenate(P);F=np.concatenate(T);K=np.concatenate(C);print(len(V),len(F))
def obj(V,F,K,name):
    me=bpy.data.meshes.new(name);v=B(V).astype(np.float32);me.vertices.add(len(v));me.vertices.foreach_set('co',v.ravel());me.loops.add(F.size);me.loops.foreach_set('vertex_index',F.astype(np.int32).ravel());me.polygons.add(len(F));me.polygons.foreach_set('loop_start',np.arange(len(F))*3);me.polygons.foreach_set('loop_total',np.full(len(F),3));me.update(calc_edges=True)
    c=me.color_attributes.new('col','FLOAT_COLOR','POINT');c.data.foreach_set('color',np.c_[K,np.ones(len(K))].astype(np.float32).ravel())
    def m(nt,out):
        at_=nt.nodes.new('ShaderNodeAttribute');at_.attribute_name='col';d=nt.nodes.new('ShaderNodeBsdfDiffuse');tr=nt.nodes.new('ShaderNodeBsdfTranslucent');mx=nt.nodes.new('ShaderNodeMixShader');mx.inputs[0].default_value=.28 if name=='g' else 0;nt.links.new(at_.outputs['Color'],d.inputs[0]);nt.links.new(at_.outputs['Color'],tr.inputs[0]);nt.links.new(d.outputs[0],mx.inputs[1]);nt.links.new(tr.outputs[0],mx.inputs[2]);nt.links.new(mx.outputs[0],out.inputs[0])
    me.materials.append(mat(name,m));o=bpy.data.objects.new(name,me);S.collection.objects.link(o);return o
obj(V,F,K,'g')
# the soil under it all, with moss; three tiles across so its light is right at the edges
M=768;g=np.linspace(-A,2*A,M+1);X,Z=np.meshgrid(g,g);p=np.c_[X.ravel(),Z.ravel()];up=lambda F:cv2.remap(np.tile(F,(1,1)).astype(np.float32),((p[:,0]/A*N)%N).astype(np.float32).reshape(M+1,M+1),((p[:,1]/A*N)%N).astype(np.float32).reshape(M+1,M+1),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP).ravel()
rr,ww=up(rough),up(wet);y=rr*.0035-.001;soil=np.array([.150,.112,.075]);moss=np.array([.105,.100,.048]);mm=np.clip(ww*.6-.25,0,1)[:,None];K2=(soil*(1-mm)+moss*mm)*(1+.14*rr[:,None]);i,j=np.meshgrid(np.arange(M),np.arange(M));a=(j*(M+1)+i).ravel();obj(np.c_[p[:,0],y,p[:,1]],np.concatenate([np.stack([a,a+M+1,a+M+2],1),np.stack([a,a+M+2,a+1],1)]),K2,'soil')
q.location=(A/2,-A/2,3);q.rotation_euler=(0,0,0);q.data.type='ORTHO';q.data.ortho_scale=A;q.data.sensor_fit='AUTO'
a=scene.show(S,'mat');np.save('mat.npy',a);print('mean',a[...,::-1].mean((0,1)),'std',a.std())
