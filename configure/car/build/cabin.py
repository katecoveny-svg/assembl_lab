from lib import *
FONT=__import__('os').path.join(__import__('os').environ.get('ASSEMBL_FONTS','.'),'IS%s.ttf')
def text(body,size,mat,loc=(0,0,0),rot=(0,0,0),w='500',ext=0.0002,parent=None,track=1.0):
    c=bpy.data.curves.new('t','FONT'); c.body=body; c.size=size; c.font=bpy.data.fonts.load(FONT%w,check_existing=True); c.extrude=ext; c.align_x='CENTER'; c.align_y='CENTER'; c.space_character=track; c.resolution_u=8
    c.materials.append(mat); o=bpy.data.objects.new('t',c); link(o,parent); o.location=loc; o.rotation_euler=rot; return o
def box(name,sx,sy,sz,loc,rotz,mat,parent=None,bev=0):
    V=[(x*sx/2,y*sy/2,z*sz/2) for x in(-1,1) for y in(-1,1) for z in(-1,1)]
    F=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    o=mesh(name,V,F,mat,False,parent); o.location=loc; o.rotation_euler=(0,0,rotz)
    if bev: bevel(o,bev,2)
    return o
def leather(name,col=(0.23,0.085,0.045),rough=0.46,scale=1.0):
    m=pbsdf(name,col,rough=rough,spec=0.45,sheen=0.05); nt,N,L,b=nodes(m)
    tc=N.new('ShaderNodeTexCoord'); no=N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=900*scale; no.inputs['Detail'].default_value=3
    mp=N.new('ShaderNodeVectorMath'); mp.operation='SCALE'; mp.inputs['Scale'].default_value=0.0007/scale; ad=N.new('ShaderNodeVectorMath')
    L.new(tc.outputs['Object'],no.inputs['Vector']); L.new(no.outputs['Color'],mp.inputs[0]); L.new(tc.outputs['Object'],ad.inputs[0]); L.new(mp.outputs[0],ad.inputs[1])
    v=N.new('ShaderNodeTexVoronoi'); v.feature='DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value=980*scale; L.new(ad.outputs[0],v.inputs['Vector'])
    r=N.new('ShaderNodeMapRange'); r.inputs[1].default_value=0.0; r.inputs[2].default_value=0.22; r.interpolation_type='SMOOTHSTEP'; L.new(v.outputs['Distance'],r.inputs[0])
    n2=N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=90*scale; n2.inputs['Detail'].default_value=5; L.new(tc.outputs['Object'],n2.inputs['Vector'])
    bu=N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=0.55; bu.inputs['Distance'].default_value=0.00022/scale; L.new(r.outputs[0],bu.inputs['Height'])
    b2=N.new('ShaderNodeBump'); b2.inputs['Strength'].default_value=0.35; b2.inputs['Distance'].default_value=0.0006/scale; L.new(n2.outputs[0],b2.inputs['Height']); L.new(bu.outputs[0],b2.inputs['Normal']); L.new(b2.outputs[0],b.inputs['Normal'])
    mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[6].default_value=(*[c*0.45 for c in col],1); mx.inputs[7].default_value=(*col,1); L.new(r.outputs[0],mx.inputs[0]); L.new(mx.outputs[2],b.inputs['Base Color'])
    rr=N.new('ShaderNodeMapRange'); rr.inputs[1].default_value=0.3; rr.inputs[2].default_value=0.7; rr.inputs[3].default_value=rough-0.07; rr.inputs[4].default_value=rough+0.10; L.new(n2.outputs[0],rr.inputs[0]); L.new(rr.outputs[0],b.inputs['Roughness'])
    return m
def turned(name,col,rough=0.22,axis='Z'):
    m=pbsdf(name,col,metal=1,rough=rough,aniso=0.85); nt,N,L,b=nodes(m); tg=N.new('ShaderNodeTangent'); tg.direction_type='RADIAL'; tg.axis=axis; L.new(tg.outputs[0],b.inputs['Tangent'])
    # fine lathe rings
    tc=N.new('ShaderNodeTexCoord'); sx=N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'],sx.inputs[0]); cb=N.new('ShaderNodeCombineXYZ'); L.new(sx.outputs[0],cb.inputs[0]); L.new(sx.outputs[1],cb.inputs[1])
    ln=N.new('ShaderNodeVectorMath'); ln.operation='LENGTH'; L.new(cb.outputs[0],ln.inputs[0]); no=N.new('ShaderNodeTexNoise'); no.noise_dimensions='1D'; no.inputs['Scale'].default_value=5200; no.inputs['Detail'].default_value=2; L.new(ln.outputs['Value'],no.inputs['W'])
    bu=N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=0.18; bu.inputs['Distance'].default_value=0.00004; L.new(no.outputs[0],bu.inputs['Height']); L.new(bu.outputs[0],b.inputs['Normal']); return m
def knurl(name,r0,z0,z1,mat,n=96,m=10,amp=0.0007,parent=None):
    A=np.linspace(0,2*math.pi,n*10,endpoint=False); Z=np.linspace(z0,z1,m*8+1); P=np.zeros((len(A),len(Z),3))
    for j,z in enumerate(Z):
        u=(z-z0)/(z1-z0)*m; tri=lambda t: np.abs((t%1)*2-1)
        h=np.minimum(tri(A*n/(2*math.pi)+u*0.5),tri(A*n/(2*math.pi)-u*0.5)); e=min(1,min(z-z0,z1-z)/0.0008); r=r0+amp*(h*1.6-0.4)*e-0.0006*(1-e)
        P[:,j,0]=r*np.cos(A);P[:,j,1]=r*np.sin(A);P[:,j,2]=z
    o=grid(name,P,mat,closeu=True,parent=parent,smooth=False); return o
def stitches(line,normal_z,mat,pitch=0.0062,ln=0.0047,r=0.00052,parent=None,skew=0.10):
    """capsule stitches along a (n,3) line"""
    P=np.array(line); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; V=[];F=[]
    for c in np.arange(pitch,s[-1]-pitch,pitch):
        p=np.array([np.interp(c,s,P[:,k]) for k in range(3)]); q=np.array([np.interp(c+1e-3,s,P[:,k]) for k in range(3)]); t=q-p; t/=np.linalg.norm(t); up=np.array(normal_z(p)); up=up-t*np.dot(up,t); up/=np.linalg.norm(up); b=np.cross(t,up); d=t*math.cos(skew)+b*math.sin(skew); bb=np.cross(d,up)
        n0=len(V); K=14; J=8
        for i in range(K):
            u=i/(K-1)*2-1; rad=r*max(0.0,1-abs(u)**5)**0.5*(1+0.10*math.sin(u*22)); lift=0.00042*(1-u*u)-0.00022
            for j in range(J):
                a=2*math.pi*j/J; V.append(p+d*u*ln/2+up*(lift+rad*0.8*math.sin(a))+bb*rad*math.cos(a))
        for i in range(K-1):
            for j in range(J): F.append((n0+i*J+j,n0+i*J+(j+1)%J,n0+(i+1)*J+(j+1)%J,n0+(i+1)*J+j))
    o=mesh('stitch',V,F,mat,True,parent); fixn(o); return o
def cmats():
    M={}
    M['tan']=leather('tan'); M['blk']=leather('blk',(0.018,0.015,0.015),0.50)
    M['thread']=pbsdf('thread',(0.62,0.50,0.42),rough=0.75,sheen=0.3); M['thread2']=pbsdf('thread2',(0.50,0.22,0.17),rough=0.75,sheen=0.3)
    M['bronze']=turned('bronze',(0.55,0.36,0.29),0.24); M['bronzep']=pbsdf('bronzep',(0.60,0.39,0.32),metal=1,rough=0.13); M['bronzes']=pbsdf('bronzes',(0.50,0.33,0.27),metal=1,rough=0.30)
    M['face']=pbsdf('face',(0.006,0.0055,0.006),rough=0.42,spec=0.4); M['pblack']=pbsdf('pblack',(0.004,0.004,0.004),rough=0.05,coat=1)
    M['ivory'],M['ivory_e']=emitter('ivory',(1.0,0.90,0.80),1.4); M['rosee'],M['rose_e']=emitter('rosee',(1.0,0.36,0.27),3.0); M['dim'],M['dim_e']=emitter('dim',(1.0,0.80,0.68),0.35)
    M['needle']=pbsdf('needle',(0.9,0.25,0.18),rough=0.4,emis=(1.0,0.24,0.15),es=2.5)
    # oiled dark timber
    w=pbsdf('wood',(0.05,0.022,0.012),rough=0.38,coat=0.35,coatr=0.12); nt,N,L,b=nodes(w); tc=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(9,130,130); L.new(tc.outputs['Object'],mp.inputs[0])
    n=N.new('ShaderNodeTexNoise'); n.inputs['Detail'].default_value=9; n.inputs['Roughness'].default_value=0.62; n.inputs['Scale'].default_value=1.6; n.inputs['Distortion'].default_value=0.7; L.new(mp.outputs[0],n.inputs['Vector'])
    cr=N.new('ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].position=0.34; e[0].color=(0.010,0.0045,0.003,1); e[1].position=0.66; e[1].color=(0.115,0.047,0.022,1); L.new(n.outputs[0],cr.inputs[0]); L.new(cr.outputs[0],b.inputs['Base Color'])
    bu=N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=0.25; bu.inputs['Distance'].default_value=0.0002; L.new(n.outputs[0],bu.inputs['Height']); L.new(bu.outputs[0],b.inputs['Normal']); M['wood']=w
    g=pbsdf('gls',(1,1,1),rough=0.0,trans=1,ior=1.12); M['gls']=g
    return M

# ---------- instrument: built flat in XY, facing +Z, then stood up by its parent
A0,SW=math.radians(225),math.radians(270); VMAX=280
ang=lambda v: A0-SW*v/VMAX
def dial(M,parent):
    R=0.058
    b=lathe('bezel',[(R+0.0075,-0.012),(R+0.0085,0.0045),(R+0.0078,0.0066),(R+0.0062,0.0072),(R+0.0042,0.0070),(R+0.0030,0.0060),(R+0.0004,0.0008),(R,-0.0005)],M['bronze'],256,'Z',parent); sharp(b,25)
    knurl('bk',R+0.0089,-0.006,0.0032,M['bronzes'],n=150,m=4,amp=0.0005,parent=parent)
    f=lathe('facec',[(0,-0.0050),(0.030,-0.0050),(0.0304,-0.0046),(0.0312,-0.0046),(0.0316,-0.0050),(0.049,-0.0044),(R,-0.0010)],M['face'],256,'Z',parent); sharp(f,20)
    ticks=[]
    for v in range(0,VMAX+1,5):
        a=ang(v); big=v%40==0; mid=v%20==0; l=0.0072 if big else (0.0050 if mid else 0.0030); r=0.0545-l/2; w=0.00085 if big else 0.00042
        t=box('tick',l,w,0.0007,(r*math.cos(a),r*math.sin(a),-0.0030),a,M['ivory'] if (big or mid) else M['dim'],parent)
        if big: text(str(v),0.0072,M['ivory'],(0.0405*math.cos(a),0.0405*math.sin(a),-0.0040),parent=parent)
    text('km/h',0.0036,M['dim'],(0,-0.0375,-0.0040),w='400',parent=parent,track=1.1)
    # charge arc inside: forty small segments
    segs=[]
    for k in range(40):
        a=math.radians(225-270*(k+0.5)/40); segs.append(box('seg',0.0024,0.0026,0.0004,(0.0272*math.cos(a),0.0272*math.sin(a),-0.0047),a,None or M['seg'][k],parent))
    num=text('0',0.0165,M['ivory'],(0,0.0008,-0.0046),w='400',parent=parent)
    nd=bpy.data.objects.new('nd',None); link(nd,parent); nd.location=(0,0,0)
    V=[(0.0325,-0.00085,0),(0.0325,0.00085,0),(0.0535,0.00028,0),(0.0535,-0.00028,0),(0.0325,0,0.0011),(0.0535,0,0.0006)]
    n=mesh('needle',V,[(0,3,5,4),(4,5,2,1),(0,4,1),(3,2,5),(0,1,2,3)],M['needle'],False,nd); n.location=(0,0,-0.0022)
    r=lathe('ring',[(0.0312,-0.0040),(0.0318,-0.0022),(0.0328,-0.0014),(0.0338,-0.0022),(0.0342,-0.0040)],M['bronzep'],192,'Z',parent)
    # cover glass
    0 and lathe('cov',[(0,0.0042),(0.030,0.0036),(R+0.001,0.0018)],M['gls'],160,'Z',parent)
    return nd,num
def binnacle(M,parent):
    """leather panel round the dial, with a rolled edge and two rows of stitching"""
    n=700; X=np.linspace(-0.26,0.26,n); Y=np.linspace(-0.13,0.15,380); gx,gy=np.meshgrid(X,Y,indexing='ij'); r=np.hypot(gx,gy)
    def H(x,y):
        r=np.hypot(x,y); z=-0.006-0.10*np.maximum(np.abs(x)-0.05,0)**1.5*1.6
        z=z+0.0065*np.exp(-((r-0.080)/0.0085)**2)-0.0035*np.exp(-((r-0.0935)/0.0022)**2); z=np.where(r<0.0655,-0.013,z); return z
    Z=H(gx,gy); 
    for k in range(int(2*math.pi*0.1005/0.0062)):
        a=k*0.0062/0.1005; 
        for rr in (0.0885,0.0985):
            dx,dy=gx-rr*math.cos(a),gy-rr*math.sin(a); Z-=0.00045*np.exp(-(dx*dx+dy*dy)/(0.0016**2))
    grid('leath',np.stack([gx,gy,Z],2),M['blk'],parent=parent)
    A=np.linspace(0,2*math.pi,900)
    for rr in (0.0885,0.0985):
        stitches(np.stack([rr*np.cos(A),rr*np.sin(A),H(rr*np.cos(A),rr*np.sin(A))+0.0001],1),lambda p:(0,0,1),M['thread2'],parent=parent)
# ---------- console
def console(M):
    root=bpy.data.objects.new('con',None); link(root)
    def rr(w,l,r,n=24):
        P=[]
        for cx,cy,a in ((l/2-r,w/2-r,0),(-l/2+r,w/2-r,90),(-l/2+r,-w/2+r,180),(l/2-r,-w/2+r,270)):
            for t in np.linspace(0,90,n): P.append((cx+r*math.cos(math.radians(a+t)),cy+r*math.sin(math.radians(a+t))))
        return np.array(P)
    o=rr(0.092,0.46,0.030); p=mesh('plate',[(x,y,0) for x,y in o],[tuple(range(len(o)))],M['wood'],False,root)
    fr=[]
    for (dw,z) in ((0,-0.002),(0,0.0007),(0.0008,0.0014),(0.0034,0.0014),(0.0042,0.0007),(0.0044,-0.004)): fr.append([(x,y,z) for x,y in rr(0.092+2*dw,0.46+2*dw,0.030+dw)])
    f=grid('frame',np.array(fr).transpose(1,0,2),M['bronzep'],closeu=True,parent=root); fixn(f); sharp(f,25)
    # leather either side: pillow, seam and stitch dimples
    for s in (1,-1):
        X=np.linspace(-0.27,0.27,1100); Y=np.linspace(0.0492,0.19,430); gx,gy=np.meshgrid(X,Y,indexing='ij')
        def H(x,y):
            u=y-0.0492; z=0.0075*(1-np.exp(-u/0.0055))+0.045*np.maximum(u-0.030,0)**1.25*2.2; z=z-0.0036*np.exp(-((u-0.0300)/0.0017)**2)+0.0016*np.exp(-((np.abs(u-0.030)-0.0075)/0.0055)**2); return z-0.004
        Z=H(gx,gy)
        for yy in (0.0492+0.0252,0.0492+0.0348):
            for c in np.arange(-0.27,0.27,0.0062): 
                i0=np.searchsorted(X,c-0.006);i1=np.searchsorted(X,c+0.006); Z[i0:i1]-=0.0005*np.exp(-((gx[i0:i1]-c)**2+(gy[i0:i1]-yy)**2)/(0.0017**2))
        grid('lea',np.stack([gx,gy*s,Z],2),M['tan'],parent=root,flip=(s<0))
        for yy in (0.0492+0.0252,0.0492+0.0348):
            xs=np.linspace(-0.27,0.27,400); stitches(np.stack([xs,np.full_like(xs,yy*s),H(xs,np.full_like(xs,yy))+0.0001],1),lambda p:(0,0,1),M['thread'],parent=root)
    # rotary
    k=bpy.data.objects.new('knob',None); link(k,root)
    lathe('well',[(0.0345,0.0003),(0.0345,0.0016),(0.0335,0.0024),(0.0318,0.0024),(0.0312,0.0016),(0.0312,-0.003)],M['bronzep'],200,'Z',root)
    lathe('glow',[(0.0311,0.0008),(0.0290,0.0008)],M['rosee'],200,'Z',root)
    c=lathe('core',[(0.0285,0.0010),(0.0285,0.0050),(0.0272,0.0058)],M['bronzep'],200,'Z',k); sharp(c,25)
    knurl('kn',0.0276,0.0058,0.0225,M['bronzes'],n=110,m=8,amp=0.0008,parent=k)
    t=lathe('top',[(0.0268,0.0225),(0.0276,0.0232),(0.0272,0.0246),(0.0258,0.0254),(0.0245,0.0254),(0.0236,0.0246),(0.0105,0.0232),(0.0098,0.0228),(0,0.0228)],M['bronze'],256,'Z',k); sharp(t,18)
    lathe('gem',[(0.0096,0.0226),(0.0094,0.0240),(0.0080,0.0250),(0,0.0254)],M['pblack'],128,'Z',k)
    box('idx',0.0110,0.0011,0.0010,(0.0178,0,0.02415),0,M['rosee'],k)
    # drive modes engraved round it
    for name,a in (('QUIET',150),('TOUR',90),('SPORT',30)):
        r=0.0415; q=math.radians(a); text(name,0.0037,M['mode'][name],(r*math.cos(q)*1.0,r*math.sin(q)*0.93,0.0003),(0,0,0),parent=root,track=1.25,ext=0.00005)
    # a pair of toggles further along
    for x in (0.105,0.135,0.165):
        lathe('tb',[(0.0100,0.0002),(0.0100,0.0018),(0.0090,0.0026),(0.0060,0.0026),(0.0058,0.001)],M['bronzep'],96,'Z',root,loc=(x,0,0))
        L_=tube('tg',[(x,0,0.001),(x+0.003,0,0.012),(x+0.0062,0,0.026)],[0.0022,0.0027,0.0042],M['bronzes'],root,28); lathe('tc',[(0,0.0315),(0.0026,0.0307),(0.0040,0.0285),(0.0043,0.0255)],M['bronzep'],64,'Z',root,loc=(x+0.0062,0,0))
    return root,k
