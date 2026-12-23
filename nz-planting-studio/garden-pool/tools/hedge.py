# The bush beyond the garden wall: a path-traced ring of scanned trees, seen from the middle of the garden.
# Run beside lib.py and cove.py from agency-home/tools/grotto, with the Poly Haven models (CC0) island_tree_01, island_tree_02,
# tree_small_02 and searsia_lucida in as/. Usage: python3 hedge.py 6144 24 0/3 (then 1/3 and 2/3), join left to right.
exec(open('lib.py').read())
import random
from mathutils import Vector
random.seed(11);W_=int(sys.argv[1]);spp=int(sys.argv[2]);k0,k1=(map(int,sys.argv[3].split('/')) if len(sys.argv)>3 else (0,1))
rng=np.random.default_rng(5)
src=open('cove.py').read();a=src.index('# ---------- bush');b=src.index('def scatter(');exec(src[a:b].replace('val=.85','val=1.12').replace('val=1.1,','val=1.4,').replace('val=1.05,hue=.54','val=1.35,hue=.54').replace("SHR,val=1.05,hue=.555,sat=.72","SHR,val=.8,hue=.565,sat=.95"))
hts={k:max(v.co.z for v in P[k].vertices) for k in P};print({k:round(h,1) for k,h in hts.items()},flush=True)
def put(k,ang,R,h,sink=.12):
    s=h/hts[k];o=bpy.data.objects.new('t',P[k]);S.collection.objects.link(o)
    o.location=W(R*math.sin(ang),-sink*h,-R*math.cos(ang));o.rotation_euler=(random.uniform(-.07,.07),random.uniform(-.07,.07),random.uniform(0,6.28));o.scale=(s*random.uniform(.9,1.15),s*random.uniform(.9,1.15),s)
SH=[k for k in P if k.startswith('sh')]
n=0
for R,h0,h1,step,ks in [(34,10.5,16.5,3.4,['tall','dark','mid']),(27,6.5,11.5,2.9,['dark','mid','tall','mid']),(21.5,4.2,6.8,2.5,['dark','mid','dark','mid','tall']),(17.5,2.4,4.2,1.5,SH+['mid']),(15.6,1.2,2.2,1.0,SH)]:
    c=int(2*math.pi*R/step)
    for i in range(c):
        ang=(i+random.uniform(-.35,.35))/c*2*math.pi;wave=.5+.5*math.sin(ang*3+R)*math.cos(ang*5.3-R*.4)
        put(random.choice(ks),ang,R+random.uniform(-1.4,1.4),(h0+(h1-h0)*(.25+.75*wave))*random.uniform(.85,1.12));n+=1
print('trees',n,flush=True)
g=bpy.data.meshes.new('g');g.from_pydata([W(-90,-.3,-90),W(90,-.3,-90),W(90,-.3,90),W(-90,-.3,90)],[],[(0,3,2,1)]);go=bpy.data.objects.new('g',g);S.collection.objects.link(go)
m=bpy.data.materials.new('g');m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.035,.05,.02,1);g.materials.append(m)
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.62,.78,1.,1);w.node_tree.nodes['Background'].inputs[1].default_value=1.05
l=bpy.data.lights.new('s','SUN');l.energy=3.1;l.angle=math.radians(4);l.color=(1.,.90,.76);lo=bpy.data.objects.new('s',l);S.collection.objects.link(lo);lo.rotation_euler=Vector(W(-.42,.52,.74)).to_track_quat('Z','Y').to_euler()
span=360/k1;LON=(-180+k0*span,-180+(k0+1)*span);LAT=(-4,26)
c=cam(W(0,1.5,0),W(0,1.5,-10),50);d=c.data;d.type='PANO';t_=d if hasattr(d,'panorama_type') else d.cycles
t_.panorama_type='EQUIRECTANGULAR';t_.longitude_min,t_.longitude_max=map(math.radians,LON);t_.latitude_min,t_.latitude_max=map(math.radians,LAT)
cycles(round(W_*span/360),round(W_*30/360),spp,film=True,view='Standard',look='None');S.cycles.use_denoising=True;S.cycles.transparent_max_bounces=10;S.render.use_persistent_data=False
S.render.image_settings.color_depth='16' if False else '8'
shoot(f'out/hedge_{W_}_{k0}.png')
