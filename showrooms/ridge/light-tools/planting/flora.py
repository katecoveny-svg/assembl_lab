# The leaves in the garden: sprays of real leaves (Poly Haven scans, CC0) set at the ends of real twigs, photographed flat from above in Blender,
# once for their colour and once for which way every leaf faces. python3 flora.py ASSETS OUT [name …]   (pip install bpy)
import bpy,sys,math,random,numpy as np
from mathutils import Vector,Matrix
A,OUT=sys.argv[1:3];ONLY=sys.argv[3:]
R=random.Random(7);V=Vector
def boxes(path,least):
    # where each leaf is in a scanned sheet of them
    from scipy import ndimage
    im=bpy.data.images.load(path);w,h=im.size;a=np.array(im.pixels[:],np.float32).reshape(h,w,-1)[...,0]>.5;l,n=ndimage.label(a);out=[]
    for i,s in enumerate(ndimage.find_objects(l)):
        y,x=s;c=(l[s]==i+1).sum()
        if c>least*w*h and (y.stop-y.start)>.12*h and (x.stop-x.start)<.4*w:out.append((x.start/w,y.start/h,x.stop/w,y.stop/h))
    return out
def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=24;s.cycles.use_denoising=False;s.cycles.device='CPU';s.render.film_transparent=True;s.view_settings.view_transform='Raw';s.view_settings.look='None';s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.image_settings.color_depth='16';s.cycles.max_bounces=0;s.cycles.transparent_max_bounces=32;s.cycles.pixel_filter_type='BLACKMAN_HARRIS';s.cycles.filter_width=1.2;s.world=bpy.data.worlds.new('w');return s
class Sheet:
    def __init__(s):s.v=[];s.f=[];s.uv=[];s.c=[];s.m=[]
    def leaf(s,p,d,n,L,W,box,tint,mat=0,fold=.16,curl=.25,k=5):
        # a leaf from p along d, facing n, folded a little down the middle and curling at the tip
        d=d.normalized();x=d.cross(n).normalized();n=x.cross(d).normalized();b=len(s.v);x0,y0,x1,y1=box
        for j in range(k+1):
            t=j/k;c=p+d*(L*t)-n*(curl*L*t*t)
            for q in(-1,0,1):s.v.append(c+x*(q*W*.5)+n*(abs(q)*W*fold));s.uv.append((x0+(x1-x0)*(q*.5+.5),y0+(y1-y0)*t));s.c.append(tint)
            if j:
                i=b+3*j
                for q in(0,1):s.f.append((i-3+q,i-2+q,i+1+q,i+q));s.m.append(mat)
    def stick(s,a,b,ra,rb,tint,mat=1):
        d=(b-a);L=d.length
        if L<1e-6:return
        d/=L;x=d.cross(V((0,0,1)));x=x.normalized() if x.length>1e-4 else V((1,0,0));y=x.cross(d);i0=len(s.v)
        for c,r in((a,ra),(b,rb)):
            for q in range(5):
                t=q/4*math.pi;s.v.append(c+x*(math.cos(t)*r)+y*(-math.sin(t)*r)*-1);s.uv.append((0,0));s.c.append(tint)
        for q in range(4):s.f.append((i0+q,i0+q+1,i0+6+q,i0+5+q));s.m.append(mat)
    def build(s,name,mats):
        me=bpy.data.meshes.new(name);me.from_pydata([tuple(q) for q in s.v],[],s.f);u=me.uv_layers.new(name='u');c=me.color_attributes.new('tint','FLOAT_COLOR','POINT');li=np.array([l.vertex_index for l in me.loops]);u.data.foreach_set('uv',np.array(s.uv,np.float32)[li].ravel());c.data.foreach_set('color',np.c_[np.array(s.c,np.float32),np.ones(len(s.c))].astype(np.float32).ravel())
        for m in mats:me.materials.append(m)
        me.polygons.foreach_set('material_index',np.array(s.m,np.int32));me.polygons.foreach_set('use_smooth',np.ones(len(s.f),bool));o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);return o
def material(name,colour=None,alpha=None,normal=None,near=.20,depth=.10):
    # drawn as pure colour: its own, darkened where other leaves crowd it. The other time, which way it faces.
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;t.nodes.clear();N=t.nodes.new;K=t.links.new;out=N('ShaderNodeOutputMaterial');e=N('ShaderNodeEmission');mix=N('ShaderNodeMixShader');clear=N('ShaderNodeBsdfTransparent');tint=N('ShaderNodeVertexColor');tint.layer_name='tint';ao=N('ShaderNodeAmbientOcclusion');ao.inputs['Distance'].default_value=near;ao.samples=8;ao.only_local=False
    lift=N('ShaderNodeMapRange');lift.inputs['To Min'].default_value=depth;K(ao.outputs['AO'],lift.inputs['Value']);mul=N('ShaderNodeMix');mul.data_type='RGBA';mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1;K(tint.outputs['Color'],mul.inputs[6])
    if colour:q=N('ShaderNodeTexImage');q.image=bpy.data.images.load(colour,check_existing=True);K(q.outputs['Color'],mul.inputs[7])
    else:mul.inputs[7].default_value=(1,1,1,1)
    dark=N('ShaderNodeVectorMath');dark.operation='SCALE';K(mul.outputs[2],dark.inputs[0]);K(lift.outputs['Result'],dark.inputs['Scale'])
    face=N('ShaderNodeNewGeometry');view=N('ShaderNodeVectorTransform');view.vector_type='NORMAL';view.convert_from='WORLD';view.convert_to='CAMERA'
    if normal:q=N('ShaderNodeTexImage');q.image=bpy.data.images.load(normal,check_existing=True);q.image.colorspace_settings.name='Non-Color';nm=N('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.7;K(q.outputs['Color'],nm.inputs['Color']);K(nm.outputs['Normal'],view.inputs['Vector'])
    else:K(face.outputs['Normal'],view.inputs['Vector'])
    half=N('ShaderNodeVectorMath');half.operation='MULTIPLY_ADD';half.inputs[1].default_value=(.5,.5,-.5);half.inputs[2].default_value=(.5,.5,.5);K(view.outputs['Vector'],half.inputs[0]);pick=N('ShaderNodeMix');pick.data_type='VECTOR';pick.name='pick';pick.inputs[0].default_value=0;K(dark.outputs['Vector'],pick.inputs[4]);K(half.outputs['Vector'],pick.inputs[5]);K(pick.outputs[1],e.inputs['Color'])
    if alpha:q=N('ShaderNodeTexImage');q.image=bpy.data.images.load(alpha,check_existing=True);q.image.colorspace_settings.name='Non-Color';K(q.outputs['Color'],mix.inputs[0])
    else:mix.inputs[0].default_value=1
    K(clear.outputs[0],mix.inputs[1]);K(e.outputs[0],mix.inputs[2]);K(mix.outputs[0],out.inputs[0]);return m
def shoot(name,w,h,wide,cx,cy):
    s=bpy.context.scene;c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=wide;o=bpy.data.objects.new('c',c);o.location=(cx,cy,4);s.collection.objects.link(o);s.camera=o;s.render.resolution_x=w;s.render.resolution_y=h
    for k,tag in enumerate(('colour','faces')):
        for m in bpy.data.materials:
            p=m.node_tree.nodes.get('pick') if m.use_nodes else None
            if p:p.inputs[0].default_value=k
        s.render.filepath=f'{OUT}/{name}-{tag}.png';bpy.ops.render.render(write_still=True);print('##',name,tag,flush=True)
turn=lambda d,a:Matrix.Rotation(a,3,'Z')@d
def twigs(sh,root,reach,side,open_,every,thick,wood,first=.16,fine=.5,z=.04,both=.7):
    # a bough: one stem up the middle, side stems from low down that shorten towards the tip, and small ones off those. Returns every end, with the way it grew
    ends=[];n=int(reach/every);p=root;d=turn(V((0,1,0)),R.uniform(-.08,.08));s=R.choice((-1,1))
    for i in range(n):
        t=(i+1)/n;q=p+d*(reach/n)+V((0,0,R.uniform(-z,z)*.4));r=thick*(1-.72*t);sh.stick(p,q,r+thick*.05,r,wood)
        if t>first:
            for k in((s,-s) if R.random()<.45 else (s,)):
                L=side*(1.02-.70*t)*(.62+.38*min(1,(t-first)/.22))*R.uniform(.78,1.14);e=turn(d,k*open_*R.uniform(.82,1.12));a=q;m=max(2,int(L/(every*.92)));g=R.choice((-1,1))
                for j in range(m):
                    u=(j+1)/m;e=turn(e,-k*.10*R.uniform(.2,1.5));c=a+e*(L/m)+V((0,0,R.uniform(-z,z)*.6));w=r*.62*(1-.6*u)+.0009;sh.stick(a,c,w*1.08,w,wood)
                    if u>.15:
                        for h in((g,-g) if R.random()<both else (g,)):
                            f=turn(e,h*R.uniform(.55,1.05));l=L*fine*(1.05-.7*u)*R.uniform(.6,1.2);v=c+f*l+V((0,0,R.uniform(-z,z)));sh.stick(c,v,w*.7,w*.45,wood);ends.append((v,f))
                            if l>every*1.1:ends.append((c+f*l*.5,turn(f,h*.5)))
                        g=-g
                    a=c
                ends.append((a,e))
            s=-s
            if t>.3:ends.append((q,turn(d,s*.7)))
        p=q;d=turn(V((0,1,0)),R.uniform(-.16,.16))
    ends.append((p,d));return ends
def fit(sh,wide=.485,tall=.97):
    # drawn as large as its own quarter of the picture allows, still growing from the middle of the bottom edge
    x=max(abs(q.x) for q in sh.v);y=max(q.y for q in sh.v)+.485;k=min(wide/x,tall/y);o=V((0,-.485,0))
    for q in sh.v:q.xyz=o+(q-o)*k
    low=min(q.y for q in sh.v)
    if low<-.49:
        for q in sh.v:
            if q.y<-.49:q.y=-.49
def shoots(sh,ends,n,L,ratio,kinds,tint,open_=1.35,mat=0,curl=.25):
    for p,d in ends:
        g=R.uniform(.82,1.14);young=R.random()<.22;m=R.randint(*n)
        for i in range(m):
            a=(i/m*2-1)*open_*1.25+R.uniform(-.35,.35);e=turn(d,a);out=(e+V((0,0,R.uniform(-.15,.75)))).normalized();nrm=(V((0,0,1))+e*R.uniform(-.2,.55)+V((R.uniform(-.5,.5),R.uniform(-.4,.4),0))).normalized();l=R.uniform(*L)*(.78 if young else 1);t=tint(young,R);t=[max(0,c*g*R.uniform(.86,1.13)) for c in t];sh.leaf(p+V((0,0,R.uniform(-.03,.05))),out,nrm,l,l*ratio*R.uniform(.85,1.15),R.choice(kinds),t,mat,curl=curl*R.uniform(.3,1.6))
def flower(sh,p,r):
    # a pōhutukawa flower: a brush of crimson stamens, each with a speck of gold
    for i in range(R.randint(70,95)):
        a=R.uniform(0,6.283);u=R.uniform(.12,1);d=V((math.cos(a)*u,math.sin(a)*u,math.sqrt(max(0,1-u*u))+.15)).normalized();l=r*R.uniform(.8,1.12);q=p+V((0,0,.05))+d*l;x=d.cross(V((0,0,1)));x=x.normalized()*r*.021 if x.length>1e-3 else V((r*.02,0,0));b=len(sh.v);c=(.56*R.uniform(.7,1.15),.018,.028)
        for w,k in((p+V((0,0,.05))-x,c),(p+V((0,0,.05))+x,c),(q+x*.7,c),(q-x*.7,c)):sh.v.append(w);sh.uv.append((0,0));sh.c.append(k)
        sh.f.append((b,b+1,b+2,b+3));sh.m.append(2)
        if R.random()<.5:sh.leaf(q-d*r*.02,d,V((0,0,1)),r*.06,r*.05,(0,0,1,1),(.62,.42,.07),2,k=1)
def cell(o,c,r):o.location=(c-.5,r-.5,0)
def pohutukawa():
    fresh();D=A+'/island_tree_02/textures/island_tree_02_leaves_';b=boxes(D+'alpha_2k.png',.004);mats=[material('leaf',D+'diff_2k.png',D+'alpha_2k.png',D+'nor_gl_2k.png'),material('wood'),material('stamen',near=.03,depth=.6)];print('leaves in the sheet',len(b))
    def tint(young,q):return (1.35,1.42,1.05) if young else (.60,.84,.80) if q.random()<.8 else (.86,.92,.62)
    for k in range(4):
        sh=Sheet();e=twigs(sh,V((0,-.485,-.05)),.80,.50,.98,.112,.0085,(.115,.085,.066),first=.08,z=.16,both=.45);R.shuffle(e);print('ends',len(e));shoots(sh,e,(5,8),(.076,.108),.44,b,tint)
        if k==3:
            for p,d in R.sample(e,min(len(e),22)):
                if p.y>-.30:flower(sh,p+d*.02+V((0,0,.05)),R.uniform(.040,.056))
        fit(sh);cell(sh.build(f's{k}',mats),k%2,k//2)
    shoot('pohutukawa',1536,1536,2.,0,0)
def scrub():
    fresh();D=A+'/island_tree_02/textures/island_tree_02_leaves_';S=A+'/searsia_lucida/textures/searsia_lucida_';b=boxes(D+'alpha_2k.png',.004);bs=[q for q in boxes(S+'alpha_2k.png',.0015) if q[2]<.45 and q[1]>.55];G='plain';mats=[material('leaf',D+'diff_2k.png',D+'alpha_2k.png',D+'nor_gl_2k.png'),material('wood'),material('plain',near=.06)];oval=(0,0,1,1)
    def tiny(sh,ends,n,L,ratio,tint):
        for p,d in ends:
            for i in range(n):
                t=i/n;q=p-d*(.10*t)+V((R.uniform(-.004,.004),R.uniform(-.004,.004),R.uniform(-.02,.03)));e=turn(d,R.choice((-1,1))*R.uniform(.35,1.15));l=R.uniform(*L);c=tint(R);W=l*ratio;x=turn(e,1.57)*W*.5;b0=len(sh.v);z=V((0,0,R.uniform(-.4,.4)*l))
                for w in(q,q+e*l*.35+x+z*.5,q+e*l+z,q+e*l*.35-x+z*.5):sh.v.append(w);sh.uv.append((0,0));sh.c.append(c)
                sh.f.append((b0,b0+1,b0+2,b0+3));sh.m.append(2)
    # the picture's cells, as the garden asks for them: top left, top right, bottom left (grass), bottom right
    sh=Sheet();e=twigs(sh,V((0,-.485,-.05)),.86,.50,.80,.062,.0066,(.16,.12,.095),first=.05,fine=.60,both=.6,z=.12);print('ends',len(e));tiny(sh,e,20,(.024,.040),.27,lambda q:[c*q.uniform(.7,1.25) for c in((.105,.150,.058) if q.random()<.8 else (.17,.18,.075))]);fit(sh);cell(sh.build('manuka',mats),0,1)
    sh=Sheet();e=twigs(sh,V((0,-.485,-.05)),.82,.52,1.0,.092,.0074,(.15,.115,.085),first=.06,both=.5,z=.14);print('ends',len(e));shoots(sh,e,(6,9),(.052,.076),.47,b,lambda y,q:(1.5,1.7,1.0) if y else (.75,1.12,.72));fit(sh);cell(sh.build('coprosma',mats),1,1)
    sh=Sheet()
    for i in range(190):
        a=R.uniform(-1,1);x0=R.uniform(-.13,.13);H=R.uniform(.45,.94)*(1-.35*a*a);lean=a*R.uniform(.18,.5);w=R.uniform(.0035,.0085);dry=R.random()<.30;c=[q*R.uniform(.7,1.2) for q in((.30,.235,.115) if dry else (.115,.165,.052))];b0=len(sh.v);n=9;z=R.uniform(-.08,.08)
        for j in range(n+1):
            t=j/n;p=V((x0+lean*t**1.9,-.485+H*(t-.22*abs(a)*t**3),z+.05*t));k=w*(1-t**2.2)+.0006;tw=.35*math.sin(5*t+i)
            for q in(-1,1):sh.v.append(p+V((q*k,0,q*k*tw)));sh.uv.append((0,0));sh.c.append([u*(.55+.6*t) for u in c])
            if j:m=b0+2*j;sh.f.append((m-2,m-1,m+1,m));sh.m.append(2)
    cell(sh.build('grass',mats),0,0)
    sh=Sheet();e=twigs(sh,V((0,-.485,-.05)),.74,.48,1.0,.128,.0095,(.16,.13,.09),first=.08,both=.4,z=.16);print('ends',len(e));shoots(sh,e,(5,7),(.105,.150),.48,b,lambda y,q:(1.55,1.75,.95) if y else (.78,1.15,.66));fit(sh);cell(sh.build('broadleaf',mats),1,0)
    shoot('scrub',1536,1536,2.,0,0)
def ponga():
    fresh();D=A+'/fern_02/textures/fern_02_';b=boxes(D+'alpha_2k.png',.003);b=sorted(b,key=lambda q:-(q[3]-q[1]))[:5];mats=[material('leaf',D+'diff_2k.jpg',D+'alpha_2k.png',D+'nor_gl_2k.exr',near=.10,depth=.22),material('wood')];sh=Sheet();n=27;last=V((0,0,0))
    for i in range(1,31):q=V((2.*i/30,.012*math.sin(i*.4),0));r=.0125*(1-i/30)**.8+.0016;sh.stick(last,q,r,r,(.20,.17,.075));last=q
    for i in range(n):
        t=.035+.955*(i/n)**.94;L=.505*(math.sin(math.pi*min(1,.13+.93*t))**.62)*(1-.10*t)*(1 if t<.9 else 1-(t-.9)*4.5)
        for s in(-1,1):
            a=s*(1.30-.42*t+R.uniform(-.06,.06));d=turn(V((1,0,0)),a);l=max(.03,L*R.uniform(.93,1.05));q=R.choice(b);w=(q[2]-q[0])/(q[3]-q[1]);c=R.uniform(.88,1.14);p=V((2*t+R.uniform(-.004,.004),0,R.uniform(-.004,.012)));sh.leaf(p,(d+V((.0,0,R.uniform(-.06,.06)))),V((R.uniform(-.12,.12),R.uniform(-.2,.2),1)).normalized(),l,max(l*w*1.10,.066*(1-.35*t)),q,(1.28*c,1.42*c,1.18*c),0,fold=.05,curl=R.uniform(.02,.16),k=7)
    sh.build('frond',mats);shoot('ponga',1536,768,2.,1.,0)
for f in(pohutukawa,scrub,ponga):
    if not ONLY or f.__name__ in ONLY:R.seed(11);f()
