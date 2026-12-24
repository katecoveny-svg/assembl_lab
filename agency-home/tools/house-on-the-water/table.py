# Lights the laid table (dinner.py) on its own, in the same evening and with the same lamps as the rest of the house.
#   python3 table.py look out.png W H samples "ex,ey,ez" "tx,ty" fov line    a path-traced picture, to judge the arrangement
#   python3 table.py bake 2048 96                                            the light picture of the table top, and light at every corner of the things on it
import sys,re
MODE=sys.argv[1];ARG=sys.argv[2:]
if MODE=='pack':
    exec(open('/home/claude/house/table_pack.py').read());sys.exit()
src=open('/home/claude/house/bake3.py').read()
def cut(a,b):i=src.index(a);return src[i:src.index(b,i)]
sys.argv=['bake3.py','64','8']
A=cut('import bpy','# Soft things carry their light at their corners').replace('import house,everyday','import house,everyday,dinner').replace('scene.FIN.update(everyday.FIN_EXTRA)','scene.FIN.update(everyday.FIN_EXTRA);scene.FIN.update(dinner.FIN_DINNER)')
PART_B=cut('bpy.ops.mesh.primitive_plane_add(size=900','V_=[]   # what carries');PART_C=cut('GL=[bpy.data.materials[k]','VL={}')
exec(A)
import dinner
from dinner import TABLE,FLAMES,X0,X1,Y0,Y1
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import random;rr=random.Random(3)
DIN={k:o for k,o in obs.items() if k.startswith('d_')}
for o in DIN.values():
    m=o.data
    for q in m.polygons:q.use_smooth=True
    try:m.set_sharp_from_angle(angle=math.radians(50))
    except Exception:pass
exec(PART_B)
exec(PART_C)
S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.use_adaptive_sampling=False;S.cycles.max_bounces=7;S.cycles.diffuse_bounces=5;S.cycles.sample_clamp_indirect=4
CAND=[]
for x,y,z,h in FLAMES:
    d=bpy.data.lights.new('flame','POINT');d.energy=2.6;d.color=(1,.50,.17);d.shadow_soft_size=.007;o=bpy.data.objects.new('flame',d);o.location=(x,y,z+h*.55);S.collection.objects.link(o);CAND.append(o);lights.append(o)
log('scene ready',len(DIN),'dinner finishes')
def crystal():
    M=bpy.data.materials['d_crystal'];N=M.node_tree.nodes;L=M.node_tree.links
    for n in list(N):
        if n.type!='OUTPUT_MATERIAL':N.remove(n)
    t=N.new('ShaderNodeBsdfTransparent');g=N.new('ShaderNodeBsdfGlossy');g.inputs['Roughness'].default_value=.02;f=N.new('ShaderNodeLayerWeight');f.inputs[0].default_value=.28;x=N.new('ShaderNodeMixShader');L.new(f.outputs['Fresnel'],x.inputs[0]);L.new(t.outputs[0],x.inputs[1]);L.new(g.outputs[0],x.inputs[2]);L.new(x.outputs[0],next(n for n in N if n.type=='OUTPUT_MATERIAL').inputs[0])
if MODE=='look':
    crystal();W_,H_,n=int(ARG[1]),int(ARG[2]),int(ARG[3]);e=Vector_=None
    from mathutils import Vector
    e=[float(v) for v in ARG[4].split(',')];t=[float(v) for v in ARG[5].split(',')];fov=float(ARG[6]);line=float(ARG[7])
    for x,y,z,h in FLAMES:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=1,location=(x,y,z+h*.5));o=bpy.context.object;o.scale=(.0055,.0055,h*.5);M=bpy.data.materials.new('fl');M.use_nodes=True;b=next(q for q in M.node_tree.nodes if q.type=='BSDF_PRINCIPLED');b.inputs['Emission Color'].default_value=(1,.62,.25,1);b.inputs['Emission Strength'].default_value=30;o.data.materials.append(M);o.visible_diffuse=False
    lamps(True);bg.inputs[1].default_value=EV
    c=bpy.data.cameras.new('c');co_=bpy.data.objects.new('c',c);S.collection.objects.link(co_);S.camera=co_;co_.location=e
    co_.rotation_euler=(math.pi/2,0,math.atan2(-(t[0]-e[0]),t[1]-e[1]));c.sensor_fit='VERTICAL';c.angle_y=math.radians(fov);c.shift_y=line-.5;c.clip_start=.05
    S.render.resolution_x=W_;S.render.resolution_y=H_;S.render.resolution_percentage=100;S.cycles.samples=n;S.cycles.use_denoising=True;S.render.image_settings.file_format='OPEN_EXR';S.render.filepath='/tmp/look.exr';S.render.film_transparent=False
    S.view_settings.view_transform='Raw' if False else S.view_settings.view_transform
    bpy.ops.render.render(write_still=True);log('looked')
    import cv2
    im=bpy.data.images.load('/tmp/look.exr');a=np.empty(W_*H_*4,np.float32);im.pixels.foreach_get(a);a=a.reshape(H_,W_,4)[::-1,:,:3]
    # the page's own exposure and indoor colour balance
    x=a*1.12*np.array([.91,1.02,1.23],np.float32);pk=x.max(2,keepdims=True);sp=1-.62;to=np.where(pk>.62,1-sp*sp/(pk-.62+sp),pk);y=x*(to/np.maximum(pk,1e-4));s=np.clip((pk-1.4)/5.6,0,1);s=s*s*(3-2*s)*.22;y=y*(1-s)+to*s
    y=np.where(y<=.0031308,y*12.92,1.055*np.maximum(y,1e-6)**(1/2.4)-.055);cv2.imwrite(ARG[0],np.clip(y*255+.5,0,255).astype(np.uint8)[:,:,::-1],[1,93]);sys.exit()
if MODE=='bake':
    WIDE,SPP_=int(ARG[0]),int(ARG[1]);TALL=round(WIDE*704/2048);import bmesh,os
    # The runner's flat part is carried by the picture of the table top, like the boards under it.
    bm=bmesh.new();bm.from_mesh(obs['cloth'].data);bmesh.ops.delete(bm,geom=[f for f in bm.faces if all(5.49<v.co.x<8.51 and .3<v.co.y<.75 and v.co.z>TABLE+.0020 and v.co.z<TABLE+.004 for v in f.verts)],context='FACES');bm.to_mesh(obs['cloth'].data);bm.free()
    m=bpy.data.meshes.new('top');z=TABLE+.0004;m.from_pydata([(X0,Y0,z),(X1,Y0,z),(X1,Y1,z),(X0,Y1,z)],[],[(0,1,2,3)]);u=m.uv_layers.new(name='uv')
    for l,q in zip(m.loops,((0,0),(1,0),(1,1),(0,1))):u.data[l.index].uv=q
    top=bpy.data.objects.new('top',m);S.collection.objects.link(top);M=bpy.data.materials.new('top');M.use_nodes=True;b=next(n for n in M.node_tree.nodes if n.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(.40,.255,.155,1);b.inputs['Roughness'].default_value=.6;m.materials.append(M)
    tex=M.node_tree.nodes.new('ShaderNodeTexImage');M.node_tree.nodes.active=tex;tex.select=True
    DIN['d_crystal'].hide_render=True
    for k in('d_steel','d_brass'):next(n for n in bpy.data.materials[k].node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Metallic'].default_value=0
    S.render.bake.use_pass_direct=True;S.render.bake.use_pass_indirect=True;S.render.bake.use_pass_color=False;S.render.bake.margin=0;S.cycles.use_denoising=False;Q={}
    def picture(w,h,n):
        im=bpy.data.images.new('t',w,h,float_buffer=True);im.colorspace_settings.name='Non-Color';tex.image=im;only(top);S.render.bake.target='IMAGE_TEXTURES';S.cycles.samples=n;bpy.ops.object.bake(type='DIFFUSE');a=np.empty(w*h*4,np.float32);im.pixels.foreach_get(a);return a.reshape(h,w,4)[:,:,:3].copy()   # row 0 is the water side
    BAKED=[k for k in DIN if k!='d_crystal'];RAYS=int(os.environ.get('RAYS',380))
    for name,on in(('sky',False),('lamp',True)):
        lamps(on);bg.inputs[1].default_value=0 if on else EV
        for k in DIN:DIN[k].hide_render=k=='d_crystal'
        Q['laid_'+name]=picture(WIDE,TALL,SPP_ if on else max(24,SPP_*2//3));log(name,'laid',np.percentile(Q['laid_'+name],[1,50,99,100]))
        S.render.bake.target='VERTEX_COLORS';S.cycles.samples=RAYS
        for k in BAKED:
            m=DIN[k].data
            if 'bake' not in m.color_attributes:m.color_attributes.new('bake','FLOAT_COLOR','POINT')
            m.color_attributes.active_color=m.color_attributes['bake'];m.color_attributes.render_color_index=list(m.color_attributes.keys()).index('bake');only(DIN[k]);bpy.ops.object.bake(type='DIFFUSE');a=np.empty(len(m.vertices)*4,np.float32);m.color_attributes['bake'].data.foreach_get('color',a);Q[f'{k}_{name}']=a.reshape(-1,4)[:,:3].copy()
        log(name,'corners done')
        # the same table before anything is laid
        for k in DIN:DIN[k].hide_render=True
        for o in CAND:o.hide_render=True
        Q['bare_'+name]=picture(WIDE//4,TALL//4,SPP_);log(name,'bare')
    for k in DIN:
        m=DIN[k].data;n=len(m.vertices);c=np.empty(n*3,np.float32);m.vertices.foreach_get('co',c);nn=np.empty(n*3,np.float32);m.vertices.foreach_get('normal',nn);m.calc_loop_triangles();t=np.empty(len(m.loop_triangles)*3,np.int32);m.loop_triangles.foreach_get('vertices',t);tn=np.empty(n*4,np.float32);m.color_attributes['tone'].data.foreach_get('color',tn)
        Q[k+'_p']=c.reshape(-1,3);Q[k+'_n']=nn.reshape(-1,3);Q[k+'_t']=t.reshape(-1,3);Q[k+'_c']=tn.reshape(-1,4)[:,:3];Q[k+'_w']=dinner.when(k)
    np.savez(f'/home/claude/house/table{WIDE}.npz',flames=np.array(FLAMES),**Q);log('saved')
