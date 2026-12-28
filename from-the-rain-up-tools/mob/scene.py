import bpy,numpy as np,math,sys,mathutils,glob
from grass import clump,ribbon
from place import height
D='/home/claude/rain/data/'
B=lambda p:np.stack([p[...,0],-p[...,2],p[...,1]],-1)
def mat(name,build):
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;nt.nodes.clear();out=nt.nodes.new('ShaderNodeOutputMaterial');build(nt,out);return m
def make(radius=26,samples=32,res=(1280,720),grass=True,sheep=True):
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=samples;S.cycles.use_denoising=True;S.cycles.max_bounces=5;S.cycles.transparent_max_bounces=4;S.render.resolution_x,S.render.resolution_y=res;S.view_settings.view_transform='Raw';S.render.use_persistent_data=True
    # the sky over the pass and the sun in it
    f=np.fromfile(D+'sky.f32',np.float32).reshape(512,1024,3);im=bpy.data.images.new('sky',1024,512,float_buffer=True,alpha=False);im.colorspace_settings.name='Non-Color';im.pixels.foreach_set(np.dstack([f[::-1],np.ones((512,1024,1),np.float32)]).ravel());w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;nt=w.node_tree;e=nt.nodes.new('ShaderNodeTexEnvironment');e.image=im;tc=nt.nodes.new('ShaderNodeTexCoord');mp=nt.nodes.new('ShaderNodeMapping');nt.links.new(tc.outputs['Generated'],mp.inputs['Vector']);nt.links.new(mp.outputs['Vector'],e.inputs['Vector']);nt.links.new(e.outputs[0],nt.nodes['Background'].inputs[0]);mp.inputs['Rotation'].default_value=(0,0,math.radians(SKYTURN))
    s=np.array([.8360,.2940,.4634]);s/=np.linalg.norm(s);L=bpy.data.lights.new('s','SUN');L.energy=1;L.angle=math.radians(.53);L.color=(3.05,2.72,2.16);l=bpy.data.objects.new('s',L);S.collection.objects.link(l);l.rotation_euler=mathutils.Vector((-s[0],s[2],-s[1])).to_track_quat('-Z','Y').to_euler()
    # ground: the photograph, with the little roughness it blurs
    n=360;R=30.;g=np.linspace(-R,R,n+1);X,Z=np.meshgrid(g,g);Y=height(X,Z);rng=np.random.default_rng(3);import cv2;bump=cv2.GaussianBlur(rng.normal(0,1,X.shape).astype(np.float32),(0,0),2.2);Y=Y+bump/bump.std()*.018-.012;V=np.stack([X,Y,Z],-1).reshape(-1,3);i,j=np.meshgrid(np.arange(n),np.arange(n));a=(j*(n+1)+i).ravel();F=np.stack([a,a+n+1,a+n+2,a+1],1);me=bpy.data.meshes.new('g');me.from_pydata(B(V).tolist(),[],F.tolist());uv=me.uv_layers.new(name='UV');lo=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',lo);uv.data.foreach_set('uv',np.stack([V[lo,0]/280+.5,.5-V[lo,2]/280],1).astype(np.float32).ravel());me.polygons.foreach_set('use_smooth',[True]*len(F));G=bpy.data.objects.new('ground',me);S.collection.objects.link(G)
    a=np.fromfile(D+'disc.rgb',np.uint8).reshape(2048,2048,3).astype(np.float32)/255;a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4);a=cv2.GaussianBlur(a,(0,0),3)[::-1]
    import os
    mt_=np.load('mat.npy')[...,::-1] if os.path.exists('mat.npy') else np.ones((8,8,3),np.float32);mt_=mt_/mt_.mean((0,1));mi=bpy.data.images.new('mt',mt_.shape[1],mt_.shape[0],float_buffer=True,alpha=False);mi.colorspace_settings.name='Non-Color';mi.pixels.foreach_set(np.dstack([mt_[::-1],np.ones(mt_.shape[:2]+(1,),np.float32)]).astype(np.float32).ravel());gi=bpy.data.images.new('gr',2048,2048,float_buffer=True,alpha=False);gi.colorspace_settings.name='Non-Color';gi.pixels.foreach_set(np.dstack([a,np.ones((2048,2048,1),np.float32)]).astype(np.float32).ravel())
    def gm(nt,out):
        d=nt.nodes.new('ShaderNodeBsdfDiffuse');t=nt.nodes.new('ShaderNodeTexImage');t.image=gi;m=nt.nodes.new('ShaderNodeVectorMath');m.operation='SCALE';m.inputs['Scale'].default_value=1.15;nt.links.new(t.outputs[0],m.inputs[0]);t2=nt.nodes.new('ShaderNodeTexImage');t2.image=mi;uvn=nt.nodes.new('ShaderNodeTexCoord');sc=nt.nodes.new('ShaderNodeVectorMath');sc.operation='SCALE';sc.inputs['Scale'].default_value=280/3;nt.links.new(uvn.outputs['UV'],sc.inputs[0]);nt.links.new(sc.outputs[0],t2.inputs[0]);m2=nt.nodes.new('ShaderNodeVectorMath');m2.operation='MULTIPLY';nt.links.new(m.outputs[0],m2.inputs[0]);nt.links.new(t2.outputs[0],m2.inputs[1]);nt.links.new(m2.outputs[0],d.inputs[0]);nt.links.new(d.outputs[0],out.inputs[0])
    me.materials.append(mat('g',gm))
    if grass:
        def tm(nt,out):
            oi=nt.nodes.new('ShaderNodeObjectInfo');at=nt.nodes.new('ShaderNodeAttribute');at.attribute_name='tone';m=nt.nodes.new('ShaderNodeVectorMath');m.operation='MULTIPLY';nt.links.new(oi.outputs['Color'],m.inputs[0]);nt.links.new(at.outputs['Color'],m.inputs[1]);d=nt.nodes.new('ShaderNodeBsdfDiffuse');tr=nt.nodes.new('ShaderNodeBsdfTranslucent');mx=nt.nodes.new('ShaderNodeMixShader');mx.inputs[0].default_value=.36;nt.links.new(m.outputs[0],d.inputs[0]);nt.links.new(m.outputs[0],tr.inputs[0]);nt.links.new(d.outputs[0],mx.inputs[1]);nt.links.new(tr.outputs[0],mx.inputs[2]);nt.links.new(mx.outputs[0],out.inputs[0])
        M=mat('t',tm);kinds=[]
        for k in range(4):
            P,K=clump(300,5,40+k);V,F=ribbon(P,.0030);mt=bpy.data.meshes.new('t');mt.from_pydata(B(V).tolist(),[],F.tolist());t=np.tile(np.repeat(np.linspace(0,1,6),2),300);tone=np.repeat(K[:,0]*.5+.75,12)[:,None]*(np.array([.55,.50,.42])*(1-t[:,None])**1.5+np.array([1.0,1.0,1.0])*(1-(1-t[:,None])**1.5))*(1+.35*t[:,None]**3);c=mt.color_attributes.new('tone','FLOAT_COLOR','POINT');c.data.foreach_set('color',np.c_[tone,np.ones(len(V))].astype(np.float32).ravel());mt.materials.append(M);kinds.append(mt)
        q=np.load('grass.npz');r=np.random.default_rng(1);col=bpy.data.collections.new('grass');S.collection.children.link(col)
        for i in np.where(np.hypot(q['x'],q['z'])<radius)[0]:
            o=bpy.data.objects.new('t',kinds[r.integers(4)]);o.location=(q['x'][i],-q['z'][i],q['y'][i]-.02);o.rotation_euler=(0,0,q['rot'][i]);o.scale=(q['s'][i],)*3;o.color=(*(q['c'][i]*2.35),1);col.objects.link(o)
    sh=[]
    if sheep:
        def wm(nt,out):
            at=nt.nodes.new('ShaderNodeAttribute');at.attribute_name='col';d=nt.nodes.new('ShaderNodeBsdfDiffuse');nt.links.new(at.outputs['Color'],d.inputs[0]);nt.links.new(d.outputs[0],out.inputs[0])
        W=mat('w',wm)
        for p in sorted(glob.glob('herd/*.npz')):
            d=np.load(p);me=bpy.data.meshes.new('s');me.from_pydata(B(d['v']).tolist(),[],d['t'].tolist());c=me.color_attributes.new('col','FLOAT_COLOR','POINT');c.data.foreach_set('color',np.c_[d['c'],np.ones(len(d['c']))].astype(np.float32).ravel());me.polygons.foreach_set('use_smooth',[True]*len(d['t']));me.materials.append(W);o=bpy.data.objects.new('s',me);S.collection.objects.link(o);sh.append(o)
    c=bpy.data.cameras.new('c');q=bpy.data.objects.new('c',c);S.collection.objects.link(q);S.camera=q;c.sensor_fit='VERTICAL';c.angle=math.radians(52);c.clip_start=.01
    return S,q,sh,G
SKYTURN=-218
def aim(q,L,tilt=-48,target=(0,.71,0)): # L metres back along the way we come
    a=math.radians(48);p=np.array(target)+np.array([0,math.sin(a),math.cos(a)])*L;q.location=(p[0],-p[2],p[1]);q.rotation_euler=(math.pi/2+math.radians(tilt),0,0)
def show(S,name,exposure=4.2):
    S.render.image_settings.file_format='HDR';S.render.filepath='/tmp/x.hdr';bpy.ops.render.render(write_still=True);import cv2;a=cv2.imread('/tmp/x.hdr',-1);x=np.maximum(a*exposure*.62,0);x=np.clip(x*(x*2.51+.03)/(x*(x*2.43+.59)+.14),0,1);x=np.where(x<.0031,x*12.92,1.055*x**(1/2.4)-.055);cv2.imwrite(f'/home/claude/rain/look/{name}.jpg',(x*255).astype(np.uint8),[1,93]);return a
