# everything that stands outside the house and carries its light at its corners: garden walls, the ground, the tree trunks
import bpy,math,numpy as np
from mathutils import Matrix
import terrace,sys
sys.path.insert(0,'/home/claude/ph')
import lay
def grid(P,u,v,n,m,nor,out,tone,uvs):
    # a rectangle from P along u and v in n by m pieces
    k=len(out['p'])
    for j in range(m+1):
        for i in range(n+1):out['p'].append(P+u*i/n+v*j/m);out['n'].append(nor);out['t'].append(tone);out['u'].append((uvs[0]+np.linalg.norm(u)*i/n,uvs[1]+np.linalg.norm(v)*j/m))
    for j in range(m):
        for i in range(n):
            a=k+j*(n+1)+i;q=[a,a+1,a+n+2,a+n+1];out['f'].append(q)
def walls():
    H0=terrace.WALL_TOP+.004
    o=dict(p=[],n=[],t=[],u=[],f=[]);rr=np.random.default_rng(5);t=.34;H=terrace.WALL_TOP
    for (a,b,*top) in terrace.WALLS:
        H=top[0] if top else terrace.WALL_TOP
        a=np.array([*a,0.]);b=np.array([*b,0.]);L=np.linalg.norm(b-a);d=(b-a)/L;nn=np.array([-d[1],d[0],0]);N=max(1,round(L/2.4));up=np.array([0,0,1.])
        # a dark core runs the whole length, so an open joint shows shadow and never the water behind
        nc=max(2,round(L/.9))
        for g in(-1,1):
            q=a-d*.05+nn*(t/2-.035)*g if g<0 else a+d*(L+.05)+nn*(t/2-.035)*g;w=d*(L+.1)*(1 if g<0 else -1);grid(q+up*-.35,w,up*(H-.01+.35),nc,2,nn*g,o,.16,(0,-.35))
        grid(a-d*.05-nn*(t/2-.035)+up*(H-.012),d*(L+.1),nn*(t-.07),nc,1,up,o,.16,(0,1.))
        for i in range(N):
            s,e=i*L/N+.004,(i+1)*L/N-.004;k=1+.10*(rr.random()*2-1);n=max(2,round((e-s)/.22));z0=-.35;c=.012
            for g in(-1,1):
                q=a+d*(s if g<0 else e)+nn*t/2*g;w=d*(e-s)*(1 if g<0 else -1);grid(q+up*z0,w,up*(H-c-z0),n,4,nn*g,o,k,(s,z0));grid(q+up*(H-c),w,(-nn*g*c+up*c),n,1,(nn*g+up)/1.4142,o,k*1.06,(s,H))
            q=a+d*s-nn*(t/2-c)+up*H;grid(q,d*(e-s),nn*(t-2*c),n,2,up,o,k,(s,1.))
            for g,x in((-1,s),(1,e)):q=a+d*x-nn*t/2*(-g)*1+up*z0;grid(q,nn*t*(-g),up*(H-z0),2,3,d*g,o,k*.8,(0,z0))
    # corner posts, where one wall turns into the next
    for (x,y),h_ in(((-17.6,-11.5),H0),((16.6,-11.5),H0),((28,-8.6),H0),((44,-1.0),H0)):
        w_=.19
        for d,n_ in((np.array([1.,0,0]),np.array([0,-1.,0])),(np.array([0,1.,0]),np.array([1.,0,0])),(np.array([-1.,0,0]),np.array([0,1.,0])),(np.array([0,-1.,0]),np.array([-1.,0,0]))):grid(np.array([x,y,-.35])-d*w_+n_*w_,d*2*w_,np.array([0,0,h_+.35]),1,4,n_,o,1.,(0,-.35))
        grid(np.array([x-w_,y-w_,h_]),np.array([2*w_,0,0]),np.array([0,2*w_,0]),1,1,np.array([0,0,1.]),o,1.04,(0,1.))
    return o
GROUND=[(-17.6,-6.0),(-17.6,-11.4),(-27,-15.1),(-90,-40),(-90,40),(110,60),(60,14),(44,-1.1),(28,-8.5),(16.6,-11.4),(16.6,-6.0)]
def inside(P,x,y):
    c=np.zeros(x.shape,bool);j=len(P)-1
    for i in range(len(P)):
        xi,yi=P[i];xj,yj=P[j]
        with np.errstate(divide='ignore',invalid='ignore'):c^=((yi>y)!=(yj>y))&(x<(xj-xi)*(y-yi)/(yj-yi)+xi)
        j=i
    return c
def soil():
    o=dict(p=[],n=[],t=[],u=[],f=[]);run=lambda *k:np.concatenate([np.arange(a,b,h) for a,b,h in k]);xs=run((-60,-28,1.6),(-28,-16,.6),(-16,17,1.5),(17,44,.42),(44,76,1.6));ys=run((-28,-15.5,1.6),(-15.5,9,.42),(9,34,.9));X,Y=np.meshgrid((xs[:-1]+xs[1:])/2,(ys[:-1]+ys[1:])/2);I=inside(GROUND,X,Y)&(Y<np.vectorize(lay.shore)(X)+.75);h=lay.gz;idx={}
    def v(i,j):
        if (i,j) not in idx:
            x,y=xs[i],ys[j];y=min(y,lay.shore(x)+.35);idx[(i,j)]=len(o['p']);o['p'].append(np.array([x,y,h(x,y)]));o['n'].append(np.array([0,0,1.]));o['t'].append(1.);o['u'].append((x,y))
        return idx[(i,j)]
    for j in range(len(ys)-1):
        for i in range(len(xs)-1):
            if I[j,i]:o['f'].append([v(i,j),v(i+1,j),v(i+1,j+1),v(i,j+1)])
    return o
def mesh(name,o,col,rough=.8):
    m=bpy.data.meshes.new(name);m.from_pydata([list(map(float,p)) for p in o['p']],[],o['f']);m.update();ob=bpy.data.objects.new(name,m);bpy.context.scene.collection.objects.link(ob)
    M=bpy.data.materials.new(name);M.use_nodes=True;b=next(n for n in M.node_tree.nodes if n.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;m.materials.append(M);return ob
