# Light on the small things: the finished house, with the plain versions taken out and the real ones put in, lit by the evening and then by the
# lamps. Light is kept at the crossings points.mjs laid out, and as a picture on top of the coffee table, where every shadow shows.
#   RAYS=256 python3 light.py bake          -> light.npz, top.npz
#   python3 light.py look out.jpg 900 1400 40 "[((x,y,z),(x,y,z),fov,.5)]"     a traced picture of it, the way lounge/light.py makes them
import sys,os,json,numpy as np
HERE='/home/claude/near/';MODE_,REST=sys.argv[1],sys.argv[2:]
src=open('/home/claude/lounge/light.py').read();cut=src.index("if MODE=='look':");head=src[:cut];tail=src[cut:src.index("if MODE=='patch':")]
NAME='fine' if MODE_=='look' else 'points';about=json.load(open(HERE+NAME+'.json'));raw=open(HERE+NAME+'.bin','rb').read();COUNT_=about['points'];PTS,NOR,COL=(np.frombuffer(raw,np.float32,COUNT_*3,i*COUNT_*12).reshape(COUNT_,3) for i in range(3));TRI=np.frombuffer(raw,np.uint32,about['corners'],COUNT_*36).reshape(-1,3).astype(np.int32)
OUT_='''
for _k,_p in _parts_.items():
    if not _p:continue
    _keep=[i for i,(v,r) in enumerate(zip(_p.v,_p.r)) if not take(_k,i,v,r)]
    if len(_keep)==len(_p.v):continue
    _f=[];_b=0
    for i in _keep:
        _o=sum(len(x) for x in _p.v[:i]);_f.append([tuple(a-_o+_b for a in q) for q in _p.f[i]]);_b+=len(_p.v[i])
    _p.v=[_p.v[i] for i in _keep];_p.c=[_p.c[i] for i in _keep];_p.r=[_p.r[i] for i in _keep];_p.f=_f;_p.count=_b
for _k in [k for k,p in _parts_.items() if not p or not p.v or not sum(len(v) for v in p.v)]:del _parts_[_k]
PIECES[:]=[p for p in PIECES if p.name!='books']
'''
sys.argv=['light.py','look']+REST
lst=open(os.path.join(os.path.dirname(os.path.realpath(__file__)),'list.py')).read();take_src=lst[lst.index('FIN={'):lst.index('for k,p in parts.items():')].replace('FIN={','FIN_={',1)
head=head.replace("S,obs=scene.build(glass=True)","import everyday as E,lounge as L\nfrom kit import parts as _parts_\nexec(TAKE)\nexec(OUT_)\nS,obs=scene.build(glass=True)",1)
exec(compile(head.replace("LAMPS=1.1","LAMPS=1.1;TAKE=take_src",1),'light','exec'))
def near_mesh(name,TRI):
    m=bpy.data.meshes.new(name);m.from_pydata(PTS.tolist(),[],TRI.tolist());m.update();a=m.color_attributes.new('tone','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.concatenate([COL,np.ones((COUNT_,1),np.float32)],1).ravel());m.polygons.foreach_set('use_smooth',[True]*len(TRI));m.normals_split_custom_set_from_vertices(NOR.tolist())
    M=bpy.data.materials.new('near');N,L_=nodes(M);b=next(q for q in N if q.type=='BSDF_PRINCIPLED');c=N.new('ShaderNodeVertexColor');c.layer_name='tone';L_.new(c.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.6;m.materials.append(M);o=bpy.data.objects.new(name,m);S.collection.objects.link(o);return o
# What casts no shadow here (list.py calls it a ghost) stands in the light without being in its way.
FORMS_=json.load(open(HERE+'forms.json'));GH=np.zeros(COUNT_,bool)
for f_i,o_i,k_i,_a,_b in about['about']:GH[o_i:o_i+k_i]=bool(FORMS_[f_i].get('ghost'))
# Ferns and flowers are mostly air. Drawn as coarsely as light is kept, they would lie in their own shade, so they get their light as if each crossing were a
# crumb standing there alone, and how deep in the plant it is is worked out after. To everything else they are in the way as usual.
AIR=np.zeros(COUNT_,bool)
for f_i,o_i,k_i,_a,_b in about['about']:AIR[o_i:o_i+k_i]=FORMS_[f_i]['op'] in('frond','brush')
NEAR,GHOST,AIRY=near_mesh('near',TRI[~(GH|AIR)[TRI[:,0]]]),near_mesh('ghost',TRI[GH[TRI[:,0]]]),near_mesh('airy',TRI[AIR[TRI[:,0]]]);log('near',COUNT_,'ghosts',int(GH.sum()))
if MODE_=='look':exec(compile(tail,'look','exec'));sys.exit()
# --- the top of the coffee table, as a flat picture -------------------------------------------------------------------------------------------
TOP=dict(x=1.05,y=.35,r=.56,z=F+.36);SIZE=int(os.environ.get('TOP',640))
bpy.data.objects.remove(OBJ['table']);P_=next(p for p in PIECES if p.name=='table');k_,v_,f_,c_=P_.low[0];v_=np.asarray(v_);flat=[q for q in f_ if all(v_[i,2]>TOP['z']-1e-5 and np.hypot(v_[i,0]-TOP['x'],v_[i,1]-TOP['y'])<.5351 for i in q)];rest=[q for q in f_ if q not in set(flat)] if len(f_)<20000 else f_
mesh('table-rest',[(k_,v_,rest,np.broadcast_to(c_,(len(v_),3)))]);disc=mesh('table-top',[(k_,v_,flat,np.broadcast_to(c_,(len(v_),3)))]);m=disc.data;uv=m.uv_layers.new(name='light');vi=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',vi);co=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',co);co=co.reshape(-1,3)[vi]
uv.data.foreach_set('uv',np.stack([(co[:,0]-TOP['x'])/TOP['r']/2+.5,(co[:,1]-TOP['y'])/TOP['r']/2+.5],1).astype(np.float32).ravel());m.uv_layers.active=uv
img=bpy.data.images.new('bake',SIZE,SIZE,float_buffer=True,alpha=True);img.colorspace_settings.name='Non-Color'
for M in m.materials:
    N=M.node_tree.nodes;t=N.new('ShaderNodeTexImage');t.name='bake';t.image=img;N.active=t;t.select=True
CY=S.cycles;CY.use_denoising=False;CY.use_adaptive_sampling=False;CY.sample_clamp_direct=0;B=S.render.bake;B.use_pass_direct=B.use_pass_indirect=True;B.use_pass_color=False;B.use_selected_to_active=False;B.margin=6
RAYS=int(os.environ.get('RAYS',256));SPP=int(os.environ.get('SPP',96));
for o_ in(NEAR,GHOST):nm=o_.data;nm.color_attributes.new('bake','FLOAT_COLOR','POINT');nm.color_attributes.active_color=nm.color_attributes['bake'];nm.color_attributes.render_color_index=list(nm.color_attributes.keys()).index('bake')
GHOST.visible_diffuse=GHOST.visible_shadow=GHOST.visible_glossy=False;Q={};T={}
AIRY.data.color_attributes.new('bake','FLOAT_COLOR','POINT')
def crumbs():
    i=np.nonzero(AIR)[0];n_=NOR[i]/np.maximum(np.linalg.norm(NOR[i],axis=1,keepdims=True),1e-6);a=np.cross(n_,np.where(np.abs(n_[:,2:])<.9,[[0,0,1.]],[[1.,0,0]]));a/=np.linalg.norm(a,axis=1,keepdims=True);b=np.cross(n_,a);c=PTS[i]+n_*.0025;r=.0012
    v=np.stack([c+a*r,c-a*r*.5+b*r*.87,c-a*r*.5-b*r*.87],1).reshape(-1,3);m=bpy.data.meshes.new('crumbs');m.from_pydata(v.tolist(),[],np.arange(len(v)).reshape(-1,3).tolist());m.update();m.materials.append(NEAR.data.materials[0]);m.color_attributes.new('tone','FLOAT_COLOR','POINT').data.foreach_set('color',np.ones(len(v)*4,np.float32));m.color_attributes.new('bake','FLOAT_COLOR','POINT');m.color_attributes.active_color=m.color_attributes['bake'];m.color_attributes.render_color_index=1
    o=bpy.data.objects.new('crumbs',m);S.collection.objects.link(o);o.visible_diffuse=o.visible_shadow=o.visible_glossy=False;return i,o
AI_,CRUMB=crumbs();PARTS=os.environ.get('ONLY','all')
if PARTS=='air':Q_=dict(np.load(HERE+'light.npz'))
def only(o):
    for x in bpy.context.selected_objects:x.select_set(False)
    o.select_set(True);bpy.context.view_layer.objects.active=o
for name,on in(('sky',False),('lamp',True)):
    lamps(on);bg.inputs[1].default_value=0 if on else EV
    B.target='VERTEX_COLORS';CY.samples=RAYS//2;AIRY.hide_render=True;only(CRUMB);bpy.ops.object.bake(type='DIFFUSE');a=np.empty(len(AI_)*12,np.float32);CRUMB.data.color_attributes['bake'].data.foreach_get('color',a);air=a.reshape(-1,3,4)[:,:,:3].mean(1);AIRY.hide_render=False;log(name,'air',np.percentile(air,[5,50,95]).round(3))
    if PARTS=='air':Q_[name][AI_]=air;continue
    CRUMB.hide_render=True;CY.samples=RAYS;Q[name]=np.zeros((COUNT_,3),np.float32)
    for o_,mine in((NEAR,~GH),(GHOST,GH)):only(o_);bpy.ops.object.bake(type='DIFFUSE');a=np.empty(COUNT_*4,np.float32);o_.data.color_attributes['bake'].data.foreach_get('color',a);Q[name][mine]=a.reshape(-1,4)[mine][:,:3]
    Q[name][AI_]=air;CRUMB.hide_render=False;log(name,np.percentile(Q[name],[5,50,95]).round(3))
    B.target='IMAGE_TEXTURES';CY.samples=SPP;only(disc);img.pixels.foreach_set(np.zeros(SIZE*SIZE*4,np.float32));bpy.ops.object.bake(type='DIFFUSE',use_clear=True);a=np.empty(SIZE*SIZE*4,np.float32);img.pixels.foreach_get(a);T[name]=a.reshape(SIZE,SIZE,4)[:,:,:3].copy();log(name,'top',np.percentile(T[name],[5,50,95]).round(3))
if PARTS=='air':np.savez(HERE+'light.npz',**Q_);log('saved the air');sys.exit()
np.savez(HERE+'light.npz',**Q);np.savez(HERE+'top.npz',**T,about=np.array([TOP['x'],TOP['y'],TOP['r'],TOP['z']]));log('saved')
