# The floor plan in ink, drawn from the same model and through the same camera as the last view of the lab's journey.
import bpy,sys,math,numpy as np,cv2,os
sys.path.insert(0,'/home/claude/house')
import house,everyday,scene,terrace
scene.FIN.update(everyday.FIN_EXTRA)
S,obs=scene.build(glass=True)
for k in everyday.SMOOTH:
    if k in obs:
        for q in obs[k].data.polygons:q.use_smooth=True
for o in list(S.objects):
    if o.type=='LIGHT':bpy.data.objects.remove(o)
S.world.use_nodes=True
for n in S.world.node_tree.nodes:
    if n.type=='BACKGROUND':n.inputs[1].default_value=0
names=sorted(obs);
for i,k in enumerate(names):obs[k].pass_index=i+1
CUT=3.42
def flat(kind):
    M=bpy.data.materials.new(kind);M.use_nodes=True;N=M.node_tree.nodes;L=M.node_tree.links;N.clear();out=N.new('ShaderNodeOutputMaterial');em=N.new('ShaderNodeEmission');L.new(em.outputs[0],out.inputs[0]);g=N.new('ShaderNodeNewGeometry')
    if kind=='nor':
        v=N.new('ShaderNodeVectorMath');v.operation='MULTIPLY_ADD';v.inputs[1].default_value=(.5,.5,.5);v.inputs[2].default_value=(.5,.5,.5);L.new(g.outputs['Normal'],v.inputs[0]);L.new(v.outputs[0],em.inputs[0])
    else:
        s=N.new('ShaderNodeSeparateXYZ');L.new(g.outputs['Position'],s.inputs[0]);oi=N.new('ShaderNodeObjectInfo');m=N.new('ShaderNodeMath');m.operation='DIVIDE';m.inputs[1].default_value=64;L.new(oi.outputs['Object Index'],m.inputs[0]);z=N.new('ShaderNodeMath');z.operation='DIVIDE';z.inputs[1].default_value=4;L.new(s.outputs[2],z.inputs[0]);c=N.new('ShaderNodeCombineColor');L.new(z.outputs[0],c.inputs[0]);L.new(m.outputs[0],c.inputs[1]);c.inputs[2].default_value=.5;L.new(c.outputs[0],em.inputs[0])
    return M
def shoot(name,eye,fov,up,w,h):
    cd=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cd);S.collection.objects.link(co);S.camera=co;cd.sensor_fit='VERTICAL';cd.angle_y=math.radians(fov);co.location=eye;co.rotation_euler=(0,0,math.radians(up));cd.clip_start=eye[2]-CUT;cd.clip_end=200
    S.render.resolution_x=w;S.render.resolution_y=h;S.render.resolution_percentage=100;S.render.engine='CYCLES';c=S.cycles;c.device='CPU';c.samples=1;c.use_denoising=False;c.use_adaptive_sampling=False;c.pixel_filter_type='BOX';c.filter_width=.01;c.max_bounces=0;c.transparent_max_bounces=0;S.view_settings.view_transform='Raw';S.render.image_settings.file_format='HDR';S.render.dither_intensity=0
    r=[]
    for k in('nor','pos'):
        S.view_layers[0].material_override=M[k];p=f'/home/claude/house/plan-{name}-{k}.hdr';S.render.filepath=p;bpy.ops.render.render(write_still=True);r.append(cv2.imread(p,cv2.IMREAD_UNCHANGED)[:,:,::-1])
    np.savez(f'/home/claude/house/plan-{name}.npz',nor=r[0].astype(np.float16),pos=r[1].astype(np.float32),names=np.array(names),eye=np.array(eye),fov=fov,up=up)
M={k:flat(k) for k in('nor','pos')}
if 'wide' in sys.argv:shoot('wide',(-1.6,-2.2,27),40,0,7200,3200)
if 'tall' in sys.argv:shoot('tall',(2.6,-.7,35),46,90,2400,4260)
print('done')
