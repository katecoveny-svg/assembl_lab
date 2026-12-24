import bpy,sys,math,numpy as np
import house
from kit import parts
FIN={ # colour (linear), roughness, metal
'concrete':((.36,.355,.345),.62,0),'bluestone':((.165,.160,.148),.34,0),'seawall':((.33,.325,.315),.7,0),'concrete_dark':((.10,.10,.105),.7,0),'boardmark':((.30,.293,.28),.72,0),'deck':((.26,.165,.095),.6,0),'oak':((.42,.28,.165),.42,0),'cedar':((.40,.205,.095),.5,0),'walnut':((.150,.080,.045),.42,0),
'render':((.62,.60,.57),.8,0),'bronze':((.045,.038,.033),.38,.7),'black':((.012,.012,.013),.4,.2),'stone':((.52,.50,.46),.25,0),'log':((.10,.065,.045),.9,0),'leather':((.22,.095,.045),.45,0),'brass':((.62,.42,.18),.28,1),
'glassware':((.25,.32,.28),.1,0),'ceramic':((.68,.66,.62),.35,0),'clay':((.40,.17,.09),.65,0),'fruit':((.62,.36,.06),.45,0),'rug':((.50,.46,.40),.95,0),'boucle':((.66,.62,.56),.92,0),'linen_blue':((.055,.13,.20),.85,0),'linen_rust':((.42,.13,.05),.85,0),'linen_white':((.70,.67,.62),.85,0),
'book_a':((.55,.50,.42),.7,0),'book_b':((.09,.13,.17),.7,0),'book_c':((.34,.12,.07),.7,0),'book_d':((.62,.60,.55),.7,0),'book_e':((.10,.17,.13),.7,0),'canvas':((.62,.58,.52),.8,0),'curtain':((.72,.69,.63),.9,0)}
for a_,b_ in(('oak_floor','oak'),('oak_up','oak'),('cedar_up','cedar'),('cedar_soffit','cedar'),('cedar_front','cedar'),('cedar_side','cedar'),('walnut_wall','walnut'),('walnut_flat','walnut')):FIN[a_]=FIN[b_]
GLOW={'led':((1,.62,.32),42),'led_soft':((1,.68,.40),70),'bulb':((1,.66,.36),120),'shade':((1,.70,.42),9),'spot':((1,.74,.50),60)}
def build(glass=True):
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;obs={}
    for k,p in parts.items():
        v=np.concatenate(p.v);f=[q for a in p.f for q in a];c=np.concatenate(p.c)
        m=bpy.data.meshes.new(k);m.from_pydata(v.tolist(),[],f);m.update()
        a=m.color_attributes.new('tone','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.concatenate([c,np.ones((len(c),1))],1).ravel())
        o=bpy.data.objects.new(k,m);S.collection.objects.link(o);obs[k]=o
        M=bpy.data.materials.new(k);M.use_nodes=True;N=M.node_tree.nodes;L=M.node_tree.links;b=N.get('Principled BSDF') or next(n for n in N if n.type=='BSDF_PRINCIPLED')
        if k in GLOW:
            col,e=GLOW[k];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Emission Color'].default_value=(*col,1);b.inputs['Emission Strength'].default_value=e
        elif k=='glass':
            for n in list(N):
                if n.type!='OUTPUT_MATERIAL':N.remove(n)
            t=N.new('ShaderNodeBsdfTransparent');t.inputs[0].default_value=(.93,.95,.94,1);g=N.new('ShaderNodeBsdfGlossy');g.inputs['Roughness'].default_value=.01;fr=N.new('ShaderNodeFresnel');fr.inputs[0].default_value=1.45;x=N.new('ShaderNodeMixShader');L.new(fr.outputs[0],x.inputs[0]);L.new(t.outputs[0],x.inputs[1]);L.new(g.outputs[0],x.inputs[2]);L.new(x.outputs[0],next(n for n in N if n.type=='OUTPUT_MATERIAL').inputs[0])
        else:
            col,r,me=FIN[k];at=N.new('ShaderNodeVertexColor');at.layer_name='tone';mx=N.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs['Factor'].default_value=1
            mx.inputs[6].default_value=(*col,1);L.new(at.outputs[0],mx.inputs[7]);src=mx.outputs[2]
            kk=k.split('_')[0]
            if kk in('oak','cedar','walnut','deck','boardmark','stone') or k=='concrete':
                tc=N.new('ShaderNodeTexCoord');mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1.2,14,14) if kk in('oak','deck') else (14,14,1.2) if kk=='walnut' or k in('cedar_front','cedar_side') else (2,14,14) if kk in('cedar','boardmark') else (3,3,3)
                no=N.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=1.6;no.inputs['Detail'].default_value=6;L.new(tc.outputs['Object'],mp.inputs[0]);L.new(mp.outputs[0],no.inputs['Vector']);ra=N.new('ShaderNodeMapRange');ra.inputs[1].default_value=.3;ra.inputs[2].default_value=.7;ra.inputs[3].default_value=.72;ra.inputs[4].default_value=1.22;L.new(no.outputs[0],ra.inputs[0])
                m2=N.new('ShaderNodeMix');m2.data_type='RGBA';m2.blend_type='MULTIPLY';m2.inputs['Factor'].default_value=1;L.new(src,m2.inputs[6]);L.new(ra.outputs[0],m2.inputs[7]);src=m2.outputs[2]
            L.new(src,b.inputs['Base Color']);b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=me
            if k=='curtain':
                tr=N.new('ShaderNodeBsdfTranslucent');tr.inputs[0].default_value=(.62,.56,.48,1);x=N.new('ShaderNodeMixShader');x.inputs[0].default_value=.45;L.new(b.outputs[0],x.inputs[1]);L.new(tr.outputs[0],x.inputs[2]);L.new(x.outputs[0],next(n for n in N if n.type=='OUTPUT_MATERIAL').inputs[0])
        m.materials.append(M)
        if k in('boucle','linen_white','linen_blue','linen_rust','curtain','leather','rug','ceramic','clay','stone','brass','fruit','shade','bulb','log','glassware'):
            for q in m.polygons:q.use_smooth=True
            try:m.set_sharp_from_angle(angle=math.radians(50))
            except Exception:pass
    if not glass:obs['glass'].hide_render=True
    def light(kind,loc,e,col=(1,.72,.46),size=.05,aim=None,spot=None):
        d=bpy.data.lights.new('l',kind);d.energy=e;d.color=col
        if kind in('POINT','SPOT'):d.shadow_soft_size=size
        if kind=='SPOT':d.spot_size=math.radians(spot);d.spot_blend=.6
        o=bpy.data.objects.new('l',d);o.location=loc;S.collection.objects.link(o);return o
    for x,y,z in house.downs:light('SPOT',(x,y,z-.01),(230 if z<5 else 170) if y>-4 else 90,spot=100,size=.03)
    light('POINT',(2.1,1.45,house.F+1.82),150,(1,.66,.38),.08)
    light('POINT',(-3.1,.45,1.85),190,(1,.42,.14),.16)
    light('POINT',(-9.4,-5.05,1.95),260,(1,.40,.12),.2)
    for x in(4.55,7.45):light('POINT',(x,2.66,house.G+.8),55,(1,.66,.38),.05)
    W=bpy.data.worlds.new('w');S.world=W;W.use_nodes=True;N=W.node_tree.nodes;L=W.node_tree.links;bg=next(n for n in N if n.type=='BACKGROUND')
    g=N.new('ShaderNodeTexGradient');tc=N.new('ShaderNodeTexCoord');sp=N.new('ShaderNodeSeparateXYZ');L.new(tc.outputs['Generated'],sp.inputs[0]);cr=N.new('ShaderNodeValToRGB');L.new(sp.outputs[2],cr.inputs[0])
    e=cr.color_ramp.elements;e[0].position=0;e[0].color=(.050,.105,.24,1);e[1].position=.55;e[1].color=(.006,.018,.075,1);L.new(cr.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=1.0
    sun=light('SUN',(0,0,0),.35,(.62,.76,1));sun.data.angle=math.radians(2);sun.rotation_euler=(math.radians(52),0,math.radians(145))
    return S,obs
def cycles(S,n,denoise=True):
    S.render.engine='CYCLES';c=S.cycles;c.device='CPU';c.samples=n;c.use_denoising=denoise;c.use_adaptive_sampling=True;c.adaptive_threshold=.03;c.max_bounces=7;c.diffuse_bounces=5;c.glossy_bounces=3;c.transmission_bounces=5;c.transparent_max_bounces=10;c.sample_clamp_indirect=4;c.caustics_reflective=False;c.caustics_refractive=False;S.render.threads_mode='AUTO'
if __name__=='__main__':
    a=sys.argv;S,obs=build();cycles(S,int(a[2]) if len(a)>2 else 24)
    w=int(a[3]) if len(a)>3 else 960;S.render.resolution_x=w;S.render.resolution_y=round(w*9/16)
    sea=bpy.data.meshes.new('sea');sea.from_pydata([(-200,-200,0),(200,-200,0),(200,200,0),(-200,200,0)],[],[(0,1,2,3)]);so=bpy.data.objects.new('sea',sea);S.collection.objects.link(so);M=bpy.data.materials.new('sea');M.use_nodes=True;b=next(n for n in M.node_tree.nodes if n.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(.004,.014,.03,1);b.inputs['Roughness'].default_value=.09
    no=M.node_tree.nodes.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=1.1;no.inputs['Detail'].default_value=4;bu=M.node_tree.nodes.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.25;M.node_tree.links.new(no.outputs[0],bu.inputs['Height']);M.node_tree.links.new(bu.outputs[0],b.inputs['Normal']);sea.materials.append(M)
    cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co;cam.sensor_width=36
    import mathutils
    eye,at,fov=eval(a[1]) if len(a)>1 else((-13,-33,3.2),(0,0,3.6),50);cam.angle=math.radians(fov);co.location=eye;co.rotation_euler=(mathutils.Vector(at)-mathutils.Vector(eye)).to_track_quat('-Z','Y').to_euler()
    S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast' if False else 'None';S.view_settings.exposure=.35
    S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=92;S.render.filepath=a[4] if len(a)>4 else '/home/claude/house/p.jpg'
    bpy.ops.render.render(write_still=True)
