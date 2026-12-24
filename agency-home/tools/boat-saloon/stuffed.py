# Cushions that are really stuffed: a cover cut a little too large, sewn along its edges, filled until it is tight, and left to settle.
# Blender's cloth does the work once; the result is kept in cache/. Each returns points, faces and which points are on a seam.
import numpy as np,math,hashlib,os,sys
HERE='/home/claude/boat/cache/'
def _keep(key,make):
    f=HERE+hashlib.md5(key.encode()).hexdigest()[:16]+'.npz'
    if os.path.exists(f):z=np.load(f);return [z[k] for k in z.files]
    r=make();np.savez(f,*r);return r
def _grid_box(w,d,h,s,r):
    # a box of even squares, its edges rounded: shared corners, so it is one skin
    nx,ny,nz=[2*max(2,int(round(a/s/2))) for a in(w,d,h)];ids={};V=[];F=[]
    def pt(i,j,k):
        q=(i,j,k)
        if q not in ids:
            p=np.array([(i/nx-.5)*w,(j/ny-.5)*d,(k/nz-.5)*h]);H=np.array([w,d,h])/2-r;c=np.clip(p,-H,H);e=p-c;l=np.linalg.norm(e)
            if l>1e-9:p=c+e/l*min(l,r) if (np.abs(e)>1e-9).sum()>1 else p
            ids[q]=len(V);V.append(p)
        return ids[q]
    for k in(0,nz):
        for i in range(nx):
            for j in range(ny):q=[pt(i,j,k),pt(i+1,j,k),pt(i+1,j+1,k),pt(i,j+1,k)];F.append(q if k else q[::-1])
    for j in(0,ny):
        for i in range(nx):
            for k in range(nz):q=[pt(i,j,k),pt(i+1,j,k),pt(i+1,j,k+1),pt(i,j,k+1)];F.append(q[::-1] if j else q)
    for i in(0,nx):
        for j in range(ny):
            for k in range(nz):q=[pt(i,j,k),pt(i,j+1,k),pt(i,j+1,k+1),pt(i,j,k+1)];F.append(q if i else q[::-1])
    seam=np.zeros(len(V));
    for (i,j,k),n in ids.items():
        if k in(0,nz) and (i in(0,nx) or j in(0,ny)):seam[n]=1
    return np.array(V),np.array(F),seam,np.array(list(ids))
def _sim(V,F,seam,frames,pressure,grow,pull,bend,pin=None,floor=None,gravity=0.,stiff=14,push=None,seed=0,selfhit=False,extra=None,press=True):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.gravity=(0,0,-gravity)
    r=np.random.default_rng(seed);m=bpy.data.meshes.new('c');m.from_pydata((V+r.normal(0,.0012,V.shape)).tolist(),[],F.tolist());m.update();o=bpy.data.objects.new('c',m);S.collection.objects.link(o);bpy.context.view_layer.objects.active=o
    g=o.vertex_groups.new(name='seam')
    for i in np.nonzero(seam>0)[0]:g.add([int(i)],float(seam[i]),'REPLACE')
    if pin is not None:
        p=o.vertex_groups.new(name='pin')
        for i in np.nonzero(pin>0)[0]:p.add([int(i)],float(pin[i]),'REPLACE')
    c=o.modifiers.new('cloth','CLOTH');s=c.settings;s.quality=10;s.mass=.18;s.air_damping=3;s.tension_stiffness=s.compression_stiffness=stiff;s.shear_stiffness=stiff*.5;s.bending_stiffness=bend;s.tension_damping=s.compression_damping=s.shear_damping=12;s.bending_damping=1.2
    s.use_pressure=press;s.uniform_pressure_force=pressure;s.shrink_min=-grow;s.shrink_max=pull;s.vertex_group_shrink='seam'
    if pin is not None:s.vertex_group_mass='pin';s.pin_stiffness=1.
    q=c.collision_settings;q.use_collision=floor is not None or extra is not None;q.use_self_collision=selfhit;q.distance_min=.004;q.self_distance_min=.004
    if floor is not None:
        bpy.ops.mesh.primitive_plane_add(size=6,location=(0,0,floor));f=bpy.context.object;f.modifiers.new('k','COLLISION');f.collision.thickness_outer=.004;f.collision.cloth_friction=30
        for name,loc,size in push or ():
            bpy.ops.mesh.primitive_cube_add(size=1,location=loc);k=bpy.context.object;k.scale=size;k.modifiers.new('k','COLLISION');k.collision.thickness_outer=.004;k.collision.cloth_friction=30
    if extra:extra(S)
    c.point_cache.frame_start=1;c.point_cache.frame_end=frames+1;S.frame_start=1;S.frame_end=frames+1
    for i in range(1,frames+2):S.frame_set(i)
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());me=e.to_mesh();P=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',P);return P.reshape(-1,3)
def _crown(V,w,d,h,up,front=0.):
    # foam is a little fuller in the middle, and gives a little where people sit
    u=V[:,0]/(w/2);v=V[:,1]/(d/2);k=np.clip(V[:,2]/(h/2),-1,1);P=V.copy();P[:,2]+=np.where(k>0,k,0)*up*(1-np.clip(u,-1,1)**2)*(1-np.clip(v,-1,1)**2);P[:,1]+=np.sign(v)*np.abs(np.clip(v,-1,1))**3*.010*(1-k*k)*(1-u*u);P[:,0]+=np.sign(u)*np.abs(np.clip(u,-1,1))**3*.010*(1-k*k)*(1-v*v);return P
def box_cushion(w,d,h,s=.018,r=.040,up=.028,frames=34,suck=-1.6,grow=.030,pull=.035,bend=.12,seed=1,sat=0.,stiff=9):
    # a loose cover on a foam block
    def make():
        import bpy
        V,F,seam,G=_grid_box(w,d,h,s,r);C=_crown(V,w,d,h,up)
        if sat:   # somebody was sitting here a minute ago
            q=np.random.default_rng(seed+9).uniform(-.14,.14,2);C[:,2]-=sat*np.exp(-(((V[:,0]-q[0]*w)/.20)**2+((V[:,1]-q[1]*d)/.19)**2))*(V[:,2]>0)
        n=C-0;core=C*(np.array([w,d,h])/2-.006)/(np.array([w,d,h])/2)
        def scene_(S):
            m=bpy.data.meshes.new('core');m.from_pydata(core.tolist(),[],F.tolist());m.update();k=bpy.data.objects.new('core',m);S.collection.objects.link(k);k.modifiers.new('k','COLLISION');k.collision.thickness_outer=.003;k.collision.cloth_friction=8
        rim=np.where(V[:,2]<-h/2+1e-6,1.,0.)
        return _sim(C,F,seam,frames,suck,grow,pull,bend,pin=rim,seed=seed,stiff=stiff,extra=scene_),F,seam,G
    return _keep(f'foam{w:.3f},{d:.3f},{h:.3f},{s},{r},{up},{frames},{suck},{grow},{pull},{bend},{seed},{sat},{stiff}v7',make)
def scatter(w,h,s=.014,frames=30,pressure=2.6,grow=.05,pull=.03,bend=.18,seed=1):
    # two squares sewn round the edge
    def make():
        n,m=2*int(round(w/s/2)),2*int(round(h/s/2));ids={};V=[];F=[]
        def pt(i,j,k):
            q=(i,j,0 if (i in(0,n) or j in(0,m)) else k)
            if q not in ids:u,v=i/n*2-1,j/m*2-1;ids[q]=len(V);V.append([u*w/2,v*h/2,k*.022*(1-u*u)*(1-v*v)+0*k])
            return ids[q]
        for k in(1,-1):
            for i in range(n):
                for j in range(m):q=[pt(i,j,k),pt(i+1,j,k),pt(i+1,j+1,k),pt(i,j+1,k)];F.append(q if k>0 else q[::-1])
        seam=np.zeros(len(V))
        for (i,j,k),a in ids.items():seam[a]=1. if (i in(0,n) or j in(0,m)) else 0.
        V=np.array(V);F=np.array(F);P=_sim(V,F,seam,frames,pressure,grow,pull,bend,seed=seed);return P-P.mean(0),F,seam,np.array(list(ids))
    return _keep(f'scatter{w},{h},{s},{frames},{pressure},{grow},{pull},{bend},{seed}v4',make)
def drape(path,width,solids,key,s=.016,frames=60,thick=.0,bend=.5,seed=3,stiff=10,wander=.0,grow=.0):
    # a blanket laid along a path (y, z) and left to hang: x is across it. solids: [(points, faces)]
    def make():
        import bpy
        q=np.array(path,float);L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]);n=2*int(round(L[-1]/s/2));m=2*int(round(width/s/2));g=np.random.default_rng(seed)
        Y=np.interp(np.linspace(0,L[-1],n+1),L,q[:,0]);Z=np.interp(np.linspace(0,L[-1],n+1),L,q[:,1]);T=np.linspace(0,1,n+1)
        a,b,c=g.uniform(0,6.28,3);V=[[(j/m-.5)*width*(1-.05*math.sin(5*T[i]+a))+wander*math.sin(3.1*T[i]+b),Y[i]+.004*math.sin(9*j/m+c),Z[i]+.010*math.sin(17*j/m+a+3*T[i])*(.4+.6*T[i])] for i in range(n+1) for j in range(m+1)]
        F=[[i*(m+1)+j,(i+1)*(m+1)+j,(i+1)*(m+1)+j+1,i*(m+1)+j+1] for i in range(n) for j in range(m)];V=np.array(V);F=np.array(F)
        a=np.cross(V[F[0][1]]-V[F[0][0]],V[F[0][2]]-V[F[0][0]])
        def scene_(S):
            for P,Q in solids:
                me=bpy.data.meshes.new('k');me.from_pydata(P.tolist(),[],[tuple(int(i) for i in f) for f in Q]);me.update();o=bpy.data.objects.new('k',me);S.collection.objects.link(o);o.modifiers.new('k','COLLISION');o.collision.thickness_outer=.006;o.collision.cloth_friction=45
        P=_sim(V,F,np.zeros(len(V)),frames,0.,grow,0.,bend,seed=seed,stiff=stiff,extra=scene_,gravity=9.8,press=False);return P,F,np.array([[i,j,0] for i in range(n+1) for j in range(m+1)])
    return _keep('drape'+key+f'{width},{s},{frames},{bend},{seed},{stiff},{wander},{grow}v4',make)
def thin(P,G,k=2):
    # every second thread
    at={tuple(g[:2]):i for i,g in enumerate(G.tolist())};n,m=G[:,0].max(),G[:,1].max();I=list(range(0,n+1,k));J=list(range(0,m+1,k));V=np.array([P[at[(i,j)]] for i in I for j in J]);b=len(J);return V,np.array([[i*b+j,(i+1)*b+j,(i+1)*b+j+1,i*b+j+1] for i in range(len(I)-1) for j in range(b-1)])
def coarse(P,G):
    # the same skin through every second point
    at={tuple(g):i for i,g in enumerate(G.tolist())};N=G.max(0);use={};V=[];F=[]
    def pt(q):
        if q not in use:use[q]=len(V);V.append(P[at[q]])
        return use[q]
    two=G[:,2].min()<0
    if two:
        rim=lambda i,j,k:(i,j,0 if (i in(0,N[0]) or j in(0,N[1])) else k)
        for k in(1,-1):
            for i in range(0,N[0],2):
                for j in range(0,N[1],2):q=[pt(rim(i,j,k)),pt(rim(i+2,j,k)),pt(rim(i+2,j+2,k)),pt(rim(i,j+2,k))];F.append(q if k>0 else q[::-1])
        return np.array(V),np.array(F)
    nx,ny,nz=N
    for k in(0,nz):
        for i in range(0,nx,2):
            for j in range(0,ny,2):q=[pt((i,j,k)),pt((i+2,j,k)),pt((i+2,j+2,k)),pt((i,j+2,k))];F.append(q if k else q[::-1])
    for j in(0,ny):
        for i in range(0,nx,2):
            for k in range(0,nz,2):q=[pt((i,j,k)),pt((i+2,j,k)),pt((i+2,j,k+2)),pt((i,j,k+2))];F.append(q[::-1] if j else q)
    for i in(0,nx):
        for j in range(0,ny,2):
            for k in range(0,nz,2):q=[pt((i,j,k)),pt((i,j+2,k)),pt((i,j+2,k+2)),pt((i,j,k+2))];F.append(q if i else q[::-1])
    return np.array(V),np.array(F)
def seams(P,G,which=(1,)):
    # the piped edges: closed lines round the top (1) and the bottom (0), a hair outside the skin
    at={tuple(g):i for i,g in enumerate(G.tolist())};nx,ny,nz=G.max(0);O=[]
    for w in which:
        k=nz if w else 0;L=[(i,0,k) for i in range(nx)]+[(nx,j,k) for j in range(ny)]+[(i,ny,k) for i in range(nx,0,-1)]+[(0,j,k) for j in range(ny,-1,-1)];Q=P[[at[q] for q in L]];c=P.mean(0);d=Q-c;d/=np.linalg.norm(d,axis=1,keepdims=True);O.append(Q+d*.0015)
    return O
def view(items,out,eye=(1.1,-1.7,1.15),at=(0,0,.05),fov=34,W=760,H=480,n=40):
    # a quick look in grey clay under raking light. items: [(points, faces, offset)]
    import bpy,mathutils
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
    M=bpy.data.materials.new('c');M.use_nodes=True;b=next(q for q in M.node_tree.nodes if q.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(.62,.58,.52,1);b.inputs['Roughness'].default_value=.95
    for P,F,o in items:
        m=bpy.data.meshes.new('m');m.from_pydata((P+np.array(o)).tolist(),[],F.tolist());m.update();m.materials.append(M);ob=bpy.data.objects.new('m',m);S.collection.objects.link(ob)
        for q in m.polygons:q.use_smooth=True
    bpy.ops.mesh.primitive_plane_add(size=20,location=(0,0,-.1));bpy.context.object.data.materials.append(M)
    for loc,size,e in(((-1.6,1.6,1.1),1.2,60),((2.5,-1.5,2.2),2.,22)):
        l=bpy.data.lights.new('a','AREA');l.size=size;l.energy=e;ob=bpy.data.objects.new('a',l);ob.location=loc;ob.rotation_euler=(mathutils.Vector(at)-mathutils.Vector(loc)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(ob)
    c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co;co.location=eye;co.rotation_euler=(mathutils.Vector(at)-mathutils.Vector(eye)).to_track_quat('-Z','Y').to_euler();c.angle=math.radians(fov)
    S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=n;S.cycles.use_denoising=True;S.render.resolution_x=W;S.render.resolution_y=H;S.view_settings.view_transform='Standard';S.render.image_settings.file_format='JPEG';S.render.filepath=out;bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    import time
    t=time.time();P,F,S,G=box_cushion(1.12,.72,.19,sat=.018);print('seat',len(P),P.min(0).round(3),P.max(0).round(3),round(time.time()-t,1),'s')
    P2,F2,S2,_=box_cushion(1.12,.72,.19,seed=4,grow=.045,pull=.05,bend=.06);print('looser',P2.min(0).round(3),P2.max(0).round(3))
    P3,F3,S3,_=scatter(.5,.5);print('scatter',P3.min(0).round(3),P3.max(0).round(3))
    from math import radians as r
    A=np.array([[1,0,0],[0,math.cos(r(68)),-math.sin(r(68))],[0,math.sin(r(68)),math.cos(r(68))]])
    view([(P,F,(-.58,0,0)),(P2,F2,(.58,0,0)),(P3@A.T,F3,(-.2,.22,.31))],'/home/claude/boat/look.jpg')
