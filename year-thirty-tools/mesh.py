# mesh.py  small tools for putting shapes together: every corner carries where it is, which way it faces, where it lies on its own surface, its colour, what it is made of and a number of its own
import numpy as np
def unit(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
class Bag:
    def __init__(s):s.p=[];s.n=[];s.u=[];s.c=[];s.m=[];s.r=[];s.i=[];s.k=0
    def add(s,p,n,u,i,c=(1,1,1),m=0,r=0.):
        p=np.asarray(p,'f4').reshape(-1,3);N=len(p);s.p.append(p);s.n.append(np.broadcast_to(np.asarray(n,'f4'),(N,3)));s.u.append(np.broadcast_to(np.asarray(u,'f4'),(N,2)));s.c.append(np.broadcast_to(np.asarray(c,'f4'),(N,3)));s.m.append(np.full(N,m,'i4'));s.r.append(np.broadcast_to(np.asarray(r,'f4'),(N,)));s.i.append(np.asarray(i,'i4').reshape(-1,3)+s.k);s.k+=N
    def grid(s,o,du,dv,nu,nv,uv0=(0,0),c=(1,1,1),m=0,r=0.,n=None,flip=False):
        # a flat piece from o along du and dv, cut nu by nv. faces du x dv
        o,du,dv=[np.asarray(q,'f8') for q in(o,du,dv)];a=np.linspace(0,1,nu+1) if np.isscalar(nu) else np.asarray(nu);b=np.linspace(0,1,nv+1) if np.isscalar(nv) else np.asarray(nv);A,B=np.meshgrid(a,b);p=o+A[...,None]*du+B[...,None]*dv;W=len(a)
        N=unit(np.cross(du,dv)) if n is None else np.asarray(n,float);u=np.stack([uv0[0]+A*np.linalg.norm(du),uv0[1]+B*np.linalg.norm(dv)],-1);i,j=np.meshgrid(np.arange(W-1),np.arange(len(b)-1));q=(j*W+i).ravel();t=np.stack([q,q+1,q+W+1,q,q+W+1,q+W],1).reshape(-1,3)
        if flip:t=t[:,::-1];N=-N if n is None else N
        s.add(p.reshape(-1,3),N,u.reshape(-1,2),t,c,m,r)
    def box(s,a,b,step=.25,edge=.0025,c=(1,1,1),m=0,r=0.,along=None,skip=(),fine=None):
        # a sawn or milled length: six faces with the corners just taken off, cut along its length so that light can change along it
        a,b=np.asarray(a,float),np.asarray(b,float);d=b-a;L=int(np.argmax(d)) if along is None else along;e=min(edge,d.min()*.3);o=[k for k in range(3) if k!=L];X=np.eye(3)
        # ring of eight round the section
        x,y=o;q=[(0,e),(0,d[y]-e),(e,d[y]),(d[x]-e,d[y]),(d[x],d[y]-e),(d[x],e),(d[x]-e,0),(e,0)];sg=1 if (L,x,y) in((0,1,2),(1,2,0),(2,0,1)) else -1;per=0
        for k in range(8):
            (x0,y0),(x1,y1)=q[k],q[(k+1)%8];w=np.hypot(x1-x0,y1-y0);nr=-(X[x]*(y1-y0)-X[y]*(x1-x0))/w if 0 else (X[x]*(y0-y1)+X[y]*(x1-x0))/w
            face={0:-x-1,2:y+1,4:x+1,6:-y-1}.get(k)
            if face is not None and face in skip:per+=w;continue
            n=max(1,int(np.ceil(d[L]/(step if fine is None or face in fine else .9))));t=np.linspace(0,1,n+1)
            m0=a+X[x]*x0+X[y]*y0;P=np.stack([m0+X[L]*d[L]*t[:,None],a+X[x]*x1+X[y]*y1+X[L]*d[L]*t[:,None]],1).reshape(-1,3);U=np.stack([np.repeat(t*d[L],2),np.tile([per,per+w],n+1)],1);i=np.arange(n)*2;T=np.stack([i,i+2,i+3,i,i+3,i+1],1).reshape(-1,3);tn=np.cross(P[T[0,1]]-P[T[0,0]],P[T[0,2]]-P[T[0,0]])
            if tn@nr<0:T=T[:,::-1]
            s.add(P,nr,U,T,c,m,r);per+=w
        for end in(0,1):
            face=(L+1)*(1 if end else -1)
            if face in skip:continue
            P=np.array([a+X[L]*d[L]*end+X[x]*u+X[y]*v for u,v in q]);T=[[0,k,k+1] for k in range(1,7)];nn=X[L]*(1 if end else -1);tn=np.cross(P[1]-P[0],P[2]-P[0])
            if tn@nn<0:T=[t_[::-1] for t_ in T]
            s.add(P,nn,np.array(q)*[1,1]+[.37,.11],T,c,m,r)
    def soup(s,tri,c,m,crease=38,step=None,r=0.):
        # triangles as they come: corners that meet are joined, and joined smooth unless the edge is sharp
        v=np.asarray(tri,'f8').reshape(-1,3);k,inv=np.unique(np.round(v,5),axis=0,return_inverse=True);inv=inv.ravel();t=inv.reshape(-1,3);ok=(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2]);t=t[ok]
        if step:k,t=cut(k,t,step)
        e1=k[t[:,1]]-k[t[:,0]];e2=k[t[:,2]]-k[t[:,0]];f=np.cross(e1,e2);ar=np.linalg.norm(f,axis=1);g=ar>1e-12;t,f,ar=t[g],f[g],ar[g];fn=f/ar[:,None];F=len(t);cor=t.ravel();fo=np.repeat(np.arange(F),3);order=np.argsort(cor,kind='stable');cs=np.cos(np.radians(crease));st=np.r_[0,np.nonzero(np.diff(cor[order]))[0]+1,len(order)]
        out_p=[];out_n=[];new=np.empty(F*3,'i4');q=0
        for a,b in zip(st[:-1],st[1:]):
            ix=order[a:b];fs=fo[ix];N=fn[fs];left=np.ones(len(ix),bool)
            while left.any():
                j=np.argmax(left);grp=left.copy();ref=N[j]
                for _ in range(3):grp=left&((N@ref)>cs);ref=unit((N[grp]*ar[fs][grp][:,None]).sum(0))
                if not grp.any():grp[j]=True;ref=N[j]
                new[ix[grp]]=q;out_p.append(k[cor[ix[0]]]);out_n.append(ref);q+=1;left&=~grp
        P=np.array(out_p);N=np.array(out_n);ax=np.abs(N).argmax(1);U=np.where((ax==0)[:,None],P[:,[2,1]],np.where((ax==1)[:,None],P[:,[0,2]],P[:,[0,1]]));s.add(P,N,U,new.reshape(-1,3),c,m,r)
    def done(s):return dict(p=np.concatenate(s.p),n=unit(np.concatenate(s.n)),u=np.concatenate(s.u),c=np.concatenate(s.c),m=np.concatenate(s.m),r=np.concatenate(s.r),i=np.concatenate(s.i))
def cut(p,t,step):
    # every edge longer than step is halved, until none is
    p=[np.asarray(p,'f8')];n=len(p[0]);
    for _ in range(12):
        P=np.concatenate(p);p=[P];a,b,c=t[:,0],t[:,1],t[:,2];E=np.stack([np.linalg.norm(P[a]-P[b],axis=1),np.linalg.norm(P[b]-P[c],axis=1),np.linalg.norm(P[c]-P[a],axis=1)],1);k=E.argmax(1);long=E.max(1)>step
        if not long.any():return P,t
        # split the longest edge, and only where it is the longest of both sides, so that no gaps open
        r=np.arange(len(t));i=t[r,k];j=t[r,(k+1)%3];o=t[r,(k+2)%3];key=np.where(i<j,i.astype('i8')*(1<<31)+j,j.astype('i8')*(1<<31)+i);need=set(key[long].tolist());ek=np.stack([np.where(t[:,q]<t[:,(q+1)%3],t[:,q].astype('i8')*(1<<31)+t[:,(q+1)%3],t[:,(q+1)%3].astype('i8')*(1<<31)+t[:,q]) for q in range(3)],1)
        u=np.array(sorted(need));m0=(u>>31).astype('i8');m1=(u&((1<<31)-1)).astype('i8');mid=(P[m0]+P[m1])/2;base=len(P);p.append(mid);hit=np.searchsorted(u,ek);hit=np.minimum(hit,len(u)-1);has=u[hit]==ek;out=[t[~has.any(1)]]
        for q in np.nonzero(has.any(1))[0]:
            v=t[q].tolist();M=[base+int(hit[q,e]) if has[q,e] else None for e in range(3)];c_=sum(x is not None for x in M)
            if c_==3:out.append(np.array([[v[0],M[0],M[2]],[M[0],v[1],M[1]],[M[2],M[1],v[2]],[M[0],M[1],M[2]]]))
            elif c_==1:
                e=[x is not None for x in M].index(True);A,B,C=v[e],v[(e+1)%3],v[(e+2)%3];out.append(np.array([[A,M[e],C],[M[e],B,C]]))
            else:
                e=[x is None for x in M].index(True);A,B,C=v[e],v[(e+1)%3],v[(e+2)%3];mb,mc=M[(e+1)%3],M[(e+2)%3];out.append(np.array([[A,B,mb],[A,mb,mc],[mc,mb,C]]))
        t=np.concatenate(out)
    return np.concatenate(p),t
