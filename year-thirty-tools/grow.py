# grow.py  a pōhutukawa grown a season at a time for thirty years. Shoots only ever lengthen at their ends, so wood stays where it formed and thickens;
# leaves live about four years at the tips and fall when the crown has moved on past them. Metres, z up, years since planting.
import numpy as np,math,sys,time
from scipy.spatial import cKDTree
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
YEARS=31.
# planted stands measured in New Zealand put on 45 cm a year for their first 20 and slow after that, reaching almost 20 m at about 50 (Bergin and Hosking 2006)
def height(t):return .9+20.*(1-np.exp(-.0445*np.maximum(np.asarray(t,float),0)))**1.55-.12*np.clip(-np.asarray(t,float),0,2)
def spread(t):return .37*height(t)          # radius of the crown, for a tree standing on its own (assumed)
def foot(t):return height(t)*(.10+.10*np.clip(np.asarray(t,float)/30,0,1)) # how high the lowest leaves are
LIFE=4.6
def grow(seed=5,full=6800,D=.17,DOMES=46):
    r=np.random.default_rng(seed);t0=time.time();ang=np.array([(1-(i+.5)/DOMES*1.18,i*2.39996+r.normal(0,.2),.24+.10*r.random(),r.random()) for i in range(DOMES)])
    def domes(t):
        R=float(spread(t));H=float(height(t));b=float(foot(t));Hc=(H-b)/1.16;n=int(min(DOMES,7+(DOMES-7)*(R/spread(30))**1.5)) ;pick=np.linspace(0,DOMES-1,n).astype(int) if n<DOMES else np.arange(DOMES);q=ang[pick];z=q[:,0];s=np.where(z>0,np.sqrt(np.maximum(0,1-z*z)),1.);w=1+.13*np.sin(2*q[:,1]+.7)+.08*np.sin(3*q[:,1]+2.1);big=1.+.9*max(0,1-n/DOMES)
        C=np.stack([R*.80*s*w*np.cos(q[:,1]),R*.76*s*w*np.sin(q[:,1]),b+Hc*np.maximum(z,-.06)*.90+.05*Hc],1);return C,q[:,2]*R*big*1.04,R,H
    def area(t):R=spread(t);h=height(t)-foot(t);return 2*np.pi*R*(R*.5+h*.75)
    N=lambda t:full*(area(t)/area(30.))**.92
    X=[];par=[];birth=[];plen=[]
    def put(p,q,b):X.append(np.asarray(p,float));par.append(q);birth.append(b);plen.append(0. if q<0 else plen[q]+float(np.linalg.norm(X[-1]-X[q])));return len(X)-1
    # the young tree as it comes from the nursery: one stem that forks low, as these do
    a0=r.random()*6.28;last=-1
    for j in range(5):last=put([.012*math.sin(j),.012*math.cos(j*1.3),-.25+j*.12],last,-6+j*.3)
    root=last
    for k in range(6):
        a=a0+k*6.283/6+r.normal(0,.22);q=root-int(r.random()*2);le=.42+.30*r.random()
        for j in range(5+int(r.random()*3)):
            t=(j+1)/6;q=put(X[q]+np.array([math.cos(a)*le*.17*(1.25-.5*t),math.sin(a)*le*.17*(1.25-.5*t),.125+.02*r.random()]),q,-4.4+j*.55)
    S=[];dt=.25;t=-1.5
    while t<YEARS:
        C,K,R,H=domes(max(t,-1.));T=max(t,-1.5);m=N(T)/LIFE*dt+max(0,N(T+dt)-N(T));m=int(m)+(r.random()<m-int(m))
        if t<=-1.5:m=int(N(T))
        if m:
            pk=K**2/(K**2).sum();c=r.choice(len(C),m*5,p=pk);q=unit(r.normal(size=(m*5,3)));q=np.where(q[:,2:3]<-.45,q*[1,1,-1],q);p=C[c]+q*K[c][:,None]*(.66+.34*r.random((m*5,1))**.5)*[1,1,.86];d=np.linalg.norm((p[:,None]-C[None])/[1,1,.86],axis=2)/K[None];p=p[((d<.62).sum(1)==0)&(p[:,2]>.18)][:m]
            A=np.array(X);PL=np.array(plen);BI=np.array(birth);tree=cKDTree(A);d,j=tree.query(p,k=min(40,len(A)));cost=d+.30*PL[j]+np.where((p[:,None,2]-A[j][:,:,2])<-.02,.35*d,0);h=j[np.arange(len(p)),cost.argmin(1)]
            for a_,q0 in zip(p,h):
                q0=int(q0);v=a_-X[q0];L=np.linalg.norm(v);n=max(1,int(round(L/D)));tau=t+dt*r.random();b0=birth[q0];q1=q0;up=np.array([0,0,1.])*L*.10
                for k in range(1,n+1):
                    s=k/n;q1=put(X[q0]+v*s+up*4*s*(1-s)*.5+r.normal(0,.012,3)*(k<n),q1,max(b0+.02*k,tau-(1-s)*min(1.6,L*1.1)))
                out=unit(a_-C[np.argmin(np.linalg.norm((a_-C)/K[:,None],axis=1))]);S.append((q1,tau,LIFE*(.72+.56*r.random()),*out))
        t+=dt
    X=np.array(X);par=np.array(par);birth=np.array(birth);n=len(X);S=np.array(S);print('nodes',n,'shoots',len(S),round(time.time()-t0,1),'s')
    # thickness: every stem carries what grows from it
    e=2.3;w=np.zeros(n);dead=np.full(n,-9.);tip=S[:,0].astype(int);np.add.at(w,tip,1.);np.maximum.at(dead,tip,S[:,1]+S[:,2]+1.5)
    for i in range(n-1,-1,-1):
        if par[i]>=0:w[par[i]]+=w[i];dead[par[i]]=max(dead[par[i]],dead[i])
    rad=.0040*np.maximum(w,.5)**(1/e) # 28 cm through at breast height by year 30, for the largest stem: 9.7 mm a year measured
    kids=[[] for _ in range(n)]
    for i in range(n):
        if par[i]>=0:kids[par[i]].append(i)
    # let the kinks settle
    for _ in range(4):
        Y=X.copy()
        for i in range(n):
            if par[i]>=0 and kids[i]:
                k=max(kids[i],key=lambda q:w[q]);g=min(1.,w[k]/max(w[i],1e-9));Y[i]=X[i]*(1-.5*g)+(X[par[i]]+X[k])*.25*g
        X=Y
    big=np.clip(rad/.05,0,1)[:,None]*np.clip((X[:,2:3]-.1)/1.2,0,1);X=X+big*.09*np.stack([np.sin(X[:,2]*2.3+X[:,1]*1.6),np.sin(X[:,0]*2.1+X[:,2]*1.9+1),.4*np.sin(X[:,0]*2.6+X[:,1]*2.4+2)],1)
    return dict(X=X,par=par,birth=birth,rad=rad,dead=dead,kids=kids,S=S,w=w)
def limbs(t,least=.010):
    # stems and branches as lengths, each following its thickest way on. a dead one goes when it is thin enough to have fallen
    X,par,rad,kids,w=t['X'],t['par'],t['rad'],t['kids'],t['w'];o=[];todo=[i for i in range(len(X)) if par[i]<0]
    while todo:
        i=todo.pop();line=[] if par[i]<0 else [par[i]];line.append(i)
        while kids[i]:
            k=sorted(kids[i],key=lambda q:-w[q]);todo+=[q for q in k[1:]];i=k[0];line.append(i)
        o.append(line)
    return [l for l in o if rad[l[min(1,len(l)-1)]]>=least and len(l)>2]
if __name__=='__main__':
    t=grow();L=limbs(t);print('limbs',len(L),sum(map(len,L)),'stem',t['rad'].max())
    for y in(0,1,2,5,10,20,30):
        a=(t['S'][:,1]<=y)&(t['S'][:,1]+t['S'][:,2]>y);p=t['X'][t['S'][a,0].astype(int)];print(y,'height',round(float(height(y)),2),'drawn',p[:,2].max().round(2),'wide',np.ptp(p[:,0]).round(2),'shoots',a.sum())
