"""The boat's sheets as Blender meshes (from dump.mjs). Blender's measure here: x forward, y to port, z up."""
import bpy,json,numpy as np,math
def read(path):
    meta=json.load(open(path+'.json'));raw=open(path,'rb').read();take=lambda o,n,t:np.frombuffer(raw,t,n,o)
    out=[]
    for s in meta['list']:
        n,m=s['n'],s['m'];q=dict(s);q['P']=take(s['P'],n*3,np.float32).reshape(-1,3).astype(np.float64);q['N']=take(s['N'],n*3,np.float32).reshape(-1,3).astype(np.float64);q['G']=take(s['G'],n*2,np.float32).reshape(-1,2);q['U']=take(s['U'],n*2,np.float32).reshape(-1,2);q['I']=take(s['I'],m,np.uint32).reshape(-1,3).astype(np.int64);out.append(q)
    return meta['looks'],out
turn=lambda a:np.stack([a[:,0],-a[:,2],a[:,1]],1)
def mesh(name,sheets,material,twins=True,uv=None):
    P=[];N=[];G=[];I=[];U=[];b=0
    for q in sheets:
        for side in((1,-1) if twins and q['twin'] else (1,)):
            f=np.array([1,1,side]);P.append(turn(q['P']*f));N.append(turn(q['N']*f));G.append(q['G']);i=q['I'] if side>0 else q['I'][:,::-1];I.append(i+b);b+=len(q['P'])
            if uv is not None:U.append(uv[id(q)])
    P,N,G,I=map(np.concatenate,(P,N,G,I));A=P[I];ok=np.linalg.norm(np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]),axis=1)>1e-11;I=I[ok]
    m=bpy.data.meshes.new(name);m.vertices.add(len(P));m.vertices.foreach_set('co',P.astype(np.float32).ravel());m.loops.add(I.size);m.loops.foreach_set('vertex_index',I.astype(np.int32).ravel());m.polygons.add(len(I));m.polygons.foreach_set('loop_start',np.arange(0,I.size,3,dtype=np.int32));m.update(calc_edges=True)
    a=m.attributes.new('grain','FLOAT2','POINT');a.data.foreach_set('vector',G.astype(np.float32).ravel());m.polygons.foreach_set('use_smooth',np.ones(len(I),bool))
    if uv is not None:
        U=np.concatenate(U);l=m.uv_layers.new(name='light');l.data.foreach_set('uv',U[I.ravel()].astype(np.float32).ravel());m.uv_layers.active=l;l.active_render=True
    m.normals_split_custom_set_from_vertices(N.astype(np.float32).tolist());m.materials.append(material);o=bpy.data.objects.new(name,m);bpy.context.scene.collection.objects.link(o);return o
