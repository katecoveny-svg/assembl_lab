# the trees round the end of the flight again, from every point the laser returned, at sixty centimetres
import laspy,numpy as np,glob,cv2
W0,N0=1755520,5921960;E,N=1758401.5,5919012.5;gd=np.load('ground.npy',mmap_mode='r');P=[]
for p in sorted(glob.glob('laz/*.laz')):
    with laspy.open(p) as f:
        h=f.header
        if h.mins[0]>E+75 or h.maxs[0]<E-75 or h.mins[1]>N+75 or h.maxs[1]<N-75:continue
        A=f.read();x=np.array(A.x);y=np.array(A.y);k=np.array(A.classification);m=(np.hypot(x-E,y-N)<70)&(k>=3)&(k<=5);P.append(np.c_[x[m]-W0,N0-y[m],np.array(A.z)[m]])
P=np.concatenate(P);g=np.array([gd[int(b*2),int(a*2)] for a,b in P[:,:2]]);P=P[P[:,2]-g>1.7];g=np.array([gd[int(b*2),int(a*2)] for a,b in P[:,:2]]);s=.6;q=np.floor(P/s).astype(np.int64);k=(q[:,1]*20000+q[:,0])*1000+q[:,2];u,i,c=np.unique(k,return_inverse=True,return_counts=True);C=np.stack([np.bincount(i,P[:,a])/c for a in range(3)],1);G=np.bincount(i,g)/c
print(len(P),'points',len(C),'clumps');np.save('fine.npy',np.c_[C,np.full(len(C),.6),np.zeros(len(C)),C[:,2]-G].astype(np.float32))
