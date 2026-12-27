# What there is to see from the house, as one picture for each way of looking and each time of day: how bright it is in every direction.
import os,sys,numpy as np
WORK=os.environ.get('WORK','/tmp/ridge')
def around(name,w=512,h=256):
    f=np.fromfile(f'{WORK}/{name}.bin',np.uint16).reshape(6,256,256,4).view(np.float16).astype(np.float32)[...,:3]
    y,x=np.mgrid[0:h,0:w];a=(x+.5)/w*2*np.pi-np.pi;t=(y+.5)/h*np.pi;d=np.stack([np.sin(a)*np.sin(t),np.cos(t),np.cos(a)*np.sin(t)],-1)   # the middle of the picture looks out to sea
    m=np.abs(d).argmax(-1);s=np.take_along_axis(d,m[...,None],-1)[...,0];face=m*2+(s<0);X,Y,Z=d[...,0],d[...,1],d[...,2];ma=np.abs(s)
    sc=np.choose(face,[-Z,Z,X,X,X,-X]);tc=np.choose(face,[-Y,-Y,Z,-Z,-Y,-Y]);i=np.clip(((sc/ma+1)*128).astype(int),0,255);j=np.clip(((tc/ma+1)*128).astype(int),0,255);return f[face,j,i]
if __name__=='__main__':
    from PIL import Image
    r=[]
    for n in('day-front','day-behind','dusk-front','dusk-behind'):
        e=around(n);print(n,'mean',e.mean((0,1)).round(3),'most',e.max((0,1)).round(2),'up',e[:20].mean((0,1)).round(3),'sea',e[150:170,236:276].mean((0,1)).round(3));r.append((np.clip(e/(1+e*.35),0,1)**(1/2.2)*255).astype(np.uint8))
    Image.fromarray(np.vstack([np.hstack(r[:2]),np.hstack(r[2:])])).save('/tmp/around.jpg',quality=88)
