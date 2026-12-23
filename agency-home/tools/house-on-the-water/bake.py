# joins the solid parts, unwraps them once, bakes traced light into one HDR picture and writes the house as one small file
import os;HERE=os.path.dirname(os.path.abspath(__file__))
import bpy,sys,math,json,numpy as np,time
import scene
from scene import build,cycles,GLOW,FIN
SIZE=int(sys.argv[1]);SPP=int(sys.argv[2]);t0=time.time()
S,obs=build(glass=True);log=lambda *a:print('##',round(time.time()-t0),*a,flush=True)
solid=[o for k,o in obs.items() if k not in GLOW and k!='glass'];names=[o.name for o in solid]
for o in bpy.context.selected_objects:o.select_set(False)
for o in solid:o.select_set(True)
bpy.context.view_layer.objects.active=solid[0];bpy.ops.object.join();H=bpy.context.view_layer.objects.active;H.name='house';me=H.data
slots=[m.name for m in me.materials];log('joined',len(me.polygons),slots)
# only what can be seen from the water, or in it, needs its own light and triangles
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import random;rr=random.Random(3)
V=[v.co.copy() for v in me.vertices];P=[tuple(p.vertices) for p in me.polygons];T=BVHTree.FromPolygons(V,P)
eyes=[Vector((x,y,z)) for x in(-34,-20,-8,4,16,32) for y,z in((-52,3.2),(-30,1.4),(-30,8),(-14,2.6))]+[Vector((x,-11,z)) for x in(-10,-2,6,12) for z in(1.7,5.5)]+[Vector((x,-40,-3.2)) for x in(-24,0,24)]+[Vector((x,-18,-2)) for x in(-14,0,14)]+[Vector((46,-12,4)),Vector((-46,-12,4))]
seen=np.zeros(len(P),bool)
for p in me.polygons:
    vs=[V[i] for i in p.vertices];c=p.center;no_=p.normal;pts=[c]+[c.lerp(q,.82) for q in vs[:4]]
    two=slots[p.material_index]=='curtain'
    for e in eyes:
        d=e-c
        if d.dot(no_)<=0 and not two:continue
        for q in pts:
            r=(e-q);l=r.length;r/=l;o=q+(no_ if r.dot(no_)>0 else -no_)*.0006+r*.0004
            h=T.ray_cast(o,r,l)
            if h[0] is None:seen[p.index]=True;break
        if seen[p.index]:break
log('seen',int(seen.sum()),'of',len(P))
for p in me.polygons:p.select=not bool(seen[p.index])
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_mode(type='FACE');bpy.ops.object.mode_set(mode='OBJECT')
for p in me.polygons:p.select=not bool(seen[p.index])
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.separate(type='SELECTED');bpy.ops.object.mode_set(mode='OBJECT')
rest=[o for o in bpy.context.selected_objects if o!=H]
for o in bpy.context.selected_objects:o.select_set(False)
H.select_set(True);bpy.context.view_layer.objects.active=H;me=H.data;log('kept',len(me.polygons),'area',sum(p.area for p in me.polygons))
# Sheets: every floor, ceiling and wall of boards shares one flat chart. The gaps between boards borrow the light beside them.
SHEET={'deck':('z',1,'ground',1.0),'oak_floor':('z',1,'ground',1.0),'cedar_soffit':('z',-1,'soffit',.8),'oak_up':('z',1,'up',.55),'cedar_up':('z',-1,'upc',.6),'cedar_front':('y',-1,'front',.8),'cedar_side':('x',0,'side',.7),'walnut_wall':('y',-1,'wall',.95),'boardmark':(None,0,'hearth',.8)}
AX={'x':0,'y':1,'z':2};charts={};plan={};gap=[]
for p in me.polygons:
    k=slots[p.material_index]
    big=k in('render','concrete','bronze') and p.area>1.2
    if k=='curtain':
        # each curtain is one smooth sheet of light, folds and all
        c_=p.center;d=1 if c_[1]<-3 else 0;o_=c_[1-d];i_=min(range(7),key=lambda j:abs((-8.85,8.78,-2.12,3.62,8.46,-2.85,3.75)[j]-o_)+(0 if (j>4)==(d==0) else 99)+(0 if d==0 or (c_[2]>4.4)==(j in(3,4)) else 99));key=('curtain',d,1,i_)
        u,v=[i for i in range(3) if i!=d];plan[p.index]=key
        for i in p.vertices:
            q=me.vertices[i].co;c=charts.setdefault(key,[9e9,9e9,-9e9,-9e9,1.0,d]);c[0]=min(c[0],q[u]);c[1]=min(c[1],q[v]);c[2]=max(c[2],q[u]);c[3]=max(c[3],q[v])
        continue
    if k not in SHEET and not big:continue
    n=p.normal;d=max(range(3),key=lambda i:abs(n[i]));sg=1 if n[d]>0 else -1
    if big:key=(k,d,sg,round(p.center[d]*4));w=.34
    else:
        ax,want,name,w=SHEET[k]
        if ax is None:
            if d==2:gap.append(p.index);continue
            key=(name,d,sg,round(p.center[d]*4))
        elif d==AX[ax] and (want==0 or sg==want) and p.area>.0:key=(name,d,sg if want==0 else want,0)
        else:gap.append(p.index);key=(name,AX[ax],(1 if p.center[0]>5 else -1) if name=='side' else want,0);plan[p.index]=key;continue
    u,v=[i for i in range(3) if i!=d];plan[p.index]=key
    for i in p.vertices:
        q=me.vertices[i].co;c=charts.setdefault(key,[9e9,9e9,-9e9,-9e9,w,d]);c[0]=min(c[0],q[u]);c[1]=min(c[1],q[v]);c[2]=max(c[2],q[u]);c[3]=max(c[3],q[v])
# softened edges of the big slabs borrow the light of the face beside them
for p in me.polygons:
    k=slots[p.material_index]
    if p.index in plan or k not in('render','concrete','bronze'):continue
    best=None
    for key,c in charts.items():
        if key[0]!=k:continue
        d,sg=key[1],key[2];u,v=[i for i in range(3) if i!=d];q=p.center
        if p.normal[d]*sg<.3 or abs(q[d]-key[3]/4)>.17:continue
        o=max(c[0]-q[u],q[u]-c[2],c[1]-q[v],q[v]-c[3])
        if o<.06 and(best is None or p.normal[d]*sg>best[0]):best=(p.normal[d]*sg,key)
    if best:plan[p.index]=best[1];gap.append(p.index)
gapset=set(gap)
for i in gap:plan.setdefault(i,None)
log('charts',len(charts),'gaps',len(gap))
me.uv_layers.new(name='light');me.uv_layers.active=me.uv_layers['light'];me.uv_layers['light'].active_render=True
bpy.context.scene.tool_settings.use_uv_select_sync=False
for p in me.polygons:p.select=p.index not in plan
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=0,area_weight=0,correct_aspect=True,scale_to_bounds=False)
bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(rotate=True,rotate_method='CARDINAL',margin_method='FRACTION',margin=2.4/SIZE,shape_method='AABB',scale=True)
bpy.ops.object.mode_set(mode='OBJECT')
UV=np.empty(len(me.loops)*2,np.float32);me.uv_layers['light'].data.foreach_get('uv',UV);UV=UV.reshape(-1,2)
rest=[p for p in me.polygons if p.index not in plan];ra=sum(p.area for p in rest)
def tri(p):
    q=UV[p.loop_start:p.loop_start+p.loop_total];x,y=q[:,0],q[:,1];return .5*abs(np.dot(x,np.roll(y,-1))-np.dot(y,np.roll(x,-1)))
ru=sum(tri(p) for p in rest);side=math.sqrt(ra/max(ru,1e-9))*.95;log('rest area',ra,'uv',ru,'side m',side)
rects=[(None,side,side)]+[(k,(c[2]-c[0])*c[4]+.12,(c[3]-c[1])*c[4]+.12) for k,c in charts.items()]
def pack(W):
    free=[(0,0,W,W)];pos={}
    for k,w,h in sorted(rects,key=lambda r:-max(r[1],r[2])):
        best=None
        for fx,fy,fw,fh in free:
            for t,(a_,b_) in enumerate(((w,h),(h,w))):
                if a_<=fw and b_<=fh:
                    s_=(min(fw-a_,fh-b_),fy,fx)
                    if best is None or s_<best[0]:best=(s_,fx,fy,a_,b_,t)
        if best is None:return None
        _,x,y,a_,b_,t=best;pos[k]=(x,y,t);new=[]
        for fx,fy,fw,fh in free:
            if x>=fx+fw or x+a_<=fx or y>=fy+fh or y+b_<=fy:new.append((fx,fy,fw,fh));continue
            if x>fx:new.append((fx,fy,x-fx,fh))
            if x+a_<fx+fw:new.append((x+a_,fy,fx+fw-x-a_,fh))
            if y>fy:new.append((fx,fy,fw,y-fy))
            if y+b_<fy+fh:new.append((fx,y+b_,fw,fy+fh-y-b_))
        free=[r for i,r in enumerate(new) if not any(j!=i and q[0]<=r[0] and q[1]<=r[1] and q[0]+q[2]>=r[0]+r[2] and q[1]+q[3]>=r[1]+r[3] and (q!=r or j<i) for j,q in enumerate(new))]
    return pos
W=math.sqrt(sum(r[1]*r[2] for r in rects))
while pack(W) is None:W*=1.01
pos=pack(W);log('sheet',W,'m, px per m',SIZE/W)
x0,y0,_=pos[None]
for p in me.polygons:
    r=range(p.loop_start,p.loop_start+p.loop_total)
    if p.index not in plan:
        for l in r:UV[l]=((x0+UV[l][0]*side)/W,(y0+UV[l][1]*side)/W)
        continue
    k=plan[p.index]
    if k is None or k not in charts:
        for l in r:UV[l]=(0,0)
        continue
    c=charts[k];x,y,t=pos[k];u,v=[i for i in range(3) if i!=c[5]];g=p.index in gapset
    for l in r:
        q=me.vertices[me.loops[l].vertex_index].co;a_=(min(max(q[u],c[0]),c[2])-c[0])*c[4]+.06;b_=(min(max(q[v],c[1]),c[3])-c[1])*c[4]+.06
        if t:a_,b_=b_,a_
        UV[l]=((x+a_)/W,(y+b_)/W)
me.uv_layers['light'].data.foreach_set('uv',UV.ravel())
# gaps are lit by their neighbours, so they leave before the bake and come back for the file
at=me.attributes.new('gap','INT','FACE');at.data.foreach_set('value',[1 if p.index in gapset else 0 for p in me.polygons])
full=me.copy()
for p in me.polygons:p.select=p.index in gapset
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.separate(type='SELECTED');bpy.ops.object.mode_set(mode='OBJECT')
for o in bpy.context.selected_objects:o.select_set(False)
H.select_set(True);bpy.context.view_layer.objects.active=H;me=H.data
uv=np.empty(len(me.loops)*2,np.float32);me.uv_layers['light'].data.foreach_get('uv',uv);uv=uv.reshape(-1,2);log('uv range',uv.min(0),uv.max(0))
img=bpy.data.images.new('bake',SIZE,SIZE,float_buffer=True);img.colorspace_settings.name='Non-Color'
for m in me.materials:
    N=m.node_tree.nodes;t=N.new('ShaderNodeTexImage');t.image=img;N.active=t;t.select=True
cycles(S,SPP,False);S.cycles.use_adaptive_sampling=False;S.cycles.sample_clamp_indirect=3;S.cycles.sample_clamp_direct=0
S.render.bake.use_pass_direct=True;S.render.bake.use_pass_indirect=True;S.render.bake.use_pass_color=False;S.render.bake.margin=3;S.render.bake.margin_type='EXTEND'
# the sea sends a little light back up
bpy.ops.mesh.primitive_plane_add(size=300,location=(0,0,-.02));sea=bpy.context.object;M=bpy.data.materials.new('sea');M.use_nodes=True;b=next(n for n in M.node_tree.nodes if n.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(.01,.03,.05,1);b.inputs['Roughness'].default_value=.3;sea.data.materials.append(M)
for o in bpy.context.selected_objects:o.select_set(False)
H.select_set(True);bpy.context.view_layer.objects.active=H
bpy.ops.object.bake(type='DIFFUSE');log('baked')
px=np.empty(SIZE*SIZE*4,np.float32);img.pixels.foreach_get(px);px=px.reshape(SIZE,SIZE,4)[::-1,:,:3];np.save(HERE+f'/light{SIZE}.npy',px.astype(np.float16));log('stats',np.percentile(px,[50,90,99,99.9]),px.max())
# geometry, flat list per finish
me=full;me.calc_loop_triangles();n=len(me.loop_triangles);tl=np.empty(n*3,np.int32);me.loop_triangles.foreach_get('loops',tl);tm=np.empty(n,np.int32);me.loop_triangles.foreach_get('material_index',tm)
uv=np.empty(len(me.loops)*2,np.float32);me.uv_layers['light'].data.foreach_get('uv',uv);uv=uv.reshape(-1,2);gp=np.empty(len(me.polygons),np.int32);me.attributes['gap'].data.foreach_get('value',gp);tp=np.empty(n,np.int32);me.loop_triangles.foreach_get('polygon_index',tp)
lv=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',lv);co=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3)
no=np.empty(len(me.loops)*3,np.float32);me.corner_normals.foreach_get('vector',no);no=no.reshape(-1,3);tn=np.empty(len(me.vertices)*4,np.float32);me.color_attributes['tone'].data.foreach_get('color',tn);tn=tn.reshape(-1,4)[:,:3]
np.savez(HERE+f'/geo{SIZE}.npz',tl=tl,tm=tm,lv=lv,co=co,no=no,tone=tn,uv=uv,gap=gp,tp=tp,slots=np.array(slots));log('done')
