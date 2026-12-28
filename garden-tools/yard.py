# yard.py  the still parts of the garden: the house and its deck let down to the ground, two broad steps, and a slatted fence round three sides.
# x across the section, y up from the floor, z from the house down the garden; metres. The lawn lies at -0.40
import sys,json;sys.path.insert(0,'/home/claude/thirty/make')
import numpy as np
from mesh import Bag
T='/home/claude/thirty/data/';O='/home/claude/garden/data/'
LAWN=-.40;X0,X1,Z1,ZB=-4.7,14.7,27.4,-6.0 # inside faces of the fences, and how far they run back past the house
H=np.load(T+'house.npz');M=json.load(open(T+'mats.json'));M['fence']=24;M['plinth']=25;rng=np.random.default_rng(4)
if __name__=='__main__':
    p,n,u,c,m,r,i=[H[k] for k in('p','n','u','c','m','r','i')];tm=m[i[:,0]];ce=p[i].mean(1);k=lambda *a:np.isin(tm,[M[q] for q in a])
    keep=~k('stair','concrete','pile','bank','ribs','frame')
    out=(ce[:,2]>7.93)|(ce[:,0]<-.22)|(ce[:,2]<-.25)|(ce[:,0]>11.6)
    keep&=~(k('black')&out&(ce[:,1]<1.3));keep&=~(k('flash')&(ce[:,1]<LAWN));keep&=ce[:,1]>LAWN-.02
    # the far side of the house is never seen
    keep&=~((ce[:,2]<-.05)&~k('roof','soffit','flash'))
    i=i[keep];use=np.zeros(len(p),bool);use[i.ravel()]=True;f=np.cumsum(use)-1;i=f[i];p,n,u,c,m,r=p[use],n[use],u[use],c[use],m[use],r[use];print('house',len(i),'triangles')
    B=Bag();W=(1,1,1);a=dict(c=W,m=M['deck']);rr=lambda:rng.random()
    # edge boards round the deck, two high
    def edge(x0,z0,x1,z1):
        for y0,y1 in((-.175,-.034),(-.322,-.181)):
            L=max(abs(x1-x0),abs(z1-z0));q=int(np.ceil(L/4.2))
            for j in range(q):
                s,e=j/q,(j+1)/q;xa,xb=x0+(x1-x0)*s,x0+(x1-x0)*e;za,zb=z0+(z1-z0)*s,z0+(z1-z0)*e
                if abs(x1-x0)>abs(z1-z0):B.box((min(xa,xb)+.001,y0,z0-.022),(max(xa,xb)-.001,y1,z0),r=rr(),along=0,**a)
                else:B.box((x0-.022,y0,min(za,zb)+.001),(x0,y1,max(za,zb)-.001),r=rr(),along=2,**a)
    edge(-1.19,11.60,5.05,11.60);edge(5.06,9.15,5.06,11.60);edge(5.06,9.145,11.36,9.145);edge(-1.19,-2.4,-1.19,11.60)
    # two steps, wide enough to sit on: across the front, and a long one by the bedrooms
    def step(x0,x1,z0,y,d,h=.040):
        nb=round(d/.145);w=(d-(nb-1)*.005)/nb
        for j in range(nb):
            cuts=[x0,(x0+x1)/2+(.4 if j%2 else -.5),x1]
            for s,e in zip(cuts[:-1],cuts[1:]):B.box((s+.001,y-h,z0+j*(w+.005)),(e-.001,y,z0+j*(w+.005)+w),r=rr(),along=0,**a)
        B.box((x0,LAWN-.05,z0+.02),(x1,y-h,z0+d-.03),c=(.05,.045,.04),m=M['core'],step=.4)
    step(-.35,4.25,11.605,-.20,.435);step(6.1,10.9,9.15,-.20,.435)
    # what the house stands on
    B.box((-.01,LAWN-.2,.02),(11.43,-.355,7.67),c=(.26,.255,.245),m=M['concrete'],step=.4,skip=(2,-2))
    # the fence: boards laid flat, 138 mm with a 9 mm gap, on posts every 2.4 m, under a cap
    HT=1.80;nb=12;pit=HT/nb;pit=(HT-.03)/nb
    def run(ax,at,s0,s1,face):
        # ax: which way it runs. face: which way the good side looks
        n_=int(round((s1-s0)/2.4));w=(s1-s0)/n_
        def bx(l0,l1,y0,y1,d0,d1,mm='fence',skip=(),step=.4):
            lo=[0,0,0];hi=[0,0,0];o=2 if ax==0 else 0;e=sorted((at+face*d0*-1,at+face*d1*-1));lo[ax],hi[ax]=l0,l1;lo[1],hi[1]=y0,y1;lo[o],hi[o]=e;return lo,hi
        for j in range(n_):
            for q in range(nb):
                y0=LAWN+.045+q*pit;l,h=bx(s0+j*w+.002,s0+(j+1)*w-.002,y0,y0+pit-.009,0,.019);jig=rng.normal(0,.0016,2);l[1]+=jig[0];h[1]+=jig[0];B.box(l,h,step=.40,edge=.002,c=W,m=M['fence'],r=rr(),along=ax)
        for j in range(n_+1):l,h=bx(s0+j*w-.045,s0+j*w+.045,LAWN-.1,LAWN+HT+.01,.019,.109);B.box(l,h,step=.4,c=W,m=M['fence'],r=rr(),along=1)
        for j in range(n_):l,h=bx(s0+j*w+.001,s0+(j+1)*w-.001,LAWN+HT+.022,LAWN+HT+.057,-.028,.122);B.box(l,h,step=.4,c=W,m=M['fence'],r=rr(),along=ax)
    run(2,X0,ZB,Z1,1);run(2,X1,ZB,Z1,-1);run(0,Z1,X0,X1,-1)
    b=B.done();print('yard',len(b['i']),'triangles');N=len(p)
    np.savez(O+'yard.npz',p=np.concatenate([p,b['p']]),n=np.concatenate([n,b['n']]),u=np.concatenate([u,b['u']]),c=np.concatenate([c,b['c']]),m=np.concatenate([m,b['m']]),r=np.concatenate([r,b['r']]),i=np.concatenate([i,b['i']+N]).astype('i4'));json.dump(M,open(O+'mats.json','w'));print('all',len(i)+len(b['i']),b['p'].min(0),b['p'].max(0))
