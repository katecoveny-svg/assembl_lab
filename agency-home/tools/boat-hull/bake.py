"""Light for the boat, traced once over the very shapes the browser draws (dump.mjs, 1 both).
   python3 bake.py boat.bin SIZE SAMPLES [only: charts]      writes light SIZE as raw numbers (light-SIZE.npz); pack.py cleans them and writes what the page loads
Five soft lights that add up to an even sky (above, ahead, astern, starboard, port: the squares of a direction's own numbers), each with the sea to mirror it, then her own
lamps. The page mixes the five in the colours its sky has that way round, so she can lie or turn as she likes. Only the starboard half is traced: the other is its mirror."""
import bpy,sys,os,math,time,json,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import model
A=sys.argv[1:];SIZE,SPP=int(A[1]),int(A[2]);PAD=2;t0=time.time();log=lambda *a:print('##',round(time.time()-t0),*a,flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;looks,L=model.read(A[0])
dark=lambda q:looks[q['look']].get('glow') or looks[q['look']]['kind']=='glass'
CH=[q for q in L if not dark(q)]
def pack(boxes,W,H):
    free=[(0,0,W,H)];pos={}
    for key,(w,h) in sorted(boxes.items(),key=lambda q:(-max(q[1]),-min(q[1]),q[0])):
        best=None
        for fx,fy,fw,fh in free:
            for t,(a,b) in enumerate(((w,h),(h,w))):
                if a<=fw and b<=fh:
                    s=(min(fw-a,fh-b),fy,fx)
                    if best is None or s<best[0]:best=(s,fx,fy,a,b,t)
        if best is None:return None
        _,x,y,a,b,t=best;pos[key]=(x,y,t);new=[]
        for fx,fy,fw,fh in free:
            if x>=fx+fw or x+a<=fx or y>=fy+fh or y+b<=fy:new.append((fx,fy,fw,fh));continue
            if x>fx:new.append((fx,fy,x-fx,fh))
            if x+a<fx+fw:new.append((x+a,fy,fx+fw-x-a,fh))
            if y>fy:new.append((fx,fy,fw,y-fy))
            if y+b<fy+fh:new.append((fx,y+b,fw,fy+fh-y-b))
        free=[r for i,r in enumerate(new) if not any(j!=i and q[0]<=r[0] and q[1]<=r[1] and q[0]+q[2]>=r[0]+r[2] and q[1]+q[3]>=r[1]+r[3] and (q!=r or j<i) for j,q in enumerate(new))]
    return pos
# The charts are always laid out for the full picture, 1024 across, so that a smaller one is the same picture made smaller.
FULL=1024;K=float(os.environ.get('K',62));size=lambda q,k:(max(1,math.ceil(q['w']*q['d']*k-1e-6)+1),max(1,math.ceil(q['h']*q['d']*k-1e-6)+1))
while True:
    boxes={i:tuple(min(v,FULL-2*PAD)+2*PAD for v in size(q,K)) for i,q in enumerate(CH)};pos=pack(boxes,FULL,FULL)
    if pos:break
    K*=.975
log('charts',len(CH),'at',round(K,1),'to the metre')
uv={};table={}
for i,q in enumerate(CH):
    x,y,t=pos[i];w,h=(v-2*PAD for v in boxes[i]);u=(q['U'][:,0]/max(q['w'],1e-9))*(w-1);v=(q['U'][:,1]/max(q['h'],1e-9))*(h-1)
    if t:u,v=v,u
    uv[id(q)]=np.stack([(x+PAD+.5+u)/FULL,(y+PAD+.5+v)/FULL],1);table.setdefault(q['part'],{})[q['no']]=[x+PAD,y+PAD,w,h,t]
json.dump(table,open('charts.json','w'))
if len(A)>3 and A[3]=='charts':sys.exit()
def material(i,k):
    M=bpy.data.materials.new(f'{i}');M.use_nodes=True;N,E=M.node_tree.nodes,M.node_tree.links;b=next(n for n in N if n.type=='BSDF_PRINCIPLED')
    c=(.72,.69,.64) if k['kind']=='paint' else tuple(.55 if k['m'] else v for v in k['col']) if not k.get('glow') else (.6,.6,.6)
    b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=.6;b.inputs['Specular IOR Level'].default_value=.2
    if k.get('glow'):b.inputs['Emission Color'].default_value=(1,1,1,1);b.inputs['Emission Strength'].default_value=0;M['glow']=k['glow']
    if k['kind']=='glass':
        for n in list(N):
            if n.type!='OUTPUT_MATERIAL':N.remove(n)
        t=N.new('ShaderNodeBsdfTransparent');t.inputs[0].default_value=(.52,.52,.52,1);E.new(t.outputs[0],next(n for n in N if n.type=='OUTPUT_MATERIAL').inputs[0])
    return M
MAT=[material(i,k) for i,k in enumerate(looks)]
img=bpy.data.images.new('bake',SIZE,SIZE,float_buffer=True,alpha=True);img.colorspace_settings.name='Non-Color'
objects=[]
for i,k in enumerate(looks):
    here=[q for q in L if q['look']==i];lit=[q for q in here if id(q) in uv]
    for air in(False,True):
        some=[q for q in lit if bool(q.get('air'))==air]
        if not some:continue
        o=model.mesh(f'lit{i}{air}',some,MAT[i],twins=False,uv=uv);objects.append(o)
        # what stands on one side only is lit, but casts nothing: the picture of light is of one half, and would show its shadow on both
        if air:o.visible_diffuse=o.visible_glossy=o.visible_shadow=o.visible_transmission=False
    if lit:
        N=MAT[i].node_tree.nodes;t=N.new('ShaderNodeTexImage');t.image=img;N.active=t;t.select=True
        two=[q for q in lit if q['twin']]
        if two:
            mirror=[{**q,'P':q['P']*np.array([1,1,-1]),'N':q['N']*np.array([1,1,-1]),'I':q['I'][:,::-1]} for q in two];model.mesh(f'two{i}',mirror,MAT[i],twins=False)
    rest=[q for q in here if id(q) not in uv]
    if rest:model.mesh(f'rest{i}',rest,MAT[i])
bpy.ops.mesh.primitive_plane_add(size=900,location=(0,0,0));sea=bpy.context.object;M=bpy.data.materials.new('sea');M.use_nodes=True;b=next(n for n in M.node_tree.nodes if n.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(.010,.014,.016,1);b.inputs['Roughness'].default_value=.16;b.inputs['IOR'].default_value=1.33;sea.data.materials.append(M)
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;N,E=w.node_tree.nodes,w.node_tree.links;bg=next(n for n in N if n.type=='BACKGROUND');e=N.new('ShaderNodeTexEnvironment');h_,w_=96,192;I=bpy.data.images.new('sky',w_,h_,float_buffer=True,alpha=False);I.colorspace_settings.name='Non-Color';e.image=I;E.new(e.outputs[0],bg.inputs[0])
u=(np.arange(w_)+.5)/w_;v=(np.arange(h_)+.5)/h_;a=(.5-u)*2*np.pi;b_=(v-.5)*np.pi;ca=np.cos(b_)[:,None];X=np.cos(a)[None]*ca;Y=np.sin(a)[None]*ca;Z=np.repeat(np.sin(b_)[:,None],w_,1);up=(Z>0)*1.
BASIS={'above':Z*Z,'ahead':np.maximum(X,0)**2,'astern':np.maximum(-X,0)**2,'starboard':np.maximum(-Y,0)**2,'port':np.maximum(Y,0)**2}
c=S.cycles;S.render.engine='CYCLES';c.device='CPU';c.samples=SPP;c.use_adaptive_sampling=False;c.max_bounces=5;c.diffuse_bounces=4;c.glossy_bounces=2;c.transparent_max_bounces=8;c.sample_clamp_direct=0;c.sample_clamp_indirect=6;c.use_denoising=False;c.caustics_reflective=True;c.caustics_refractive=False
B=S.render.bake;B.use_pass_direct=B.use_pass_indirect=True;B.use_pass_color=False;B.margin=1;B.margin_type='EXTEND';B.use_clear=False;B.target='IMAGE_TEXTURES'
for o in bpy.context.selected_objects:o.select_set(False)
for o in objects:o.select_set(True)
bpy.context.view_layer.objects.active=objects[0];out={}
def go(name):
    img.pixels.foreach_set(np.zeros(SIZE*SIZE*4,np.float32));bpy.ops.object.bake(type='DIFFUSE',use_clear=False);a=np.empty(SIZE*SIZE*4,np.float32);img.pixels.foreach_get(a);out[name]=a.reshape(SIZE,SIZE,4)[:,:,:3].mean(2);log(name,np.percentile(out[name][out[name]>0],[5,50,95,99.9]).round(3))
for name,f in BASIS.items():
    f=(f*up).astype(np.float32);I.pixels.foreach_set(np.stack([f,f,f,np.ones_like(f)],2).ravel());I.update();go(name)
I.pixels.foreach_set(np.stack([np.zeros((h_,w_),np.float32)]*3+[np.ones((h_,w_),np.float32)],2).ravel());I.update()
for i,k in enumerate(looks):
    if k.get('glow'):next(n_ for n_ in MAT[i].node_tree.nodes if n_.type=='BSDF_PRINCIPLED').inputs['Emission Strength'].default_value=k['power']
c.samples=SPP*2;go('lamps')
np.savez(f'light-{SIZE}.npz',uv=np.concatenate([uv[id(q)][q['I'].ravel()] for q in CH]),z=np.concatenate([np.repeat(q['P'][q['I']][:,:,2].mean(1),3) for q in CH]),twin=np.concatenate([np.full(q['I'].size,q['twin']) for q in CH]),**out);log('saved')
