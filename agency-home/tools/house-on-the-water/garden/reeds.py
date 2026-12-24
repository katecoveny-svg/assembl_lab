# oioi, the jointed wire rush of the northern shore: a clump of thin upright stems that arch a little at the tips
import numpy as np,math
def clump(seed,n=95,h=.95,seg=4):
    r=np.random.default_rng(seed);P=[];N=[];C=[];T=[];S=[]
    for i in range(n):
        a=r.random()*6.283;q=.16*math.sqrt(r.random());b=np.array([q*math.cos(a),q*math.sin(a),0]);H=h*(.62+.45*r.random());lean=(.10+.42*r.random()**1.7)*(.4+q*4);w=a+r.normal(0,.5);d=np.array([math.cos(w),math.sin(w),0]);side=np.array([-math.sin(w),math.cos(w),0]);f=r.random()*3.1416;side=side*math.cos(f)+d*math.sin(f);k=len(P);tone=.75+.5*r.random();dry=r.random()**3
        for j in range(seg+1):
            t=j/seg;p=b+np.array([0,0,1])*H*(t-.10*lean*t*t)+d*H*lean*t**2.1;wd=.0034*(1-.75*t**3);nn=np.cross(side,np.array([0,0,1])+d*lean*2*t);nn/=np.linalg.norm(nn)
            for g in(-1,1):P.append(p+side*wd*g);N.append(nn);C.append([t,tone,dry]);S.append([*(side*g),0][:3])
        for j in range(seg):q0=k+j*2;T+=[[q0,q0+1,q0+3],[q0,q0+3,q0+2]]
    return [np.array(x,np.float32) for x in(P,N,C,S)]+[np.array(T,np.int32)]
