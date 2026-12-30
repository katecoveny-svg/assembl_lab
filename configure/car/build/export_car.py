"""Our own grand tourer, exported for the browser. Run: venv/bin/python export_car.py out.glb
Everything is computed from the curves in car.py; no traced, scanned or bought geometry."""
import sys; OUT=sys.argv[1]; import os; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import car as K
from car import *
reset()
names=['paint','paint2','rubber','rim','rose','steel','disc','dark','black','trim','caliper','glass','chrome','front','tail','steel2']
M={n:pbsdf(n,(0.5,0.5,0.5)) for n in names}
_tube=K.tube
def tube2(name,pts,r,mat,parent=None,seg=10,closed=False,flat=1.0,up=None):
    pts=np.array(pts); step={'door':2,'bon':2,'tailrec':2,'tailbar':2,'headrec':2,'headbar':2,'blade':3,'handle':1}.get(name,2)
    q=pts[::step]; q=q if np.allclose(q[-1],pts[-1]) else np.vstack([q,pts[-1]])
    return _tube(name,q,r,mat,parent,{'door':5,'bon':5,'blade':6,'tailbar':8,'headbar':8}.get(name,min(seg,10)),closed,flat,up)
K.tube=tube2
# wheels are exported once each and placed by the page
K.wheel=lambda parent,M,side=1,detail=1:(None,None)
_can=K.canopy; K.canopy=lambda: _can(440,60)
root,_=K.build(M)
# the body again, lighter, with normals taken from the fine surface so reflections stay clean
old=bpy.data.objects['body']; bpy.data.objects.remove(old,do_unlink=True)
P=full(body_points(90,60)); d0=np.gradient(P,axis=0); d1=np.gradient(P,axis=1); Nn=np.cross(d0,d1); Nn/=np.linalg.norm(Nn,axis=2,keepdims=True)+1e-12
c=P.shape[1]//2; 
if (Nn[260,20]*[0,1,0]).sum()<0: Nn=-Nn
iu=np.unique(np.r_[np.arange(0,520,2),519]); nv=P.shape[1]; iv=np.unique(np.r_[np.arange(0,nv,2),nv-1]); Q=P[np.ix_(iu,iv)]; N2=Nn[np.ix_(iu,iv)]
for e,k in ((0,1),(-1,-2)): N2[e]=N2[k]*(1,0,1); N2[e]/=np.linalg.norm(N2[e],axis=1,keepdims=True)+1e-9  # nose and tail centre lines
b=grid('body',Q,M['paint'],parent=root,flip=True)
vn=N2.reshape(-1,3); fn=np.array([p.normal for p in b.data.polygons][5000]); k=b.data.polygons[5000].vertices[0]
print('winding agrees',float(np.dot(fn,vn[k]))>0)
if np.dot(fn,vn[k])<0: b.data.flip_normals()
b.data.normals_split_custom_set_from_vertices([tuple(v) for v in vn])
# ---------------------------------------------------------------- wheels
def spokes(par,M,ns,offs,wf,yf,dp,sweep=0.0,r0=0.050,n=22):
    hw=0.128; rr=0.262; hs=[]
    for k in range(ns):
        for of in offs:
            a0=2*math.pi*k/ns; P=[]
            for r in np.linspace(r0,rr-0.0035,n):
                u=(r-r0)/(rr-0.0035-r0); a=a0+sweep*u**1.2; o=of(u); w=wf(u); y=yf(u); ca,sa=math.cos(a),math.sin(a)
                Rm=rr-0.0035; q=lambda dx: min(r,math.sqrt(Rm*Rm-(o+dx)**2)); P.append([(q(dx)*ca-(o+dx)*sa,y+dy,q(dx)*sa+(o+dx)*ca) for dx,dy in ((-w,-dp(u)),(-w,-0.003),(-w*0.72,0),(w*0.72,0),(w,-0.003),(w,-dp(u)))])
            s=grid('sp',np.array(P),M['rim'],closev=True,parent=par); fixn(s); sharp(s,30)
def rimset(par,M):
    hw=0.128; rr=0.262
    q=lathe('rim',[(rr+0.006,hw-0.004),(rr+0.004,hw+0.0015),(rr-0.002,hw+0.0025),(rr-0.007,hw),(rr-0.010,hw-0.008),(rr-0.016,hw-0.030),(rr-0.030,0.02),(rr-0.036,-0.05),(rr-0.012,-hw+0.01),(rr+0.004,-hw)],M['rim'],128,parent=par); sharp(q,40)
def hub(par,M,bolts=True):
    hw=0.128
    h=lathe('hubc',[(0,hw-0.036),(0.026,hw-0.036),(0.0275,hw-0.0375),(0.028,hw-0.041),(0.031,hw-0.041),(0.033,hw-0.043),(0.066,hw-0.049),(0.072,hw-0.053),(0.074,hw-0.075),(0.070,hw-0.09)],M['rim'],64,parent=par); sharp(h,30)
    lathe('ringc',[(0.0205,hw-0.0358),(0.0215,hw-0.0352),(0.0225,hw-0.0352),(0.0235,hw-0.0358)],M['rose'],64,parent=par)
    if bolts:
        for k in range(5):
            a=2*math.pi*(k+0.5)/5; c=(0.050*math.cos(a),0,0.050*math.sin(a))
            lathe('well',[(0.0105,hw-0.0455),(0.0098,hw-0.0462),(0.0098,hw-0.062)],M['dark'],24,parent=par,loc=c); b=lathe('bolt',[(0,hw-0.0495),(0.0055,hw-0.0495),(0.0066,hw-0.0505),(0.0066,hw-0.062)],M['steel'],6,parent=par,loc=c); sharp(b,20)
hw=0.128
groups={}
def E(n):
    e=bpy.data.objects.new(n,None); link(e); groups[n]=e; return e
w1=E('wheel_twin'); rimset(w1,M); hub(w1,M)
yA=lambda u: hw-0.050+0.0503*u**2.0+0.010*(1-u)**3
spokes(w1,M,10,[lambda u:-(0.0085+0.024*u**1.25),lambda u:0.0085+0.024*u**1.25],lambda u:0.0068-0.0012*math.sin(u*math.pi)+0.004*u**8+0.004*(1-u)**6+0.0085*u**16,yA,lambda u:0.030-0.006*u)
w2=E('wheel_five'); rimset(w2,M); hub(w2,M)
spokes(w2,M,5,[lambda u:-(0.0165+0.020*u**1.6),lambda u:0.0165+0.020*u**1.6],lambda u:0.0145-0.0035*math.sin(u*math.pi)+0.010*u**10,lambda u: hw-0.046+0.0463*u**1.7+0.008*(1-u)**3,lambda u:0.040-0.012*u)
spokes(w2,M,5,[lambda u:0.0],lambda u:0.013*(1-0.55*u),lambda u: hw-0.062+0.030*u**1.7,lambda u:0.020)
w3=E('wheel_aero'); rimset(w3,M)
d=lathe('dish',[(0,hw-0.012),(0.030,hw-0.012),(0.032,hw-0.0135),(0.036,hw-0.0135),(0.038,hw-0.012),(0.110,hw-0.016),(0.176,hw-0.012),(0.182,hw-0.0135),(0.184,hw-0.018),(0.184,hw-0.036)],M['rim'],128,parent=w3); sharp(d,30)
lathe('ringc',[(0.0322,hw-0.0128),(0.0332,hw-0.0120),(0.0348,hw-0.0120),(0.0358,hw-0.0128)],M['rose'],64,parent=w3)
spokes(w3,M,24,[lambda u:0.0],lambda u:0.0098+0.006*u**6,lambda u: hw-0.013+0.0133*u**1.5,lambda u:0.030,sweep=0.30,r0=0.181,n=10)
# tyre, disc and caliper from the film's wheel
import importlib, types
src=open(HERE+'/car.py').read(); ns={}; exec(compile(src,'car','exec'),ns)
tmp=bpy.data.objects.new('tmp',None); link(tmp)
_l=ns['lathe']; ns['lathe']=lambda name,prof,mat,seg=128,*a,**k: _l(name,prof,mat,{'tyre':128,'disc':96,'bell':64}.get(name,min(seg,64)),*a,**k)
h_,f_=ns['wheel'](tmp,M,1)
ty,di,ca=E('tyreset'),E('brakedisc'),E('brakecaliper')
for o in list(h_.children):
    n=o.name.split('.')[0]
    if n in('tyre','ribs'): o.parent=ty
    elif n in('disc','bell','holes'): o.parent=di
    else: bpy.data.objects.remove(o,do_unlink=True)
for o in list(f_.children): o.parent=ca
for o in (h_,f_,tmp): bpy.data.objects.remove(o,do_unlink=True)
# ---------------------------------------------------------------- join by group and material
def exact(name,cols,flipped=False):
    xs,th,C=_can(1760,240); d0=np.gradient(C,axis=0); d1=np.gradient(C,axis=1); n=np.cross(d0,d1); n/=np.linalg.norm(n,axis=2,keepdims=True)+1e-12
    from mathutils.kdtree import KDTree
    pts=C[::2,::1].reshape(-1,3); nn=n[::2,::1].reshape(-1,3); out=(pts-np.array([-0.4,0,0.6])); s=np.sign((nn*out).sum(1)); nn=nn*s[:,None]; t=KDTree(len(pts))
    for i,q in enumerate(pts): t.insert(q,i)
    t.balance(); o=bpy.data.objects[name]; o.data.normals_split_custom_set_from_vertices([tuple(nn[t.find(v.co)[1]]) for v in o.data.vertices])
    p=o.data.polygons[len(o.data.polygons)//2]; 
    if np.dot(p.normal,nn[t.find(p.center)[1]])<0: o.data.flip_normals()
for n_ in ('glassL','glassR','roof'): exact(n_,None)
bpy.context.view_layer.update()
def ancestor(o):
    while o.parent: o=o.parent
    return o.name
dg=bpy.context.evaluated_depsgraph_get(); buckets={}
for o in [o for o in bpy.context.scene.objects if o.type=='MESH']:
    g=ancestor(o); part='body' if o.name=='body' else ('arch' if o.name.startswith('rail') else o.data.materials[0].name)
    buckets.setdefault((g,part),[]).append(o)
keep=[]
for (g,part),os_ in buckets.items():
    V=[];F=[];NN=[];mt=os_[0].data.materials[0]
    for o in os_:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); mw=o.matrix_world; nm=mw.to_3x3().inverted().transposed()
        cn=[tuple(c.vector) for c in me.corner_normals]; i0=len(V); V+=[mw@v.co for v in me.vertices]; flip=mw.determinant()<0
        for p in me.polygons:
            idx=list(p.loop_indices); vs=[me.loops[i].vertex_index+i0 for i in idx]
            if flip: idx=idx[::-1]; vs=vs[::-1]
            F.append(vs); NN+=[(nm@Vector(cn[i])).normalized() for i in idx]
    me=bpy.data.meshes.new(f'{g}__{part}'); me.from_pydata([tuple(v) for v in V],[],F); me.update(); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.normals_split_custom_set([tuple(n) for n in NN]); me.materials.append(mt)
    o=bpy.data.objects.new(f'{g}__{part}',me); keep.append(o)
print('tracing contact shading',flush=True)
def tree(objs,mats=None):
    V=[];F=[]
    for o,m in objs:
        i0=len(V); V+=[m@v.co for v in o.data.vertices]; F+=[tuple(i+i0 for i in p.vertices) for p in o.data.polygons]
    return BVHTree.FromPolygons(V,F)
from mathutils import Matrix
K_={o.name:o for o in keep}; T=lambda x,y,sg=1: Matrix.Translation((x,sg*y,WZ))@Matrix.Scale(sg,4,(0,1,0))
place=[(o,Matrix()) for o in keep if o.name.startswith('car__')]
rest=[K_[n] for n in K_ if n.startswith(('tyreset','brake'))]
def scene_with(design):
    L=list(place)
    for x,y in ((AX_F,0.772),(AX_R,0.800)): L+=[(o,T(x,y)) for o in rest+[K_[n] for n in K_ if n.startswith('wheel_'+design)]]
    return tree(L)
rng=np.random.default_rng(4); D=rng.normal(size=(40,3)); D/=np.linalg.norm(D,axis=1)[:,None]; D=[Vector(d) for d in D]
def bake(o,bvh,M,rad,floor=True,gain=1.0):
    me=o.data; nr=M.to_3x3(); out=np.ones(len(me.vertices)); co=[M@v.co for v in me.vertices]; no=[(nr@Vector(v.vector)).normalized() for v in me.vertex_normals]
    arch=o.name=='car__body'
    for i,(c,n) in enumerate(zip(co,no)):
        if arch and c.y<-1e-4: continue
        b=c+n*0.0015; hit=0.0; tot=0.0
        for d in D:
            k=d.dot(n)
            if k<0: d=-d; k=-k
            tot+=k; h=bvh.ray_cast(b,d,rad)
            if h[0] is not None:
                if arch and min(math.hypot(h[0].x-AX_F,h[0].z-WZ),math.hypot(h[0].x-AX_R,h[0].z-WZ))<ARCH and abs(h[0].y)>0.45 and h[2] is None: continue
                hit+=k*(1-h[3]/rad)
            elif floor and d.z<0 and b.z/(-d.z)<rad: hit+=k*(1-(b.z/(-d.z))/rad)*0.8
        out[i]=max(0.0,1-gain*hit/tot)
    if arch: # the shell is symmetrical: copy the left side over
        n=P.shape[1]; nv_=len(iv); g=out.reshape(-1,nv_); y=np.array([v.co.y for v in me.vertices]).reshape(-1,nv_); 
        for a in range(g.shape[0]):
            for j in range(nv_):
                if y[a,j]<-1e-4: g[a,j]=g[a,nv_-1-j]
        out=g.reshape(-1)
    ca=me.color_attributes.new('Color','BYTE_COLOR','POINT'); L=np.repeat(out[:,None],4,1); L[:,3]=1; ca.data.foreach_set('color',L.astype('f').reshape(-1)); me.color_attributes.active_color=ca; me.color_attributes.render_color_index=0
main=scene_with('twin'); shell=tree([(o,m) for o,m in place if o.name.split('__')[1] in('body','glass','arch','trim')])
for o in keep:
    if o.name.startswith('car__'):
        if o.name.split('__')[1] in('front','tail','black'): continue
        bake(o,shell if o.name.split('__')[1] in('body','arch','glass','paint2') else main,Matrix(),0.42,gain=0.95)
    elif o.name.startswith('wheel_'): bake(o,scene_with(o.name.split('_')[1]),T(AX_F,0.772),0.11,gain=0.80)
    elif not o.name.endswith('black'): bake(o,main,T(AX_F,0.772),0.20,gain=1.05)
for o in list(bpy.context.scene.objects): bpy.data.objects.remove(o,do_unlink=True)
for o in keep: link(o); print(o.name,len(o.data.vertices),len(o.data.polygons))
bpy.ops.preferences.addon_enable(module='io_scene_gltf2')
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_yup=True,export_apply=False,export_texcoords=False,export_materials='EXPORT',export_animations=False,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_active_vertex_color_when_no_material=True)
P0=full(body_points()); print('LENGTH',round(float(P0[:,:,0].max()-P0[:,:,0].min()),3),'WIDTH',round(float(P0[:,:,1].max()-P0[:,:,1].min()),3),'WB',round(AX_F-AX_R,3),'OD',WR*2)
