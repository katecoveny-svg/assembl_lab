"""The cabin console for the browser: the same design as the film, with the leather carried further out and the fine
grain left to textures. Run: venv/bin/python export_cabin.py out.glb"""
import sys; OUT=sys.argv[1]; import os; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
src=open(HERE+'/cabin.py').read()
for a,b in (("0.092,0.46,0.030)","0.092,1.30,0.030)"),("0.092+2*dw,0.46+2*dw","0.092+2*dw,1.30+2*dw"),
  ("X=np.linspace(-0.27,0.27,1100); Y=np.linspace(0.0492,0.19,430)","X=np.linspace(-0.66,0.66,1600); Y=np.r_[np.linspace(0.0492,0.115,260),np.linspace(0.117,0.70,60)]"),
  ("np.arange(-0.27,0.27,0.0062)","np.arange(-0.62,0.62,0.0062)"),("xs=np.linspace(-0.27,0.27,400)","xs=np.linspace(-0.62,0.62,900)"),
  ("K=14; J=8","K=8; J=6"),("np.linspace(0,2*math.pi,n*10,endpoint=False)","np.linspace(0,2*math.pi,n*4,endpoint=False)"),("np.linspace(z0,z1,m*8+1)","np.linspace(z0,z1,m*4+1)"),("c.resolution_u=8","c.resolution_u=3"),("(('QUIET',150),('TOUR',90),('SPORT',30))","(('QUIET',-150),('TOUR',-90),('SPORT',-30))"),("text(name,0.0037","text(name,0.0043"),("r=0.0415","r=0.0412")):
    assert a in src,a; src=src.replace(a,b)
ns={'__name__':'cabin'}; exec(compile(src,'cabin_web','exec'),ns)
from lib import *
reset(); names=['tan','thread','wood','bronze','bronzep','bronzes','pblack','rosee']; M={n:pbsdf(n) for n in names}; M['mode']={k:pbsdf('mode'+k) for k in('QUIET','TOUR','SPORT')}
_g=ns['grid']; dense={}
def g2(name,P,mat=None,*a,**k):
    if name!='lea': return _g(name,P,mat,*a,**k)
    d0=np.gradient(P,axis=0); d1=np.gradient(P,axis=1); N=np.cross(d0,d1); N/=np.linalg.norm(N,axis=2,keepdims=True)
    if N[5,5,2]<0: N=-N
    iu=np.unique(np.r_[np.arange(0,P.shape[0],4),P.shape[0]-1]); iv=np.unique(np.r_[np.arange(0,250,3),np.arange(250,P.shape[1],5),P.shape[1]-1]); o=_g(name,P[np.ix_(iu,iv)],mat,*a,**k); n=N[np.ix_(iu,iv)].reshape(-1,3)
    o.data.normals_split_custom_set_from_vertices([tuple(v) for v in n]); return o
ns['grid']=g2
root,knob=ns['console'](M); bpy.context.view_layer.update()
def under(o,e):
    while o: 
        if o==e: return True
        o=o.parent
    return False
dg=bpy.context.evaluated_depsgraph_get(); B={}
for o in [o for o in bpy.context.scene.objects if o.type in('MESH','FONT')]:
    m=o.data.materials[0].name; B.setdefault(('knob' if under(o,knob) else 'con')+'__'+m,[]).append(o)
keep=[]
for n,os_ in B.items():
    V=[];F=[];NN=[]
    for o in os_:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); mw=o.matrix_world; nm=mw.to_3x3().inverted().transposed(); cn=[tuple(c.vector) for c in me.corner_normals]; i0=len(V); V+=[mw@v.co for v in me.vertices]; flip=mw.determinant()<0
        for p in me.polygons:
            idx=list(p.loop_indices); idx=idx[::-1] if flip else idx; F.append([me.loops[i].vertex_index+i0 for i in idx]); NN+=[(nm@Vector(cn[i])).normalized() for i in idx]
    me=bpy.data.meshes.new(n); me.from_pydata([tuple(v) for v in V],[],F); me.update(); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.normals_split_custom_set([tuple(x) for x in NN]); me.materials.append(os_[0].data.materials[0]); keep.append(bpy.data.objects.new(n,me))
for o in list(bpy.context.scene.objects): bpy.data.objects.remove(o,do_unlink=True)
for o in keep: link(o)
# contact shading
V=[];F=[]
for o in keep:
    i0=len(V); V+=[v.co for v in o.data.vertices]; F+=[tuple(i+i0 for i in p.vertices) for p in o.data.polygons]
bvh=BVHTree.FromPolygons(V,F); rng=np.random.default_rng(2); D=rng.normal(size=(36,3)); D/=np.linalg.norm(D,axis=1)[:,None]; D=[Vector(d) for d in D]
for o in keep:
    me=o.data; out=[]
    for v,n in zip(me.vertices,me.vertex_normals):
        n=Vector(n.vector); b=v.co+n*0.0004; h=t=0.0
        for d in D:
            k=d.dot(n)
            if k<0: d=-d;k=-k
            t+=k; q=bvh.ray_cast(b,d,0.03)
            if q[0] is not None: h+=k*(1-q[3]/0.03)
        out.append(1.0 if o.name=='con__wood' else max(0.0,1-1.05*h/t))
    ca=me.color_attributes.new('Color','BYTE_COLOR','POINT'); L=np.repeat(np.array(out)[:,None],4,1); L[:,3]=1; ca.data.foreach_set('color',L.astype('f').reshape(-1)); me.color_attributes.active_color=ca; me.color_attributes.render_color_index=0; print(o.name,len(me.vertices),len(me.polygons))
bpy.ops.preferences.addon_enable(module='io_scene_gltf2')
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_yup=True,export_texcoords=False,export_animations=False,export_vertex_color='ACTIVE',export_all_vertex_colors=False)
