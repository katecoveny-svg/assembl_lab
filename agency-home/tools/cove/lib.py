import bpy,math,numpy as np,os,sys,time
from mathutils import Vector,Matrix,Euler
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
def W(x,y,z): return Vector((x,-z,y))   # web coords (y up, -z forward) to Blender
def bring(asset,names):
    f=os.path.abspath(f'as/{asset}/{asset}.blend')
    with bpy.data.libraries.load(f) as (a,b): b.objects=[n for n in names if n in a.objects]
    return [o for o in b.objects if o]
def world(hdr,rot=0,strength=1.0):
    w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;n=w.node_tree.nodes;l=w.node_tree.links
    bg=n.get('Background') or n.new('ShaderNodeBackground');out=n.get('World Output') or n.new('ShaderNodeOutputWorld')
    e=n.new('ShaderNodeTexEnvironment');e.image=bpy.data.images.load(os.path.abspath(hdr));m=n.new('ShaderNodeMapping');t=n.new('ShaderNodeTexCoord')
    m.inputs['Rotation'].default_value=(0,0,rot);l.new(t.outputs['Generated'],m.inputs['Vector']);l.new(m.outputs['Vector'],e.inputs['Vector']);l.new(e.outputs['Color'],bg.inputs['Color']);bg.inputs['Strength'].default_value=strength;l.new(bg.outputs[0],out.inputs[0])
def cycles(w,h,spp,film=False,view='AgX',look='AgX - Medium High Contrast',exposure=0.0):
    S.render.engine='CYCLES';c=S.cycles;c.device='CPU';c.samples=spp;c.use_adaptive_sampling=True;c.adaptive_threshold=.03;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE'
    c.max_bounces=6;c.diffuse_bounces=3;c.glossy_bounces=2;c.transmission_bounces=3;c.transparent_max_bounces=12;c.sample_clamp_indirect=4;c.caustics_reflective=c.caustics_refractive=False
    S.render.resolution_x=w;S.render.resolution_y=h;S.render.resolution_percentage=100;S.render.film_transparent=film;S.render.threads_mode='AUTO';S.render.use_persistent_data=True
    S.view_settings.view_transform=view
    try: S.view_settings.look=look
    except Exception as e: print('look',e)
    S.view_settings.exposure=exposure
def cam(pos,target,fov,sx=0,sy=0):
    d=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',d);S.collection.objects.link(o);o.location=pos;o.rotation_euler=(Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler();d.sensor_fit='VERTICAL';d.angle=math.radians(fov);d.clip_end=6000;d.clip_start=.02;S.camera=o;return o
def shoot(p,fmt='PNG'):
    S.render.image_settings.file_format=fmt;S.render.image_settings.color_mode='RGBA' if S.render.film_transparent else 'RGB';S.render.filepath=os.path.abspath(p);t=time.time();bpy.ops.render.render(write_still=True);print('SHOT',p,round(time.time()-t),'s',flush=True)
