# Soft things that come to rest where they are put. A cushion is two squares of cloth sewn together with a fixed amount of filling in it;
# it is let go just above its place and falls until the seat, the back and its neighbours hold it. A throw is one sheet, let go over an
# arm. Each is done after the one before it, which by then is as solid as the sofa. Blender's cloth does the work, and the result is kept.
import numpy as np,math,hashlib,os
HERE='/home/claude/soft/cache/';os.makedirs(HERE,exist_ok=True)
def keep(key,make):
    f=HERE+hashlib.md5(key.encode()).hexdigest()[:16]+'.npz'
    if os.path.exists(f):z=np.load(f);return [z[k] for k in z.files]
    r=make();np.savez(f,*r);return r
def scene():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True);return bpy,bpy.context.scene
def solid(bpy,S,P,F,friction=30,thick=.004):
    m=bpy.data.meshes.new('k');m.from_pydata(np.asarray(P,float).tolist(),[],[tuple(int(i) for i in f) for f in F]);m.update();o=bpy.data.objects.new('k',m);S.collection.objects.link(o);o.modifiers.new('k','COLLISION');o.collision.thickness_outer=thick;o.collision.thickness_inner=.05;o.collision.cloth_friction=friction;o.collision.damping=.6;return o
def run(bpy,S,V,F,groups,set_,frames,gravity,first=None,after=None):
    m=bpy.data.meshes.new('c');m.from_pydata(np.asarray(V,float).tolist(),[],np.asarray(F).tolist());m.update();o=bpy.data.objects.new('c',m);S.collection.objects.link(o);bpy.context.view_layer.objects.active=o
    for n,w in groups.items():
        g=o.vertex_groups.new(name=n)
        for i in np.nonzero(w>0)[0]:g.add([int(i)],float(w[i]),'REPLACE')
    c=o.modifiers.new('cloth','CLOTH');s=c.settings;q=c.collision_settings;S.gravity=(0,0,-9.81);s.effector_weights.gravity=gravity;set_(s,q)
    c.point_cache.frame_start=1;c.point_cache.frame_end=frames+1;S.frame_start=1;S.frame_end=frames+1
    for i in range(1,frames+2):
        S.frame_set(i)
        if after:after(i,o)
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());me=e.to_mesh();P=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',P);return P.reshape(-1,3)
def cover(w,h,s,round_=.02):
    # two rectangles, sewn round the edge, the corners a little rounded, already part filled
    n,m=2*int(round(w/s/2)),2*int(round(h/s/2));ids={};V=[];F=[]
    def pt(i,j,k):
        q=(i,j,0 if (i in(0,n) or j in(0,m)) else k)
        if q not in ids:
            u,v=i/n*2-1,j/m*2-1;x,y=u*w/2,v*h/2;r=round_;ax,ay=w/2-abs(x),h/2-abs(y)
            if ax<r and ay<r:
                d=math.hypot(r-ax,r-ay)
                if d>r:x-=math.copysign((r-ax)*(1-r/d),x);y-=math.copysign((r-ay)*(1-r/d),y)
            ids[q]=len(V);V.append([x,y,k*.055*((1-u*u)*(1-v*v))**.6])
        return ids[q]
    for k in(1,-1):
        for i in range(n):
            for j in range(m):q=[pt(i,j,k),pt(i+1,j,k),pt(i+1,j+1,k),pt(i,j+1,k)];F.append(q if k>0 else q[::-1])
    seam=np.zeros(len(V))
    for (i,j,k),a in ids.items():seam[a]=1. if (i in(0,n) or j in(0,m)) else 0.
    return np.array(V),np.array(F),seam,np.array(list(ids))
def volume(V,F):
    a,b,c,d=(V[F[:,i]] for i in range(4));return float((np.einsum('ij,ij->i',a,np.cross(b,c))+np.einsum('ij,ij->i',a,np.cross(c,d))).sum()/6)
def cushion(w,h,place,solids,key,fill=1.,s=.015,frames=70,gravity=.10,bend=.22,stiff=16,pull=.035,seed=1,chop=0.,floor=None,round_=.022):
    """place: function taking the cushion's own points (x across, y up its face, z out of it) into the room, just clear of its place."""
    def make():
        V,F,seam,G=cover(w,h,s,round_);r=np.random.default_rng(seed);full=.40*w*h*min(w,h)*.62*fill
        P=place(V+r.normal(0,.0008,V.shape));bpy,S=scene()
        for Q in solids:solid(bpy,S,*Q)
        def set_(c,q):
            c.quality=9;c.mass=.10;c.air_damping=2;c.tension_stiffness=c.compression_stiffness=stiff;c.shear_stiffness=stiff*.5;c.bending_stiffness=bend;c.tension_damping=c.compression_damping=c.shear_damping=14;c.bending_damping=1.5
            c.use_pressure=True;c.uniform_pressure_force=1.4;c.use_pressure_volume=True;c.target_volume=full;c.pressure_factor=6.;c.shrink_min=-.02;c.shrink_max=pull;c.vertex_group_shrink='seam'
            q.use_collision=True;q.distance_min=.004;q.collision_quality=4;q.use_self_collision=True;q.self_distance_min=.003;q.self_friction=8
        P=run(bpy,S,P,F,{'seam':seam},set_,frames,gravity);print('cushion',key,'volume',round(volume(P,F),4),'of',round(full,4));return P,F,seam,G
    return keep(f'cushion{key},{w},{h},{fill},{s},{frames},{gravity},{bend},{stiff},{pull},{seed},{round_}v3',make)
def sheet(P0,solids,key,frames=60,gravity=1.,bend=.6,stiff=14,friction=40,seed=1,mass=.15,self_=False,thick=.006):
    """P0: rows by columns of points, laid out in the air over whatever will catch it, at its true size."""
    def make():
        n,m=P0.shape[:2];r=np.random.default_rng(seed);V=P0.reshape(-1,3)+r.normal(0,.0006,(n*m,3));F=np.array([[i*m+j,(i+1)*m+j,(i+1)*m+j+1,i*m+j+1] for i in range(n-1) for j in range(m-1)]);bpy,S=scene()
        for Q in solids:solid(bpy,S,*Q,friction=friction,thick=thick)
        def set_(c,q):
            c.quality=7;c.mass=mass;c.air_damping=1.5;c.tension_stiffness=c.compression_stiffness=stiff;c.shear_stiffness=stiff*.35;c.bending_stiffness=bend;c.tension_damping=c.compression_damping=c.shear_damping=10;c.bending_damping=1.
            q.use_collision=True;q.distance_min=.005;q.collision_quality=3;q.use_self_collision=self_;q.self_distance_min=.007;q.self_friction=12
        P=run(bpy,S,V,F,{},set_,frames,gravity);return P.reshape(n,m,3),
    return keep(f'sheet{key},{P0.shape},{np.round(P0.sum(),3)},{frames},{gravity},{bend},{stiff},{friction},{seed},{mass},{self_}v3',make)[0]
def quads(n,m):return np.array([[i*m+j,(i+1)*m+j,(i+1)*m+j+1,i*m+j+1] for i in range(n-1) for j in range(m-1)])
def view(items,out,eye,at,fov=34,W=900,H=560,n=36,lights=None):
    # a look in plain clay, each thing its own colour
    bpy,S=scene();import mathutils
    for P,F,col in items:
        m=bpy.data.meshes.new('m');m.from_pydata(np.asarray(P,float).tolist(),[],[tuple(int(i) for i in f) for f in F]);m.update();M=bpy.data.materials.new('c');M.use_nodes=True;b=next(q for q in M.node_tree.nodes if q.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=.95;m.materials.append(M);o=bpy.data.objects.new('m',m);S.collection.objects.link(o)
        for q in m.polygons:q.use_smooth=True
    bpy.ops.mesh.primitive_plane_add(size=30,location=(0,0,0));f=bpy.context.object;M=bpy.data.materials.new('f');M.use_nodes=True;b=next(q for q in M.node_tree.nodes if q.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(.30,.22,.16,1);f.data.materials.append(M)
    c_=mathutils.Vector(at)
    for loc,size,e in lights or (((at[0]-2.2,at[1]-1.4,2.3),1.0,90),((at[0]+3,at[1]-2.5,2.6),2.,35)):
        l=bpy.data.lights.new('a','AREA');l.size=size;l.energy=e;o=bpy.data.objects.new('a',l);o.location=loc;o.rotation_euler=(c_-mathutils.Vector(loc)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o)
    c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co;co.location=eye;co.rotation_euler=(c_-mathutils.Vector(eye)).to_track_quat('-Z','Y').to_euler();c.angle=math.radians(fov)
    S.world=bpy.data.worlds.new('w');S.world.use_nodes=True;next(q for q in S.world.node_tree.nodes if q.type=='BACKGROUND').inputs[0].default_value=(.12,.13,.16,1)
    S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=n;S.cycles.use_denoising=True;S.render.resolution_x=W;S.render.resolution_y=H;S.view_settings.view_transform='Standard';S.render.image_settings.file_format='JPEG';S.render.filepath=out;bpy.ops.render.render(write_still=True)
