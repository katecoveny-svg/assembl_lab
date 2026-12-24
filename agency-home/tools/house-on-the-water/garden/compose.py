# The whole picture, path traced: the true look the live scene is measured against. House-local metres, y away from the viewer, z up.
import sys,math,time,json,os
sys.path.insert(0,'/home/claude/house')
import bpy,mathutils,numpy as np
from mathutils import Vector
CFG=json.loads(sys.argv[1]) if len(sys.argv)>1 else {}
g=lambda k,d:CFG.get(k,d)
t0=time.time()
import house,terrace
import scene
S,obs=scene.build(glass=True)
for o in list(S.objects):
    if o.type=='LIGHT':
        if o.data.type=='SUN':bpy.data.objects.remove(o)
        else:o.data.energy*=g('lamps',.35)
for k in scene.GLOW:
    if k in bpy.data.materials:
        b=next(n for n in bpy.data.materials[k].node_tree.nodes if n.type=='BSDF_PRINCIPLED');b.inputs['Emission Strength'].default_value*=g('lamps',.35)
# sky
W=S.world;N=W.node_tree.nodes;L=W.node_tree.links
for n in list(N):
    if n.type not in('OUTPUT_WORLD','BACKGROUND'):N.remove(n)
bg=next(n for n in N if n.type=='BACKGROUND');e=N.new('ShaderNodeTexEnvironment');e.image=bpy.data.images.load(g('sky','/home/claude/ph/hdr/belfast_sunset_puresky_4k.hdr'))
eye,at,fov,hor,asp=g('cam',[[-13.4,-31,1.65],[-2.2,-2.2,2.2],46,.70,1.6])
th=math.degrees(math.atan2(at[0]-eye[0],at[1]-eye[1]));AZ=g('az',22)+(math.degrees(math.atan2(11.2,28.8))-th)*0
r=math.radians(math.degrees(math.atan2(11.2,28.8))-AZ-90)
tc=N.new('ShaderNodeTexCoord');mp=N.new('ShaderNodeMapping');mp.inputs['Rotation'].default_value=(0,0,r);L.new(tc.outputs['Generated'],mp.inputs[0]);L.new(mp.outputs[0],e.inputs[0]);L.new(e.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=g('ev',.30)
# water
me=bpy.data.meshes.new('sea');me.from_pydata([(-900,-900,0),(900,-900,0),(900,900,0),(-900,900,0)],[],[(0,1,2,3)]);so=bpy.data.objects.new('sea',me);S.collection.objects.link(so);M=bpy.data.materials.new('sea');M.use_nodes=True;nt=M.node_tree
b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(.006,.016,.022,1);b.inputs['Roughness'].default_value=.02;b.inputs['IOR'].default_value=1.33
def noise(sc,det,st,dist,prev=None,ax=(1,1,1)):
    t=nt.nodes.new('ShaderNodeTexCoord');m=nt.nodes.new('ShaderNodeMapping');m.inputs['Scale'].default_value=ax;n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=sc;n.inputs['Detail'].default_value=det;u=nt.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=st;u.inputs['Distance'].default_value=dist
    nt.links.new(t.outputs['Object'],m.inputs[0]);nt.links.new(m.outputs[0],n.inputs['Vector']);nt.links.new(n.outputs[0],u.inputs['Height'])
    if prev:nt.links.new(prev.outputs[0],u.inputs['Normal'])
    return u
u=noise(.55,3,1,.10*g('swell',1),None,(1,.55,1));u=noise(2.6,3,1,.012*g('swell',1),u);nt.links.new(u.outputs[0],b.inputs['Normal']);me.materials.append(M)
# trees
cache={}
def take(a,names):
    f=f'/home/claude/ph/assets/{a}/{a}.blend'
    with bpy.data.libraries.load(f,link=False) as (s,d):d.objects=[n for n in names if n in s.objects]
    return [o for o in d.objects if o]
def put(src,loc,rz=0,sc=1,tilt=(0,0)):
    o=bpy.data.objects.new(src.name+'_i',src.data);o.location=loc;o.rotation_euler=(tilt[0],tilt[1],math.radians(rz));o.scale=(sc,)*3 if np.isscalar(sc) else sc;S.collection.objects.link(o);return o
exec(open(g('plant','/home/claude/ph/plant.py')).read())
print('built',round(time.time()-t0),flush=True)
# camera
cd=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cd);S.collection.objects.link(co);S.camera=co;w=g('w',960);h=round(w/asp);cd.sensor_fit='VERTICAL';cd.angle_y=math.radians(fov);co.location=eye
d=Vector((at[0]-eye[0],at[1]-eye[1],0));co.rotation_euler=d.to_track_quat('-Z','Y').to_euler();cd.shift_y=(hor-.5);cd.clip_end=5000
S.render.resolution_x=w;S.render.resolution_y=h
scene.cycles(S,g('spp',24));S.cycles.max_bounces=6;S.cycles.transparent_max_bounces=16;S.cycles.film_exposure=1
S.render.image_settings.file_format='HDR';out=g('out','/home/claude/ph/out/c');S.render.filepath=out+'.hdr';S.view_settings.view_transform='Standard'
bpy.ops.render.render(write_still=True);print('drawn',round(time.time()-t0),flush=True)
