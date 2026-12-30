"""A traced picture of the boat in the page's evening, through the page's own exposure. The quick way to judge a shape before it goes near a browser.
   python3 look.py boat.bin out.jpg W H samples '[((x,y,z),(x,y,z),fov),...]' [clay|back] [home|lab] [hull colour hex]      x forward, y up, z to starboard, metres"""
import bpy,sys,os,math,time,numpy as np,cv2
from mathutils import Vector
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import model,evening
A=sys.argv[1:];W,H,SPP=int(A[2]),int(A[3]),int(A[4]);VIEWS=eval(A[5]);MODE=A[6] if len(A)>6 else '';WHERE=A[7] if len(A)>7 else 'home';HEX=A[8] if len(A)>8 else 'f3ede4';t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;looks,L=model.read(A[0])
lin=lambda h:[((v/255+.055)/1.055)**2.4 if v/255>.04045 else v/255/12.92 for v in bytes.fromhex(h)]
def material(i,k):
    M=bpy.data.materials.new(f'{i}');M.use_nodes=True;N,K=M.node_tree.nodes,M.node_tree.links;b=next(n for n in N if n.type=='BSDF_PRINCIPLED');put=lambda n,v:setattr(b.inputs[n],'default_value',v)
    c=lin(HEX) if k['kind']=='paint' else k['col']
    if MODE in('clay','back') and k['kind']!='glass':
        c=[.5,.5,.5];k={**k,'m':0,'r':.6,'kind':'solid'}
        if MODE=='back':
            g=N.new('ShaderNodeNewGeometry');x=N.new('ShaderNodeMix');x.data_type='RGBA';x.inputs[6].default_value=(.5,.5,.5,1);x.inputs[7].default_value=(1,0,0,1);K.new(g.outputs['Backfacing'],x.inputs['Factor']);K.new(x.outputs[2],b.inputs['Base Color'])
    put('Base Color',(*c,1));put('Roughness',k['r']);put('Metallic',k['m'])
    if k.get('glow'):put('Emission Color',(*c,1));put('Emission Strength',k.get('power',k['glow']) if k['glow']>6 or k['glow']<4 else k['glow'])
    if k['kind']=='paint':put('Coat Weight',1);put('Coat Roughness',.02);put('Roughness',.35);put('Metallic',.12)
    if k['kind']=='teak':
        a=N.new('ShaderNodeAttribute');a.attribute_name='grain';sx=N.new('ShaderNodeSeparateXYZ');K.new(a.outputs['Vector'],sx.inputs[0]);fr=N.new('ShaderNodeMath');fr.operation='PINGPONG';fr.inputs[1].default_value=.5;K.new(sx.outputs[0],fr.inputs[0])
        cr=N.new('ShaderNodeMapRange');cr.inputs[1].default_value=.035;cr.inputs[2].default_value=.055;cr.inputs[3].default_value=0;cr.inputs[4].default_value=1;K.new(fr.outputs[0],cr.inputs[0]);x=N.new('ShaderNodeMix');x.data_type='RGBA';x.inputs[6].default_value=(.012,.012,.012,1) if not k.get('plain') else (*c,1)
        no=N.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=1;mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(.9,2,1);fl=N.new('ShaderNodeVectorMath');K.new(a.outputs['Vector'],mp.inputs[0]);K.new(mp.outputs[0],no.inputs['Vector']);hs=N.new('ShaderNodeHueSaturation');hs.inputs['Color'].default_value=(*c,1);mr=N.new('ShaderNodeMapRange');mr.inputs[1].default_value=.3;mr.inputs[2].default_value=.7;mr.inputs[3].default_value=.75;mr.inputs[4].default_value=1.25;K.new(no.outputs[0],mr.inputs[0]);K.new(mr.outputs[0],hs.inputs['Value']);K.new(hs.outputs[0],x.inputs[7]);K.new(cr.outputs[0],x.inputs['Factor']);K.new(x.outputs[2],b.inputs['Base Color'])
    if k['kind']=='glass':
        for n in list(N):
            if n.type!='OUTPUT_MATERIAL':N.remove(n)
        t=N.new('ShaderNodeBsdfTransparent');t.inputs[0].default_value=(.50,.52,.53,1);g=N.new('ShaderNodeBsdfGlossy');g.inputs['Roughness'].default_value=.008;f=N.new('ShaderNodeFresnel');f.inputs[0].default_value=1.5;x=N.new('ShaderNodeMixShader');K.new(f.outputs[0],x.inputs[0]);K.new(t.outputs[0],x.inputs[1]);K.new(g.outputs[0],x.inputs[2]);K.new(x.outputs[0],next(n for n in N if n.type=='OUTPUT_MATERIAL').inputs[0])
    return M
for i,k in enumerate(looks):
    q=[s for s in L if s['look']==i]
    if q:model.mesh(f'l{i}',q,material(i,k))
bpy.ops.mesh.primitive_plane_add(size=900,location=(0,0,0));sea=bpy.context.object;M=bpy.data.materials.new('sea');M.use_nodes=True;N,K=M.node_tree.nodes,M.node_tree.links;b=next(n for n in N if n.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(.004,.012,.016,1);b.inputs['Roughness'].default_value=.03;b.inputs['IOR'].default_value=1.33;sea.data.materials.append(M)
tc=N.new('ShaderNodeTexCoord');mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(.8,1.6,1);no=N.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=1.1;no.inputs['Detail'].default_value=4;bu=N.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.10;bu.inputs['Distance'].default_value=.25;K.new(tc.outputs['Object'],mp.inputs[0]);K.new(mp.outputs[0],no.inputs['Vector']);K.new(no.outputs[0],bu.inputs['Height']);K.new(bu.outputs[0],b.inputs['Normal'])
im=evening.around({'home':evening.HOME,'lab':evening.LAB}[WHERE],512);h,w=im.shape[:2];I=bpy.data.images.new('sky',w,h,float_buffer=True,alpha=False);I.colorspace_settings.name='Linear Rec.709';I.pixels.foreach_set(np.concatenate([im[::-1],np.ones((h,w,1),np.float32)],2).ravel());I.update()
wo=bpy.data.worlds.new('w');S.world=wo;wo.use_nodes=True;N,K=wo.node_tree.nodes,wo.node_tree.links;bg=next(n for n in N if n.type=='BACKGROUND');e=N.new('ShaderNodeTexEnvironment');e.image=I;K.new(e.outputs[0],bg.inputs[0])
c=S.cycles;S.render.engine='CYCLES';c.device='CPU';c.samples=SPP;c.use_adaptive_sampling=True;c.adaptive_threshold=.03;c.max_bounces=7;c.diffuse_bounces=3;c.glossy_bounces=4;c.transparent_max_bounces=10;c.sample_clamp_indirect=4;c.use_denoising=True;c.caustics_reflective=False;c.caustics_refractive=False;S.view_settings.view_transform='Raw'
def page(a):
    x=a*1.12;pk=x.max(2,keepdims=True);sp=1-.62;to=np.where(pk>.62,1-sp*sp/(pk-.62+sp),pk);y=x*(to/np.maximum(pk,1e-4));s=np.clip((pk-1.4)/5.6,0,1);s=s*s*(3-2*s)*.22;y=y*(1-s)+to*s;y=np.where(y<=.0031308,y*12.92,1.055*np.maximum(y,1e-6)**(1/2.4)-.055);return np.clip(y*255+.5,0,255).astype(np.uint8)
print('built',round(time.time()-t0,1),flush=True)
for n,(eye,to,fov) in enumerate(VIEWS):
    q=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',q);S.collection.objects.link(o);S.camera=o;f=lambda p:Vector((p[0],-p[2],p[1]));o.location=f(eye);o.rotation_euler=(f(to)-f(eye)).to_track_quat('-Z','Y').to_euler();q.sensor_fit='VERTICAL';q.angle_y=math.radians(fov);q.clip_start=.03;q.clip_end=5000
    S.render.resolution_x=W;S.render.resolution_y=H;S.render.resolution_percentage=100;S.render.image_settings.file_format='OPEN_EXR';S.render.filepath=f'/tmp/boatlook{os.getpid()}.exr';bpy.ops.render.render(write_still=True)
    r=bpy.data.images.load(S.render.filepath,check_existing=False);a=np.empty(W*H*4,np.float32);r.pixels.foreach_get(a);a=a.reshape(H,W,4)[::-1,:,:3];out=A[1] if len(VIEWS)==1 else A[1].replace('.jpg',f'-{n}.jpg');cv2.imwrite(out,page(a)[:,:,::-1],[1,93]);os.remove(S.render.filepath);print('view',n,round(time.time()-t0,1),flush=True)
