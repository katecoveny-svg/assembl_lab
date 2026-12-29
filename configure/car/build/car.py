from lib import *
AX_F,AX_R,WR,ARCH,WZ=1.44,-1.42,0.352,0.392,0.352
XF,XR=2.36,-2.30; XC=(XF+XR)/2; HL=(XF-XR)/2
def spl(xs,ys):
    xs=np.array(xs,float); ys=np.array(ys,float); n=len(xs); h=np.diff(xs); A=np.eye(n); r=np.zeros(n)
    for i in range(1,n-1):
        A[i,i-1]=h[i-1];A[i,i]=2*(h[i-1]+h[i]);A[i,i+1]=h[i]; r[i]=6*((ys[i+1]-ys[i])/h[i]-(ys[i]-ys[i-1])/h[i-1])
    M=np.linalg.solve(A,r)
    def f(x):
        x=np.asarray(x,float); i=np.clip(np.searchsorted(xs,x)-1,0,n-2); hh=h[i]; a=(xs[i+1]-x)/hh; b=(x-xs[i])/hh
        return a*ys[i]+b*ys[i+1]+((a**3-a)*M[i]+(b**3-b)*M[i+1])*hh*hh/6
    return f
ZT=spl([-2.30,-2.0,-1.4,-0.6,0.3,0.9,1.5,2.0,2.36],[0.900,0.905,0.880,0.850,0.850,0.835,0.775,0.690,0.610])
ZM=spl([-2.30,-1.4,0,1.4,2.36],[0.66,0.63,0.55,0.56,0.45])
ZL=spl([-2.30,-1.7,-1.0,0,1.0,1.8,2.36],[0.30,0.235,0.185,0.175,0.165,0.150,0.165])
g=lambda x,c,s: np.exp(-((x-c)/s)**2)
def W(x):
    return 0.945*(1-0.045*g(x,-0.10,0.70)+0.036*g(x,AX_R,0.50)+0.014*g(x,AX_F,0.42))
def plan():
    # superellipse outline, resampled evenly
    a=np.linspace(-math.pi/2,math.pi/2,40001); sn=np.sin(a)
    t=np.sign(sn)*np.abs(sn)**(2/np.where(sn>0,5.0,5.6)); c=np.maximum(np.cos(a),0)**(2/np.where(sn>0,2.3,2.6))
    x=XC+HL*t; y=0.95*c; s=np.r_[0,np.cumsum(np.hypot(np.diff(x),np.diff(y)))]
    q=np.linspace(0,s[-1],520); return np.interp(q,s,x),np.interp(q,s,c)
def body_points(nt=90,nb=60):
    X,C=plan(); T=(X-XC)/HL; at=np.abs(T)
    N=np.where(T>0,26,48); rnd=np.maximum(1-at**N,0)**(1/2.4)
    zm=ZM(X); zt=zm+(ZT(X)-zm)*rnd; zl=zm+(ZL(X)-zm)*(0.25+0.75*rnd)*np.where(rnd>0,1,1); zl=ZL(X)+0.02*at**40
    w=W(X)*C; P=np.zeros((len(X),nt+nb,3))
    h=np.linspace(1,0,nb,endpoint=False); th=np.linspace(0,1,nt)**1.0*math.pi/2
    for i,x in enumerate(X):
        mid=float(ss(-1.15,-0.15,x)*(1-ss(-0.05,1.10,x)))
        # lower side: tucks under, scalloped between the wheels
        y=w[i]*(1-0.085*h**2.4)-0.027*mid*np.exp(-((h-0.42)/0.24)**2)*C[i]
        # rocker returns under the car
        und=ss(0.93,1.0,h); y=y-0.05*und*C[i]
        P[i,:nb,1]=y; P[i,:nb,2]=zm[i]+(zl[i]-zm[i])*h
        p=3.0; yy=w[i]*np.cos(th)**(2/p); s_=np.sin(th)**(2/2.75); zz=zm[i]+(zt[i]-zm[i])*s_
        r=np.divide(yy,max(w[i],1e-6)); fade=min(1,C[i]*1.4)
        zz=zz+fade*(0.085*g(x,AX_F+0.02,0.50)*g(r,0.74,0.24)+0.070*g(x,AX_R-0.05,0.55)*g(r,0.80,0.24))
        # bonnet: shallow centre valley
        zz=zz-0.012*g(x,1.5,0.55)*g(r,0.0,0.32)*s_
        P[i,nb:,1]=yy; P[i,nb:,2]=zz
        # crisp shoulder crease
        zc=0.705+0.035*(x<0)*min(1,abs(x)/1.6)-0.02*(x>0)*min(1,x/1.6)
        P[i,:,1]+=0.015*C[i]*np.exp(-np.abs(P[i,:,2]-zc)/0.045)*np.exp(-((P[i,:,2]-zc)/0.12)**2)
        P[i,:,0]=x
    z=P[:,:,2]; f=ss(0.62,1.0,T)[:,None]; r=ss(0.70,1.0,-T)[:,None]
    P[:,:,0]+= -f*(z-0.40)*0.42 - r*(z-0.62)*0.30
    P[0,:,1]=0; P[-1,:,1]=0; P[:,-1,1]=0
    return P
def full(P):
    Q=P[:,::-1].copy(); Q[:,:,1]*=-1; return np.concatenate([P,Q[:,1:]],1)
def canopy(nx=260,nt=120):
    xf,xr=1.16,-2.12; xs=xf+(xr-xf)*(0.5-0.5*np.cos(np.linspace(0,math.pi,nx)))
    zr=spl([-2.12,-1.7,-1.2,-0.7,-0.25,0.15,0.5,0.85,1.16],[0.850,0.990,1.128,1.215,1.243,1.200,1.080,0.925,0.770])(xs)
    wg=np.where(xs>-0.3,0.775*np.sqrt(np.maximum(1-(np.maximum(xs+0.3,0)/1.46)**3.2,0)),0.775-0.235*(np.maximum(-0.3-xs,0)/1.82)**1.7)
    th=np.linspace(0,math.pi,nt*2+1); P=np.zeros((nx,len(th),3)); zb=0.74
    for i,x in enumerate(xs):
        c=np.cos(th); s=np.sin(th)
        P[i,:,0]=x; P[i,:,1]=wg[i]*np.sign(c)*np.abs(c)**(2/2.7); P[i,:,2]=zb+(zr[i]-zb)*s**(2/2.6)
    return xs,th,P

def paint(name,base=(0.20,0.12,0.105),flake=0.5,arches=True):
    m=pbsdf(name,base,metal=0.9,rough=0.27,coat=1.0,coatr=0.015); nt,N,L,b=nodes(m)
    tc=N.new('ShaderNodeTexCoord'); v=N.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=2600
    L.new(tc.outputs['Object'],v.inputs['Vector'])
    geo=N.new('ShaderNodeNewGeometry'); mx=N.new('ShaderNodeMix'); mx.data_type='VECTOR'; mx.inputs[0].default_value=0.045*flake
    sub=N.new('ShaderNodeVectorMath'); sub.operation='SUBTRACT'; sub.inputs[1].default_value=(0.5,0.5,0.5)
    L.new(v.outputs['Color'],sub.inputs[0]); ad=N.new('ShaderNodeVectorMath'); ad.operation='SCALE'; ad.inputs['Scale'].default_value=0.09*flake
    L.new(sub.outputs[0],ad.inputs[0]); a2=N.new('ShaderNodeVectorMath'); L.new(geo.outputs['Normal'],a2.inputs[0]); L.new(ad.outputs[0],a2.inputs[1])
    nn=N.new('ShaderNodeVectorMath'); nn.operation='NORMALIZE'; L.new(a2.outputs[0],nn.inputs[0]); L.new(nn.outputs[0],b.inputs['Normal'])
    L.new(geo.outputs['Normal'],b.inputs['Coat Normal']); N.remove(mx)
    if arches: cut(m,b); mouth(m,b)
    return m
def mouth(m,b):
    nt,N,L,_=nodes(m); tc=N.new('ShaderNodeTexCoord'); sx=N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'],sx.inputs[0])
    def M(op,a,b_=None):
        n=N.new('ShaderNodeMath'); n.operation=op
        for k,q in enumerate((a,b_)):
            if q is None: continue
            if isinstance(q,(int,float)): n.inputs[k].default_value=q
            else: L.new(q,n.inputs[k])
        return n.outputs[0]
    def se(cz,ry,rz,xs):
        a=M('POWER',M('ABSOLUTE',M('DIVIDE',sx.outputs[1],ry)),4.0); c=M('POWER',M('ABSOLUTE',M('DIVIDE',M('SUBTRACT',sx.outputs[2],cz),rz)),4.0)
        return M('MULTIPLY',M('LESS_THAN',M('ADD',a,c),1.0),M('GREATER_THAN',M('MULTIPLY',sx.outputs[0],xs),1.6))
    f=M('MAXIMUM',se(0.292,0.66,0.078,1.0),se(0.30,0.60,0.105,-1.0))
    dk=N.new('ShaderNodeBsdfPrincipled'); dk.inputs['Base Color'].default_value=(0.003,0.003,0.003,1); dk.inputs['Roughness'].default_value=0.4
    out=next(n for n in N if n.type=='OUTPUT_MATERIAL'); prev=out.inputs[0].links[0].from_socket
    mx=N.new('ShaderNodeMixShader'); L.new(f,mx.inputs[0]); L.new(prev,mx.inputs[1]); L.new(dk.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],out.inputs[0])
def cut(m,b):
    """per-pixel wheel-arch opening: transparent inside the arch circle"""
    nt,N,L,_=nodes(m); tc=N.new('ShaderNodeTexCoord'); sx=N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'],sx.inputs[0])
    def M(op,a,b_=None):
        n=N.new('ShaderNodeMath'); n.operation=op
        for k,q in enumerate((a,b_)):
            if q is None: continue
            if isinstance(q,(int,float)): n.inputs[k].default_value=q
            else: L.new(q,n.inputs[k])
        return n.outputs[0]
    z=M('SUBTRACT',sx.outputs[2],WZ); z2=M('MULTIPLY',z,z); ds=[]
    for ax in (AX_F,AX_R):
        d=M('SUBTRACT',sx.outputs[0],ax); ds.append(M('SQRT',M('ADD',M('MULTIPLY',d,d),z2)))
    inside=M('LESS_THAN',M('MINIMUM',ds[0],ds[1]),ARCH); side=M('GREATER_THAN',M('ABSOLUTE',sx.outputs[1]),0.45)
    f=M('MULTIPLY',inside,side); mixs=N.new('ShaderNodeMixShader'); tr=N.new('ShaderNodeBsdfTransparent')
    out=next(n for n in N if n.type=='OUTPUT_MATERIAL'); L.new(f,mixs.inputs[0]); L.new(b.outputs[0],mixs.inputs[1]); L.new(tr.outputs[0],mixs.inputs[2]); L.new(mixs.outputs[0],out.inputs[0])

def wheel(parent,M,side=1,detail=1):
    """wheel about the Y axis, outer face towards +Y*side; returns the spinning empty and the fixed parts' empty"""
    hub=bpy.data.objects.new('spin',None); link(hub,parent); fix=bpy.data.objects.new('fixed',None); link(fix,parent)
    R=WR; rr=0.262; hw=0.128
    # tyre
    tp=[(rr-0.004,-hw+0.012),(rr+0.012,-hw),(rr+0.045,-hw-0.006),(R-0.030,-hw+0.002),(R-0.010,-hw+0.012),(R-0.002,-hw+0.026)]
    for gy in (-0.066,-0.024,0.024,0.066):
        tp+=[(R,gy-0.0065),(R-0.007,gy-0.0045),(R-0.007,gy+0.0045),(R,gy+0.0065)]
    tp+=[(R-0.002,hw-0.026),(R-0.010,hw-0.012),(R-0.018,hw-0.005),(R-0.030,hw-0.002),(R-0.031,hw-0.0005),(R-0.033,hw-0.0005),(R-0.034,hw+0.001),(rr+0.045,hw+0.006),(rr+0.030,hw+0.0055),(rr+0.029,hw+0.0075),(rr+0.024,hw+0.0075),(rr+0.023,hw+0.004),(rr+0.012,hw),(rr-0.004,hw-0.012)]
    t=lathe('tyre',tp,M['rubber'],256,parent=hub); sharp(t,28)
    # sidewall ribs
    V=[];F=[]
    for k in range(180):
        a=2*math.pi*k/180; da=0.0045
        for (r0,y0) in ((rr+0.050,hw+0.0055),(R-0.037,hw+0.0014)):
            for s in (-1,1): V+= [(r0*math.cos(a+s*da),y0+0.0012,r0*math.sin(a+s*da))]
        b=k*4; F.append((b,b+1,b+3,b+2))
    if detail: 
        rb=mesh('ribs',V,F,M['rubber'],False,hub); sm=rb.modifiers.new('s','SOLIDIFY'); sm.thickness=0.002
    # rim barrel and lip
    rim=[(rr+0.006,hw-0.004),(rr+0.004,hw+0.0015),(rr-0.002,hw+0.0025),(rr-0.007,hw),(rr-0.010,hw-0.008),(rr-0.016,hw-0.030),(rr-0.030,0.02),(rr-0.036,-0.05),(rr-0.012,-hw+0.01),(rr+0.004,-hw)]
    q=lathe('rim',rim,M['rim'],256,parent=hub); sharp(q,40)
    # spokes: ten slim twin blades
    ns=10
    for k in range(ns):
        for tw in (-1,1):
            a0=2*math.pi*k/ns; rs=np.linspace(0.050,rr-0.0035,34); P=[]
            for r in rs:
                u=(r-0.050)/(rr-0.0535); off=tw*(0.0085+0.024*u**1.25); wdt=0.0068-0.0012*math.sin(u*math.pi)+0.004*(u**8)+0.004*(1-u)**6
                yc=hw-0.050+0.0503*u**2.0+0.010*(1-u)**3; dp=0.030-0.006*u; wdt+=0.0085*u**16
                ca,sa=math.cos(a0),math.sin(a0); ring=[]
                for (dx,dy) in ((-wdt,-dp),(-wdt*1.0,-0.003),(-wdt*0.72,0.0),(wdt*0.72,0.0),(wdt*1.0,-0.003),(wdt,-dp)):
                    o=off+dx; ring.append((r*ca-o*sa,yc+dy,r*sa+o*ca))
                P.append(ring)
            sp=grid('spoke',np.array(P),M['rim'],closev=True,parent=hub); fixn(sp); sharp(sp,30)
    h=lathe('hubc',[(0,hw-0.036),(0.026,hw-0.036),(0.0275,hw-0.0375),(0.028,hw-0.041),(0.031,hw-0.041),(0.033,hw-0.043),(0.066,hw-0.049),(0.072,hw-0.053),(0.074,hw-0.075),(0.070,hw-0.09)],M['rim'],128,parent=hub); sharp(h,30)
    lathe('ringc',[(0.0205,hw-0.0358),(0.0215,hw-0.0352),(0.0225,hw-0.0352),(0.0235,hw-0.0358)],M['rose'],96,parent=hub)
    for k in range(5):
        a=2*math.pi*(k+0.5)/5; c=(0.050*math.cos(a),0,0.050*math.sin(a))
        lathe('well',[(0.0105,hw-0.0455),(0.0098,hw-0.0462),(0.0098,hw-0.062)],M['dark'],40,parent=hub,loc=c)
        b=lathe('bolt',[(0,hw-0.0495),(0.0055,hw-0.0495),(0.0066,hw-0.0505),(0.0066,hw-0.062)],M['steel'],6,parent=hub,loc=c); sharp(b,20)
    # brake disc (spins), drilled, with a bell
    ro,ri=0.192,0.108
    d=lathe('disc',[(ri,0.030),(ri,0.034),(ro-0.001,0.034),(ro,0.033),(ro,0.022),(ro-0.012,0.021),(ro-0.012,0.013),(ro,0.012),(ro,0.001),(ro-0.001,0.0),(ri,0.0)],M['disc'],256,parent=hub); sharp(d,30)
    lathe('bell',[(0.0,0.060),(0.076,0.060),(0.080,0.056),(0.090,0.034),(ri+0.002,0.0335)],M['dark'],128,parent=hub)
    V=[];F=[]
    for k in range(18):
        for j in range(4):
            a=2*math.pi*(k+j*0.23)/18; r=ri+0.016+j*0.0185; cx,cz=r*math.cos(a),r*math.sin(a); i0=len(V)
            for q_ in range(14): V.append((cx+0.0032*math.cos(q_*2*math.pi/14),0.0343,cz+0.0032*math.sin(q_*2*math.pi/14)))
            F.append(tuple(range(i0,i0+14))[::-1])
    mesh('holes',V,F,M['black'],False,hub)
    # caliper: fixed, our own six-pot block
    prof=[]; a0,a1=math.radians(152),math.radians(212)
    A=np.linspace(a0,a1,40); P=[]
    for i,a in enumerate(A):
        e=min(i,39-i)/39; en=1-0.42*max(0,1-e/0.10)**2
        ring=[(0.128,0.070*en),(0.150,0.0800*en),(0.178,0.0820*en),(0.200,0.074*en),(0.213,0.050*en),(0.213,-0.018),(0.196,-0.034),(0.128,-0.030),(0.128,-0.010),(0.199,-0.010),(0.199,0.044),(0.128,0.044)]
        P.append([(r*math.cos(a),y,r*math.sin(a)) for r,y in ring])
    cal=grid('caliper',np.array(P),M['caliper'],closev=True,parent=fix); fixn(cal)
    m=cal.data; bm=bmesh.new(); bm.from_mesh(m); bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary]); bm.to_mesh(m); bm.free(); sharp(cal,30); bevel(cal,0.0035,3,28)
    for f_ in (0.2,0.5,0.8):
        a=a0+(a1-a0)*f_; c=(0.166*math.cos(a),0,0.166*math.sin(a))
        lathe('pot',[(0,0.0835),(0.011,0.0835),(0.0135,0.0828),(0.0145,0.080),(0.0145,0.07)],M['caliper'],48,parent=fix,loc=c)
    # backing
    lathe('back',[(0.0,-0.075),(rr-0.03,-0.075)],M['black'],64,parent=fix)
    if side<0:
        for e in (hub,fix): e.scale=(1,-1,1)
    return hub,fix

def mats(base=(0.20,0.12,0.105)):
    M={}
    M['paint']=paint('paint',base); M['paint2']=paint('paint2',base,arches=False)
    M['rubber']=pbsdf('rubber',(0.012,0.012,0.0125),rough=0.62,spec=0.35)
    M['rim']=pbsdf('rim',(0.34,0.29,0.275),metal=1,rough=0.24,coat=0.6)
    M['rose']=pbsdf('rose',(0.78,0.50,0.44),metal=1,rough=0.18)
    M['steel']=pbsdf('steel',(0.55,0.55,0.56),metal=1,rough=0.22)
    M['steel2']=pbsdf('steel2',(0.20,0.18,0.175),metal=1,rough=0.25)
    M['disc']=pbsdf('disc',(0.42,0.42,0.43),metal=1,rough=0.30,aniso=0.7)
    nt,N,L,b=nodes(M['disc']); tc=N.new('ShaderNodeTexCoord'); tg=N.new('ShaderNodeTangent'); tg.direction_type='RADIAL'; tg.axis='Y'; L.new(tg.outputs[0],b.inputs['Tangent'])
    M['dark']=pbsdf('dark',(0.02,0.02,0.021),metal=0.3,rough=0.45)
    M['black']=pbsdf('black',(0.002,0.002,0.002),rough=0.9,spec=0.1)
    M['trim']=pbsdf('trim',(0.006,0.006,0.006),rough=0.28,coat=0.4)
    M['caliper']=pbsdf('caliper',(0.52,0.16,0.13),metal=0.35,rough=0.34,coat=1.0,coatr=0.04)
    M['glass']=pbsdf('glass',(0.004,0.004,0.005),rough=0.02,coat=1,coatr=0.0,spec=0.6)
    M['chrome']=pbsdf('chrome',(0.75,0.72,0.70),metal=1,rough=0.10)
    M['front'],M['front_e']=emitter('front',(1.0,0.95,0.90),14)
    M['tail'],M['tail_e']=emitter('tail',(1.0,0.030,0.018),9)
    return M

def build(M):
    root=bpy.data.objects.new('car',None); link(root)
    B=full(body_points()); o=grid('body',B,M['paint'],parent=root,flip=True); fixn(o)
    bpy.context.view_layer.update(); bvh=BVHTree.FromPolygons([tuple(v.co) for v in o.data.vertices],[tuple(p.vertices) for p in o.data.polygons])
    def hit(orig,d,push=0.0):
        h=bvh.ray_cast(Vector(orig),Vector(d).normalized())
        return None if h[0] is None else np.array(h[0]+(-Vector(d).normalized())*push)
    def side_line(pts,push=0,n=160,closed=False):
        for s in (1,-1):
            yield np.array([q for q in (hit((x,2.5*s,z),(0,-s,0),push) for x,z in crom(pts,n,closed)) if q is not None])
    def top_line(pts,push=0,n=160): return np.array([q for q in (hit((x,y,3),(0,0,-1),push) for x,y in crom(pts,n)) if q is not None])
    # door shut line
    door=[(0.70,0.79),(0.80,0.62),(0.80,0.42),(0.74,0.27),(0.60,0.245),(-0.40,0.250),(-0.55,0.29),(-0.62,0.42),(-0.70,0.62),(-0.735,0.80)]
    for L_ in side_line(door,-0.0005,220): tube('door',L_,0.0024,M['black'],root,8)
    # bonnet shut line
    for s in (1,-1):
        tube('bon',top_line([(1.02,0.60*s),(1.45,0.56*s),(1.85,0.44*s),(2.02,0.30*s),(2.07,0.12*s),(2.078,0.0)],-0.0005,120),0.0022,M['black'],root,8)
    # flush handle
    for L_ in side_line([(-0.47,0.735),(-0.30,0.738)],0.0012,30): tube('handle',L_,0.0085,M['chrome'],root,12,flat=0.75)
    # sill blade
    for L_ in side_line([(0.98,0.222),(0.4,0.232),(-0.4,0.236),(-0.95,0.246)],0.004,80): tube('sill',L_,0.011,M['trim'],root,10)
    # arch lips and liners
    for ax in (AX_F,AX_R):
        for s in (1,-1):
            A=np.linspace(math.radians(-32),math.radians(212),150); ring=[]
            for a in A:
                x,z=ax+ARCH*math.cos(a),WZ+ARCH*math.sin(a); p=hit((x,2.5*s,z),(0,-s,0))
                if p is None: continue
                ca,sa=math.cos(a),math.sin(a); y=p[1]
                ring.append([(x+0.010*ca,y-0.0015*s,z+0.010*sa),(x+0.005*ca,y+0.0035*s,z+0.005*sa),(x,y+0.0035*s,z),(x-0.004*ca,y+0.0005*s,z-0.004*sa),(x-0.005*ca,y-0.012*s,z-0.005*sa),(x-0.001*ca,y-0.05*s,z-0.001*sa)])
            if ring:
                r_=grid('lip',np.array(ring),M['paint2'],parent=root); fixn(r_)
                q=np.array(ring)[:,-1]; q2=q.copy(); q2[:,1]=0.45*s; k_=grid('lin2',np.stack([q,q2],1),M['black'],parent=root)
            A=np.linspace(math.radians(-6),math.radians(186),60)
            grid('liner',np.array([[(ax+(ARCH+0.012)*math.cos(a),y*s,WZ+(ARCH+0.012)*math.sin(a)) for y in (0.74,0.45)] for a in A]),M['black'],parent=root)
    # underbody
    X=np.linspace(-1.9,1.9,20); grid('under',np.array([[(x,y*min(0.80,0.80*float(np.interp(x,*plan()))),0.23) for y in (-1,1)] for x in X]),M['black'],parent=root)
    for y in (-0.44,0.44): mesh('wall',[(-1.72,y,0.245),(1.86,y,0.215),(1.88,y,0.56),(1.70,y,0.72),(1.10,y,0.765),(-1.00,y,0.79),(-1.74,y,0.79),(-1.84,y,0.60)],[tuple(range(8))],M['black'],False,root)
    # wheels
    spins=[]
    for ax in (AX_F,AX_R):
        for s in (1,-1):
            e=bpy.data.objects.new('axle',None); link(e,root); e.location=(ax,s*(0.772 if ax>0 else 0.800),WZ); h,_=wheel(e,M,s); spins.append(h)
    # canopy: side glass, roof glass and a body-coloured arch between them
    xs,th,C=canopy(); d=len(th)
    a,b_=int(d*0.235),int(d*0.285)
    grid('glassL',C[:,:a+1],M['glass'],parent=root); grid('glassR',C[:,d-a-1:],M['glass'],parent=root); grid('roof',C[:,b_:d-b_],M['glass'],parent=root)
    for sgn in (0,1):
        Q=C if not sgn else C[:,::-1]; rail=[]
        for i in range(4,len(xs)-2):
            pts=Q[i,a-1:b_+2]; c=np.array((xs[i],0,0.74)); out=[]
            for k,p in enumerate(pts):
                v=p-c; v/=np.linalg.norm(v)+1e-9; edge=(k==0 or k==len(pts)-1); out.append(p+v*(-0.004 if edge else 0.007))
            rail.append(out)
        r_=grid('rail',np.array(rail),M['paint2'],parent=root); fixn(r_)
    for sg in (1,-1):
        t=np.linspace(0,math.pi,24); P=np.array([[(0.60-0.085*math.cos(a),sg*0.955+0.030*math.sin(a)**0.7*math.cos(b),0.905+0.024*math.sin(a)**0.7*math.sin(b)) for b in np.linspace(0,2*math.pi,28,endpoint=False)] for a in t])
        k=grid('pod',P,M['paint2'],closev=True,parent=root); fixn(k)
        tube('stalk',crom([(0.62,sg*0.77,0.835),(0.61,sg*0.86,0.868),(0.60,sg*0.945,0.893)],20),0.010,M['trim'],root,10,flat=0.55)
    # lights: slim front blades, full-width rear blade
    def wrap(z,xo,ang0,ang1,n,push,dz=0.0):
        out=[]
        for a in np.linspace(ang0,ang1,n):
            u=(a-ang0)/(ang1-ang0); zz=z(a) if callable(z) else z
            p=hit((xo+4*math.cos(a),4*math.sin(a),zz),(-math.cos(a),-math.sin(a),0),push)
            if p is not None: out.append(p)
        return np.array(out)
    rad=math.radians
    zr=lambda a: 0.760
    tl=wrap(zr,-1.55,rad(180-63),rad(180+63),260,-0.004); tube('tailrec',tl,0.0205,M['trim'],root,14,flat=0.9)
    tl2=wrap(zr,-1.55,rad(180-61),rad(180+61),260,0.0125); t_=tube('tailbar',tl2,0.0055,M['tail'],root,10)
    for s in (1,-1):
        zf=lambda a: 0.592+0.052*(abs(a)-0.35)
        hl=wrap(zf,1.45,s*rad(24),s*rad(60),120,-0.004); tube('headrec',hl,0.0200,M['trim'],root,14,flat=0.9)
        hl2=wrap(zf,1.45,s*rad(25),s*rad(59),120,0.0125); tube('headbar',hl2,0.0052,M['front'],root,10)
    # front intake: a dark mouth cut by the shader, with fine blades clipped to the same outline
    for k,z in enumerate(np.linspace(0.232,0.352,7)):
        hw=0.640*(1-min(1,abs(z-0.292)/0.078)**4)**0.25
        ln=np.array([q for q in (hit((5,y,z),(-1,0,0),-0.004) for y in np.linspace(-hw,hw,120)) if q is not None]); tube('blade',ln,0.0042,M['steel2'],root,8)
    # rear diffuser blades
    ln=wrap(0.36,-1.35,rad(180-40),rad(180+40),120,0.0); tube('diff',ln,0.016,M['trim'],root,10)
    return root,spins
