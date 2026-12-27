import laspy,numpy as np,ctypes,glob,time
from numpy.ctypeslib import ndpointer as P
W0,S0,E0,N0=1755520,5917920,1759840,5921960;PX=.5;w=int((E0-W0)/PX);h=int((N0-S0)/PX)
L=ctypes.CDLL('/tmp/city/ras.so');f=np.float32
G={k:np.full((h,w),v,t) for k,v,t in(('g',0,f),('gn',0,f),('b',-99,f),('bl',999,f),('bn',0,np.uint16),('v',-99,f),('vn',0,np.uint16),('o',-99,f),('inten',0,f))}
c=lambda a,t:a.ctypes.data_as(ctypes.POINTER(t));t0=time.time();tot=0;cl={}
for p in sorted(glob.glob('/tmp/city/laz/*.laz')):
    A=laspy.read(p);x=np.array(A.x,np.float64);y=np.array(A.y,np.float64);z=np.array(A.z,np.float64);k=np.array(A.classification,np.uint8);rn=np.array(A.return_number,np.uint8);nr=np.array(A.number_of_returns,np.uint8);I=np.array(A.intensity,np.uint16);tot+=len(x)
    for a,b in zip(*np.unique(k,return_counts=True)):cl[int(a)]=cl.get(int(a),0)+int(b)
    L.add(c(x,ctypes.c_double),c(y,ctypes.c_double),c(z,ctypes.c_double),c(k,ctypes.c_uint8),c(rn,ctypes.c_uint8),c(nr,ctypes.c_uint8),c(I,ctypes.c_uint16),ctypes.c_long(len(x)),ctypes.c_double(W0),ctypes.c_double(N0),ctypes.c_double(PX),w,h,c(G['g'],ctypes.c_float),c(G['gn'],ctypes.c_float),c(G['b'],ctypes.c_float),c(G['bl'],ctypes.c_float),c(G['bn'],ctypes.c_uint16),c(G['v'],ctypes.c_float),c(G['vn'],ctypes.c_uint16),c(G['o'],ctypes.c_float),c(G['inten'],ctypes.c_float))
print(tot/1e6,'million points',cl,round(time.time()-t0),'s')
for k,a in G.items():np.save(f'/tmp/city/grid_{k}.npy',a)
