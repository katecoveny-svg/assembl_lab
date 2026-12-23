from lib import *
import random
rng=np.random.default_rng(7);random.seed(7)
TEST='--test' in sys.argv
# ---------- noise
def vnoise(x,y,seed=0):
    xi=np.floor(x).astype(int);yi=np.floor(y).astype(int);fx=x-xi;fy=y-yi;u=fx*fx*(3-2*fx);v=fy*fy*(3-2*fy)
    def h(a,b): 
        n=(a*374761393+b*668265263+seed*1274126177)&0xffffffff;n=((n^(n>>13))*1274126177)&0xffffffff;return ((n^(n>>16))&0xffff)/65535.
    return (h(xi,yi)*(1-u)+h(xi+1,yi)*u)*(1-v)+(h(xi,yi+1)*(1-u)+h(xi+1,yi+1)*u)*v
def fbm(x,y,o=5,seed=0):
    a=.5;s=0
    for i in range(o): s=s+a*vnoise(x,y,seed+i);x=x*2.03+17;y=y*2.03-9;a*=.5
    return s
sm=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# ---------- the cove, web coordinates in metres: signed distance to a hand-drawn coastline
MAIN=[(-36,-216),(-29,-197),(-17,-187),(-5,-189),(4,-199),(20,-206),(40,-208),(57,-203),(70,-190),(80,-172),(96,-153),(120,-142),(165,-138),(240,-130),(340,-126),(340,-470),(60,-470),(8,-352),(-24,-270)]
LEFT=[(-118,-236),(-128,-212),(-150,-196),(-195,-186),(-260,-176),(-340,-170),(-340,-470),(-190,-420),(-138,-300)]
def sdf(poly,x,z):
    x=np.asarray(x,float);z=np.asarray(z,float);best=np.full(x.shape,1e9);inside=np.zeros(x.shape,bool);n=len(poly)
    for i in range(n):
        (ax,az),(bx,bz)=poly[i],poly[(i+1)%n];ex,ez=bx-ax,bz-az;t=np.clip(((x-ax)*ex+(z-az)*ez)/(ex*ex+ez*ez),0,1)
        best=np.minimum(best,np.hypot(x-ax-t*ex,z-az-t*ez));c=((az>z)!=(bz>z))&(x<(bx-ax)*(z-az)/(bz-az+1e-9)+ax);inside^=c
    return np.where(inside,best,-best)
def height(x,z):
    wob=7*(fbm(x*.05,z*.05,3,5)-.45)
    dm=sdf(MAIN,x,z)+wob;dl=sdf(LEFT,x,z)+wob;d=np.maximum(dm,dl)
    beach=sm(-2,9,x)*(1-sm(58,72,x))*sm(-300,-262,z)
    n=fbm(x*.017,z*.017,5,1);m=fbm(x*.06,z*.06,4,2)
    sand=np.where(d<0,d*.09,np.minimum(d*.14,3.4+.03*d))+.12*(m-.5)
    lift=.62+.5*sm(-20,150,x)+.1*sm(-150,-300,x)
    hillB=sm(24,120,d)*(30+46*(n-.42))*lift+sm(20,34,d)*2.5
    head=np.where(d<0,d*.45-.3,sm(2.5,8,d)*(10.5+4*(m-.5))+sm(8,105,d)*(28+54*(n-.42))*lift)
    h=beach*(sand+hillB)+(1-beach)*head
    return h+sm(6,30,d)*(m-.5)*5,d,beach
X=np.linspace(-330,330,520);Z=np.linspace(-120,-460,300);gx,gz=np.meshgrid(X,Z);H,D,B=height(gx,gz)
def grid(name,gx,gz,H):
    r,c=gx.shape;v=np.stack([gx,-gz,H],-1).reshape(-1,3);i=np.arange(r*c).reshape(r,c);f=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4)
    me=bpy.data.meshes.new(name);me.from_pydata(v.tolist(),[],f.tolist());me.shade_smooth();o=bpy.data.objects.new(name,me);S.collection.objects.link(o);return o
def img(p,cs='sRGB'):
    i=bpy.data.images.load(os.path.abspath(p));i.colorspace_settings.name=cs;return i
import glob
def tex(asset,key): 
    g=[p for p in glob.glob(f'as/{asset}/**/*',recursive=True) if key in os.path.basename(p).lower() and p.lower().endswith(('jpg','png','exr'))];return g[0]
def ground():
    m=bpy.data.materials.new('ground');m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;p=n['Principled BSDF'];p.inputs['Roughness'].default_value=.95
    geo=n.new('ShaderNodeNewGeometry')
    def box(path,scale,cs='sRGB'):
        t=n.new('ShaderNodeTexImage');t.image=img(path,cs);t.projection='BOX';t.projection_blend=.3;mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1/scale,)*3;l.new(geo.outputs['Position'],mp.inputs[0]);l.new(mp.outputs[0],t.inputs[0]);return t
    sand=box(tex('coast_sand_05','diff'),14);sand2=box(tex('aerial_beach_01','diff'),30)
    hs=n.new('ShaderNodeHueSaturation');a=np.array(sand.image.pixels[:4*200000]).reshape(-1,4)[:,:3];a=np.where(a<.04045,a/12.92,((a+.055)/1.055)**2.4);mean=float(a.mean());print('sand mean',mean)
    hs.inputs['Saturation'].default_value=.42;hs.inputs['Value'].default_value=.47/mean;l.new(sand.outputs[0],hs.inputs['Color'])
    sep=n.new('ShaderNodeSeparateXYZ');l.new(geo.outputs['Position'],sep.inputs[0])
    wet=n.new('ShaderNodeMapRange');wet.inputs[1].default_value=.05;wet.inputs[2].default_value=.55;wet.inputs[3].default_value=.42;wet.inputs[4].default_value=1;l.new(sep.outputs[2],wet.inputs[0])
    mul=n.new('ShaderNodeMix');mul.data_type='RGBA';mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1;l.new(hs.outputs[0],mul.inputs[6]);l.new(wet.outputs[0],mul.inputs[7])
    soil=n.new('ShaderNodeRGB');soil.outputs[0].default_value=(.022,.034,.012,1)
    hi=n.new('ShaderNodeMapRange');hi.inputs[1].default_value=2.4;hi.inputs[2].default_value=4.4;l.new(sep.outputs[2],hi.inputs[0])
    mix=n.new('ShaderNodeMix');mix.data_type='RGBA';l.new(hi.outputs[0],mix.inputs[0]);l.new(mul.outputs[2],mix.inputs[6]);l.new(soil.outputs[0],mix.inputs[7]);rk=box(tex('mountainside','diff') if not glob.glob('as/rock_face/*') else tex('rock_face','diff'),9)
    rh=n.new('ShaderNodeHueSaturation');rh.inputs['Saturation'].default_value=.35;rh.inputs['Value'].default_value=.95;l.new(rk.outputs[0],rh.inputs['Color'])
    ns=n.new('ShaderNodeSeparateXYZ');l.new(geo.outputs['Normal'],ns.inputs[0]);st=n.new('ShaderNodeMapRange');st.inputs[1].default_value=.66;st.inputs[2].default_value=.52;l.new(ns.outputs[2],st.inputs[0])
    m2=n.new('ShaderNodeMix');m2.data_type='RGBA';l.new(st.outputs[0],m2.inputs[0]);l.new(mix.outputs[2],m2.inputs[6]);l.new(rh.outputs[0],m2.inputs[7]);l.new(m2.outputs[2],p.inputs['Base Color'])
    bu=n.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.6;bu.inputs['Distance'].default_value=.5;l.new(rk.outputs[0],bu.inputs['Height']);l.new(bu.outputs[0],p.inputs['Normal'])
    return m
G=ground();o=grid('land',gx,gz,H);o.data.materials.append(G)
# ---------- cliffs: scanned rock along both headlands
def wet_rock(mat,warm=1.0,val=1.35,sat=.8):
    n=mat.node_tree.nodes;l=mat.node_tree.links;p=[k for k in n if k.type=='BSDF_PRINCIPLED'][0];s=p.inputs['Base Color'].links[0].from_socket
    hs=n.new('ShaderNodeHueSaturation');hs.inputs['Saturation'].default_value=sat;hs.inputs['Value'].default_value=val;l.new(s,hs.inputs['Color'])
    geo=n.new('ShaderNodeNewGeometry');sep=n.new('ShaderNodeSeparateXYZ');l.new(geo.outputs['Position'],sep.inputs[0]);w=n.new('ShaderNodeMapRange');w.inputs[1].default_value=.5;w.inputs[2].default_value=1.5;w.inputs[3].default_value=.33;w.inputs[4].default_value=1;l.new(sep.outputs[2],w.inputs[0])
    m=n.new('ShaderNodeMix');m.data_type='RGBA';m.blend_type='MULTIPLY';m.inputs[0].default_value=1;l.new(hs.outputs[0],m.inputs[6]);l.new(w.outputs[0],m.inputs[7]);l.new(m.outputs[2],p.inputs['Base Color'])
C={}
for a in ['coastal_cliff_01','coastal_cliff_02','coastal_cliff_04']:
    lod='_LOD2' if a!='coastal_cliff_02' else '_LOD3'
    C[a]=bring(a,[a+lod])[0].data
    for m in C[a].materials: wet_rock(m)
def place(me,x,z,y,yaw,s,sz=None):
    o=bpy.data.objects.new(me.name,me);S.collection.objects.link(o);o.location=W(x,y,z);o.rotation_euler=(0,0,yaw);o.scale=(s,s,sz or s);return o
cl=C['coastal_cliff_02'];c4=C['coastal_cliff_04'];c1=C['coastal_cliff_01']
def edge(me,p,q,s,sz=None,y=-.6,off=0,t=.5):
    (ax,az),(bx,bz)=p,q;yaw=math.atan2(-(bz-az),bx-ax);L=math.hypot(bx-ax,bz-az);nx,nz=-(bz-az)/L,(bx-ax)/L
    mx,mz=(ax+bx)/2,(az+bz)/2
    if max(float(sdf(MAIN,np.array(mx+nx*5),np.array(mz+nz*5))),float(sdf(LEFT,np.array(mx+nx*5),np.array(mz+nz*5))))>0: nx,nz=-nx,-nz
    yaw=math.atan2(nx,nz)+(math.pi if me is c4 else 0)
    return place(me,ax+(bx-ax)*t-nx*off,az+(bz-az)*t-nz*off,y,yaw,s,sz)
edge(cl,(-31,-199),(-3,-187),1.0,1.32,off=1);edge(cl,(-40,-232),(-29,-198),1.05,1.3,off=-1)
edge(cl,(66,-196),(92,-157),1.15,1.35,off=2);edge(c4,(94,-155),(180,-137),1.2,1.5,off=6);edge(cl,(88,-160),(122,-142),1.05,1.25,off=-1,y=-1.4);edge(c1,(190,-137),(310,-128),1.35,1.8,off=4)
edge(cl,(-160,-193),(-119,-226),1.1,1.35,off=1);edge(c4,(-250,-177),(-150,-195),1.25,1.5,off=5);edge(c1,(-340,-170),(-240,-178),1.4,1.7,off=4)
edge(cl,(-20,-190),(-2,-190),.8,1.15,off=2,y=-1);edge(cl,(4,-200),(-6,-188),.7,1.0,off=0,y=-1);edge(cl,(-25,-262),(-36,-216),1.1,1.3,off=0);edge(c4,(70,-190),(96,-153),.7,1.2,off=5,y=-1)
edge(cl,(-138,-300),(-118,-236),1.3,1.4,off=0);edge(cl,(-118,-236),(-128,-212),.8,1.3,off=0);edge(cl,(-200,-185),(-150,-196),1.2,1.4,off=1)
# stacks and reef rocks standing in the water
BL=[]
for q in ['namaqualand_boulder_02','namaqualand_boulder_04','namaqualand_boulder_05']:
    ob=[o for o in bring(q,[q+'_LOD1',q+'_LOD0',q]) if o.type=='MESH'][0].data
    for m in ob.materials: wet_rock(m,val=1.25,sat=.45)
    BL.append(ob)
def boulder(i,x,z,size,yaw,sink=.35,tall=1.):
    me=BL[i%3];dim=max(max(v.co.x for v in me.vertices)-min(v.co.x for v in me.vertices),max(v.co.y for v in me.vertices)-min(v.co.y for v in me.vertices));hh=max(v.co.z for v in me.vertices)-min(v.co.z for v in me.vertices);s=size/dim;place(me,x,z,-min(v.co.z for v in me.vertices)*s*tall-hh*s*tall*sink,yaw,s,s*tall)
for i,(x,z,sz,yw,sk,tl) in enumerate([(-50,-197,11,.3,.3,1.5),(-57,-203,6,1.9,.4,1.2),(-45,-190,4,2.6,.5,1),(-60,-194,3,.6,.5,1),(74,-163,8,1.0,.35,1.3),(66,-172,5,2.3,.45,1),(81,-154,4.5,.2,.45,1),(62,-181,3,1.2,.4,1),(-102,-215,9,.8,.35,1.4),(-96,-207,4,2.2,.5,1),(108,-140,6,1.4,.4,1.1),(118,-134,3.6,.5,.5,1),(1,-191,4,.9,.4,1),(5,-196,2.6,2.1,.35,1),(-24,-183,5,1.7,.45,1),(150,-131,5,.3,.45,1)]): boulder(i,x,z,sz,yw,sk,tl)
# ---------- bush
def foliage(mat,bloom=0,val=.75,sat=.95,hue=.515):
    n=mat.node_tree.nodes;l=mat.node_tree.links;ps=[k for k in n if k.type in('BSDF_PRINCIPLED','BSDF_TRANSLUCENT','BSDF_DIFFUSE')];src=None
    for p in ps:
        i=p.inputs.get('Base Color') or p.inputs.get('Color')
        if i and i.links: src=i.links[0].from_socket;break
    grp=[k for k in n if k.type=='GROUP' and 'Diffuse' in k.inputs and k.inputs['Diffuse'].links]
    if grp: src=grp[0].inputs['Diffuse'].links[0].from_socket;ps=[]
    if not src: print('no colour',mat.name);return
    hs=n.new('ShaderNodeHueSaturation');hs.inputs['Hue'].default_value=hue;hs.inputs['Saturation'].default_value=sat;l.new(src,hs.inputs['Color'])
    oi=n.new('ShaderNodeObjectInfo');v=n.new('ShaderNodeMapRange');v.inputs[3].default_value=val*.72;v.inputs[4].default_value=val*1.28;l.new(oi.outputs['Random'],v.inputs[0]);l.new(v.outputs[0],hs.inputs['Value']);out=hs.outputs[0]
    if bloom:
        geo=n.new('ShaderNodeNewGeometry');nt=n.new('ShaderNodeTexNoise');nt.inputs['Scale'].default_value=1.9;nt.inputs['Detail'].default_value=1.0;tc=n.new('ShaderNodeTexCoord');l.new(tc.outputs['Object'],nt.inputs['Vector'])
        ad=n.new('ShaderNodeMath');ad.operation='MULTIPLY_ADD';l.new(geo.outputs['Random Per Island'],ad.inputs[0]);ad.inputs[1].default_value=.16;l.new(nt.outputs[0],ad.inputs[2])
        th=n.new('ShaderNodeMapRange');th.inputs[1].default_value=.8-bloom;th.inputs[2].default_value=.82-bloom;l.new(ad.outputs[0],th.inputs[0])
        o_=[k for k in n if k.type=='OUTPUT_MATERIAL'][0];src_=o_.inputs['Surface'].links[0].from_socket
        df=n.new('ShaderNodeBsdfDiffuse');df.inputs[0].default_value=(.50,.004,.035,1);tr=n.new('ShaderNodeBsdfTranslucent');tr.inputs[0].default_value=(.55,.0,.03,1);ms=n.new('ShaderNodeMixShader');ms.inputs[0].default_value=.3;l.new(df.outputs[0],ms.inputs[1]);l.new(tr.outputs[0],ms.inputs[2])
        fac=th.outputs[0]
        if grp and grp[0].inputs['Alpha'].links:
            mu=n.new('ShaderNodeMath');mu.operation='MULTIPLY';l.new(fac,mu.inputs[0]);l.new(grp[0].inputs['Alpha'].links[0].from_socket,mu.inputs[1]);fac=mu.outputs[0]
        mm=n.new('ShaderNodeMixShader');l.new(fac,mm.inputs[0]);l.new(src_,mm.inputs[1]);l.new(ms.outputs[0],mm.inputs[2]);l.new(mm.outputs[0],o_.inputs['Surface'])
    for p in ps:
        i=p.inputs.get('Base Color') or p.inputs.get('Color')
        if i: l.new(out,i)
    for g in grp: l.new(out,g.inputs['Diffuse'])
P={}
with bpy.data.libraries.load(os.path.abspath('as/searsia_lucida/searsia_lucida.blend')) as (qa,qb): SHR=[n for n in qa.objects if 'LOD1' in n or 'LOD' not in n][:4]
print('shrubs',SHR)
def shrub(key,asset,names,**k):
    for i,o in enumerate(bring(asset,names)):
        me=o.data.copy()
        for j,m in enumerate(me.materials): m=m.copy();me.materials[j]=m;foliage(m,**k)
        P[key+str(i)]=me
def plant(key,asset,obj,mats,**k):
    me=bring(asset,[obj])[0].data
    me=me.copy()
    for j,m in enumerate(me.materials):
        if any(q in m.name for q in mats): m=m.copy();me.materials[j]=m;foliage(m,**k)
    P[key]=me
plant('poh','island_tree_01','island_tree_01_LOD1',['leaves'],bloom=.12,val=.95,hue=.565,sat=.6)
plant('poh2','island_tree_02','island_tree_02_LOD1',['leaves'],bloom=.2,val=.95,hue=.565,sat=.6)
plant('dark','island_tree_01','island_tree_01_LOD1',['leaves'],val=.85,hue=.56,sat=.66)
plant('mid','island_tree_02','island_tree_02_LOD1',['leaves'],val=1.1,hue=.55,sat=.7)
plant('tall','tree_small_02','tree_small_02_LOD1',['leaves','leaf'],val=1.05,hue=.54,sat=.7) if bring('tree_small_02',['tree_small_02_LOD1']) else None
shrub('sh','searsia_lucida',SHR,val=1.05,hue=.555,sat=.72)
def scatter(xs,zs,hfun,pick,smin,smax,sink=.25):
    n=0
    for x,z in zip(xs,zs):
        k,h=pick(x,z)
        if not k: continue
        o=bpy.data.objects.new('t',P[k]);S.collection.objects.link(o);s=random.uniform(smin,smax)*(.55 if k=='tall' else 1);o.location=W(x,h-sink*s,z);o.rotation_euler=(random.uniform(-.09,.09),random.uniform(-.09,.09),random.uniform(0,6.28));o.scale=(s*random.uniform(.9,1.2),s*random.uniform(.9,1.2),s*random.uniform(.82,1.08));n+=1
    print('scattered',n,flush=True)
def info(x,z): return [float(q) for q in height(np.array(float(x)),np.array(float(z)))]
def pick(x,z):
    h,d,b=info(x,z)
    if h<4.2 or d<(23 if b>.5 else 5.5): return None,0
    r=random.random()
    if d<36: return ('poh' if r<.42 else 'poh2' if r<.8 else 'dark'),h
    return ('poh' if r<.07 else 'dark' if r<.5 else 'mid' if r<.78 else 'tall'),h
def low(x,z):
    h,d,b=info(x,z)
    if h<3.6 or d<(20 if b>.5 else 4): return None,0
    return 'sh%d'%random.randrange(len([k for k in P if k.startswith('sh')])),h
def field(st,x0,x1,z0,z1):
    a,b=np.meshgrid(np.arange(x0,x1,st),np.arange(z0,z1,-st));return (a+rng.uniform(-.5,.5,a.shape)*st).ravel(),(b+rng.uniform(-.5,.5,a.shape)*st).ravel()
k=1.35 if TEST else 1
xs,zs=field(3.5*k,-335,335,-128,-400);scatter(xs,zs,None,pick,1.15,2.0)
xs,zs=field(2.6*k,-335,335,-128,-330);scatter(xs,zs,None,low,.9,1.7,.1)
# big old pōhutukawa leaning out over the rock
for x,z,sc,kk in [(-22,-196,2.5,'poh'),(-11,-196,2.1,'poh2'),(-28,-206,2.2,'poh2'),(74,-196,2.6,'poh'),(86,-180,2.4,'poh2'),(97,-163,2.7,'poh'),(110,-154,2.3,'poh2'),(128,-149,2.6,'poh'),(148,-146,2.2,'poh2'),(12,-230,2.4,'poh'),(30,-234,2.1,'poh2'),(47,-232,2.5,'poh'),(61,-222,2.3,'poh2'),(-140,-206,2.5,'poh'),(-126,-222,2.2,'poh2'),(-165,-199,2.6,'poh')]:
    h=info(x,z)[0];o=bpy.data.objects.new('big',P[kk]);S.collection.objects.link(o);o.location=W(x,h-.5,z);o.scale=(sc*1.25,sc*1.25,sc*.95);o.rotation_euler=(random.uniform(-.12,.12),0,random.uniform(0,6.28))
# ---------- islands further out
def far():
    X=np.linspace(-1500,1500,380);Zf=np.linspace(-640,-1500,200);a,b=np.meshgrid(X,Zf)
    def hf(x,z):
        e=0
        for cx,cz,rx,rz,h in [(-430,-900,300,120,95),(-880,-1200,330,150,120),(260,-1120,230,110,88),(640,-960,260,120,105),(1100,-1250,300,150,120),(-60,-1350,200,90,60),(470,-760,60,34,26)]:
            q=((x-cx)/rx)**2+((z-cz)/rz)**2;e=np.maximum(e,h*np.clip(1-q,0,1)**.75)
        return e*(.62+.85*(fbm(x*.008,z*.012,5,11)-.1))-4
    o=grid('far',a,b,hf(a,b));o.data.materials.append(G)
    s2=11 if TEST else 8.5;xs,zs=np.meshgrid(np.arange(-1450,1450,s2),np.arange(-650,-1480,-s2));xs=xs+rng.uniform(-.5,.5,xs.shape)*s2;zs=zs+rng.uniform(-.5,.5,xs.shape)*s2
    hh=hf(xs,zs);gradz=(hf(xs,zs-6)-hf(xs,zs))
    ok=(hh>3.5)&(gradz>-14);xs,zs,hh=xs[ok],zs[ok],hh[ok];d=dict(zip(zip(xs.round(3),zs.round(3)),hh))
    def pk(x,z): r=random.random();return ('dark' if r<.5 else 'mid'),float(d[(round(x,3),round(z,3))])
    scatter(xs,zs,None,pk,2.0,3.4)
world('sky/k48_2k.hdr',math.radians(float(os.environ.get('ROT','0'))),1.0)
su=bpy.data.lights.new('sun','SUN');su.energy=4.2;su.angle=math.radians(.6);su.color=(1,.93,.82);so=bpy.data.objects.new('sun',su);S.collection.objects.link(so);so.rotation_euler=W(-.62,.62,.5).to_track_quat('Z','Y').to_euler()
S.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.8 if 'Background' in S.world.node_tree.nodes else 1
S.render.film_transparent=True
