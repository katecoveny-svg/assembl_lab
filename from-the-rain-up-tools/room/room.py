# the room the jumper hangs in, light and all. page millimetres in, metres in blender. python3 room.py MODE W H SPP
import bpy,numpy as np,math,sys,mathutils,cv2
sys.path.insert(0,'/home/claude/rain/mob');from grass import clump,ribbon
B=lambda p:np.stack([p[...,0],-p[...,2],p[...,1]],-1)/1000.
D='/home/claude/rain/data/';rng=np.random.default_rng(4)
YAW=math.radians(10);HANG=np.array([-40.,1690.,0.]) # the jumper's own middle of the shoulders
def turn(v):c,s=math.cos(YAW),math.sin(YAW);return np.stack([v[...,0]*c+v[...,2]*s,v[...,1],-v[...,0]*s+v[...,2]*c],-1)
EYE=np.array([0.,1290.,1500/2/math.tan(math.radians(17))]);FOVV=34.
def reset(W,H,spp):
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=spp;S.cycles.use_denoising=True;S.cycles.max_bounces=8;S.cycles.diffuse_bounces=6;S.cycles.glossy_bounces=4;S.cycles.transmission_bounces=4;S.cycles.use_adaptive_sampling=True;S.cycles.adaptive_threshold=.02;S.cycles.sample_clamp_indirect=6;S.render.resolution_x,S.render.resolution_y=W,H;S.view_settings.view_transform='Raw';S.render.film_transparent=True;return S
def img(path,cs='sRGB'):i=bpy.data.images.load(path,check_existing=True);i.colorspace_settings.name=cs;return i
def material(name,col=(.8,.8,.8),rough=.8,tex=None,scale=1.,spec=.5,tint=(1,1,1),bump=0,rot=0,metal=0,sheen=0,coat=0,fn=None):
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Specular IOR Level'].default_value=spec;b.inputs['Metallic'].default_value=metal;b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.12
    if tex:
        tc=nt.nodes.new('ShaderNodeTexCoord');mp=nt.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(scale,)*3;mp.inputs['Rotation'].default_value=(0,0,rot);nt.links.new(tc.outputs['UV'],mp.inputs[0]);t=nt.nodes.new('ShaderNodeTexImage');t.image=img(tex+'_diff.jpg');nt.links.new(mp.outputs[0],t.inputs[0]);mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs['Factor'].default_value=1;nt.links.new(t.outputs[0],mx.inputs[6]);mx.inputs[7].default_value=(*tint,1);nt.links.new(mx.outputs[2],b.inputs['Base Color']);import os
        if os.path.exists(tex+'_rough.jpg'):q=nt.nodes.new('ShaderNodeTexImage');q.image=img(tex+'_rough.jpg','Non-Color');nt.links.new(mp.outputs[0],q.inputs[0]);nt.links.new(q.outputs[0],b.inputs['Roughness'])
        if os.path.exists(tex+'_nor.jpg'):q=nt.nodes.new('ShaderNodeTexImage');q.image=img(tex+'_nor.jpg','Non-Color');nt.links.new(mp.outputs[0],q.inputs[0]);nm=nt.nodes.new('ShaderNodeNormalMap');nm.inputs[0].default_value=bump or 1;nt.links.new(q.outputs[0],nm.inputs[1]);nt.links.new(nm.outputs[0],b.inputs['Normal'])
    if fn:fn(nt,b)
    return m
OBJ={}
def obj(name,V,F,mat,smooth=False,uv=None,bevel=0,part='room'):
    me=bpy.data.meshes.new(name);me.from_pydata(B(np.asarray(V,float)).tolist(),[],[list(map(int,f)) for f in F]);me.materials.append(mat)
    if uv is not None:l=me.uv_layers.new(name='UV');lo=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',lo);l.data.foreach_set('uv',np.asarray(uv,np.float32)[lo].ravel())
    if smooth:me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o)
    if bevel:b=o.modifiers.new('b','BEVEL');b.width=bevel/1000;b.segments=3;b.limit_method='ANGLE'
    while name in OBJ:name+='+'
    OBJ[name]=(o,part);return o
def box(name,lo,hi,mat,bevel=2.5,along=0,part='room',off=None):
    # a board; the grain runs along the axis given; each has its own piece of the wood
    lo,hi=np.array(lo,float),np.array(hi,float);V=[];F=[];U=[];o=rng.uniform(0,3,2) if off is None else off
    for ax in range(3):
        a,b=[k for k in range(3) if k!=ax]
        for sgn in(0,1):
            i=len(V);c=[(0,0),(1,0),(1,1),(0,1)]
            for p,q in c:
                v=lo.copy();v[ax]=hi[ax] if sgn else lo[ax];v[a]=hi[a] if p else lo[a];v[b]=hi[b] if q else lo[b];V.append(v);g=v[along] if along!=ax else v[b];w=v[a] if a!=along else v[b];
                if along==ax:w=v[a]
                U.append((w/1000+o[0],g/1000+o[1]))
            f=[i,i+1,i+2,i+3];n=np.cross(V[i+1]-V[i],V[i+2]-V[i]);F.append(f if (n[ax]>0)==bool(sgn) else f[::-1])
    # weld corners for the bevel but keep the pictures per face
    V=np.array(V);u,inv=np.unique(np.round(V,4),axis=0,return_inverse=True);inv=inv.ravel();me=bpy.data.meshes.new(name);me.from_pydata(B(u).tolist(),[],[[int(inv[k]) for k in f] for f in F]);me.materials.append(mat);l=me.uv_layers.new(name='UV');k=0
    for f in F:
        for j in f:l.data[k].uv=U[j];k+=1
    ob=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(ob)
    if bevel:b=ob.modifiers.new('b','BEVEL');b.width=bevel/1000;b.segments=3;b.limit_method='ANGLE'
    while name in OBJ:name+='+'
    OBJ[name]=(ob,part);return ob
def lathe(name,prof,at,mat,n=72,part='props',wob=0):
    prof=np.array(prof,float);a=np.linspace(0,2*np.pi,n,endpoint=False);V=[];m=len(prof)
    for r,y in prof:V.append(np.stack([at[0]+np.cos(a)*r,np.full(n,at[1]+y),at[2]+np.sin(a)*r],1))
    V=np.concatenate(V);F=[(j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n) for j in range(m-1) for i in range(n)]
    if wob:V=V+wob*np.stack([np.sin(V[:,1]*.05+V[:,2]*.03),0*V[:,0],np.cos(V[:,1]*.04+V[:,0]*.03)],1)
    ar=np.cross(V[F[0][1]]-V[F[0][0]],V[F[0][2]]-V[F[0][0]]);mid=V[list(F[0])].mean(0)-np.array([at[0],0,at[2]]);mid[1]=0
    if ar@mid<0:F=[f[::-1] for f in F]
    return obj(name,V,F,mat,True,part=part)
def tube(name,P,r,mat,n=12,part='props',ends=True):
    P=np.array(P,float);T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);u=np.array([0,1.,0]) if abs(T[0,1])<.9 else np.array([1.,0,0]);V=[];rr=np.broadcast_to(r,(len(P),))
    for p,t,q in zip(P,T,rr):
        u=u-t*(u@t);u/=np.linalg.norm(u);w=np.cross(t,u);a=np.linspace(0,2*np.pi,n,endpoint=False);V.append(p+(np.cos(a)[:,None]*u+np.sin(a)[:,None]*w)*q)
    V=np.concatenate(V);F=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(P)-1) for i in range(n)]
    if ends:k=len(P)-1;F+=[tuple(range(n))[::-1],tuple(k*n+i for i in range(n))]
    return obj(name,V,F,mat,True,part=part)
def spline(P,n):
    P=np.array(P,float);Q=np.r_[[2*P[0]-P[1]],P,[2*P[-1]-P[-2]]];o=[]
    for i in range(1,len(Q)-2):
        for t in np.linspace(0,1,n,endpoint=False):a,b,c,d=Q[i-1:i+3];o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o+[Q[-2]])
def build(S,jumper=True):
    oak=dict(tex='oak_veneer_01',scale=1.25,tint=(.98,.93,.85));OAK=material('oak',**oak);OAKD=material('oakfloor',tex='oak_veneer_01',scale=1.0,tint=(.80,.68,.54))
    def pl(nt,b):
        n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=3.2;n.inputs['Detail'].default_value=8;bu=nt.nodes.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.18;bu.inputs['Distance'].default_value=.012;nt.links.new(n.outputs[0],bu.inputs['Height']);nt.links.new(bu.outputs[0],b.inputs['Normal'])
    PL=material('plaster',(.78,.745,.69),.92,fn=pl,spec=.2);WH=material('ceiling',(.80,.78,.74),.95,spec=.2);STEEL=material('steel',(.035,.034,.036),.42,metal=.6)
    X0,X1,Z0,Z1,TOP=-2600,2900,-420,4200,3050;W0,W1,SILL,HEAD=-1450,1450,640,2560
    q=lambda name,p,m:obj(name,p,[(0,1,2,3)],m)
    # window wall: below, above and either side of the opening
    box('wall below',(X0,0,Z0-160),(X1,SILL-60,Z0),PL,0);box('wall above',(X0,HEAD,Z0-160),(X1,TOP,Z0),PL,3);box('wall left',(X0,SILL-60,Z0-160),(W0,HEAD,Z0),PL,3);box('wall right',(W1,SILL-60,Z0-160),(X1,HEAD,Z0),PL,3)
    box('sill',(W0-60,SILL-62,-596),(W1+60,SILL,-150),OAK,4,0,off=(.31,.2))
    fz0,fz1=-566,-470;j=62;box('jamb left',(W0,SILL,fz0),(W0+j,HEAD,fz1),OAK,2.5,1);box('jamb right',(W1-j,SILL,fz0),(W1,HEAD,fz1),OAK,2.5,1);box('head',(W0+j,HEAD-j,fz0),(W1-j,HEAD,fz1),OAK,2.5,0);box('foot',(W0+j,SILL,fz0),(W1-j,SILL+54,fz1),OAK,2.5,0);mu=640;box('mullion',(mu-30,SILL+54,fz0),(mu+30,HEAD-j,fz1),OAK,2.5,1)
    for a,b in((W0+j,mu-30),(mu+30,W1-j)):
        for lo,hi in(((a,SILL+54,-534),(a+14,HEAD-j,-512)),((b-14,SILL+54,-534),(b,HEAD-j,-512)),((a,SILL+54,-534),(b,SILL+68,-512))):box('bead',lo,hi,OAK,1.5,1)
    # the rest of the room, for its light
    q('floor',[(X0,0,Z1),(X1,0,Z1),(X1,0,Z0),(X0,0,Z0)],material('fl',(.42,.30,.19),.6));q('ceiling',[(X0,TOP,Z0),(X1,TOP,Z0),(X1,TOP,Z1),(X0,TOP,Z1)],WH);q('left',[(X0,0,Z1),(X0,0,Z0),(X0,TOP,Z0),(X0,TOP,Z1)],PL);q('back',[(X1,0,Z1),(X0,0,Z1),(X0,TOP,Z1),(X1,TOP,Z1)],PL)
    D0,D1,DH=180,3420,2960;box('right a',(X1,0,Z0),(X1+120,TOP,D0),PL,0);box('right b',(X1,0,D1),(X1+120,TOP,Z1),PL,0);box('right c',(X1,DH,D0),(X1+120,TOP,D1),PL,0)
    for z in(1262,2330):box('door bar',(X1+20,0,z-26),(X1+90,DH,z+26),OAK,2,1)
    # the rail it hangs from
    ry=HANG[1]+76;tube('rail',[(W0-10,ry,-4),(W1+10,ry,-4)],6.5,STEEL,20);
    for x in(W0+20,W1-20):tube('stay',[(x,ry,-4),(x,ry,-470)],6.5,STEEL,16)
    # hanger: beech arms and a wire hook
    BEECH=material('beech',tex='oak_veneer_01',scale=2.2,tint=(1.02,.86,.68));arm=[(0,-3,-4,8),(42,-5,-3,8),(84,-13,0,8.5),(112,-23,3,8),(130,-33,5,6)];a=np.array([(-x,y,z,r) for x,y,z,r in arm[::-1]]+arm[1:],float);pth=spline(a[:,:3],6);rad=np.interp(np.linspace(0,1,len(pth)),np.linspace(0,1,len(a)),a[:,3]);tube('hanger',HANG+turn(pth),rad-1.2,BEECH,18)
    th=np.radians(np.linspace(-90,205,40));hk=np.r_[[(0,2,-4),(0,20,-4),(0,34,-4)],np.stack([np.sin(th)*0+np.cos(th)*22,62+np.sin(th)*22,np.full(40,-4.)],1)];hk[:3,0]=0;tube('hook',HANG+turn(hk),1.6,material('wire',(.55,.54,.52),.28,metal=1),12)
    # on the sill: a stoneware jug of dry tussock, a rose mug, a ball of the wool with its needles
    def speck(nt,b):
        n=nt.nodes.new('ShaderNodeTexVoronoi');n.inputs['Scale'].default_value=230;r=nt.nodes.new('ShaderNodeMapRange');r.inputs['From Min'].default_value=.10;r.inputs['From Max'].default_value=.18;mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.inputs[6].default_value=(.20,.135,.085,1);mx.inputs[7].default_value=(.60,.565,.50,1);nt.links.new(n.outputs[0],r.inputs[0]);nt.links.new(r.outputs[0],mx.inputs[0]);nt.links.new(mx.outputs[2],b.inputs['Base Color'])
    JUG=material('jug',(.6,.56,.5),.52,fn=speck);ja=(452,SILL,-318);prof=[(0,2),(52,0),(58,4),(74,40),(82,84),(80,124),(66,164),(48,196),(43,216),(47,240),(51,250),(49,252),(44,241),(38,216),(42,196),(60,160),(72,120),(70,70),(0,60)];pp=spline(np.c_[np.array(prof,float),np.zeros(len(prof))],5)[:,:2];lathe('jug',pp,ja,JUG)
    h=spline([(0,0,0),(-34,18,0),(-58,-10,0),(-60,-60,0),(-32,-104,0)],8);tube('jug handle',np.array([ja[0]-45,ja[1]+222,ja[2]])+h*np.array([1,1,1]),7.5,JUG,14)
    P,K=clump(150,7,91,tall=1.0,culms=34);P=P*1000*np.array([.85,1.12,.85]);P[...,0]*=.92;P=P[(P[:,-1,1]>240)];P=P-np.array([0,0,0]);base=np.array([ja[0],ja[1]+70,ja[2]]);sq=np.clip((P[...,1:2]-60)/150,0,1);P[...,0:1]*=.42+.58*sq;P[...,2:3]*=.42+.58*sq;V,F=ribbon(P,2.1);sm=material('stem',(.62,.47,.26),.8);o=obj('stems',V+base,F,sm,part='props')
    MUG=material('mug',(.50,.235,.225),.34,coat=.35);ma=(236,SILL,-262);mp=spline(np.c_[np.array([(0,1.5),(30,0),(34,3),(38,20),(41,50),(42,88),(41,92),(38.5,90),(38,50),(34,12),(0,8)],float),np.zeros(11)],5)[:,:2];lathe('mug',mp,ma,MUG);h=spline([(0,0,0),(26,2,6),(36,-22,8),(26,-46,6),(0,-52,0)],8);tube('mug handle',np.array([ma[0]+38,ma[1]+74,ma[2]+4])+h,5.2,MUG,14);lathe('tea',[(0,78),(37.4,78)],ma,material('tea',(.10,.045,.018),.08))
    WOOL=material('wool',(.80,.735,.625),.95,spec=.1);bc=np.array([-430.,SILL+57,-292.]);P=[]
    R=57.;k=0;yarns=[]
    for layer in range(26):
        ax=rng.normal(size=3);ax/=np.linalg.norm(ax);u=np.cross(ax,[0,1,.2]);u/=np.linalg.norm(u);w=np.cross(ax,u)
        for j in range(11):
            off=(j-5)*2.5;rr=math.sqrt(R*R-off*off)-rng.uniform(0,1.2)-(25-layer)*.10;t=np.linspace(0,2*np.pi,58);yarns.append(bc+ax*off+rr*(np.cos(t)[:,None]*u+np.sin(t)[:,None]*w))
    V=[];F=[];n=0
    for y in yarns:
        o=tube_raw(y,1.35,6);V.append(o[0]);F.append(o[1]+n);n+=len(o[0])
    obj('ball',np.concatenate(V),np.concatenate(F),WOOL,True,part='props');lathe('ball core',[(0,-54),(20,-50),(38,-38),(50,-20),(54,0),(50,20),(38,38),(20,50),(0,54)],bc,WOOL)
    tail=spline([bc+np.array([50,-20,26]),bc+np.array([74,-50,40]),bc+np.array([112,-55.6,58]),bc+np.array([150,-55.6,40]),bc+np.array([206,-55.6,66]),bc+np.array([262,-55.6,48]),bc+np.array([300,-55.6,70])],14);tube('tail',tail,1.35,WOOL,8)
    BAM=material('needle',(.62,.44,.24),.45)
    for dx,dy,rz in((-1,0,0),(1,1,0)):a=bc+np.array([-150*dx+10*dy,96+14*dy,34-20*dy]);b=bc+np.array([150*dx,-44-6*dy,20+10*dy]);L=np.linspace(0,1,30)[:,None];tube(f'needle{dx}',a*(1-L)+b*L,np.r_[np.full(27,2.6),2.0,1.2,.4],BAM,12)
    if jumper:
        d=np.load('/home/claude/rain/jumper/jumper.npz');JM=material('jumper',(.80,.735,.625),.95,spec=.1);obj('jumper',HANG+turn(d['v'].astype(float)),d['t'],JM,True,part='jumper')
def tube_raw(P,r,n):
    T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9;u=np.cross(T,np.roll(T,1,0)+np.array([.01,.02,.03]));u/=np.linalg.norm(u,axis=1,keepdims=True)+1e-9;w=np.cross(T,u);a=np.linspace(0,2*np.pi,n,endpoint=False);V=(P[:,None]+r*(np.cos(a)[None,:,None]*u[:,None]+np.sin(a)[None,:,None]*w[:,None])).reshape(-1,3);m=len(P);j,i=np.meshgrid(np.arange(m-1),np.arange(n),indexing='ij');a_=(j*n+i).ravel();b=(j*n+(i+1)%n).ravel();return V,np.stack([a_,b,b+n,a_+n],1)
def light(S,sky=1.0):
    f=np.fromfile(D+'sky.f32',np.float32).reshape(512,1024,3).copy();el=90-(np.arange(512)+.5)/512*180;g=np.array([.165,.118,.062]);k=np.clip((el+1.0)/2.0,0,1)[:,None,None];hz=np.clip((el)/5,0,1)[:,None,None];f=f*k+g*(1-k)
    im=bpy.data.images.new('sky',1024,512,float_buffer=True,alpha=False);im.colorspace_settings.name='Non-Color';im.pixels.foreach_set(np.dstack([f[::-1],np.ones((512,1024,1),np.float32)]).astype(np.float32).ravel());w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;nt=w.node_tree;e=nt.nodes.new('ShaderNodeTexEnvironment');e.image=im;tc=nt.nodes.new('ShaderNodeTexCoord');mp=nt.nodes.new('ShaderNodeMapping');nt.links.new(tc.outputs['Generated'],mp.inputs['Vector']);nt.links.new(mp.outputs['Vector'],e.inputs['Vector']);nt.links.new(e.outputs[0],nt.nodes['Background'].inputs[0]);mp.inputs['Rotation'].default_value=(0,0,math.radians(-218));nt.nodes['Background'].inputs[1].default_value=sky
    s=np.array([.8360,.2940,.4634]);s/=np.linalg.norm(s);L=bpy.data.lights.new('s','SUN');L.energy=1;L.angle=math.radians(.53);L.color=(3.05,2.72,2.16);l=bpy.data.objects.new('s',L);S.collection.objects.link(l);l.rotation_euler=mathutils.Vector((-s[0],s[2],-s[1])).to_track_quat('-Z','Y').to_euler()
def camera(S,W,H,tall=1500.,mid=None):
    c=bpy.data.cameras.new('c');q=bpy.data.objects.new('c',c);S.collection.objects.link(q);S.camera=q;q.location=(EYE[0]/1000,-EYE[2]/1000,EYE[1]/1000);q.rotation_euler=(math.pi/2,0,0);c.sensor_fit='VERTICAL';c.angle=2*math.atan(tall/2/EYE[2]);c.clip_start=.05;return q
def tone(a,ex):x=np.maximum(a*ex*.62,0);x=np.clip(x*(x*2.51+.03)/(x*(x*2.43+.59)+.14),0,1);return np.where(x<.0031,x*12.92,1.055*x**(1/2.4)-.055)
def draw(S,name,ex=2.4,look=True):
    S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_mode='RGBA';S.render.image_settings.color_depth='16';S.render.filepath=f'/tmp/{name}.exr';bpy.ops.render.render(write_still=True);i=bpy.data.images.load(f'/tmp/{name}.exr');i.colorspace_settings.name='Non-Color';w,h=i.size;a=np.empty(w*h*4,np.float32);i.pixels.foreach_get(a);a=a.reshape(h,w,4)[::-1];np.save(f'{name}.npy',a)
    if look:cv2.imwrite(f'/home/claude/rain/look/{name}.jpg',(tone(a[...,:3]+(1-a[...,3:])*np.array([.55,.60,.68]),ex)[...,::-1]*255).astype(np.uint8),[1,93])
    return a
def parts(show):
    # what the camera sees; everything still throws its shadow and its light
    for n,(o,p) in OBJ.items():o.visible_camera=p in show
if __name__=='__main__':
    mode,W,H,spp=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]);S=reset(W,H,spp);build(S);light(S);camera(S,W,H,1700.)
    if mode=='try':draw(S,'room_try')
    if mode in('room','props'):parts([mode]);S.cycles.use_adaptive_sampling=mode=='props';draw(S,'plate_'+mode)
    if mode=='light': # the light on every point of the jumper
        parts(['room','props','jumper']);o=OBJ['jumper'][0];me=o.data;me.color_attributes.new('light','FLOAT_COLOR','POINT');me.color_attributes.active_color_index=0;me.color_attributes.render_color_index=0;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;S.cycles.samples=spp;S.cycles.use_denoising=False;S.cycles.use_adaptive_sampling=False;S.render.bake.target='VERTEX_COLORS';S.render.bake.use_pass_color=False;bpy.ops.object.bake(type='DIFFUSE');L=np.empty(len(me.vertices)*4,np.float32);me.color_attributes['light'].data.foreach_get('color',L);L=L.reshape(-1,4)[:,:3];np.save('jumper_light.npy',L);print('light',L.mean(0),np.percentile(L,[1,50,99],axis=0))
