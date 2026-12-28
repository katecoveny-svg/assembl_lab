# the outside of a merino's fleece from straight above: staple tips crusted with dust, cream wool showing in the cracks. a square that joins to itself. mm
# python3 tips.py SIZE_PX SPP [tile mm]
import bpy,numpy as np,sys,math,time
sys.path.insert(0,'/home/claude/rain/mob')
PX=int(sys.argv[1]);SPP=int(sys.argv[2]);A=float(sys.argv[3]) if len(sys.argv)>3 else 80.;rng=np.random.default_rng(3);t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=SPP;sc.cycles.use_denoising=True;sc.cycles.max_bounces=9;sc.cycles.transmission_bounces=9;sc.cycles.diffuse_bounces=9;sc.cycles.glossy_bounces=6;sc.render.resolution_x=sc.render.resolution_y=PX;sc.cycles_curves.shape='RIBBONS';sc.cycles_curves.subdivisions=1;sc.view_settings.view_transform='Raw'
# staples stand in a loose honeycomb
P=[];g=8.2;nx=round(A/g);ny=round(A/(g*.866))//2*2
for j in range(ny):
    for i in range(nx):P.append(((i+.5*(j%2)+.5)*A/nx+rng.normal(0,1.5),(j+.5)*A/ny+rng.normal(0,1.5)))
P=np.array(P)%A;m=len(P);per=np.array([(a,b) for a in(-A,0,A) for b in(-A,0,A)]);allP=(P[:,None]+per[None]).reshape(-1,2);own=np.repeat(np.arange(m),9)
from scipy.spatial import cKDTree
kd=cKDTree(allP);n=int(A*A*float(sys.argv[4]) if len(sys.argv)>4 else A*A*6);root=rng.uniform(0,A,(n,2));dd,ii=kd.query(root,k=2);st=own[ii[:,0]];ce=allP[ii[:,0]];gap=dd[:,1]-dd[:,0]
top=(88+rng.normal(0,1.1,m))[st]+rng.normal(0,.45,n)-1.7*np.clip(1-gap/2.2,0,1)**1.6;twist=rng.uniform(-.28,.28,m)[st];lean=(rng.normal(0,.09,(m,2))+np.array([-.04,.02]))[st];ph=rng.uniform(0,6.28,m)[st];az=rng.uniform(0,6.28,m)[st];tight=rng.uniform(.84,.97,m)[st];lam=1.9
# finer locks, each drawn to a point
q=int(A/1.75);L_=(np.stack(np.meshgrid(np.arange(q),np.arange(q)),-1).reshape(-1,2)+.5+rng.normal(0,.26,(q*q,2)))*A/q;Lall=(L_[:,None]+per[None]).reshape(-1,2);k2=cKDTree(Lall);jj=k2.query(root)[1];lc=Lall[jj];lk=np.repeat(np.arange(len(L_)),9)[jj];top=top+rng.normal(0,.55,len(L_))[lk];pt=rng.uniform(.18,.60,len(L_))[lk];sway=rng.normal(0,.075,(len(L_),2))[lk]
K=34;u=np.linspace(0,1,K);low=68.;Y=low+(top-low)[:,None]*u[None];r0=root-ce
ez=lambda x:x*x*(3-2*x)
s=ez(np.clip((Y-(top[:,None]-13))/13,0,1));s2=ez(np.clip((Y-(top[:,None]-6.5))/6.5,0,1));base=lc-ce;own_=root-lc
shr=1-(1-tight[:,None])*s;ang=twist[:,None]*s;ca,sa_=np.cos(ang),np.sin(ang)
fx=base[:,:1]+own_[:,:1]*(1-(1-pt[:,None])*s2)+sway[:,:1]*(Y-low)*s;fz=base[:,1:]+own_[:,1:]*(1-(1-pt[:,None])*s2)+sway[:,1:]*(Y-low)*s
X=(fx*ca-fz*sa_)*shr;Z=(fx*sa_+fz*ca)*shr
amp=.24*(1-.7*s);w=6.2832*Y/lam+ph[:,None]+rng.normal(0,.35,n)[:,None];X=X+ce[:,:1]+amp*np.cos(w)*np.cos(az)[:,None]+lean[:,:1]*(Y-low)*.55;Z=Z+ce[:,1:]+amp*np.cos(w)*np.sin(az)[:,None]+lean[:,1:]*(Y-low)*.55
fly=rng.random(n)<.035;X+=fly[:,None]*rng.normal(0,1.4,n)[:,None]*s**2;Z+=fly[:,None]*rng.normal(0,1.4,n)[:,None]*s**2;Y=Y+fly[:,None]*s*rng.uniform(-1,1.5,n)[:,None]
# dust to eight or ten millimetres down, then cream
depth=top[:,None]-Y;du=np.clip(1-(depth-rng.uniform(1.0,4.0,m)[st][:,None])/5.0,0,1);tone=(rng.uniform(.80,1.18,m)[st]*rng.normal(1,.10,n))[:,None,None];C=(np.array([.44,.335,.235])*du[...,None]+np.array([.93,.86,.72])*(1-du[...,None]))*tone
R=np.where(np.arange(K)[None]>=K-2,.028,.044)*rng.uniform(.8,1.2,n)[:,None]
co=np.stack([X,Z*-1.+0,Y],-1)
mar=13;out=[(co,C,R)]
for a in(-A,0,A):
    for b in(-A,0,A):
        if a==0 and b==0:continue
        q=((X[:,-1]+a>-mar)&(X[:,-1]+a<A+mar)&(Z[:,-1]+b>-mar)&(Z[:,-1]+b<A+mar));out.append((co[q]+np.array([a,-b,0]),C[q],R[q]))
co=np.concatenate([o[0] for o in out]).astype(np.float32);C=np.concatenate([o[1] for o in out]);R=np.concatenate([o[2] for o in out]).astype(np.float32);N=len(co);print('fibres',N,'staples',m)
cu=bpy.data.hair_curves.new('w');cu.add_curves([K]*N);cu.points.foreach_set('position',co.ravel());at=cu.attributes.get('radius') or cu.attributes.new('radius','FLOAT','POINT');at.data.foreach_set('value',R.ravel());ac=cu.attributes.new('col','FLOAT_COLOR','POINT');ac.data.foreach_set('color',np.concatenate([np.clip(C,0,1),np.ones((N,K,1))],-1).astype(np.float32).ravel());ob=bpy.data.objects.new('w',cu);sc.collection.objects.link(ob)
ma=bpy.data.materials.new('wool');ma.use_nodes=True;nt=ma.node_tree;nt.nodes.clear();o=nt.nodes.new('ShaderNodeOutputMaterial');b=nt.nodes.new('ShaderNodeBsdfHairPrincipled');b.model='CHIANG';b.parametrization='COLOR';a=nt.nodes.new('ShaderNodeAttribute');a.attribute_name='col';nt.links.new(a.outputs['Color'],b.inputs['Color']);b.inputs['Roughness'].default_value=.42;b.inputs['Radial Roughness'].default_value=.5;b.inputs['IOR'].default_value=1.5
d0=nt.nodes.new('ShaderNodeBsdfDiffuse');nt.links.new(a.outputs['Color'],d0.inputs[0]);tr=nt.nodes.new('ShaderNodeBsdfTranslucent');nt.links.new(a.outputs['Color'],tr.inputs[0]);d=nt.nodes.new('ShaderNodeMixShader');d.inputs[0].default_value=.42;nt.links.new(d0.outputs[0],d.inputs[1]);nt.links.new(tr.outputs[0],d.inputs[2]);mx=nt.nodes.new('ShaderNodeMixShader');mx.inputs[0].default_value=1.0;nt.links.new(b.outputs[0],mx.inputs[1]);nt.links.new(d.outputs[0],mx.inputs[2]);nt.links.new(mx.outputs[0],o.inputs[0]);cu.materials.append(ma)
bpy.ops.mesh.primitive_plane_add(size=A*2,location=(A/2,-A/2,low+4));p=bpy.context.object;pm=bpy.data.materials.new('p');pm.use_nodes=True;pm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.6,.5,.36,1);p.data.materials.append(pm)
import scene as SC,mathutils
f=np.fromfile(SC.D+'sky.f32',np.float32).reshape(512,1024,3);im=bpy.data.images.new('sky',1024,512,float_buffer=True,alpha=False);im.colorspace_settings.name='Non-Color';im.pixels.foreach_set(np.dstack([f[::-1],np.ones((512,1024,1),np.float32)]).ravel());wd=bpy.data.worlds.new('w');sc.world=wd;wd.use_nodes=True;nt=wd.node_tree;e=nt.nodes.new('ShaderNodeTexEnvironment');e.image=im;tc=nt.nodes.new('ShaderNodeTexCoord');mp=nt.nodes.new('ShaderNodeMapping');nt.links.new(tc.outputs['Generated'],mp.inputs['Vector']);nt.links.new(mp.outputs['Vector'],e.inputs['Vector']);nt.links.new(e.outputs[0],nt.nodes['Background'].inputs[0]);mp.inputs['Rotation'].default_value=(0,0,math.radians(SC.SKYTURN))
s_=np.array([.8360,.2940,.4634]);s_/=np.linalg.norm(s_);L=bpy.data.lights.new('s','SUN');L.energy=1;L.angle=math.radians(.53);L.color=(3.05,2.72,2.16);l=bpy.data.objects.new('s',L);sc.collection.objects.link(l);l.rotation_euler=mathutils.Vector((-s_[0],s_[2],-s_[1])).to_track_quat('-Z','Y').to_euler()
c=bpy.data.cameras.new('c');q=bpy.data.objects.new('c',c);sc.collection.objects.link(q);sc.camera=q;q.location=(A/2,-A/2,130);c.type='ORTHO';c.ortho_scale=A;c.clip_start=1;c.clip_end=200
print('built',round(time.time()-t0,1),flush=True);a=SC.show(sc,'tips');np.save('tips.npy',a)
# how high the wool stands at each place, from the points themselves
import cv2
h=np.full((512,512),low,np.float32);q=co.reshape(-1,3);i=np.floor(q[:,0]/A*512).astype(int);j=np.floor(-q[:,1]/A*512).astype(int);k=(i>=0)&(i<512)&(j>=0)&(j<512);np.maximum.at(h,(j[k],i[k]),q[k,2]);h=cv2.GaussianBlur(np.tile(h,(3,3)),(0,0),1.6)[512:1024,512:1024];np.save('tips_h.npy',h);print('height',h.min(),h.mean(),h.max(),'light',a[...,::-1].mean((0,1)),'done',round(time.time()-t0,1))
