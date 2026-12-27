import laspy,numpy as np,ctypes,glob,time
from concurrent.futures import ThreadPoolExecutor
W0,S0,E0,N0=1755520,5917920,1759840,5921960;h,w=8080,8640;gd=np.load('ground.npy').astype(np.float32,order='C').copy();V=ctypes.CDLL('/tmp/city/vox.so');V.vox.restype=ctypes.c_long
c=lambda a,t:a.ctypes.data_as(ctypes.POINTER(t));D=ctypes.c_double;I=ctypes.c_int
br=np.full((h,w),-99,np.float32);un=np.full((h,w),-99,np.float32);T={1.0:[],2.3:[],3.3:[],4.8:[]};one=[];t0=time.time()
def top(a,x,y,z):
    i=((N0-y)*2).astype(int);j=((x-W0)*2).astype(int);k=(i>=0)&(j>=0)&(i<h)&(j<w);i,j,z=i[k],j[k],z[k];o=np.argsort(z);a[i[o],j[o]]=np.maximum(a[i[o],j[o]],z[o])
def tile(p):
    A=laspy.read(p);x=np.array(A.x,np.float64);y=np.array(A.y,np.float64);z=np.array(A.z,np.float64);k=np.array(A.classification,np.uint8);return p,x,y,z,k,np.array(A.return_number,np.uint8),np.array(A.intensity,np.uint16)
for p in sorted(glob.glob('laz/*.laz')):
    p,x,y,z,k,rn,it=tile(p);m=k==17;top(br,x[m],y[m],z[m]);m=(k==1)&(z<200);top(un,x[m],y[m],z[m]);x0=np.floor(x.min())-W0;y0=N0-np.ceil(y.max());dx=x.max()-W0-x0;dy=N0-y.min()-y0
    for s in T:
        if s==1.0 and not(x.min()-160<1758401<x.max()+160 and y.min()-160<5919012<y.max()+160):continue
        nx,ny,nz=int(dx/s)+2,int(dy/s)+2,int(48/s)+1;o=np.zeros((4000000 if s<2 else 1500000,5),np.float32);n=V.vox(c(x,D),c(y,D),c(z,D),c(k,ctypes.c_uint8),ctypes.c_long(len(x)),c(gd,ctypes.c_float),w,h,D(W0),D(N0),D(x0),D(y0),nx,ny,nz,D(s),c(o,ctypes.c_float),ctypes.c_long(len(o)));T[s].append(o[:n].copy())
    m=(np.hypot(x-1758401.5,y-5919012.5)<16)
    if m.any():one.append(np.c_[x[m]-W0,N0-y[m],z[m],k[m],rn[m],it[m]])
for s in T:a=np.concatenate(T[s]);np.save(f'vox_{s}.npy',a);print(s,len(a))
np.save('bridge.npy',br);np.save('un.npy',un);np.save('one.npy',np.concatenate(one));print((br>-50).sum()*.25,'m2 of bridge',round(time.time()-t0),'s')
