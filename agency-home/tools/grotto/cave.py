from lib import *
import glob
exec(open('cove.py').read().split('# ---------- the cove')[0].split('# ---------- noise')[1])
SUNLON,SUNEL=14.0,7.0
def tex(asset,key): return [p for p in glob.glob(f'as/{asset}/**/*',recursive=True) if key in os.path.basename(p).lower() and p.lower().endswith(('jpg','png','exr'))][0]
import cv2
os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
def height_map(asset,key='diff'):
    i=cv2.imread(tex(asset,key),cv2.IMREAD_UNCHANGED).astype(np.float32);i=i if i.ndim==2 else i.mean(-1);i=cv2.resize(i,(1024,1024),interpolation=cv2.INTER_AREA);i=cv2.GaussianBlur(i,(0,0),2);return (i-i.mean())/i.std()
hA=height_map('marble_cliff_03','disp');hB=height_map('rock_boulder_dry','disp')
def smp(h,u,v): return cv2.remap(h,(u%1*1024).astype(np.float32),(v%1*1024).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
START=-.83;ARC=math.pi+1.66
STAL=[]
_r=np.random.default_rng(11)
for i in range(105):
    a=_r.normal(math.pi/2,.62);t=_r.random()**1.5;STAL.append((a,-3.2+t*24,_r.uniform(.14,.36),_r.uniform(.35,1.25 if t<.12 else 2.0)))
def shape(s,t,fine=True):
    """s across 0..1, t depth 0..1 (mouth to back): the inside of the cave in web metres"""
    a=START+s*ARC;z0=34*t**1.35;u=8*a
    lip=2.6*(fbm(u*.4,np.zeros_like(u)+3,2,21)-.45)
    z=-4+lip*np.exp(-z0/3)+z0
    big=fbm(u*.33,z*.16,4,31)-.46;mid=fbm(u*.9,z*.55,4,41)-.46
    r=5.9+z0*.40+4.6*big+1.9*mid
    r=r*np.where(t>.86,np.sqrt(np.clip(1-((t-.86)/.14)**2,0,1))*.98+.02,1)
    r=r+1.0*np.exp(-z0/.7)
    # ribs and hollows of flowstone running down the walls, then scanned stone relief
    r=r-.55*np.abs(fbm(u*1.7,z*.42,3,51)-.46)*2*(.35+.65*np.clip(z0/5,0,1))
    if fine: r=r+.20*smp(hA,u/9.5,z/10.5)+.055*smp(hB,u/3.1,z/3.4)
    for (sa,sz,sr,sl) in STAL:
        d2=((a-sa)*np.maximum(r,4))**2+(z-sz)**2;m=d2<(sr*4)**2
        if m.any(): r=np.where(m,r-sl*np.exp(-np.sqrt(d2+1e-6)/sr*1.15)*(1-.25*np.sin(np.sqrt(d2)*9)*0),r)
    x=np.cos(a)*r*1.14-.27*np.maximum(0,z);y=1.25+np.sin(a)*r*1.42+.4*np.sin(a*4+z*.23)
    return x,y,z
def build(nx,nz,fine=True):
    s,t=np.meshgrid(np.linspace(0,1,nx),np.linspace(0,1,nz));x,y,z=shape(s,t,fine);return s,t,x,y,z
def mesh(nx,nz):
    s,t,x,y,z=build(nx,nz);v=np.stack([x,-z,y],-1).reshape(-1,3);i=np.arange(nx*nz).reshape(nz,nx)
    f=np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4)
    me=bpy.data.meshes.new('cave');me.vertices.add(len(v));me.vertices.foreach_set('co',v.astype(np.float32).ravel());me.loops.add(f.size);me.loops.foreach_set('vertex_index',f.ravel().astype(np.int32));me.polygons.add(len(f));me.polygons.foreach_set('loop_start',np.arange(0,f.size,4,dtype=np.int32));me.update(calc_edges=True)
    uv=me.uv_layers.new(name='bake');U=np.stack([s.ravel()[f],1-t.ravel()[f]],-1).reshape(-1,2).astype(np.float32);uv.data.foreach_set('uv',U.ravel());me.shade_smooth()
    o=bpy.data.objects.new('cave',me);S.collection.objects.link(o);return o
def img(p,cs='sRGB'): i=bpy.data.images.load(os.path.abspath(p));i.colorspace_settings.name=cs;return i
def stone():
    m=bpy.data.materials.new('stone');m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;p=n['Principled BSDF'];p.inputs['Roughness'].default_value=.85;geo=n.new('ShaderNodeNewGeometry')
    def box(path,sc,cs='sRGB'):
        t=n.new('ShaderNodeTexImage');t.image=img(path,cs);t.projection='BOX';t.projection_blend=.35;mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1/sc,)*3;l.new(geo.outputs['Position'],mp.inputs[0]);l.new(mp.outputs[0],t.inputs[0]);return t
    A=box(tex('marble_cliff_05','diff'),7);B=box(tex('rock_boulder_dry','diff'),3.4);mx=n.new('ShaderNodeMix');mx.data_type='RGBA';mx.inputs[0].default_value=.5;l.new(A.outputs[0],mx.inputs[6]);l.new(B.outputs[0],mx.inputs[7])
    hs=n.new('ShaderNodeHueSaturation');hs.inputs['Saturation'].default_value=.55;hs.inputs['Value'].default_value=1.75;l.new(mx.outputs[2],hs.inputs['Color'])
    sep=n.new('ShaderNodeSeparateXYZ');l.new(geo.outputs['Position'],sep.inputs[0]);w=n.new('ShaderNodeMapRange');w.inputs[1].default_value=.15;w.inputs[2].default_value=.9;w.inputs[3].default_value=.35;w.inputs[4].default_value=1;l.new(sep.outputs[2],w.inputs[0])
    mu=n.new('ShaderNodeMix');mu.data_type='RGBA';mu.blend_type='MULTIPLY';mu.inputs[0].default_value=1;l.new(hs.outputs[0],mu.inputs[6]);l.new(w.outputs[0],mu.inputs[7]);l.new(mu.outputs[2],p.inputs['Base Color'])
    b1=n.new('ShaderNodeBump');b1.inputs['Strength'].default_value=.7;b1.inputs['Distance'].default_value=.05;l.new(box(tex('rock_boulder_dry','disp'),3.4,'Non-Color').outputs[0],b1.inputs['Height']);b2=n.new('ShaderNodeBump');b2.inputs['Strength'].default_value=.6;b2.inputs['Distance'].default_value=.12;l.new(box(tex('marble_cliff_05','disp'),7,'Non-Color').outputs[0],b2.inputs['Height']);l.new(b1.outputs[0],b2.inputs['Normal']);l.new(b2.outputs[0],p.inputs['Normal']);return m
def light():
    s=cv2.imread('sky/lr.jpg').astype(float);g=cv2.GaussianBlur(s.sum(-1),(0,0),9);y,x=np.unravel_index(g.argmax(),g.shape);ro=x/s.shape[1]*360-90-SUNLON
    world('sky/lr_2k.hdr',-math.radians(ro),1.7)
    a,e=math.radians(SUNLON),math.radians(SUNEL);d=W(math.sin(a)*math.cos(e),math.sin(e),-math.cos(a)*math.cos(e));su=bpy.data.lights.new('sun','SUN');su.energy=5.5;su.angle=math.radians(1.2);su.color=(1,.86,.66);so=bpy.data.objects.new('sun',su);S.collection.objects.link(so);so.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    # the sea: sunlight comes back up through it, strongest at the mouth
    n_=60;gx,gz=np.meshgrid(np.linspace(-34,30,n_),np.linspace(-60,34,90));v=np.stack([gx,-gz,gx*0],-1).reshape(-1,3);i=np.arange(gx.size).reshape(gx.shape);f=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4);me=bpy.data.meshes.new('sea');me.from_pydata(v.tolist(),[],f.tolist());o=bpy.data.objects.new('sea',me);S.collection.objects.link(o)
    m=bpy.data.materials.new('sea');m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;p=n['Principled BSDF'];p.inputs['Base Color'].default_value=(.02,.2,.22,1);p.inputs['Roughness'].default_value=.08
    geo=n.new('ShaderNodeNewGeometry');sep=n.new('ShaderNodeSeparateXYZ');l.new(geo.outputs['Position'],sep.inputs[0]);mr=n.new('ShaderNodeMapRange');mr.inputs[1].default_value=-15;mr.inputs[2].default_value=5;mr.inputs[3].default_value=.03;mr.inputs[4].default_value=1.1;mr.interpolation_type='SMOOTHERSTEP';l.new(sep.outputs[1],mr.inputs[0]);p.inputs['Emission Color'].default_value=(.03,.72,.78,1);l.new(mr.outputs[0],p.inputs['Emission Strength']);me.materials.append(m)
if __name__=='__main__':
    light();o=mesh(1300,760);m=stone();pc=o.data.polygons[760//2*1299+650];print('NORMAL check (should point to the middle, down here)',tuple(round(v,2) for v in pc.normal),tuple(round(v,1) for v in pc.center));o.data.materials.append(m)
    mode=sys.argv[1]
    cycles(1100,620,int(sys.argv[2]) if len(sys.argv)>2 else 24);S.cycles.max_bounces=6;S.cycles.diffuse_bounces=4;S.cycles.use_denoising=mode=='look';S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.view_settings.exposure=.3
    if mode=='look':
        cam(W(-6.5,2.83,18),W(-6.5,2.83,0),54);S.render.resolution_x=720;S.render.resolution_y=406;shoot('out/cave_a.png')
    else:
        n=m.node_tree.nodes;bpy.context.view_layer.objects.active=o;o.select_set(True)
        for name,w,h,typ,pf,spp in [('irr',3072,1536,'DIFFUSE',{'DIRECT','INDIRECT'},int(sys.argv[2]))]:
            im=bpy.data.images.new(name,w,h,float_buffer=True,is_data=True);t=n.new('ShaderNodeTexImage');t.image=im;[setattr(k,'select',False) for k in n];t.select=True;n.active=t
            uvn=n.new('ShaderNodeUVMap');uvn.uv_map='bake';m.node_tree.links.new(uvn.outputs[0],t.inputs[0])
            S.cycles.samples=spp;S.cycles.use_adaptive_sampling=False;t0=time.time();bpy.ops.object.bake(type=typ,pass_filter=pf,margin=4,use_clear=True);a=np.empty(w*h*4,np.float32);im.pixels.foreach_get(a);np.save(f'out/bake_{name}.npy',a.reshape(h,w,4)[::-1,:,:3].astype(np.float16));print('BAKED',name,round(time.time()-t0),flush=True)
