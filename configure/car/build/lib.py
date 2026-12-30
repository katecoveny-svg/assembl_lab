import bpy, math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import bmesh

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene
    w=bpy.data.worlds.new('w'); s.world=w
    try: w.use_nodes=True
    except Exception: pass
    bg=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value=(0,0,0,1); bg.inputs[1].default_value=0
    return s

def link(o,parent=None):
    bpy.context.scene.collection.objects.link(o)
    if parent: o.parent=parent
    return o

def mesh(name,verts,faces,mat=None,smooth=True,parent=None):
    m=bpy.data.meshes.new(name); m.from_pydata([tuple(map(float,v)) for v in verts],[],[tuple(int(i) for i in f) for f in faces]); m.update()
    if smooth: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    o=bpy.data.objects.new(name,m)
    if mat: m.materials.append(mat)
    return link(o,parent)

def grid(name,P,mat=None,closeu=False,closev=False,parent=None,flip=False,smooth=True):
    """P: (nu,nv,3) array -> quad mesh"""
    nu,nv=P.shape[:2]; V=P.reshape(-1,3); F=[]
    for i in range(nu if closeu else nu-1):
        for j in range(nv if closev else nv-1):
            a=i*nv+j; b=((i+1)%nu)*nv+j; c=((i+1)%nu)*nv+(j+1)%nv; d=i*nv+(j+1)%nv
            F.append((d,c,b,a) if flip else (a,b,c,d))
    return mesh(name,V,F,mat,smooth,parent)

def lathe(name,prof,mat,seg=128,axis='Y',parent=None,a0=0,a1=2*math.pi,loc=(0,0,0)):
    """prof: list of (r, h). revolve round axis."""
    full=abs(a1-a0-2*math.pi)<1e-6
    A=np.linspace(a0,a1,seg,endpoint=not full); P=np.zeros((len(A),len(prof),3))
    for i,a in enumerate(A):
        for j,(r,h) in enumerate(prof):
            c,s=r*math.cos(a),r*math.sin(a)
            P[i,j]={'Y':(c,h,s),'Z':(c,s,h),'X':(h,c,s)}[axis]
    o=grid(name,P,mat,closeu=full,parent=parent); o.location=loc
    fixn(o); return o

def fixn(o):
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-6)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free()

def sharp(o,deg=35):
    m=o.data
    try: m.set_sharp_from_angle(angle=math.radians(deg))
    except Exception: pass

def bevel(o,w,seg=3,ang=30):
    b=o.modifiers.new('b','BEVEL'); b.width=w; b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=math.radians(ang); b.harden_normals=False
    return b

def tube(name,pts,r,mat,parent=None,seg=10,closed=False,flat=1.0,up=None):
    """sweep an ellipse along pts; flat scales the 'up' axis radius"""
    P=np.array(pts,float); n=len(P); T=np.zeros_like(P)
    if closed: T=np.roll(P,-1,0)-np.roll(P,1,0)
    else: T[1:-1]=P[2:]-P[:-2]; T[0]=P[1]-P[0]; T[-1]=P[-1]-P[-2]
    T/=np.linalg.norm(T,axis=1)[:,None]+1e-12
    G=np.zeros((n,seg,3)); prev=None
    for i in range(n):
        u=np.array(up if up is not None else (0,0,1.0)); u=u-T[i]*np.dot(u,T[i])
        if np.linalg.norm(u)<1e-3: u=prev if prev is not None else np.array((1.0,0,0))
        u/=np.linalg.norm(u); prev=u; b=np.cross(T[i],u)
        rr=r[i] if hasattr(r,'__len__') else r
        for j in range(seg):
            a=2*math.pi*j/seg; G[i,j]=P[i]+rr*(math.cos(a)*b+flat*math.sin(a)*u)
    o=grid(name,G,mat,closeu=closed,closev=True,parent=parent); fixn(o); return o

def crom(pts,n=200,closed=False):
    """centripetal-ish Catmull-Rom resample, even arc length"""
    P=np.array(pts,float); Q=np.vstack([P[-1],P,P[0],P[1]]) if closed else np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]])
    out=[]
    for i in range(1,len(Q)-2):
        for t in np.linspace(0,1,40,endpoint=False):
            a,b,c,d=Q[i-1],Q[i],Q[i+1],Q[i+2]
            out.append(0.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    if not closed: out.append(P[-1])
    o=np.array(out); 
    if closed: o=np.vstack([o,o[0]])
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(o,axis=0),axis=1))]
    q=np.linspace(0,s[-1],n,endpoint=not closed)
    return np.stack([np.interp(q,s,o[:,k]) for k in range(o.shape[1])],1)

# ---------- materials
def pbsdf(name,color=(0.8,0.8,0.8),metal=0,rough=0.5,coat=0,coatr=0.03,emis=None,es=0,trans=0,ior=1.5,spec=0.5,aniso=0,sheen=0):
    m=bpy.data.materials.new(name)
    try: m.use_nodes=True
    except Exception: pass
    nt=m.node_tree; b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
    I=b.inputs
    I['Base Color'].default_value=(*color,1); I['Metallic'].default_value=metal; I['Roughness'].default_value=rough
    I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=coatr; I['IOR'].default_value=ior
    I['Transmission Weight'].default_value=trans; I['Specular IOR Level'].default_value=spec
    I['Anisotropic'].default_value=aniso; I['Sheen Weight'].default_value=sheen
    if emis: I['Emission Color'].default_value=(*emis,1); I['Emission Strength'].default_value=es
    return m
def nodes(m): 
    nt=m.node_tree; return nt,nt.nodes,nt.links,next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')

def emitter(name,color=(1,1,1),strength=5):
    m=bpy.data.materials.new(name)
    try: m.use_nodes=True
    except Exception: pass
    nt=m.node_tree; nt.nodes.clear()
    e=nt.nodes.new('ShaderNodeEmission'); o=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0],o.inputs[0])
    e.inputs[0].default_value=(*color,1); e.inputs[1].default_value=strength
    return m,e

def area(name,loc,target,size,power,color=(1,1,1),sizey=None,parent=None,spread=180):
    l=bpy.data.lights.new(name,'AREA'); l.energy=power; l.color=color; l.size=size
    if sizey: l.shape='RECTANGLE'; l.size_y=sizey
    l.spread=math.radians(spread)
    o=bpy.data.objects.new(name,l); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); link(o,parent); return o

def camera(loc,target,lens=85,fstop=None,focus=None):
    c=bpy.data.cameras.new('cam'); c.lens=lens; c.clip_start=0.005; o=bpy.data.objects.new('cam',c); link(o)
    aim(o,loc,target); bpy.context.scene.camera=o
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.focus_distance=(Vector(focus or target)-Vector(loc)).length
    return o
def aim(o,loc,target,roll=0):
    o.location=loc; q=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y'); e=q.to_matrix()
    if roll:
        from mathutils import Matrix
        e=e@Matrix.Rotation(roll,3,'Z')
    o.rotation_euler=e.to_euler()

def ss(a,b,x):
    t=np.clip((np.asarray(x,float)-a)/(b-a),0,1); return t*t*(3-2*t)
def lerp(a,b,t): return tuple(np.array(a)*(1-t)+np.array(b)*t)

def setup(s,w=1280,h=536,spp=48,denoise=True):
    s.render.engine='CYCLES'; c=s.cycles; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=0.03
    c.use_denoising=denoise; c.max_bounces=8; c.glossy_bounces=5; c.transmission_bounces=8; c.diffuse_bounces=2
    c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=4
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100
    s.render.use_persistent_data=True
    s.view_settings.view_transform='AgX'
    try: s.view_settings.look='AgX - Medium High Contrast'
    except Exception as e: print('look',e)
    s.render.image_settings.file_format='PNG'
