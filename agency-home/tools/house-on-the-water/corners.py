# only the light that sits at corners: walls, ground, trunks (the house and the garden stand round them)
import sys,json;sys.path[:0]=['/home/claude/ph','/home/claude/house'];SIZE=sys.argv[1];SPP=int(sys.argv[2])
sys.argv=['x',json.dumps({'az':28,'ev':.415,'lamps':1.1,'garden':16.6,'north':8})]
src=open('/home/claude/ph/compose.py').read();exec(src[:src.index('# camera')])
import land
for o in list(S.objects):
    if o.name.split('.')[0] in('ground','far'):bpy.data.objects.remove(o)
wall_o=land.walls();soil_o=land.soil();TRUNK=[o for o in S.objects if o.name.startswith('trunk_')]
wo=land.mesh('walls',wall_o,(.33,.325,.315),.7);so=land.mesh('soil',soil_o,(.045,.040,.030),.95);so.data.materials[0].use_backface_culling=False
def solid_copy(o):
    x=o.matrix_world.translation.x;cut_=.30 if x<-10 and x>-26 else .12
    m=o.data.copy();m.transform(o.matrix_world);n=bpy.data.objects.new('t_'+o.name,m);S.collection.objects.link(n);d=n.modifiers.new('d','DECIMATE');d.ratio=cut_;q=bpy.data.meshes.new_from_object(n.evaluated_get(bpy.context.evaluated_depsgraph_get()));n.modifiers.clear();n.data=q;bpy.data.objects.remove(o);return n
bpy.context.view_layer.update();V_=[wo,so]+[solid_copy(o) for o in TRUNK]
ST={}
for o in [o for o in S.objects if o.name.startswith('stem_')]:ST.setdefault(o.name.split('.')[0],[]).append(o)
for k,l_ in ST.items():
    for x in bpy.context.selected_objects:x.select_set(False)
    for o in l_:o.select_set(True)
    bpy.context.view_layer.objects.active=l_[0]
    if len(l_)>1:bpy.ops.object.join()
    V_.append(bpy.context.view_layer.objects.active)
GL=[bpy.data.materials[k] for k in scene.GLOW if k in bpy.data.materials];lights=[o for o in S.objects if o.type=='LIGHT']
def lamps(on):
    for m in GL:
        b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
        if 'was' not in m:m['was']=b.inputs['Emission Strength'].default_value
        b.inputs['Emission Strength'].default_value=m['was'] if on else 0
    for o in lights:o.hide_render=not on
def only(o):
    for x in bpy.context.selected_objects:x.select_set(False)
    o.select_set(True);bpy.context.view_layer.objects.active=o
scene.cycles(S,SPP,False);S.cycles.use_adaptive_sampling=False;S.render.bake.use_pass_direct=True;S.render.bake.use_pass_indirect=True;S.render.bake.use_pass_color=False;VL={}
for name,on in(('sky',False),('lamp',True)):
    lamps(on);bg.inputs[1].default_value=0 if on else .415;S.render.bake.target='VERTEX_COLORS';S.cycles.samples=SPP
    for i,o in enumerate(V_):
        m=o.data
        if 'bake' not in m.color_attributes:m.color_attributes.new('bake','FLOAT_COLOR','POINT')
        m.color_attributes.active_color=m.color_attributes['bake'];m.color_attributes.render_color_index=list(m.color_attributes.keys()).index('bake');only(o);bpy.ops.object.bake(type='DIFFUSE');a=np.empty(len(m.vertices)*4,np.float32);m.color_attributes['bake'].data.foreach_get('color',a);VL[(i,name)]=a.reshape(-1,4)[:,:3]
# the strip of light under the deck is even along the wall it falls on; evened out here so no grain of the tracing shows
w_p=np.array([p for p in wall_o['p']]);kk=np.abs(w_p[:,1]+6.05)<.3
for name in('sky','lamp'):
    a=VL[(0,name)];b=a.copy();idx=np.nonzero(kk)[0]
    for z_ in np.unique(w_p[idx,2].round(3)):
        for y_ in np.unique(w_p[idx,1].round(3)):
            j=idx[(w_p[idx,2].round(3)==z_)&(w_p[idx,1].round(3)==y_)]
            for q in j:n_=j[np.abs(w_p[j,0]-w_p[q,0])<1.6];b[q]=np.median(a[n_],0) if name=='lamp' else a[n_].mean(0)
    VL[(0,name)]=b
O={}
for i,o in enumerate(V_):
    m=o.data;m.calc_loop_triangles();n=len(m.loop_triangles);tv=np.empty(n*3,np.int32);m.loop_triangles.foreach_get('vertices',tv);tl_=np.empty(n*3,np.int32);m.loop_triangles.foreach_get('loops',tl_);c=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',c);nn=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('normal',nn)
    O[f'p{i}']=c.reshape(-1,3);O[f'n{i}']=nn.reshape(-1,3);O[f't{i}']=tv.reshape(-1,3);O[f's{i}']=VL[(i,'sky')];O[f'l{i}']=VL[(i,'lamp')];O[f'name{i}']=o.name
    if i<2:q=(wall_o,soil_o)[i];O[f'n{i}']=np.array(q['n'],np.float32);O[f'k{i}']=np.array(q['t'],np.float32);O[f'u{i}']=np.array(q['u'],np.float32)
    else:
        u=np.empty(len(m.loops)*2,np.float32);m.uv_layers[0].data.foreach_get('uv',u);O[f'lu{i}']=u.reshape(-1,2)[tl_]
np.savez(f'/home/claude/house/corners{SIZE}.npz',**O);print('corners',len(V_),round(time.time()-t0))
