# merino ewes in full wool, from smooth shapes. metres, facing +x, feet on y = 0
import numpy as np
from skimage.measure import marching_cubes
def smin(a,b,k):h=np.clip(.5+.5*(b-a)/k,0,1);return b*(1-h)+a*h-k*h*(1-h)
def rot(v,ax,a):
    c,s=np.cos(a),np.sin(a);x,y,z=v
    return (x,c*y-s*z,s*y+c*z) if ax==0 else ((c*x+s*z,y,-s*x+c*z) if ax==1 else (c*x-s*y,s*x+c*y,z))
def ell(P,c,r,turn=()):
    q=[P[i]-c[i] for i in range(3)]
    for ax,a in turn:q=rot(q,ax,-a)
    k0=np.sqrt(sum((q[i]/r[i])**2 for i in range(3)));k1=np.sqrt(sum((q[i]/r[i]**2)**2 for i in range(3)))+1e-9;return k0*(k0-1)/k1
def cap(P,a,b,ra,rb,sq=1.0): # a rounded cone from a to b; sq flattens it sideways
    a=np.array(a,float);b=np.array(b,float);d=b-a;q=[P[i]-a[i] for i in range(3)];t=np.clip(sum(q[i]*d[i] for i in range(3))/(d@d),0,1);w=[q[i]-d[i]*t for i in range(3)];return np.sqrt(w[0]**2+w[1]**2+(w[2]*sq)**2)-(ra+(rb-ra)*t)
def body(P,pose='graze',seed=0,turn=0.0):
    r=np.random.default_rng(seed);x,y,z=P
    wool=ell(P,(-.02,.52,0),(.50,.275,.250));wool=smin(wool,ell(P,(-.36,.53,0),(.255,.262,.246)),.09);wool=smin(wool,ell(P,(.30,.50,0),(.25,.262,.222)),.09);wool=smin(wool,ell(P,(-.02,.40,0),(.44,.20,.215)),.10)
    wool=smin(wool,ell(P,(-.575,.44,0),(.06,.12,.07)),.07) # tail and breech
    # neck and head
    if pose=='graze':n0,n1,hp,ha,ht=(.40,.52,0),(.72,.235,.05*turn),(.835,.150,.075*turn),-1.02,turn*.35
    elif pose=='up':n0,n1,hp,ha,ht=(.40,.60,0),(.66,.83,.05*turn),(.77,.905,.10*turn),-.42,turn*.9
    elif pose=='look':n0,n1,hp,ha,ht=(.40,.58,0),(.665,.77,.07*turn),(.745,.835,.17*turn),-.40,turn*1.25
    else:n0,n1,hp,ha,ht=(.40,.50,0),(.70,.30,.04*turn),(.82,.22,.06*turn),-.9,turn*.3
    wool=smin(wool,cap(P,n0,n1,.185,.105),.10)
    d=np.array(n1)-np.array(n0);d/=np.linalg.norm(d)
    for k in(.38,.60,.80):c=np.array(n0)*(1-k)+np.array(n1)*k;q=[P[i]-c[i] for i in range(3)];al=sum(q[i]*d[i] for i in range(3));rr=np.sqrt(np.maximum(sum(q[i]**2 for i in range(3))-al*al,0));ring=np.sqrt((rr-(.165-.075*k))**2+al*al)-.030;wool=smin(wool,ring,.035) # the folds of the neck
    f=np.array([np.cos(ha)*np.cos(ht),np.sin(ha),np.cos(ha)*np.sin(ht)]) # the way the nose points
    H=np.array(hp);TR=((1,-ht),(2,ha));poll=H-f*.075
    wool=smin(wool,ell(P,poll+np.array([0,.030,0]),(.085,.066,.074),TR),.05) # the woolly top of the head
    face=ell(P,H+f*.02,(.120,.070,.062),TR);face=smin(face,ell(P,H+f*.115,(.075,.043,.040),TR),.05);face=smin(face,ell(P,H+f*.170,(.030,.032,.034),TR),.03)
    side=np.array([-np.sin(ht),0,np.cos(ht)]);upv=np.cross(side,f);upv=upv if upv[1]>0 else -upv;ears=None
    for s in(-1,1):
        a=poll+side*s*.066+upv*.030;b=a+side*s*.110+upv*(.006+.018*r.random())-f*.012;e=cap(P,a,b,.020,.013);e=np.maximum(e,-(cap(P,a+f*.012,b+f*.012,.012,.006)));ears=e if ears is None else np.minimum(ears,e)
    # legs: shoulder/hip to knee to fetlock to hoof
    legs=None;hoof=None;st=(lambda:r.normal(0,.035))
    for (hx,hz,hind) in((.27,.115,0),(.27,-.115,0),(-.36,.125,1),(-.36,-.125,1)):
        s=st()+(.05 if hind==0 else -.02);kx=hx+s*.5+(-.055 if hind else .012);knee=(kx,.235 if not hind else .275,hz*.98);fet=(hx+s+(-.02 if hind else 0),.075,hz);ho=(hx+s+.022,.018,hz)
        l=smin(cap(P,(hx,.40,hz),knee,.085 if not hind else .115,.040 if not hind else .044),cap(P,knee,fet,.031,.021),.035);l=smin(l,cap(P,fet,ho,.021,.026),.015);legs=l if legs is None else np.minimum(legs,l);h=np.maximum(cap(P,(ho[0]-.012,.020,hz),(ho[0]+.020,.012,hz),.028,.025),y-.044);hoof=h if hoof is None else np.minimum(hoof,h)
    shank=np.maximum(legs,y-.62)
    return wool,face,ears,shank,hoof,dict(H=H,f=f,side=side,up=upv,poll=poll)
def mesh(pose='graze',seed=0,turn=0.,h=.010):
    g=[np.arange(a,b,h) for a,b in((-.72,1.10),(-.03,1.10),(-.36,.36))];P=np.meshgrid(*g,indexing='ij');P=[p.astype(np.float32) for p in P]
    w,f,e,l,ho,info=body(P,pose,seed,turn);bare=np.minimum(np.minimum(f,e),np.minimum(l,ho));D=smin(w,np.minimum(f,l),.022);D=np.minimum(D,np.minimum(e,ho))
    v,t,_,_=marching_cubes(D,0,spacing=(h,)*3);v+=np.array([g[0][0],g[1][0],g[2][0]])
    from scipy.ndimage import map_coordinates as mc
    q=np.stack([(v[:,i]-g[i][0])/h for i in range(3)]);s=lambda F:mc(F,q,order=1)
    W,Fa,E,L,Ho=s(w),s(f),s(e),s(l),s(ho);k=np.zeros(len(v),np.uint8);m=np.stack([W-.004,np.minimum(Fa,E),L,Ho]);k=np.argmin(m,0) # 0 wool 1 face 2 leg 3 hoof
    # the wool runs a good way down the legs
    k[(k==2)&(v[:,1]>.20)]=0
    return v.astype(np.float32),t.astype(np.int32),k.astype(np.uint8),info
if __name__=='__main__':
    for i,(p,s,tn) in enumerate((('graze',1,.4),('up',2,-.6),('look',3,.8))):
        v,t,k,info=mesh(p,s,tn);vol=np.einsum('ij,ij->i',v[t[:,0]],np.cross(v[t[:,1]],v[t[:,2]])).sum()/6;print(p,len(v),len(t),vol.round(3),v.min(0),v.max(0));np.savez(f's{i}.npz',v=v,t=t,k=k)
