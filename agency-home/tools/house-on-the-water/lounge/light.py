# Lights the living room's soft things, the chairs and the books, standing in the finished house. Same steps as the boat's saloon
# (../boat-saloon/light.py). python3 light.py look out.jpg W H samples "[(eye,target,fov,line),...]"   |   python3 light.py bake SIZE SAMPLES
import bpy,sys,math,json,time,numpy as np,os
from mathutils import Vector
MODE=sys.argv[1];ARG=sys.argv[2:];t0=time.time();log=lambda *a:print('##',round(time.time()-t0),*a,flush=True)
sys.path[:0]=['/home/claude/lounge','/home/claude/house','/home/claude/ph']
import house,everyday,scene,terrace,land
import lounge as saloon
from lounge import PIECES,FIN,GLOW,F,gone
scene.FIN.update(everyday.FIN_EXTRA)
LAMPS=1.1;EV=.415
from kit import parts as _p
for k in [k for k,p in _p.items() if not p or not p.v]:del _p[k]
S,obs=scene.build(glass=True)
# what the new things replace goes out first
import bmesh
for k,o in obs.items():
    m=o.data
    if k in everyday.SMOOTH:
        m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
        try:m.set_sharp_from_angle(angle=math.radians(50))
        except Exception:pass
    bm=bmesh.new();bm.from_mesh(m);d_=[f for f in bm.faces if gone(k,f.calc_center_median())]
    if d_:print('out',k,len(d_),'of',len(bm.faces));bmesh.ops.delete(bm,geom=d_,context='FACES');bm.to_mesh(m);m.update()
    bm.free()
def nodes(M):M.use_nodes=True;return M.node_tree.nodes,M.node_tree.links
MAT={}
def material(k):
    if k in MAT:return MAT[k]
    M=bpy.data.materials.new(k);N,L=nodes(M);b=next(n for n in N if n.type=='BSDF_PRINCIPLED');MAT[k]=M
    if k in GLOW:
        c,e=GLOW[k];b.inputs['Base Color'].default_value=(*c,1);b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=e*LAMPS;M['was']=e*LAMPS;return M
    c,r,m=FIN[k];a=N.new('ShaderNodeVertexColor');a.layer_name='tone';x=N.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs['Factor'].default_value=1;x.inputs[6].default_value=(*c,1);L.new(a.outputs[0],x.inputs[7]);src=x.outputs[2]
    if k=='s_wood':r_=N.new('ShaderNodeSeparateColor');L.new(a.outputs[0],r_.inputs[0]);L.new(r_.outputs[0],x.inputs[7])
    if k in('s_oak','s_smoke','s_stone','s_rug','s_panel'):
        tc=N.new('ShaderNodeTexCoord');mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value={'s_oak':(1.3,16,16),'s_smoke':(9,9,1.1),'s_stone':(3.2,3.2,14),'s_rug':(60,60,60),'s_panel':(3,3,3)}[k];no=N.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=1.7;no.inputs['Detail'].default_value=6
        L.new(tc.outputs['Object'],mp.inputs[0]);L.new(mp.outputs[0],no.inputs['Vector']);ra=N.new('ShaderNodeMapRange');w={'s_oak':.24,'s_smoke':.26,'s_stone':.30,'s_rug':.18,'s_panel':.05}[k];ra.inputs[1].default_value=.3;ra.inputs[2].default_value=.7;ra.inputs[3].default_value=1-w;ra.inputs[4].default_value=1+w;L.new(no.outputs[0],ra.inputs[0])
        y=N.new('ShaderNodeMix');y.data_type='RGBA';y.blend_type='MULTIPLY';y.inputs['Factor'].default_value=1;L.new(src,y.inputs[6]);L.new(ra.outputs[0],y.inputs[7]);src=y.outputs[2]
    if k in('s_sofa','s_cloth','s_seat') and MODE=='look':
        tc=N.new('ShaderNodeTexCoord');no=N.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=170;no.inputs['Detail'].default_value=3;L.new(tc.outputs['Object'],no.inputs['Vector']);bu=N.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.35;bu.inputs['Distance'].default_value=.002;L.new(no.outputs[0],bu.inputs['Height']);L.new(bu.outputs[0],b.inputs['Normal'])
        ra=N.new('ShaderNodeMapRange');ra.inputs[1].default_value=.3;ra.inputs[2].default_value=.7;ra.inputs[3].default_value=.86;ra.inputs[4].default_value=1.12;L.new(no.outputs[0],ra.inputs[0]);y=N.new('ShaderNodeMix');y.data_type='RGBA';y.blend_type='MULTIPLY';y.inputs['Factor'].default_value=1;L.new(src,y.inputs[6]);L.new(ra.outputs[0],y.inputs[7]);src=y.outputs[2]
    L.new(src,b.inputs['Base Color']);b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=m if MODE=='look' else 0
    if k in('s_sofa','s_cloth','s_rug','s_seat'):b.inputs['Sheen Weight'].default_value=.25
    if k=='s_curtain':
        t=N.new('ShaderNodeBsdfTranslucent');t.inputs[0].default_value=(.60,.55,.47,1);x=N.new('ShaderNodeMixShader');x.inputs[0].default_value=.5;L.new(b.outputs[0],x.inputs[1]);L.new(t.outputs[0],x.inputs[2]);L.new(x.outputs[0],next(n for n in N if n.type=='OUTPUT_MATERIAL').inputs[0])
    if k=='s_glassware':clear(M,(1,1,1),.0)
    return M
def clear(M,tint,rough=.01):
    N,L=nodes(M)
    for n in list(N):
        if n.type!='OUTPUT_MATERIAL':N.remove(n)
    t=N.new('ShaderNodeBsdfTransparent');t.inputs[0].default_value=(*tint,1);g=N.new('ShaderNodeBsdfGlossy');g.inputs['Roughness'].default_value=rough;f=N.new('ShaderNodeFresnel');ge=N.new('ShaderNodeNewGeometry');io=N.new('ShaderNodeMapRange');io.inputs[3].default_value=1.45;io.inputs[4].default_value=1/1.45;L.new(ge.outputs['Backfacing'],io.inputs[0]);L.new(io.outputs[0],f.inputs[0]);x=N.new('ShaderNodeMixShader');L.new(f.outputs[0],x.inputs[0]);L.new(t.outputs[0],x.inputs[1]);L.new(g.outputs[0],x.inputs[2]);L.new(x.outputs[0],next(n for n in N if n.type=='OUTPUT_MATERIAL').inputs[0])
SMOOTH=('s_wood','s_seat','s_book','s_sofa','s_cloth','s_panel','s_leather','s_ceramic','s_leaf','s_curtain','s_steel','s_bronze','s_stone','s_rug','s_lamp','s_down','s_print','s_glassware','s_screen','s_suede','s_wick')
def mesh(name,chunks):
    V=np.concatenate([v for _,v,_,_ in chunks]);C=np.concatenate([np.broadcast_to(c,(len(v),3)) for _,v,_,c in chunks]);F=[];mi=[];slot=[];b=0
    for k,v,f,c in chunks:
        if k not in slot:slot.append(k)
        F+=[tuple(i+b for i in q) for q in f];mi+=[slot.index(k)]*len(f);b+=len(v)
    m=bpy.data.meshes.new(name);m.from_pydata(V.tolist(),[],F);m.update()
    for k in slot:m.materials.append(material(k))
    m.polygons.foreach_set('material_index',mi);a=m.color_attributes.new('tone','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.concatenate([C,np.ones((len(C),1))],1).astype(np.float32).ravel())
    m.polygons.foreach_set('use_smooth',[slot[i] in SMOOTH for i in mi])
    try:m.set_sharp_from_angle(angle=math.radians(48))
    except Exception:pass
    o=bpy.data.objects.new(name,m);S.collection.objects.link(o);return o
OBJ={}
for p in PIECES:OBJ[p.name]=mesh(p.name,p.high or p.low)
log('pieces',len(OBJ))
lights=[]
for o in list(S.objects):
    if o.type=='LIGHT':
        if o.data.type=='SUN':bpy.data.objects.remove(o)
        else:o.data.energy*=LAMPS;lights.append(o)
HG=[bpy.data.materials[k] for k in scene.GLOW if k in bpy.data.materials]
for m in HG:m['was']=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Emission Strength'].default_value*LAMPS
# the evening she lies in, turned the way it is turned for her on the lab
W=S.world;N,L=nodes(W)
for n in list(N):
    if n.type not in('OUTPUT_WORLD','BACKGROUND'):N.remove(n)
bg=next(n for n in N if n.type=='BACKGROUND');e=N.new('ShaderNodeTexEnvironment');e.image=bpy.data.images.load('/home/claude/ph/hdr/belfast_sunset_puresky_4k.hdr');tc=N.new('ShaderNodeTexCoord');mp=N.new('ShaderNodeMapping');AZ=28.
mp.inputs['Rotation'].default_value=(0,0,math.radians(math.degrees(math.atan2(11.2,28.8))-AZ-90));L.new(tc.outputs['Generated'],mp.inputs[0]);L.new(mp.outputs[0],e.inputs[0]);L.new(e.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=EV
bpy.ops.mesh.primitive_plane_add(size=900,location=(0,0,-.02));sea=bpy.context.object;M=bpy.data.materials.new('sea');N,L=nodes(M);b=next(n for n in N if n.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(.01,.02,.028,1);b.inputs['Roughness'].default_value=.10;sea.data.materials.append(M)
no=N.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=420;no.inputs['Detail'].default_value=3;bu=N.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.10;L.new(no.outputs[0],bu.inputs['Height']);L.new(bu.outputs[0],b.inputs['Normal'])
if os.environ.get('GARDEN') or MODE=='bake':
    # the garden stands round the house and shades it
    GARDEN=16.6;g=lambda k,d:{'garden':GARDEN,'north':8}.get(k,d);eye=[-13.4,-31,1.65]
    def take(a,names):
        with bpy.data.libraries.load(f'/home/claude/ph/assets/{a}/{a}.blend',link=False) as (s_,d_):d_.objects=[n for n in names if n in s_.objects]
        return [o for o in d_.objects if o]
    keepW={k:v for k,v in globals().items()};src=open('/home/claude/ph/plant.py').read();cut_=src.index('# ground behind the walls');cut2_=src.index('# garden lights');exec(src[:cut_]+src[cut2_:]);globals().update({k:v for k,v in keepW.items() if k not in('keepW',)});land.mesh('walls',land.walls(),(.33,.325,.315),.7);land.mesh('soil',land.soil(),(.045,.040,.030),.95);log('garden')
c=S.cycles;S.render.engine='CYCLES';c.device='CPU';c.use_adaptive_sampling=MODE=='look';c.adaptive_threshold=.02;c.max_bounces=8;c.diffuse_bounces=6;c.glossy_bounces=3;c.transmission_bounces=4;c.transparent_max_bounces=12;c.sample_clamp_indirect=4;c.caustics_reflective=False;c.caustics_refractive=False;S.render.threads_mode='AUTO'
def lamps(on):
    for k in GLOW:
        if k in MAT:next(n for n in MAT[k].node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Emission Strength'].default_value=MAT[k]['was'] if on else 0
    for m in HG:next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Emission Strength'].default_value=m['was'] if on else 0
    for o in lights:o.hide_render=not on
def page(a,indoors=1.):
    # the page's own exposure, indoor colour balance and roll-off (moonrise.js)
    x=a*1.12*(1+indoors*np.array([-.09,.02,.23],np.float32));pk=x.max(2,keepdims=True);sp=1-.62;to=np.where(pk>.62,1-sp*sp/(pk-.62+sp),pk);y=x*(to/np.maximum(pk,1e-4));s=np.clip((pk-1.4)/5.6,0,1);s=s*s*(3-2*s)*.22;y=y*(1-s)+to*s
    y=np.where(y<=.0031308,y*12.92,1.055*np.maximum(y,1e-6)**(1/2.4)-.055);return np.clip(y*255+.5,0,255).astype(np.uint8)
if MODE=='look':
    lamps(True);W_,H_,n=int(ARG[1]),int(ARG[2]),int(ARG[3]);views=eval(ARG[4]) if ARG[4].startswith('[') else [(ARG[4],ARG[5],float(ARG[6]),float(ARG[7]))]
    import cv2
    for i,(e_,t_,fov,line) in enumerate(views):
        e_=[float(v) for v in e_.split(',')] if isinstance(e_,str) else e_;t_=[float(v) for v in t_.split(',')] if isinstance(t_,str) else t_
        q=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',q);S.collection.objects.link(co);S.camera=co;co.location=e_;q.sensor_fit='VERTICAL';q.angle_y=math.radians(fov);q.clip_start=.03
        if len(t_)==3:co.rotation_euler=(Vector(t_)-Vector(e_)).to_track_quat('-Z','Y').to_euler()
        else:co.rotation_euler=(math.pi/2,0,math.atan2(-(t_[0]-e_[0]),t_[1]-e_[1]));q.shift_y=line-.5
        S.render.resolution_x=W_;S.render.resolution_y=H_;S.render.resolution_percentage=100;c.samples=n;c.use_denoising=True;S.render.image_settings.file_format='OPEN_EXR';S.render.filepath=f'/tmp/look{i}.exr'
        S.view_layers[0].cycles.denoising_store_passes=False
        bpy.ops.render.render(write_still=True);im=bpy.data.images.load(S.render.filepath,check_existing=False);a=np.empty(W_*H_*4,np.float32);im.pixels.foreach_get(a);a=a.reshape(H_,W_,4)[::-1,:,:3];o=ARG[0] if len(views)==1 else ARG[0].replace('.jpg',f'-{i}.jpg');cv2.imwrite(o,page(a)[:,:,::-1],[1,92]);log('looked',o,np.round(np.percentile(a,[5,50,95,99.5]),3))
    sys.exit()
if MODE=='patch':
    # python3 light.py patch out.npz name,name,...   light at the corners of a few pieces only, for pack.py to lay over the full bake
    import bmesh
    RAYS=int(os.environ.get('RAYS',256));KEEP=('s_glassware',);corner=[];gl=[]
    want=ARG[1].split(',');P_=[p for p in PIECES if p.name in want or any(w.endswith('*') and p.name.startswith(w[:-1]) for w in want)];log('patch',[p.name for p in P_])
    for p in P_:
        bpy.data.objects.remove(OBJ[p.name])
        for j,(k,v,f,c) in enumerate(p.low):
            v=np.asarray(v,float);c=np.broadcast_to(np.asarray(c,float),(len(v),3));t=np.array([(q[0],q[i],q[i+1]) for q in f for i in range(1,len(q)-1)],int).reshape(-1,3);a=v[t];t=t[np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1)>1e-12]
            if k in GLOW or k in KEEP:mesh('g',[(k,v,[tuple(q) for q in t.tolist()],c)]);gl.append((k,v,t,c));continue
            o=mesh(f'{p.name}.{j}',[(k,v,[tuple(q) for q in t.tolist()],c)]);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=5e-5)
            for _ in range(5):
                e_=[e for e in bm.edges if e.calc_length()>p.div]
                if not e_:break
                bmesh.ops.subdivide_edges(bm,edges=e_,cuts=1,use_grid_fill=True)
            bmesh.ops.triangulate(bm,faces=bm.faces);sh=[e for e in bm.edges if len(e.link_faces)==2 and e.calc_face_angle(0)>math.radians(48)]
            if sh:bmesh.ops.split_edges(bm,edges=sh)
            loose=[v_ for v_ in bm.verts if not v_.link_faces];bmesh.ops.delete(bm,geom=loose,context='VERTS');bm.to_mesh(o.data);bm.free();o.data.update();corner.append((p,k,o))
    V=[];F=[];T=[];mi=[];slot=[];b=0;pc=[];names=[p.name for p,_,_ in corner];mats=[k for _,k,_ in corner]
    for i,(p,k,o) in enumerate(corner):
        m=o.data;n=len(m.vertices);v=np.empty(n*3,np.float32);m.vertices.foreach_get('co',v);t=np.empty(len(m.polygons)*3,np.int32);m.polygons.foreach_get('vertices',t);tn=np.empty(n*4,np.float32);m.color_attributes['tone'].data.foreach_get('color',tn)
        if k not in slot:slot.append(k)
        V.append(v.reshape(-1,3));F.append(t.reshape(-1,3)+b);T.append(tn.reshape(-1,4));mi+=[slot.index(k)]*(len(t)//3);pc+=[i]*(len(t)//3);b+=n;bpy.data.objects.remove(o)
    m=bpy.data.meshes.new('all');m.from_pydata(np.concatenate(V).tolist(),[],np.concatenate(F).tolist());m.update()
    for k in slot:m.materials.append(material(k))
    m.polygons.foreach_set('material_index',mi);a=m.color_attributes.new('tone','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.concatenate(T).ravel());m.polygons.foreach_set('use_smooth',[True]*len(mi));at=m.attributes.new('piece','INT','FACE');at.data.foreach_set('value',pc);o=bpy.data.objects.new('all',m);S.collection.objects.link(o);log('points',b)
    CY=S.cycles;CY.use_denoising=False;CY.use_adaptive_sampling=False;CY.sample_clamp_direct=0;B=S.render.bake;B.use_pass_direct=B.use_pass_indirect=True;B.use_pass_color=False;B.use_selected_to_active=False;B.target='VERTEX_COLORS';CY.samples=RAYS;m.color_attributes.new('bake','FLOAT_COLOR','POINT');m.color_attributes.active_color=m.color_attributes['bake'];m.color_attributes.render_color_index=list(m.color_attributes.keys()).index('bake')
    for x in bpy.context.selected_objects:x.select_set(False)
    o.select_set(True);bpy.context.view_layer.objects.active=o;Q={}
    for name,on in(('sky',False),('lamp',True)):
        lamps(on);bg.inputs[1].default_value=0 if on else EV;bpy.ops.object.bake(type='DIFFUSE');a=np.empty(len(m.vertices)*4,np.float32);m.color_attributes['bake'].data.foreach_get('color',a);Q[f'corner_{name}']=a.reshape(-1,4)[:,:3].copy();log(name,np.percentile(a.reshape(-1,4)[:,:3],[5,50,95]).round(3))
    m.calc_loop_triangles();n=len(m.loop_triangles);tl=np.empty(n*3,np.int32);m.loop_triangles.foreach_get('loops',tl);tm=np.empty(n,np.int32);m.loop_triangles.foreach_get('material_index',tm);lv=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',lv);co=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',co);no_=np.empty(len(m.loops)*3,np.float32);m.corner_normals.foreach_get('vector',no_);tn=np.empty(len(m.vertices)*4,np.float32);m.color_attributes['tone'].data.foreach_get('color',tn);pp=np.empty(len(m.polygons),np.int32);m.attributes['piece'].data.foreach_get('value',pp)
    Q.update(corner_P=co.reshape(-1,3)[lv[tl]],corner_N=no_.reshape(-1,3)[tl],corner_C=tn.reshape(-1,4)[lv[tl]][:,:3],corner_m=tm,corner_names=np.array([x.name for x in m.materials]),corner_v=lv[tl],corner_piece=pp,corner_names_=np.array(names),corner_mats_=np.array(mats))
    for i,(k,v,t,c_) in enumerate(gl):Q[f'g{i}_name']=k;Q[f'g{i}_P']=v[t.ravel()];a=v[t];nn=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]);nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-12);Q[f'g{i}_N']=np.repeat(nn,3,0)
    np.savez(ARG[0],glows=len(gl),**Q);log('saved');sys.exit()
if MODE=='bake':
    from mathutils.bvhtree import BVHTree
    SIZE,SPP=int(ARG[0]),int(ARG[1]);RAYS=int(os.environ.get('RAYS',256));KEEP=('s_glassware',)
    # 1. every face, and which of them anyone can see: from inside, from the doors, and through the glass from the water
    TRI=[];SRC=[]
    def tris(L):
        O=[]
        SRC.clear()
        for k,v,f,c in L:
            v=np.asarray(v,float);c=np.broadcast_to(np.asarray(c,float),(len(v),3));t=np.array([(q[0],q[i],q[i+1]) for q in f for i in range(1,len(q)-1)],int).reshape(-1,3);w_=np.array([n for n,q in enumerate(f) for i in range(1,len(q)-1)],int);a=v[t];n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]);l=np.linalg.norm(n,axis=1);t=t[l>1e-12];SRC.append(w_[l>1e-12]);O.append((k,v,t,c))
        return O
    VV=[];FF=[];b=0;OWN=[]
    for p in PIECES:
        p.t=tris(p.low);p.src=list(SRC);p.f=None
        if p.high and p.rest:p.f=tris(p.high);p.fsrc=list(SRC)
        for k,v,t,c in p.t:VV.append(v);FF.append(t+b);b+=len(v)
    VV=np.concatenate(VV);FF=np.concatenate(FF);SOLID=np.ones(len(FF),bool);tree=BVHTree.FromPolygons(VV.tolist(),FF.tolist())
    eyes=[(x,y,4.05) for x in(-8.6,-6.2,-4.6,-1.4,1,3.4,5.8,8.6) for y in(-2.8,.2,2.9)]+[(40,-20,3),(30,-14,3.2),(24,-9,3.2),(18,-6,3),(15.5,-4.2,2.9),(12,-2.8,2.75),(9.4,-2.3,2.65),(7.5,-2.2,2.6),(5,-2,2.5),(2.5,-1.6,2.5),(1,-1.4,2.6),(-.8,-1.2,2.8),(-1.6,-.6,3.4),(4.6,-1.,2.45),(4.4,.9,2.4),(3.6,-2.4,2.5),(-6.5,-2.6,2.6),(-4.9,1.9,2.6),(-3.6,3.4,2.4)]+[(x,-14,z) for x in(-13,-6,0,6,13) for z in(1.7,2.6)]+[(0,0,30),(6,0,30),(-8,0,30)]
    A=VV[FF];C=A.mean(1);Nn=np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]);Nn/=np.linalg.norm(Nn,axis=1,keepdims=True);seen=np.zeros(len(FF),bool)
    for e_ in eyes:
        d_=np.array(e_)-C;front=(d_*Nn).sum(1)>0
        for i in np.nonzero(front&~seen)[0]:
            for w in((1/3,1/3,1/3),(.8,.1,.1),(.1,.8,.1),(.1,.1,.8)):
                q=A[i].T@np.array(w);r=np.array(e_)-q;l=np.linalg.norm(r);r/=l
                if tree.ray_cast(Vector(q+Nn[i]*.0008+r*.0004),Vector(r),l)[0] is None:seen[i]=True;break
    log('faces',len(FF),'seen',int(seen.sum()));o=0
    for p in PIECES:
        p.s=[]
        for k,v,t,c in p.t:
            q=seen[o:o+len(t)].copy();o+=len(t)
            if p.whole or k in('s_curtain','s_cloth','s_leaf','s_print') and p.hold=='corner':q[:]=True
            p.s.append(q)
    # 2. charts: each face is laid flat along whichever of its piece's own axes it faces most
    RECT={};AX={'x':0,'y':1,'z':2}
    for pi,p in enumerate(PIECES):
        p.uv=[];p.key=[]
        if p.hold!='chart':continue
        M=p.frame()
        for j_,((k,v,t,c),q) in enumerate(zip(p.t,p.s)):
            L=(v-p.at)@M.T if p.rest is None else np.asarray(p.rest[j_]);a=L[t];n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]);n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12);ax=np.abs(n).argmax(1);sg=np.where(np.take_along_axis(n,ax[:,None],1)[:,0]>0,1,-1);aside=np.zeros(len(t),bool)
            if p.group is not None and j_<len(p.group):gg=np.asarray(p.group[j_])[p.src[j_]];ax,sg=gg[:,0].copy(),gg[:,1].copy()      # cut where it is sewn
            if p.only:want=(AX[p.only[0]],p.only[1]);aside=(ax!=want[0])|(sg!=want[1]);q=q&~((ax==want[0])&(sg==-want[1]));p.s[j_]=q;ax=np.full(len(t),want[0]);sg=np.full(len(t),want[1])
            p.key.append((ax,sg,aside,a))
            for d_ in range(3):
                for g in(-1,1):
                    m=(ax==d_)&(sg==g)&q&~aside
                    if not m.any():continue
                    u,w=[i for i in range(3) if i!=d_];P=a[m].reshape(-1,3);r=RECT.setdefault((pi,d_,g),[9e9,9e9,-9e9,-9e9,p.d]);r[0]=min(r[0],P[:,u].min());r[1]=min(r[1],P[:,w].min());r[2]=max(r[2],P[:,u].max());r[3]=max(r[3],P[:,w].max())
    PAD=3;K=float(os.environ.get('K',1.));box_=lambda r,k:(int(math.ceil((r[2]-r[0])*r[4]*k))+1+2*PAD,int(math.ceil((r[3]-r[1])*r[4]*k))+1+2*PAD)
    def pack(k,W,H):
        free=[(0,0,W,H)];pos={}
        for key,(w,h) in sorted(((key,box_(r,k)) for key,r in RECT.items()),key=lambda q:-max(q[1])):
            best=None
            for fx,fy,fw,fh in free:
                for t,(a_,b_) in enumerate(((w,h),(h,w))):
                    if a_<=fw and b_<=fh:
                        s_=(min(fw-a_,fh-b_),fy,fx)
                        if best is None or s_<best[0]:best=(s_,fx,fy,a_,b_,t)
            if best is None:return None
            _,x,y,a_,b_,t=best;pos[key]=(x,y,t);new=[]
            for fx,fy,fw,fh in free:
                if x>=fx+fw or x+a_<=fx or y>=fy+fh or y+b_<=fy:new.append((fx,fy,fw,fh));continue
                if x>fx:new.append((fx,fy,x-fx,fh))
                if x+a_<fx+fw:new.append((x+a_,fy,fx+fw-x-a_,fh))
                if y>fy:new.append((fx,fy,fw,y-fy))
                if y+b_<fy+fh:new.append((fx,y+b_,fw,fy+fh-y-b_))
            free=[r for i,r in enumerate(new) if not any(j!=i and q[0]<=r[0] and q[1]<=r[1] and q[0]+q[2]>=r[0]+r[2] and q[1]+q[3]>=r[1]+r[3] and (q!=r or j<i) for j,q in enumerate(new))]
        return pos
    k=math.sqrt(SIZE*SIZE/sum(w*h for w,h in(box_(r,1.) for r in RECT.values())))
    while True:
        pos=pack(k,SIZE,SIZE)
        if pos:break
        k*=.975
    log('charts',len(RECT),'scale',round(k,3),'of the density asked for')
    for pi,p in enumerate(PIECES):
        for (ax,sg,aside,a),q in zip(p.key,p.s):
            uv=np.zeros((len(ax),3,2),np.float32)
            for (qi,d_,g),r in RECT.items():
                if qi!=pi:continue
                m=(ax==d_)&(sg==g)
                if not m.any():continue
                u,w=[i for i in range(3) if i!=d_];x,y,t=pos[(qi,d_,g)];U=(np.clip(a[m][:,:,u],r[0],r[2])-r[0])*r[4]*k+PAD+.5;V=(np.clip(a[m][:,:,w],r[1],r[3])-r[1])*r[4]*k+PAD+.5
                if t:U,V=V,U
                uv[m]=np.stack([(x+U)/SIZE,(y+V)/SIZE],-1)
            p.uv.append(uv)
        # the fine skin lies on the same picture, panel for panel
        if p.f is None:continue
        p.fuv=[];p.fs=[]
        for j_,(k_,v,t,c) in enumerate(p.f):
            g_=np.asarray(p.fine_group[j_])[p.fsrc[j_]];a=np.asarray(p.fine_rest[j_])[t];p.fs.append(np.asarray(p.fine_keep[j_])[p.fsrc[j_]]);uv=np.zeros((len(t),3,2),np.float32)
            for (qi,d_,g),r in RECT.items():
                if qi!=pi:continue
                m=(g_[:,0]==d_)&(g_[:,1]==g)
                if not m.any():continue
                u,w=[i for i in range(3) if i!=d_];x,y,t_=pos[(qi,d_,g)];U=(np.clip(a[m][:,:,u],r[0],r[2])-r[0])*r[4]*k+PAD+.5;V=(np.clip(a[m][:,:,w],r[1],r[3])-r[1])*r[4]*k+PAD+.5
                if t_:U,V=V,U
                uv[m]=np.stack([(x+U)/SIZE,(y+V)/SIZE],-1)
            p.fuv.append(uv)
    # 3. what gets baked. Where a finer version was made, the light is traced on that. The plain one, which is what the page draws, shares its
    # picture, because both were laid out flat the same way.
    for p in PIECES:bpy.data.objects.remove(OBJ[p.name])
    def joined(name,items,uv=False,full=False,fine=False):
        V=[];F=[];C=[];mi=[];U=[];slot=[];b=0;src=[]
        for p in items:
            for j,(k,v,t,c) in enumerate(p.f if fine else p.t):
                m=np.ones(len(t),bool) if full else p.fs[j] if fine else p.s[j]
                if not m.any():continue
                if k not in slot:slot.append(k)
                V.append(v);F.append(t[m]+b);C.append(c);mi+=[slot.index(k)]*int(m.sum());b+=len(v)
                if uv:U.append((p.fuv if fine else p.uv)[j][m])
        if not V:return None
        V,F,C=map(np.concatenate,(V,F,C));m=bpy.data.meshes.new(name);m.from_pydata(V.tolist(),[],F.tolist());m.update()
        for k in slot:m.materials.append(material(k))
        m.polygons.foreach_set('material_index',mi);a=m.color_attributes.new('tone','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.concatenate([C,np.ones((len(C),1))],1).astype(np.float32).ravel());m.polygons.foreach_set('use_smooth',[slot[i] in SMOOTH for i in mi])
        if uv:l=m.uv_layers.new(name='light');l.data.foreach_set('uv',np.concatenate(U).reshape(-1).astype(np.float32));m.uv_layers.active=l;l.active_render=True
        m.set_sharp_from_angle(angle=math.radians(48));o=bpy.data.objects.new(name,m);S.collection.objects.link(o);return o
    glow=lambda p:all(k in GLOW or k in KEEP for k,_,_,_ in p.t)
    CH=[p for p in PIECES if p.hold=='chart' and not p.high];HI=[p for p in PIECES if p.hold=='chart' and p.high];CO=[p for p in PIECES if p.hold=='corner' and not glow(p)];GO=[p for p in PIECES if glow(p)]
    flat=joined('flat',CH,True);low=joined('low',HI,True,fine=True);shine=joined('shine',GO,full=True)
    # faces nobody sees still cast shadows
    rest=[]
    for p in CH+CO:
        for j,(k,v,t,c) in enumerate(p.t):
            m=~p.s[j]
            if m.any() and k not in GLOW:rest.append((k,v,[tuple(q) for q in t[m].tolist()],c))
    for p in HI:
        for j,(k,v,t,c) in enumerate(p.f):
            m=~p.fs[j]
            if m.any():rest.append((k,v,[tuple(q) for q in t[m].tolist()],c))
    unseen=mesh('unseen',rest)
    # corners: things too round to lie flat, divided until no edge is long
    import bmesh
    corner=[]
    for p in CO:
        for j,(k,v,t,c) in enumerate(p.t):
            if k in GLOW or k in KEEP:
                mesh('g',[(k,v,[tuple(q) for q in t.tolist()],c)]);continue
            m=p.s[j]
            if not m.any():continue
            o=mesh(f'{p.name}.{j}',[(k,v,[tuple(q) for q in t[m].tolist()],c)]);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=5e-5)
            for _ in range(5):
                e_=[e for e in bm.edges if e.calc_length()>p.div]
                if not e_:break
                bmesh.ops.subdivide_edges(bm,edges=e_,cuts=1,use_grid_fill=True)
            bmesh.ops.triangulate(bm,faces=bm.faces)
            # a sharp edge is two surfaces, each with its own light
            sh=[e for e in bm.edges if len(e.link_faces)==2 and e.calc_face_angle(0)>math.radians(48)]
            if sh:bmesh.ops.split_edges(bm,edges=sh)
            loose=[v_ for v_ in bm.verts if not v_.link_faces];bmesh.ops.delete(bm,geom=loose,context='VERTS');bm.to_mesh(o.data);bm.free();o.data.update();corner.append((p,k,o))
    CORN=[(p.name,k,len(o.data.vertices)) for p,k,o in corner]
    log('corner points',sum(len(o.data.vertices) for _,_,o in corner))
    from collections import Counter
    cn=Counter()
    for p_,_,o in corner:cn[p_.name]+=len(o.data.vertices)
    print(cn.most_common(40));print('charted',Counter({p.name:int(sum(q.sum() for q in p.s)) for p in CH+HI}).most_common(30))
    def one(items):
        V=[];F=[];T=[];mi=[];slot=[];b=0;pc=[]
        for i,(p,k,o) in enumerate(items):
            m=o.data;n=len(m.vertices);v=np.empty(n*3,np.float32);m.vertices.foreach_get('co',v);t=np.empty(len(m.polygons)*3,np.int32);m.polygons.foreach_get('vertices',t);tn=np.empty(n*4,np.float32);m.color_attributes['tone'].data.foreach_get('color',tn)
            if k not in slot:slot.append(k)
            V.append(v.reshape(-1,3));F.append(t.reshape(-1,3)+b);T.append(tn.reshape(-1,4));mi+=[slot.index(k)]*(len(t)//3);pc+=[i]*(len(t)//3);b+=n;bpy.data.objects.remove(o)
        m=bpy.data.meshes.new('all');m.from_pydata(np.concatenate(V).tolist(),[],np.concatenate(F).tolist());m.update()
        for k in slot:m.materials.append(material(k))
        m.polygons.foreach_set('material_index',mi);a=m.color_attributes.new('tone','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.concatenate(T).ravel());m.polygons.foreach_set('use_smooth',[True]*len(mi));at=m.attributes.new('piece','INT','FACE');at.data.foreach_set('value',pc);o=bpy.data.objects.new('all',m);S.collection.objects.link(o);return o
    ALL=one(corner)
    img=bpy.data.images.new('bake',SIZE,SIZE,float_buffer=True,alpha=True);img.colorspace_settings.name='Non-Color'
    for ob in(flat,low):
        for m in ob.data.materials:
            N=m.node_tree.nodes
            if 'bake' not in N:t=N.new('ShaderNodeTexImage');t.name='bake';t.image=img
            N.active=N['bake'];N['bake'].select=True
    CY=S.cycles;CY.use_denoising=False;CY.use_adaptive_sampling=False;CY.sample_clamp_direct=0;B=S.render.bake;B.use_pass_direct=B.use_pass_indirect=True;B.use_pass_color=False;B.margin=2;B.margin_type='EXTEND';OLD=os.environ.get('CORNERS')
    def only(*o):
        for x in bpy.context.selected_objects:x.select_set(False)
        for x in o:x.select_set(True)
        bpy.context.view_layer.objects.active=o[0]
    Q={}
    for name,on in(('sky',False),('lamp',True)):
        lamps(on);bg.inputs[1].default_value=0 if on else EV;img.pixels.foreach_set(np.zeros(SIZE*SIZE*4,np.float32));CY.samples=SPP;B.target='IMAGE_TEXTURES'
        B.use_selected_to_active=False;only(flat);bpy.ops.object.bake(type='DIFFUSE',use_clear=False);log(name,'flat')
        only(low);bpy.ops.object.bake(type='DIFFUSE',use_clear=False);log(name,'soft')
        a=np.empty(SIZE*SIZE*4,np.float32);img.pixels.foreach_get(a);np.save(f'{name}{SIZE}.npy',a.reshape(SIZE,SIZE,4)[:,:,:3]);print(np.percentile(a.reshape(-1,4)[:,:3],[50,90,99,99.9]))
        if OLD:continue                       # the pieces lit at their corners have not changed: their light is kept from an earlier run
        B.target='VERTEX_COLORS';CY.samples=RAYS
        for o in [ALL]:
            m=o.data
            if 'bake' not in m.color_attributes:m.color_attributes.new('bake','FLOAT_COLOR','POINT')
            m.color_attributes.active_color=m.color_attributes['bake'];m.color_attributes.render_color_index=list(m.color_attributes.keys()).index('bake');only(o);bpy.ops.object.bake(type='DIFFUSE');a=np.empty(len(m.vertices)*4,np.float32);m.color_attributes['bake'].data.foreach_get('color',a);Q[f'corner_{name}']=a.reshape(-1,4)[:,:3].copy()
        log(name,'corners')
    lamps(False);bg.inputs[1].default_value=EV;S.world.light_settings.distance=.14
    for name,kind_,n_ in(('shape','NORMAL',2),('nook','AO',int(os.environ.get('AO',96)))):
        img.pixels.foreach_set(np.zeros(SIZE*SIZE*4,np.float32));CY.samples=n_;B.target='IMAGE_TEXTURES';B.normal_space='OBJECT'
        only(flat);bpy.ops.object.bake(type=kind_,use_clear=False);only(low);bpy.ops.object.bake(type=kind_,use_clear=False)
        a=np.empty(SIZE*SIZE*4,np.float32);img.pixels.foreach_get(a);np.save(f'{name}{SIZE}.npy',a.reshape(SIZE,SIZE,4)[:,:,:3]);log(name)
    # 4. everything the browser needs, piece by piece
    def dump(o,tag,uv):
        m=o.data;m.calc_loop_triangles();n=len(m.loop_triangles);tl=np.empty(n*3,np.int32);m.loop_triangles.foreach_get('loops',tl);tm=np.empty(n,np.int32);m.loop_triangles.foreach_get('material_index',tm);lv=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',lv);co=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',co);no_=np.empty(len(m.loops)*3,np.float32);m.corner_normals.foreach_get('vector',no_);tn=np.empty(len(m.vertices)*4,np.float32);m.color_attributes['tone'].data.foreach_get('color',tn)
        Q.update({tag+'_P':co.reshape(-1,3)[lv[tl]],tag+'_N':no_.reshape(-1,3)[tl],tag+'_C':tn.reshape(-1,4)[lv[tl]][:,:3],tag+'_m':tm,tag+'_names':np.array([x.name for x in m.materials])})
        if uv:u=np.empty(len(m.loops)*2,np.float32);m.uv_layers['light'].data.foreach_get('uv',u);Q[tag+'_U']=u.reshape(-1,2)[tl]
        return lv[tl]
    drawn=joined('drawn',HI,True);dump(flat,'flat',True);dump(drawn,'soft',True);dump(shine,'shine',False) if shine else None
    # which joints between boards are in the dark
    J=[]
    for p in CH:
        for (ax,sg,aside,a),q in zip(p.key,p.s):J.append(aside[q])
    Q['flat_aside']=np.concatenate(J)
    Q['corner_v']=dump(ALL,'corner',False);pc=np.empty(len(ALL.data.polygons),np.int32);ALL.data.attributes['piece'].data.foreach_get('value',pc);Q['corner_piece']=pc;Q['corner_names_']=np.array([a for a,_,_ in CORN]);Q['corner_mats_']=np.array([k for _,k,_ in CORN])
    gl=[(k,v,t,c) for p in CO for k,v,t,c in p.t if k in GLOW or k in KEEP]
    for i,(k,v,t,c_) in enumerate(gl):Q[f'g{i}_name']=k;Q[f'g{i}_P']=v[t.ravel()];a=v[t];n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]);n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12);Q[f'g{i}_N']=np.repeat(n,3,0)
    if OLD:Q.update({k:v for k,v in np.load(OLD,allow_pickle=False).items() if k.startswith('corner_')})
    np.savez(f'lounge{SIZE}.npz',glows=len(gl),**Q);log('saved')
