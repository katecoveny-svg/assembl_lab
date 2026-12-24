# Light shapes for the browser: every leaf of a scanned sprig as a folded kite, a pōhutukawa flower as a small burst, reeds as thin blades.
import bpy,numpy as np,collections,math,cairocffi as cairo,cv2,random
a='island_tree_02'
bpy.ops.wm.open_mainfile(filepath=f'/home/claude/ph/assets/{a}/{a}.blend');out={}
for n in('a','b','c'):
    o=bpy.data.objects[f'{a}_leaves_{n}_LOD1'];me=o.data;nm=[m.name for m in me.materials]
    par=list(range(len(me.vertices)))
    def f(i):
        while par[i]!=i:par[i]=par[par[i]];i=par[i]
        return i
    for p in me.polygons:
        for i in p.vertices[1:]:par[f(i)]=f(p.vertices[0])
    isl=collections.defaultdict(list)
    for p in me.polygons:isl[f(p.vertices[0])].append(p)
    uv=np.array([l.uv[:] for l in me.uv_layers[0].data]);co=np.array([v.co[:] for v in me.vertices]);P=[];N=[];U=[];T=[]
    twig=[]
    for q in isl.values():
        vi=np.array([i for p in q for i in p.vertices]);u=uv[[l for p in q for l in p.loop_indices]];c=co[vi]
        if 'leaves' not in nm[q[0].material_index]:
            if len(q)>6:twig.append(c)
            continue
        b,t,l,r=u[:,1].argmin(),u[:,1].argmax(),u[:,0].argmin(),u[:,0].argmax();m=(c[l]+c[r])/2;w=1.28
        L=m+(c[l]-m)*w;Rr=m+(c[r]-m)*w;ax=c[t]-c[b];n1=np.cross(ax,L-c[b]);n2=np.cross(Rr-c[b],ax);n1/=np.linalg.norm(n1)+1e-9;n2/=np.linalg.norm(n2)+1e-9
        if np.dot(n1,n2)<0:n2=-n2
        k=len(P);P+=[c[b],L,c[t],Rr];nn=n1+n2;nn/=np.linalg.norm(nn)+1e-9;N+=[nn,n1,nn,n2];cu=(u[l,0]+u[r,0])/2;hw=(u[r,0]-u[l,0])/2*.80;cv=(u[l,1]+u[r,1])/2
        U+=[[cu,u[b,1]+.02],[cu-hw,cv],[cu,u[t,1]-.03],[cu+hw,cv]];T+=[[k,k+3,k+2],[k,k+2,k+1]]
    leaves=len(T)
    for c in twig:
        d=c-c.mean(0);_,_,vt=np.linalg.svd(d,full_matrices=False);s=d@vt[0];p0=c[s<np.percentile(s,12)].mean(0);p1=c[s>np.percentile(s,88)].mean(0);r=.0022;e1=vt[1]*r;e2=vt[2]*r;k=len(P)
        for p in(p0,p1):
            for g in range(3):
                w=g*2.0944;P.append(p+e1*math.cos(w)+e2*math.sin(w));N.append(vt[1]*math.cos(w)+vt[2]*math.sin(w));U.append([-1,-1])
        for g in range(3):h=(g+1)%3;T+=[[k+g,k+h,k+3+h],[k+g,k+3+h,k+3+g]]
    out[f'{n}_p']=np.array(P,np.float32);out[f'{n}_n']=np.array(N,np.float32);out[f'{n}_u']=np.array(U,np.float32);out[f'{n}_t']=np.array(T,np.int32);print(n,'tris',len(T),'leaves',leaves//2,'verts',len(P))
np.savez('/home/claude/ph/sprigs.npz',**out)
# the flower, seen from above and from the side: a dome of nine brushes, each with some thirty crimson stamens tipped with gold
S=256;K=4;R=random.Random(4);sf=cairo.ImageSurface(cairo.FORMAT_ARGB32,S*K*2,S*K);cx=cairo.Context(sf);cx.set_line_cap(cairo.LINE_CAP_ROUND)
for view in(0,1):
    items=[]
    for i in range(10):
        t=0 if i==0 else .55+.35*(i%3)/2;p=i*2.4;base=np.array([math.cos(p)*math.sin(t)*.030,math.sin(p)*math.sin(t)*.030,math.cos(t)*.016]);ax=np.array([math.cos(p)*math.sin(t),math.sin(p)*math.sin(t),math.cos(t)])
        for j in range(34):
            q=np.array([R.gauss(0,1) for _ in range(3)]);q/=np.linalg.norm(q);d=ax*1.05+q*.78;d/=np.linalg.norm(d);L=.021+.009*R.random();mid=base+d*L*.5+np.array([0,0,.002]);e=base+d*L-np.array([0,0,.0025]);items.append((e[2] if view==0 else -e[1],base,mid,e,R.random()))
    items.sort(key=lambda z:z[0]);lo,hi=items[0][0],items[-1][0]
    for z,b,m,e,r in items:
        def pr(p):return (S*K*(view+.5)+p[0]/.062*S*K*.5,S*K*.5-(p[1]/.062*S*K*.5 if view==0 else (p[2]-.018)/.062*S*K*.5))
        k=.42+.58*(z-lo)/(hi-lo);x0,x1,x2=pr(b),pr(m),pr(e);cx.set_line_width(K*(1.15+.5*r));cx.set_source_rgb(min(1,(.80+.16*r)*k),(.05+.06*r)*k,(.10+.06*r)*k);cx.move_to(*x0);cx.curve_to(*x1,*x1,*x2);cx.stroke()
        cx.set_source_rgb(.93*k,.70*k,.30*k);cx.arc(*x2,K*(1.0+.4*r),0,6.3);cx.fill()
a_=np.ndarray((S*K,S*K*2,4),np.uint8,sf.get_data()).copy();a_=cv2.resize(a_,(S*2,S),interpolation=cv2.INTER_AREA);al=a_[:,:,3:4].astype(np.float32)/255;rgb=a_[:,:,:3]/np.maximum(al,1/255);rgb=np.where(al>.02,rgb,np.array([22,12,150]));cv2.imwrite('/home/claude/ph/flower.png',np.concatenate([np.clip(rgb,0,255),al*255],2).astype(np.uint8))
