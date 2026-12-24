import reeds as RD
from collections import defaultdict
F=np.load('/home/claude/ph/flora.npz');SP=np.load('/home/claude/ph/sprigs.npz');TX='/home/claude/ph/assets/island_tree_02/textures/island_tree_02_'
def mesh(n,P,T,U=None,C=None,N=None):
    m=bpy.data.meshes.new(n);m.from_pydata(P.tolist(),[],T.tolist());m.update()
    if U is not None:
        l=m.uv_layers.new(name='UVMap');vi=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',vi);l.data.foreach_set('uv',U[vi].ravel())
    if C is not None:
        a=m.color_attributes.new('c','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.concatenate([C,np.ones((len(C),1))],1).ravel())
    if N is not None:
        for p in m.polygons:p.use_smooth=True
        m.normals_split_custom_set_from_vertices(N.tolist())
    return m
def leafmat():
    M=bpy.data.materials.new('leafy');M.use_nodes=True;N=M.node_tree.nodes;L=M.node_tree.links;b=next(n for n in N if n.type=='BSDF_PRINCIPLED');o=next(n for n in N if n.type=='OUTPUT_MATERIAL')
    t=N.new('ShaderNodeTexImage');t.image=bpy.data.images.load(TX+'leaves_diff_2k.png');h=N.new('ShaderNodeHueSaturation');h.inputs['Hue'].default_value=.515;h.inputs['Saturation'].default_value=.80;h.inputs['Value'].default_value=.62
    oi=N.new('ShaderNodeObjectInfo');mr=N.new('ShaderNodeMapRange');mr.inputs[3].default_value=.45;mr.inputs[4].default_value=.80;L.new(oi.outputs['Random'],mr.inputs[0]);L.new(mr.outputs[0],h.inputs['Value'])
    L.new(t.outputs[0],h.inputs['Color']);L.new(h.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.42
    tr=N.new('ShaderNodeBsdfTranslucent');g=N.new('ShaderNodeHueSaturation');g.inputs['Value'].default_value=1.2;g.inputs['Saturation'].default_value=1.15;L.new(h.outputs[0],g.inputs['Color']);L.new(g.outputs[0],tr.inputs[0]);x=N.new('ShaderNodeMixShader');x.inputs[0].default_value=.30;L.new(b.outputs[0],x.inputs[1]);L.new(tr.outputs[0],x.inputs[2]);L.new(x.outputs[0],o.inputs[0]);return M
def flowermat():
    M=bpy.data.materials.new('flower');M.use_nodes=True;N=M.node_tree.nodes;L=M.node_tree.links;b=next(n for n in N if n.type=='BSDF_PRINCIPLED');t=N.new('ShaderNodeTexImage');t.image=bpy.data.images.load('/home/claude/ph/flower.png');L.new(t.outputs[0],b.inputs['Base Color']);L.new(t.outputs[1],b.inputs['Alpha']);b.inputs['Roughness'].default_value=.7;return M
def plainmat(n,c,r,attr=None):
    M=bpy.data.materials.new(n);M.use_nodes=True;N=M.node_tree.nodes;L=M.node_tree.links;b=next(q for q in N if q.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=r;return M
def barkmat():
    M=bpy.data.materials.new('bark');M.use_nodes=True;N=M.node_tree.nodes;L=M.node_tree.links;b=next(n for n in N if n.type=='BSDF_PRINCIPLED');t=N.new('ShaderNodeTexImage');t.image=bpy.data.images.load(TX+'diff_2k.jpg');L.new(t.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.9;return M
def reedmat():
    M=bpy.data.materials.new('reed');M.use_nodes=True;N=M.node_tree.nodes;L=M.node_tree.links;b=next(n for n in N if n.type=='BSDF_PRINCIPLED');a=N.new('ShaderNodeVertexColor');a.layer_name='c';L.new(a.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.55;return M
def dome():
    P=[[0,0,.030]]+[[.052*math.cos(i*math.pi/4),.052*math.sin(i*math.pi/4),.004] for i in range(8)];T=[[0,1+i,1+(i+1)%8] for i in range(8)];U=[[.25,.5]]+[[.25+.245*.98*math.cos(i*math.pi/4),.5+.49*.98*math.sin(i*math.pi/4)] for i in range(8)]
    for a_ in(0,math.pi/2):
        k=len(P);c,s=math.cos(a_)*.056,math.sin(a_)*.056;P+=[[-c,-s,-.038],[c,s,-.038],[c,s,.074],[-c,-s,.074]];U+=[[.5,0],[1,0],[1,1],[.5,1]];T+=[[k,k+1,k+2],[k,k+2,k+3]]
    return np.array(P,np.float32),np.array(T,np.int32),np.array(U,np.float32)
D={}
lm=leafmat()
for k in'abc':D['leaf_'+k]=mesh('leaf_'+k,SP[k+'_p'],SP[k+'_t'],SP[k+'_u'],None,SP[k+'_n']);D['leaf_'+k].materials.append(lm)
dp,dt,du=dome();D['flower']=mesh('flower',dp,dt,du);D['flower'].materials.append(flowermat())
rm=reedmat()
for i in range(4):
    p,n,c,s,t=RD.clump(20+i);q=c[:,:1];col=np.stack([.115+.10*c[:,2]+.05*q[:,0],.115+.035*c[:,2]+.03*q[:,0],.045+.0*q[:,0]],1)*c[:,1:2]*(.45+.75*q);D[f'reed_{i}']=mesh(f'reed_{i}',p,t,None,col,None);D[f'reed_{i}'].materials.append(rm)
bk=barkmat()
for a in('island_tree_02','island_tree_01'):
    for o in take(a,[a+'_geometry_nodes']):D['trunk_'+a]=o.data;o.data.materials.clear();o.data.materials.append(bk if a.endswith('2') else bk)
for q in'abcd':
    for o in take('island_tree_02',[f'island_tree_02_branches_{q}_LOD1']):D['branch_'+q]=o.data;o.data.materials.clear();o.data.materials.append(plainmat('twig',(.075,.060,.048),.9))
import nz,pickle
def nzmat():
    M=bpy.data.materials.new('nz');M.use_nodes=True;N=M.node_tree.nodes;L=M.node_tree.links;b=next(n for n in N if n.type=='BSDF_PRINCIPLED');o=next(n for n in N if n.type=='OUTPUT_MATERIAL');a=N.new('ShaderNodeVertexColor');a.layer_name='c';L.new(a.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.45;t=N.new('ShaderNodeBsdfTranslucent');L.new(a.outputs[0],t.inputs[0]);x=N.new('ShaderNodeMixShader');x.inputs[0].default_value=.28;L.new(b.outputs[0],x.inputs[1]);L.new(t.outputs[0],x.inputs[2]);L.new(x.outputs[0],o.inputs[0]);return M
nm=nzmat()
for k,(p_,n_,c_,t_) in nz.SHAPES.items():D[k]=mesh('nz_'+k,p_,t_,None,c_[:,:3]);D[k].materials.append(nm)
TINT_={'tk':(.21,.185,.15),'nk':(.16,.165,.12),'shaft':(.115,.150,.062),'pf':(.055,.042,.032)}
for i,(k,pa,ra) in enumerate(pickle.load(open('/home/claude/ph/stems.pkl','rb'))):
    v_,nn_,u_,t_=nz.stem(pa,ra,12,.05 if k in('tk','pf') else .0,i);m=mesh(f'stem_{k}',v_,t_,u_);m.materials.append(plainmat('stem_'+k,TINT_[k],.85));o=bpy.data.objects.new(f'stem_{k}',m);S.collection.objects.link(o)
from mathutils import Matrix
for k in F.files:
    if k not in D:print('no shape',k);continue
    for m in F[k]:
        o=bpy.data.objects.new(k,D[k]);o.matrix_world=Matrix(m.tolist());S.collection.objects.link(o)
# ground behind the walls
P=[(-17.6,-6.0),(-17.6,-11.4),(-27,-15.1),(-90,-40),(-90,26),(-40,20),(0,16),(40,24),(110,40),(60,14),(44,-1.1),(28,-8.5),(16.6,-11.4),(16.6,-6.0)]
gm=bpy.data.meshes.new('ground');n=len(P);gm.from_pydata([(x,y,.5) for x,y in P]+[(x,y,-2) for x,y in P],[],[tuple(range(n))[::-1]]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]);go=bpy.data.objects.new('ground',gm);S.collection.objects.link(go);gm.materials.append(plainmat('soil',(.045,.040,.030),.95))
# the far shore, as tall as it really stands
hz=np.load('/home/claude/ph/horizon.npz');Bz,Pz,Dz=hz['B'],hz['P'],hz['D'];TH=g('north',341.)
for j,(R0,col) in enumerate(((1500,(.030,.034,.045)),(2200,(.050,.052,.070)),(3200,(.095,.090,.115)))):
    az=np.linspace(-80,80,1400);b_=(az+TH+360)%360;h=np.interp(b_,np.concatenate([Bz-360,Bz,Bz+360]),np.tile(Pz[j],3));vs=[];fs=[]
    for a_,e_ in zip(az,h):
        t=math.radians(a_+21.2);x,y=eye[0]+R0*math.sin(t),eye[1]+R0*math.cos(t);vs+=[(x,y,-30),(x,y,1.65+R0*math.tan(math.radians(max(e_,-.6))))]
    for i in range(len(az)-1):fs.append((2*i,2*i+2,2*i+3,2*i+1))
    m=bpy.data.meshes.new('far');m.from_pydata(vs,[],fs);o=bpy.data.objects.new('far',m);S.collection.objects.link(o);mt=bpy.data.materials.new('far');mt.use_nodes=True;nn=mt.node_tree.nodes;em=nn.new('ShaderNodeEmission');em.inputs[0].default_value=(*col,1);em.inputs[1].default_value=1.;mt.node_tree.links.new(em.outputs[0],next(q for q in nn if q.type=='OUTPUT_MATERIAL').inputs[0]);m.materials.append(mt)

# garden lights: a low warm lamp under each tree, pointing up into the leaves
def up(x,y,z,e,aim=(0,0,1),deg=70,col=(1,.74,.46)):
    d=bpy.data.lights.new('up','SPOT');d.energy=e*g('garden',12.);d.color=col;d.spot_size=math.radians(deg);d.spot_blend=.8;d.shadow_soft_size=.05;o=bpy.data.objects.new('up',d);o.location=(x,y,z);o.rotation_euler=Vector(aim).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o)
for x,y,ax,ay,e,dg in((-17.75,-7.2,.02,.42,900,85),(-15.9,-5.75,-.30,.10,800,80),(-20.6,-6.6,.25,.35,650,80),(19.6,1.2,-.10,.24,330,75),(21.9,4.2,-.06,.05,260,70),(26.6,-3.4,-.10,.24,330,60),(29.6,8.6,.05,.2,900,80),(35.6,-.6,0,.2,240,60),(41.5,10.5,.1,.2,800,80)):up(x,y,.62 if abs(x)>17.6 else .2,e,(ax,ay,1),dg)
