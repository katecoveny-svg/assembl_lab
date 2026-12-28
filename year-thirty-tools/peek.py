# peek.py  a quick traced picture of the scene from anywhere, to choose where to stand. python3 peek.py out.jpg age ex  ex,ey,ez tx,ty,tz up [more views]
import sys,math,numpy as np,cv2,ctypes as C,importlib.util
S=importlib.util.spec_from_file_location('lightpy','/home/claude/thirty/make/light.py');light=importlib.util.module_from_spec(S);S.loader.exec_module(light)
def view(e,t,up,w=640,h=400,n=36,seed=1):
    e,t=np.array(e,float),np.array(t,float);f=t-e;f/=np.linalg.norm(f);r=np.cross(f,[0,1,0]);r/=np.linalg.norm(r);u=np.cross(r,f);th=math.tan(math.radians(up/2));x,y=np.meshgrid(((np.arange(w)+.5)/w*2-1)*th*w/h,(1-(np.arange(h)+.5)/h*2)*th);d=f+r*x[...,None]+u*y[...,None];d=light.f4((d/np.linalg.norm(d,axis=-1,keepdims=True)).reshape(-1,3));P=light.f4(np.broadcast_to(e,d.shape));O=np.zeros_like(d);V=np.zeros(len(d),'f4');light.lib.gaze(light.ptr(P),light.ptr(d),len(d),n,C.c_float(.0012),C.c_float(6.),light.ptr(O),light.ptr(V),seed)
    return O.reshape(h,w,3)+V.reshape(h,w,1)*np.array([.55,.75,1.05])
def tone(x,ex):x=np.maximum(x*ex*.62,0);y=np.clip(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0,1);return (np.where(y<.0031,12.92*y,1.055*y**(1/2.4)-.055)*255).astype('u1')
if __name__=='__main__':
    out,ex=sys.argv[1],float(sys.argv[2]);V=[a.split('/') for a in sys.argv[4:]];rows=[]
    for age in sys.argv[3].split(','):
        light.scene(float(age));rows.append(np.hstack([tone(view(*[[float(q) for q in s.split(',')] for s in v[:2]],float(v[2])),ex) for v in V]))
    cv2.imwrite(out,np.vstack(rows)[...,::-1])
