# light on the mob and on the ground round it, traced once: python3 bakemob.py mob|ground26|ground60
import sys,time,cv2,fast_simplification as fs
from scene import *
from scipy.spatial import cKDTree
what=sys.argv[1]
if what=='mob':
    S,q,sh,G=make(radius=27,samples=1);[bpy.data.objects.remove(o) for o in sh]
    V=[];T=[];C=[];W=[];n=0;hero=0
    for i,p in enumerate(sorted(glob.glob('herd/*.npz'))):
        d=np.load(p);v,t,c,w=d['v'],d['t'],d['c'],d['wool'];r=np.hypot(v[:,0].mean(),v[:,2].mean());want=92000 if i==0 else 9000 if r<6 else 4600 if r<13 else 2400
        P,F=fs.simplify(v,t,target_count=want);j=cKDTree(v).query(P)[1];V.append(P);T.append(F+n);C.append(c[j]);W.append(w[j]);n+=len(P);
        if i==0:hero=len(F);print('hero',len(P),len(F))
    V=np.concatenate(V).astype(np.float32);T=np.concatenate(T).astype(np.int32);C=np.concatenate(C);W=np.concatenate(W);print('mob',len(V),len(T))
    me=bpy.data.meshes.new('mob');me.from_pydata(B(V).tolist(),[],T.tolist());me.polygons.foreach_set('use_smooth',[True]*len(T));me.color_attributes.new('light','FLOAT_COLOR','POINT');a=me.color_attributes.new('col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.c_[C,np.ones(len(C))].astype(np.float32).ravel())
    def wm(nt,out):
        at=nt.nodes.new('ShaderNodeAttribute');at.attribute_name='col';d=nt.nodes.new('ShaderNodeBsdfDiffuse');nt.links.new(at.outputs['Color'],d.inputs[0]);nt.links.new(d.outputs[0],out.inputs[0])
    me.materials.append(mat('w',wm));o=bpy.data.objects.new('mob',me);S.collection.objects.link(o);me.color_attributes.active_color_index=0;me.color_attributes.render_color_index=0
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;S.cycles.samples=int(sys.argv[2]) if len(sys.argv)>2 else 192;S.cycles.use_denoising=False;S.render.bake.target='VERTEX_COLORS';S.render.bake.use_pass_color=False;S.render.bake.use_pass_direct=True;S.render.bake.use_pass_indirect=True;t=time.time();bpy.ops.object.bake(type='DIFFUSE');print('baked',time.time()-t)
    L=np.empty(len(V)*4,np.float32);me.color_attributes['light'].data.foreach_get('color',L);L=L.reshape(-1,4)[:,:3];print('light',L.mean(0),L.max(0));np.savez('mob_lit.npz',v=V,t=T,c=C,w=W,l=L,hero=hero)
else:
    R=float(what[6:])/2;S,q,sh,G=make(radius=min(27,R+3),samples=1);N=int(sys.argv[3]) if len(sys.argv)>3 else 1024
    me=G.data;uv=me.uv_layers.new(name='bake');lo=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',lo);co=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3)[lo];uv.data.foreach_set('uv',np.stack([co[:,0]/(2*R)+.5,co[:,1]/(2*R)+.5],1).astype(np.float32).ravel());me.uv_layers.active=uv
    im=bpy.data.images.new('b',N,N,float_buffer=True,alpha=False);im.colorspace_settings.name='Non-Color';nt=me.materials[0].node_tree;nd=nt.nodes.new('ShaderNodeTexImage');nd.image=im;nt.nodes.active=nd;nd.select=True
    for x in nt.nodes:
        if x.type=='TEX_IMAGE' and x!=nd and not x.inputs[0].is_linked:u=nt.nodes.new('ShaderNodeUVMap');u.uv_map='UV';nt.links.new(u.outputs[0],x.inputs[0])
        if x.type=='TEX_COORD':
            u=nt.nodes.new('ShaderNodeUVMap');u.uv_map='UV'
            for l in list(x.outputs['UV'].links):nt.links.new(u.outputs[0],l.to_socket)
    bpy.ops.object.select_all(action='DESELECT');G.select_set(True);bpy.context.view_layer.objects.active=G;S.cycles.samples=int(sys.argv[2]);S.cycles.use_denoising=False;S.render.bake.use_pass_color=False;S.render.bake.margin=0;t=time.time();bpy.ops.object.bake(type='DIFFUSE');print('baked',time.time()-t)
    a=np.empty(N*N*4,np.float32);im.pixels.foreach_get(a);a=a.reshape(N,N,4)[::-1,:,:3].astype(np.float32);np.save(f'{what}.npy',a);print(a.mean((0,1)),a.max());cv2.imwrite(f'/home/claude/rain/look/{what}.jpg',np.clip((a[...,::-1]/1.2)**.45*255,0,255).astype(np.uint8))
