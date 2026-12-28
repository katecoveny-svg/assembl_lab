# where the tussocks and the mob stand. x right, z towards us, metres from the landing place
import numpy as np,cv2
from scipy.ndimage import gaussian_filter,maximum_filter
from scipy.spatial import cKDTree
D='/home/claude/rain/data/';H=np.fromfile(D+'disc.hgt',np.float32).reshape(281,281)
def cub(a,b,c,d,t):return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
def height(x,z):
    u=np.clip(np.asarray(x)+140,1,278-1e-3);v=np.clip(np.asarray(z)+140,1,278-1e-3);i=np.floor(u).astype(int);j=np.floor(v).astype(int);p=u-i;q=v-j;r=lambda k:cub(H[j+k,i-1],H[j+k,i],H[j+k,i+1],H[j+k,i+2],p);return cub(r(-1),r(0),r(1),r(2),q)
if __name__=='__main__':
    a=np.fromfile(D+'disc.rgb',np.uint8).reshape(2048,2048,3).astype(np.float32)/255;a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4);l=a@np.array([.2126,.7152,.0722]);px=280/2048
    k=gaussian_filter(l,1.0)-gaussian_filter(l,5);m=(maximum_filter(k,3)==k)&(k>-.004);yy,xx=np.where(m);x=(xx+.5)*px-140;z=(yy+.5)*px-140;R=np.hypot(x,z);o=R<92;x,z,s=x[o],z[o],k[yy,xx][o];rng=np.random.default_rng(5);x+=rng.uniform(-.06,.06,len(x));z+=rng.uniform(-.06,.06,len(z))
    # thin out any that stand too close
    t=cKDTree(np.c_[x,z]);keep=np.ones(len(x),bool)
    for i in np.argsort(-s):
        if keep[i]:
            for j in t.query_ball_point((x[i],z[i]),.52):
                if j!=i:keep[j]=False
    x,z,s=x[keep],z[keep],s[keep];big=np.clip(.80+s/.03*.22,.62,1.35)*rng.uniform(.86,1.14,len(x))
    # smaller ones between, where the photograph shows only a blur of them
    n=int(np.pi*92**2*2.6);q=np.c_[rng.uniform(-92,92,n),rng.uniform(-92,92,n)];q=q[np.hypot(q[:,0],q[:,1])<92];t=cKDTree(np.c_[x,z]);q=q[t.query(q)[0]>.40];ok=[];g={}
    for p in q:
        c0=(int(p[0]//.42),int(p[1]//.42))
        if all(np.hypot(*(p-o))>.42 for i in(-1,0,1) for j in(-1,0,1) for o in g.get((c0[0]+i,c0[1]+j),[])):g.setdefault(c0,[]).append(p);ok.append(p)
    ok=np.array(ok);big=np.r_[big,rng.uniform(.34,.80,len(ok))];x=np.r_[x,ok[:,0]];z=np.r_[z,ok[:,1]]
    b=cv2.GaussianBlur(a,(0,0),2.2);ci=np.clip(((z+140)/px).astype(int),0,2047),np.clip(((x+140)/px).astype(int),0,2047);c=b[ci]
    print(len(x),'clumps',len(x)/(np.pi*92**2),'a square metre; light on them',c.mean(0));np.savez('grass.npz',x=x,z=z,y=height(x,z),s=big,c=c,rot=rng.uniform(0,2*np.pi,len(x)))
    # the mob, strung out along the slope, heads mostly down and mostly one way
    P=[(0,0)];tries=0;rng=np.random.default_rng(21)
    while len(P)<38 and tries<40000:
        tries+=1;x_=rng.normal(-2,8.5);z_=rng.normal(-6,6.5)
        if np.hypot(x_,z_)>24 or (abs(x_)<1.6 and 0<z_<9):continue
        if min(np.hypot((x_-p[0])*.8,(z_-p[1])*1.15) for p in P)<1.45:continue
        P.append((x_,z_))
    P=np.array(P);n=len(P);turn=np.pi+rng.normal(0,.55,n);turn[rng.random(n)<.14]+=np.pi;turn[0]=np.pi+.06;pose=rng.choice(4,n,p=[.62,.12,.10,.16]);pose[0]=0;sc=.9*rng.uniform(.93,1.07,n);sc[0]=.9
    np.savez('mob.npz',p=P,y=height(P[:,0],P[:,1]),turn=turn,pose=pose,sc=sc,head=rng.uniform(-.7,.7,n),seed=rng.integers(1,1000,n));print(n,'sheep')
    print('slope',height(0,1)-height(0,-1),height(1,0)-height(-1,0))
