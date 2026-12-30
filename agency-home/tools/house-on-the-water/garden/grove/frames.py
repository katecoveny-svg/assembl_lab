# a place and the way it faces, as one matrix (y out along the twig, z its upper side)
import numpy as np
def _u(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def frame(loc,y,z,sc=1.):
    y=_u(np.asarray(y,float));z=np.asarray(z,float);z=_u(z-y*np.dot(z,y));x=np.cross(y,z);m=np.eye(4);m[:3,:3]=np.stack([x,y,z],1)*sc;m[:3,3]=loc;return m
