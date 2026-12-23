from lib import *
import random
random.seed(5);rng=np.random.default_rng(5)
which,W_,spp=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
src=open('cove.py').read();a=src.index('def foliage');b=src.index('P={}');exec(src[a:b])
P={}
def leafmat(me,**k):
    for j,m in enumerate(me.materials):
        if 'leaves' in m.name: m=m.copy();me.materials[j]=m;foliage(m,**k)
# one flower: a brush of fine stamens, gold at the tips
def flower(seed):
    r=random.Random(seed);V=[];F=[];M=[]
    def tube(p,rad,mat):
        base=len(V)
        for i,q in enumerate(p):
            t=(p[min(i+1,len(p)-1)]-p[max(i-1,0)]).normalized();u=t.orthogonal().normalized();w=t.cross(u);rr=rad*(1-.35*i/(len(p)-1))
            for k in range(3): V.append(q+(u*math.cos(k*2.094)+w*math.sin(k*2.094))*rr)
        for i in range(len(p)-1):
            for k in range(3): F.append((base+3*i+k,base+3*i+(k+1)%3,base+3*i+3+(k+1)%3,base+3*i+3+k));M.append(mat)
    def dot(c,s):
        b=len(V)
        for d in [(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)]: V.append(c+Vector(d)*s)
        for f in [(0,2,4),(2,1,4),(1,3,4),(3,0,4),(2,0,5),(1,2,5),(3,1,5),(0,3,5)]: F.append(tuple(b+i for i in f));M.append(1)
    for h in range(3):   # three small heads make one cluster
        o=Vector((r.uniform(-.022,.022),r.uniform(-.022,.022),r.uniform(-.004,.008)))
        for i in range(74):
            th=math.acos(1-r.random()*1.02);ph=r.uniform(0,6.283);d=Vector((math.sin(th)*math.cos(ph),math.sin(th)*math.sin(ph),math.cos(th)));L=r.uniform(.032,.047);side=Vector((r.uniform(-1,1),r.uniform(-1,1),r.uniform(-.4,1)))*.006
            pts=[o+d*.004,o+d*L*.45+side*.5,o+d*L*.8+side+Vector((0,0,.002)),o+d*L+side*1.1];tube(pts,.00062,0);dot(pts[-1],.0014)
        for i in range(6): 
            ph=i*1.047;tube([o+Vector((0,0,-.012)),o+Vector((math.cos(ph)*.006,math.sin(ph)*.006,.002))],.0035,2)
    me=bpy.data.meshes.new('fl');me.from_pydata([tuple(v) for v in V],[],F)
    for nme,col,rough in [('stamen',(.34,.0,.022,1),.45),('gold',(.5,.2,.02,1),.6),('cup',(.18,.2,.13,1),.8)]:
        m=bpy.data.materials.get(nme) or bpy.data.materials.new(nme);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=col;p.inputs['Roughness'].default_value=rough
        if nme=='stamen': p.inputs['Subsurface Weight'].default_value=.0;p.inputs['Transmission Weight'].default_value=.0
        me.materials.append(m)
    for i,p in enumerate(me.polygons): p.material_index=M[i]
    return me
FL=[flower(i) for i in range(4)]
def tree(asset,obj,loc,rot,s,nf,seed):
    me=bring(asset,[obj])[0].data;leafmat(me,val=.72,hue=.545,sat=.72);o=bpy.data.objects.new('tree',me);S.collection.objects.link(o);o.location=loc;o.rotation_euler=rot;o.scale=(s,)*3;bpy.context.view_layer.update();MW=o.matrix_world
    n=len(me.polygons);mi=np.empty(n,np.int32);me.polygons.foreach_get('material_index',mi);ce=np.empty(n*3,np.float32);me.polygons.foreach_get('center',ce);ce=ce.reshape(-1,3)
    li=[i for i,m in enumerate(me.materials) if 'leaves' in m.name];pts=ce[np.isin(mi,li)];c=pts.mean(0);rad=np.linalg.norm((pts-c)/np.array([1,1,.9]),axis=1)
    # tips: far from the middle within their own direction
    d=(pts-c)/np.linalg.norm(pts-c,axis=1)[:,None];key=(np.round(np.arctan2(d[:,1],d[:,0])*5).astype(int)*100+np.round(d[:,2]*5).astype(int));best={}
    order=rng.permutation(len(pts));chosen=[]
    for i in np.argsort(-rad): 
        k=key[i]
        if best.get(k,0)<max(3,nf//60) and all((pts[i][0]-q[0])**2+(pts[i][1]-q[1])**2+(pts[i][2]-q[2])**2>.02 for q in chosen[-60:]): best[k]=best.get(k,0)+1;chosen.append(pts[i])
        if len(chosen)>=nf: break
    for p in chosen:
        w=MW@Vector(p);out=(MW.to_3x3()@Vector(p-c)).normalized();up=(out+Vector((0,0,.7))).normalized()
        for q in range(random.choice([1,2,2,3])):
            f=bpy.data.objects.new('f',random.choice(FL));S.collection.objects.link(f);f.location=w+Vector((random.uniform(-.07,.07),random.uniform(-.07,.07),random.uniform(-.02,.05)))+out*.03;f.rotation_euler=up.to_track_quat('Z','Y').to_euler();f.scale=(random.uniform(1.0,1.45),)*3
    print('flowers',len(chosen))
# camera at the start of the glide, coordinates relative to it
E0=Vector((0,0,0))
if which=='left': tree('island_tree_01','island_tree_01_LOD0',W(-7.3,-1.9,-5.8),(.0,.2,1.0),1.95,420,1)
if which=='right': tree('island_tree_02','island_tree_02_LOD0',W(4.3,6.9,-6.2),(0,math.radians(200),.7),1.95,460,2)
world('sky/k48_2k.hdr',0,1.25);su=bpy.data.lights.new('sun','SUN');su.energy=4.2;su.angle=math.radians(.6);su.color=(1,.93,.82);so=bpy.data.objects.new('sun',su);S.collection.objects.link(so);so.rotation_euler=W(-.62,.62,.5).to_track_quat('Z','Y').to_euler()
c=cam(E0,W(0,0,-10),64);cycles(W_,round(W_/2.2),spp,film=True)
S.render.image_settings.media_type='MULTI_LAYER_IMAGE' if hasattr(S.render.image_settings,'media_type') else S.render.image_settings.media_type
S.view_layers[0].use_pass_z=True;S.render.image_settings.file_format='OPEN_EXR_MULTILAYER';S.render.filepath=os.path.abspath(f'out/{which}_{W_}.exr');t=time.time();bpy.ops.render.render(write_still=True);print('SHOT',which,round(time.time()-t))
