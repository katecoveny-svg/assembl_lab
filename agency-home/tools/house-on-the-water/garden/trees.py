# Grows the trees: a scanned trunk (Poly Haven, CC0), dressed as a pōhutukawa in flower. Writes every sprig and flower as a position,
# a turn and a size, and light versions of the shapes for the browser.
import bpy,sys,numpy as np,math,collections,json
from mathutils import Matrix,Vector
V=json.loads(sys.argv[1]) if len(sys.argv)>1 and __name__=='__main__' else {}
def grow(a,name,par,flowers=.35,seed=1):
    bpy.ops.wm.open_mainfile(filepath=f'/home/claude/ph/assets/{a}/{a}.blend')
    o=bpy.data.objects[a+'_geometry_nodes'];md=o.modifiers[0];ng=md.node_group;q=md.properties.inputs
    R=ng.nodes['Realize Instances'];src=R.inputs[0].links[0].from_socket
    for l in list(R.outputs[0].links):ng.links.new(src,l.to_socket)
    # leafy sprigs only from the light set, bare branches from the light set too
    S=bpy.data.scenes.new('t');n=bpy.data.objects.new('gen',o.data);S.collection.objects.link(n);m2=n.modifiers.new('g','NODES');m2.node_group=ng
    names={ng.interface.items_tree[k].name:k for k in dir(q) if k.startswith('Input_') and k!='Input_0'}
    for k,i in names.items():
        v=getattr(q,i).value;getattr(m2.properties.inputs,i).value=type(v)(par[k]) if k in par else v
    for nd in ng.nodes:
        if nd.bl_idname=='GeometryNodeCollectionInfo' and nd.inputs[0].default_value and 'branches' in nd.inputs[0].default_value.name:
            c=bpy.data.collections.get(a+'_branches_LOD1')
            if c:nd.inputs[0].default_value=c
    vl=S.view_layers[0];vl.update();dg=vl.depsgraph;I=collections.defaultdict(list)
    for i in dg.object_instances:
        if i.is_instance:I[i.object.name].append(np.array(i.matrix_world))
    out={}
    for k,v in I.items():
        t=k.split('_')[-2] if 'LOD' in k else k;kind='leaves' if 'leaves' in k else 'branch';out[f'{kind}_{t}']=np.array(v,np.float32)
    co=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('co',co);co=co.reshape(-1,3);c0=np.array([0,0,co[:,2].max()*.62])
    # a flower sits at the end of a sprig that reaches the outside of the crown
    rng=np.random.default_rng(seed);F=[];L=np.concatenate([v for k,v in out.items() if k.startswith('leaves')]);P=L[:,:3,3];ctr=np.array([*np.median(P[:,:2],0),np.percentile(P[:,2],35)]);rad=np.linalg.norm((P-ctr)/[1,1,.8],axis=1)
    from scipy.spatial import cKDTree
    T=cKDTree(P);cnt=np.array([len(x) for x in T.query_ball_point(P+(P-ctr)/np.maximum(np.linalg.norm(P-ctr,axis=1,keepdims=True),1e-6)*.35,.30)])
    order=np.argsort(cnt+rng.random(len(cnt))*4);pick=order[:int(len(order)*flowers)]
    for i in pick:
        m=L[i];d=m[:3,:3]@np.array([0,1,.15]);s=np.linalg.norm(m[:3,1]);d/=np.linalg.norm(d)
        up=d*.6+np.array([0,0,.75])+rng.normal(0,.2,3);up/=np.linalg.norm(up);x=np.cross(up,rng.normal(size=3));x/=np.linalg.norm(x);y=np.cross(up,x)
        M=np.eye(4);k=(.85+.45*rng.random());M[:3,:3]=np.stack([x,y,up],1)*k;M[:3,3]=m[:3,3]+d*.17*s+rng.normal(0,.02,3);F.append(M)
    out['flower']=np.array(F,np.float32) if F else np.zeros((0,4,4),np.float32)
    np.savez(f'/home/claude/ph/{name}.npz',src=a,**out);print(name,{k:len(v) for k,v in out.items()},'bb',P.min(0).round(2),P.max(0).round(2))
if __name__=='__main__':
    T=V or {'hero':['island_tree_02',{'branch_density':3.2,'br_max_density':46,'leaf_density':30,'leaf_seed':3},.62,1],
      'tall':['island_tree_01',{'branch_density':3.0,'leaf_density':26,'leaf_seed':5},.30,2]}
    for n,(a,p,f,s) in T.items():grow(a,n,p,f,s)
