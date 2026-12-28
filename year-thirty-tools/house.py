# house.py  the house from its drawings, rebuilt board by board. x along the house from its south end, y up from the floor, z across it from the west side; metres
import sys,json,re;sys.path.insert(0,'/home/claude/thirty/make')
import numpy as np
from shapely.geometry import Polygon,box
from shapely.ops import unary_union
from mesh import Bag,unit,cut
D='/home/claude/thirty/data/';L=json.load(open(D+'house.json'));P=np.memmap(D+'house.pos','<f4','r')
get=lambda r:np.asarray(P[r['off']//4:r['off']//4+int(r['n'])*9]).reshape(-1,3,3).astype('f8')
M={k:i for i,k in enumerate('cedar core deck frame pile roof flash black soffit paint oak stair concrete teak cloth thing ribs bank stone lacquer tile rug metal door'.split())}
lin=lambda h:tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in(1,3,5))
rng=np.random.default_rng(11);B=Bag();one=lambda f:[r for r in L if r['vis'] and r['off']>=0 and f(r['path'],r['mat'])]
# ---- the walls: upright boards, 135 mm to the eye with an 8 mm shadow between, each cut round the doors and windows
WALL=[('wall_W_south',0,0.,2,-1),('wall_S_east',2,7.70,0,1),('wall_N_west',2,0.,0,-1),('wall_E_north',0,11.42,2,1)];area=0
OUT={}
for name,ax,at,al,sg in WALL:
    r=one(lambda p,m:name in p and p.endswith('cladding'))[0];t=get(r);face=t[(abs(t[:,:,ax]-at)<2e-3).all(1)];pol=unary_union([Polygon(q[:,[al,1]]).buffer(1e-4) for q in face if Polygon(q[:,[al,1]]).area>1e-7]).buffer(-1e-4).simplify(1e-3)
    # the glass doors have a sill: boards stop at the deck
    a0,y0,a1,y1=pol.bounds;OUT[name]=pol;edges={a0,a1}
    for ring in [pol.exterior,*pol.interiors]:
        c=np.array(ring.coords)
        for p,q in zip(c[:-1],c[1:]):
            if abs(p[0]-q[0])<2e-3 and abs(p[1]-q[1])>.05:edges.add(round((p[0]+q[0])/2,4))
    edges=sorted(edges);pitch=.143;gap=.008;nb=int(np.ceil((a1-a0)/pitch));pitch=(a1-a0)/nb;depth=.019;bev=.003
    for k in range(nb):
        l=a0+k*pitch+gap/2;h=a0+(k+1)*pitch-gap/2;rnd=rng.random();cu=[l]+[e for e in edges if l+.012<e<h-.012]+[h]
        for s0,s1 in zip(cu[:-1],cu[1:]):
            q=pol.intersection(box(s0,y0-1,s1,y1+1))
            for g in getattr(q,'geoms',[q]):
                if g.is_empty or g.area<4e-4 or g.geom_type!='Polygon':continue
                # each piece stands between two uprights: find its foot and its head on both sides
                c=np.array(g.exterior.coords)[:-1];side=lambda s:c[abs(c[:,0]-s)<4e-3][:,1]
                if len(side(s0))<2 or len(side(s1))<2:continue
                f0,h0,f1,h1=side(s0).min(),side(s0).max(),side(s1).min(),side(s1).max();n=max(1,int(np.ceil((max(h0,h1)-min(f0,f1))/.16)));t_=np.linspace(0,1,n+1)
                # across: groove, face, groove. an edge that is only a cut in the same board has no groove
                bl=bev if s0==l else 0;br=bev if s1==h else 0;prof=[(s0,-depth)]*(bl>0)+[(s0,-bev if bl else 0)]+([(s0+bl,0)] if bl else [])+[((s0+s1)/2,0)]+([(s1-br,0)] if br else [])+[(s1,-bev if br else 0)]+[(s1,-depth)]*(br>0)
                for (sa,da),(sb,db) in zip(prof[:-1],prof[1:]):
                    w=np.hypot(sb-sa,db-da)
                    if w<1e-6:continue
                    pa=[];ua=[]
                    for tt in t_:
                        for s_,d_ in((sa,da),(sb,db)):
                            e=(s_-s0)/(s1-s0);y=(f0+(f1-f0)*e)*(1-tt)+(h0+(h1-h0)*e)*tt;v=np.zeros(3);v[ax]=at+sg*d_;v[al]=s_;v[1]=y;pa.append(v);ua.append((s_-l+(abs(d_) if s_<(s0+s1)/2 else -abs(d_))*0,y))
                    pa=np.array(pa);nr=np.zeros(3);nr[ax]=(sb-sa)/w*sg;nr[al]=-(db-da)/w;i=np.arange(n)*2;T=np.stack([i,i+1,i+3,i,i+3,i+2],1).reshape(-1,3);tn=np.cross(pa[T[0,1]]-pa[T[0,0]],pa[T[0,2]]-pa[T[0,0]])
                    if tn@nr<0:T=T[:,::-1]
                    B.add(pa,nr,ua,T,(1,1,1),M['cedar'],rnd)
                area+=g.area
                # the end grain at the foot
                v=np.zeros((4,3));v[:,ax]=at+sg*np.array([0,0,-depth,-depth]);v[:,al]=[s0,s1,s1,s0];v[:,1]=[f0,f1,f1,f0];T=np.array([[0,1,2],[0,2,3]]);T=T if np.cross(v[1]-v[0],v[2]-v[0])[1]<0 else T[:,::-1];B.add(v,(0,-1,0),[(0,0),(.1,0),(.1,.02),(0,.02)],T,(1,1,1),M['cedar'],rnd)
    # behind the boards, seen only between them
    x=[q for q in get(r)[:,:,:] if (abs(q[:,ax]-at)<2e-3).all()];q=np.array(x);q[:,:,ax]=at-sg*.021;B.soup(q,(.05,.045,.04),M['core'],step=1.2)
print('boards',round(area,1),'m2',B.k)
# ---- the steel the drawings show instead: flat pan and ribs
R=Bag()
for name,ax,at,al,sg in WALL:
    r=one(lambda p,m:name in p and p.endswith('cladding'))[0];q=np.array([q for q in get(r) if (abs(q[:,ax]-at)<2e-3).all()]);q[:,:,ax]=at-sg*.018;R.soup(q,(1,1,1),M['ribs'],step=.3)
r=one(lambda p,m:p.endswith('cladding_ribs'))[0];q=get(r);R.soup(q,(1,1,1),M['ribs'],step=.4)
# ---- roof: the same profile drawn as long sheets
r=one(lambda p,m:p.endswith('roof_sheets'))[0];t=get(r).reshape(-1,3);zmax=t[:,2].max();zmin=t[:,2].min();end=np.unique(t[t[:,2]>zmax-2e-3].round(4),axis=0);end=end[np.argsort(end[:,0],kind='stable')]
slope=(end[:,1].max()-t[t[:,2]<zmin+2e-3][:,1].max())/(zmax-zmin);X0,X1=t[:,0].min(),t[:,0].max();yhi=end[:,1].max()
# trapezoid ribs: what the sheets do between one end and the other, sampled from the crest line
mid=t[abs(t[:,2]-np.median(np.unique(t[:,2].round(3))))<2e-2];pr=np.unique(np.stack([t[:,0].round(4),(t[:,1]-(t[:,2]-zmax)*slope).round(4)],1),axis=0);up=pr[pr[:,1]>pr[:,1].max()-.05];xs=np.unique(up[:,0]);top=np.array([up[up[:,0]==x][:,1].max() for x in xs]);print('roof profile',len(xs),round(float(top.max()-top.min()),4),'slope',round(slope,4))
np.save(D+'roofprofile.npy',np.stack([xs,top],1))
per=.0762;nx=int(round((X1-X0)/per*4));xs=np.linspace(X0,X1,nx+1);yy=top.mean()+(top.max()-top.min())/2*np.cos((xs-X0)/per*2*np.pi);dy=-(top.max()-top.min())/2*np.sin((xs-X0)/per*2*np.pi)*2*np.pi/per;nz=9;zs=np.linspace(zmin,zmax,nz+1)
A,Z=np.meshgrid(xs,zs);p=np.stack([A,np.broadcast_to(yy,A.shape)+(Z-zmax)*slope,Z],-1);n=unit(np.stack([-np.broadcast_to(dy,A.shape),np.ones(A.shape),np.full(A.shape,-slope)],-1));i,j=np.meshgrid(np.arange(nx),np.arange(nz));q=(j*(nx+1)+i).ravel();T=np.stack([q,q+nx+1,q+nx+2,q,q+nx+2,q+1],1).reshape(-1,3)
tn=np.cross(p.reshape(-1,3)[T[0,1]]-p.reshape(-1,3)[T[0,0]],p.reshape(-1,3)[T[0,2]]-p.reshape(-1,3)[T[0,0]]);T=T if tn[1]>0 else T[:,::-1]
B.add(p.reshape(-1,3),n.reshape(-1,3),np.stack([A,Z],-1).reshape(-1,2),T,(1,1,1),M['roof'])
# ---- everything else, by what it is
def boxes(t):
    for k in range(0,len(t),12):
        v=t[k:k+12].reshape(-1,3);yield v.min(0),v.max(0)
def split5(t,x=5.15,fine=.2,coarse=1.2):
    # cut at the wall between the living room and the bedrooms, then small on one side and large on the other
    out=[]
    for q in t:
        a=q[:,0];
        if a.max()<=x+.05:out.append((q,fine));continue
        if a.min()>=x-.05:out.append((q,coarse));continue
        lo=clip(q,x,1);hi=clip(q,x,-1);out+=[(z,fine) for z in lo]+[(z,coarse) for z in hi]
    r=[]
    for st in(fine,coarse):
        g=[z for z,k in out if k==st]
        if g:
            g=np.array(g);k,inv=np.unique(np.round(g.reshape(-1,3),5),axis=0,return_inverse=True);i=inv.reshape(-1,3);i=i[(i[:,0]!=i[:,1])&(i[:,1]!=i[:,2])&(i[:,0]!=i[:,2])];from mesh import cut;p,i=cut(k,i,st);r.append(p[i])
    return np.concatenate(r)
def clip(q,x,sg):
    o=[]
    for i in range(3):
        a,b=q[i],q[(i+1)%3];da,db=(x-a[0])*sg,(x-b[0])*sg
        if da>=0:o.append(a)
        if da*db<0:o.append(a+(b-a)*da/(da-db))
    return [np.array([o[0],o[i],o[i+1]]) for i in range(1,len(o)-1)]
def whole(f,mat,c=(1,1,1),step=None,crease=38):
    for r in one(f):B.soup(get(r),c,M[mat],crease,step,rng.random())
for r in one(lambda p,m:m=='decking'):
    for a,b in boxes(get(r)):B.box(a,b,.14,.003,(1,1,1),M['deck'],rng.random(),fine=(2,))
for r in one(lambda p,m:m=='treated_pine_framing'):
    for a,b in boxes(get(r)):B.box(a,b,.6,.002,(1,1,1),M['frame'],rng.random())
for r in one(lambda p,m:m=='treated_pine_h5'):
    t=get(r)
    # a round pile for each group of touching triangles, drawn again as a turned pole
    c=t.mean(1);from scipy.cluster.hierarchy import fcluster,linkage;g=fcluster(linkage(c[:,[0,2]],'single'),.12,'distance')
    for k in np.unique(g):
        v=t[g==k].reshape(-1,3);a,b=v.min(0),v.max(0);R_=(b[0]-a[0]+b[2]-a[2])/4;cx,cz=(a[0]+b[0])/2,(a[2]+b[2])/2;lo=a[1]-1.2;n=int(np.ceil((b[1]-lo)/.18));S=18;w=np.arange(S+1)/S*2*np.pi;yy_=np.linspace(lo,b[1],n+1);W_,Y_=np.meshgrid(w,yy_);p=np.stack([cx+np.cos(W_)*R_,Y_,cz+np.sin(W_)*R_],-1).reshape(-1,3);nn=np.stack([np.cos(W_),0*W_,np.sin(W_)],-1).reshape(-1,3);i,j=np.meshgrid(np.arange(S),np.arange(n));q=(j*(S+1)+i).ravel();T=np.stack([q,q+S+1,q+S+2,q,q+S+2,q+1],1).reshape(-1,3);B.add(p,nn,np.stack([W_*R_,Y_],-1).reshape(-1,2),T,(1,1,1),M['pile'],rng.random())
for r in one(lambda p,m:p.startswith('site_from_plan') and p.endswith('/stairs')):
    for a,b in boxes(get(r)):B.box(a,b,.5,.004,(1,1,1),M['stair'],rng.random())
for r in one(lambda p,m:'landing_' in p):
    for a,b in boxes(get(r)):
        d=b-a
        if d[1]<.06 and min(d[0],d[2])>.5: # a landing is boards too
            ax=0 if d[0]<d[2] else 2;ot=2-ax;nb=int(round(d[ot]/.146))
            for k in range(nb):
                a2,b2=a.copy(),b.copy();a2[ot]=a[ot]+d[ot]*k/nb+.002;b2[ot]=a[ot]+d[ot]*(k+1)/nb-.003;B.box(a2,b2,.2,.003,(1,1,1),M['stair'],rng.random())
        else:B.box(a,b,.25,.003,(1,1,1),M['stair'],rng.random())
for r in one(lambda p,m:'retaining' in p):
    a,b=get(r).reshape(-1,3).min(0),get(r).reshape(-1,3).max(0);ax=0 if b[0]-a[0]>b[2]-a[2] else 2;n=int(round((b[1]-a[1])/.2))
    for k in range(n):
        c0,c1=a.copy(),b.copy();c0[1]=a[1]+(b[1]-a[1])*k/n+.002;c1[1]=a[1]+(b[1]-a[1])*(k+1)/n-.002;B.box(c0,c1,.5,.004,(1,1,1),M['bank'],rng.random())
whole(lambda p,m:'parking' in p,'concrete',(.42,.40,.37),1.2)
whole(lambda p,m:'balustrade_rail' in p or p.endswith('posts_and_rail'),'black',(.014,.014,.015))
whole(lambda p,m:m=='flashing_steel','flash',(1,1,1),.4)
whole(lambda p,m:m=='timber_soffit_lining','soffit',(1,1,1),.22)
whole(lambda p,m:p.startswith('model/unit_house/walls') and m=='aluminium_joinery','black',(.014,.014,.015),.5)
whole(lambda p,m:m=='cedar_shiplap_stained','door',(1,1,1),.25)
for r in one(lambda p,m:p.startswith('model/unit_house/walls') and p.endswith('lining') or m=='interior_wall_paint' and 'partition' in p):
    t=get(r);mid=t.mean(1)[:,0]<5.22;c=(.78,.755,.71)
    # only what the sun and the eye can reach from the living room is cut finely
    from mesh import cut
    k,inv=np.unique(np.round(t.reshape(-1,3),5),axis=0,return_inverse=True)
    if mid.any():B.soup(split5(t),c,M['paint'],38,None)
    else:B.soup(t,c,M['paint'],38,.9)
for r in one(lambda p,m:p.endswith('ceiling_raking')):B.soup(split5(get(r)),(.80,.78,.74),M['paint'],38,None)
whole(lambda p,m:m=='painted_door','paint',(.74,.71,.66),.8)
whole(lambda p,m:'partitions' in p and m=='aluminium_joinery','metal',(.03,.03,.03))
# the living-room floor finely, because everything in the room rests on it; the rest coarser
def floor(x0,x1,z0,z1,s):B.grid((x0,0,z1),(x1-x0,0,0),(0,0,z0-z1),int(np.ceil((x1-x0)/s)),int(np.ceil((z1-z0)/s)),(x0,-z1),(1,1,1),M['oak'])
floor(.12,5.1,.12,7.58,.075);floor(5.1,11.3,.12,7.58,.24)
COL={'boucle_wool_ivory':('cloth',(.70,.655,.575)),'washed_linen_white':('cloth',(.76,.735,.69)),'washed_linen_oat':('cloth',(.52,.435,.325)),'washed_linen_rust':('cloth',(.345,.125,.062)),'wool_throw_rust':('cloth',(.33,.115,.055)),'wool_rug_ribbed':('rug',(.56,.505,.425)),'rug_binding_tape':('cloth',(.40,.35,.28)),'oiled_european_oak':('oak',(1,1,1)),'european_oak_oiled':('oak',(1,1,1)),'oak':('oak',(1,1,1)),'cabinet_lacquer':('lacquer',(.50,.47,.41)),'benchtop':('stone',(.62,.59,.54)),'veincut_travertine':('stone',(.60,.52,.42)),'splashback_tile':('tile',(.66,.63,.58)),'stoneware_sand_glaze':('thing',(.52,.44,.33)),'stoneware_rust_glaze':('thing',(.33,.145,.08)),'stoneware_white_glaze':('thing',(.74,.72,.67)),'vitreous_china':('thing',(.78,.77,.74)),'brushed_bronze':('metal',(.36,.22,.12)),'brushed_brass':('metal',(.45,.32,.16)),'matt_black_steel':('thing',(.012,.012,.013)),'matt_black':('thing',(.013,.013,.014)),'satin_charcoal':('thing',(.02,.02,.021)),'polished_steel':('metal',(.62,.63,.64)),'brushed_steel':('metal',(.42,.42,.42)),'brushed_stainless':('metal',(.45,.45,.45)),'chrome':('metal',(.7,.7,.7)),'native_foliage':('thing',(.055,.095,.035)),'dried_branch':('thing',(.075,.048,.03)),'oiled_teak':('teak',(1,1,1)),'outdoor_canvas_oat':('cloth',(.56,.49,.385)),'lemon':('thing',(.72,.50,.035)),'glazed_planter':('thing',(.6,.57,.52)),'potting_mix':('thing',(.03,.02,.014)),'appliance_enamel':('thing',(.05,.045,.04)),'appliance_black_ceramic':('thing',(.012,.012,.013)),'oven_window':('thing',(.008,.008,.009)),'linen_towel':('cloth',(.66,.62,.55)),'linen_shade_lit':('cloth',(.74,.70,.62)),'shade_lining_white':('cloth',(.78,.75,.7)),'opal_lens_lit':('thing',(.8,.78,.72)),'skirting_semigloss':('paint',(.74,.71,.66)),'treated_pine_framing':('frame',(1,1,1))}
left={}
for r in one(lambda p,m:'fit_out' in p or 'deck_furniture' in p):
    if re.search('slot_(espresso|toaster|kettle|knife)',r['path']) or r['mat']=='MeshBasicMaterial':continue
    t=get(r);c=(t.reshape(-1,3).min(0)+t.reshape(-1,3).max(0))/2;out='deck_furniture' in r['path']
    if not out and c[0]>5.15:
        if not(c[0]>7.9 and c[2]>5.4) or len(t)>4000:continue
    k=COL.get(r['mat'])
    if not k:left[r['mat']]=left.get(r['mat'],0)+len(t);k=('thing',lin(r['col']) if r['col']!='#ffffff' else (.5,.47,.42))
    if out and len(t)<=16*12 and len(t)%12==0 and r['mat']=='oiled_teak':
        for a,b in boxes(t):B.box(a,b,.5,.002,k[1],M[k[0]],rng.random())
        continue
    B.soup(t,k[1],M[k[0]],42,(.4 if out else .22) if len(t)<200 else None,rng.random())
print('unnamed',left)
G=[]
for r in one(lambda p,m:m=='glass_clear'):
    t=get(r);inwall='/walls/' in r['path']
    if inwall:G.append((t,0))
    else:G.append((t,1))
H=B.done();S=R.done();np.savez(D+'house.npz',**H);np.savez(D+'ribs.npz',**S);np.savez(D+'glass.npz',wall=np.concatenate([t for t,k in G if k==0]),rail=np.concatenate([t for t,k in G if k==1]));json.dump(M,open(D+'mats.json','w'))
print('corners',len(H['p']),'triangles',len(H['i']));
for k,v in M.items():
    q=(H['m']==v).sum()
    if q:print(k,q,end='  ')
