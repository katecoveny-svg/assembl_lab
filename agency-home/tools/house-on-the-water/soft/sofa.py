# The sofa, the cushions on it and the throw over its arm, in house metres. The body is foam cut square and covered tight, so it is drawn
# as shapes; everything loose on it is let go and settles (settle.py).
import sys,math,numpy as np
sys.path[:0]=['/home/claude/soft','/home/claude/boat']
import stuffed,settle as Z
F=1.10
def turned(P,lean=0,roll=0,turn=0):
    for a,(i,j) in((lean,(1,2)),(roll,(2,0)),(turn,(0,1))):
        if a:
            c,s=math.cos(math.radians(a)),math.sin(math.radians(a));Q=P.copy();Q[:,i]=P[:,i]*c-P[:,j]*s;Q[:,j]=P[:,i]*s+P[:,j]*c;P=Q
    return P
def foam(w,d,h,r=.030,up=.012,s=.0145,soft=.0025,pucker=.0009,sat=(),seed=1):
    # a block of foam in a tight cover: a slow crown, a little unevenness, and short puckers where it is sewn along the edges
    V,Q,seam,G=stuffed._grid_box(w,d,h,s,r);u,v,k=V[:,0]/(w/2),V[:,1]/(d/2),V[:,2]/(h/2);R=np.random.default_rng(seed);P=V.copy();f=lambda q,n:np.clip(1-np.abs(q)**n,0,1)
    a=R.uniform(0,6.28,12);wob=lambda x,y,e:np.sin(x*4.1+a[e]+1.3*np.sin(y*3.7+a[e+1]))*np.sin(y*5.3+a[e+2])+.5*np.sin(x*9.7+a[e+3])*np.sin(y*8.3+a[e+1])
    top=k>.55;P[:,2]+=np.sign(k)*up*f(u,4)*f(v,4)*(np.abs(k)>.55)+top*soft*wob(V[:,0],V[:,1],0)*f(u,6)*f(v,6);P[:,1]+=np.sign(v)*(np.abs(v)>.97)*(.006*f(k,2)*f(u,8)+soft*.5*wob(V[:,0],V[:,2]*2,4));P[:,0]+=np.sign(u)*(np.abs(u)>.97)*(.005*f(k,2)*f(v,8)+soft*.5*wob(V[:,1],V[:,2]*2,6))
    # puckers run across each sewn edge and die away within two fingers of it
    e1,e2=(d/2-np.abs(V[:,1])),(w/2-np.abs(V[:,0]));p1=np.sin(V[:,0]*137+2.2*np.sin(V[:,0]*11+a[8]))*np.exp(-e1/.030)*(e1>.004);p2=np.sin(V[:,1]*137+2.2*np.sin(V[:,1]*11+a[9]))*np.exp(-e2/.030)*(e2>.004);g=.55+.45*np.sin(V[:,0]*7+V[:,1]*9+a[10]);P[:,2]+=np.sign(k)*(np.abs(k)>.9)*pucker*g*(p1+p2)
    for x,y,m,q in sat:P[:,2]-=top*m*np.exp(-((V[:,0]-x)**2+(V[:,1]-y)**2)/(2*q*q))
    return P,Q,seam,G
PARTS={}
def put(name,c,w,d,h,lean=0,roll=0,turn=0,**k):
    P,Q,S,G=foam(w,d,h,**k);c=np.array(c,float);PARTS[name]=dict(P=turned(P,lean,roll,turn)+c,F=Q,G=G,at=c,lean=lean,roll=roll,turn=turn,local=P);return PARTS[name]
def loose(name,w,h,c,lean,turn=0,roll=0,near=(),key='',**k):
    # lean: how far back from upright. c: the middle of it, just clear of where it will rest
    t=math.radians(90-lean);c=np.array(c,float);L=90-lean
    place=lambda P:turned(P,L,roll,turn)+c
    solids=[(PARTS[n]['P'],PARTS[n]['F']) for n in near];P,Q,S,G=Z.cushion(w,h,place,solids,name+key+str(np.round(c,3))+f'{lean},{turn},{roll}',**k)
    # what it is now, seen from its own middle and its own way round
    at=P.mean(0);q=P-at;loc=q
    for a,(i,j) in((-turn,(0,1)),(-roll,(2,0)),(-L,(1,2))):
        if a:
            co,s=math.cos(math.radians(a)),math.sin(math.radians(a));o=loc.copy();o[:,i]=loc[:,i]*co-loc[:,j]*s;o[:,j]=loc[:,i]*s+loc[:,j]*co;loc=o
    PARTS[name]=dict(P=P,F=Q,G=G,at=at,lean=L,roll=roll,turn=turn,local=loc);return PARTS[name]
SEAT=F+.405
def body():
    put('arm-l',(-.825,1.835,F+.326),1.050,.576,.172,turn=90,lean=90,r=.026,up=.003,soft=.0010,seed=31);put('arm-r',(2.825,1.835,F+.326),1.050,.576,.172,turn=90,lean=90,r=.026,up=.003,soft=.0010,seed=36)
    put('rear',(1.0,2.292,F+.405),3.476,.545,.130,lean=90,r=.026,up=.002,soft=.0010,s=.022,seed=33)
    put('deck',(1.0,1.768,F+.123),3.474,.900,.158,r=.022,up=.002,soft=.0008,s=.022,seed=34)
    W=3.476/3
    for i,(sd,sat) in enumerate(((2,((.10,-.05,.006,.17),)),(5,((-.15,-.08,.012,.18),(.22,.02,.006,.15))),(9,((.05,-.06,.007,.18),)))):put(f'seat{i+1}',(1.0+(i-1)*W,1.758,F+.303),W-.005,.925,.196,seed=sd,sat=sat,r=.032,up=.012)
NEAR=['rear','arm-l','arm-r','seat1','seat2','seat3']
def backs():
    W=3.476/3
    for i,sd in enumerate((21,24,28)):
        loose(f'back{i+1}',W+.05,.615,(1.0+(i-1)*W,2.085,SEAT+.335),13,near=NEAR,seed=sd,fill=.86,s=.0165,gravity=.16,bend=.34,round_=.045);NEAR.append(f'back{i+1}')
def scatter():
    # two in the far corner, a big one and a long one leaning on it, and one at the near end beside the throw
    loose('pillow1',.56,.56,(-.40,1.80,SEAT+.315),20,turn=13,roll=5,near=NEAR,seed=3,fill=.80,s=.0145,gravity=.20,bend=.26,round_=.03);NEAR.append('pillow1')
    loose('pillow2',.56,.34,(-.17,1.555,SEAT+.205),24,turn=5,roll=-3,near=NEAR,seed=8,fill=.90,s=.0140,gravity=.20,bend=.26,round_=.028);NEAR.append('pillow2')
def last():
    loose('pillow3',.50,.50,(2.30,1.80,SEAT+.285),20,turn=-10,roll=-4,near=NEAR,seed=12,fill=.80,s=.0145,gravity=.20,bend=.26,round_=.03);NEAR.append('pillow3')
def throw(yc=1.665,wide=.50,cloth=.585,folds=2.1,s=.014):
    # over the arm: one end lies on the seat, the other hangs down outside, straight
    path=np.array([(2.22,F+.455),(2.45,F+.462),(2.60,F+.50),(2.675,F+.60),(2.715,F+.69),(2.825,F+.725),(2.950,F+.685),(2.985,F+.58),(2.99,F+.44),(2.99,F+.35),(2.99,F+.27)])
    L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]);n=int(L[-1]/s)+1;t=np.linspace(0,L[-1],n);X,H=np.interp(t,L,path[:,0]),np.interp(t,L,path[:,1]);k=9;ker=np.hanning(k+2)[1:-1];ker/=ker.sum();X,H=[np.convolve(np.pad(q,k//2,'edge'),ker,'valid') for q in(X,H)]
    T=np.stack([np.gradient(X),np.gradient(H)],1);T/=np.linalg.norm(T,axis=1,keepdims=True);N=np.stack([-T[:,1],T[:,0]],1);m=int(cloth/s)+1;u=np.linspace(0,1,m);R=np.random.default_rng(4);ph=R.uniform(0,6.28,3)
    P=np.zeros((n,m,3));run=t/L[-1]
    for i in range(n):
        # gathered in the hand: deep folds where it hangs, almost flat where it lies
        a=.004+.013*np.clip((run[i]-.35)/.4,0,1);z=a*(1+np.sin(2*math.pi*folds*u+ph[0]+.8*math.sin(2.2*run[i]+ph[1])+1.1*np.sin(2*math.pi*.9*u+ph[2])));y=np.linspace(0,wide*(1+.10*(1-run[i])),m);y=yc-y.mean()+y+.012*np.sin(5*run[i]+ph[1])
        P[i,:,0]=X[i]+N[i,0]*z;P[i,:,1]=y;P[i,:,2]=H[i]+N[i,1]*z
    solids=[(PARTS[q]['P'],PARTS[q]['F']) for q in('arm-r','seat3','seat2')]
    W=Z.sheet(P,solids,'throw2',frames=70,gravity=.22,bend=.55,stiff=36,friction=55,seed=2,mass=.12);PARTS['throw']=dict(P=W.reshape(-1,3),F=Z.quads(*W.shape[:2]),grid=W);NEAR.append('throw');return W
if __name__=='__main__':
    import time;t=time.time();body();print('body',round(time.time()-t,1),'s')
    if 'b' in sys.argv:backs();print('backs',round(time.time()-t,1),'s')
    if 'c' in sys.argv:scatter();throw();last();print('all',round(time.time()-t,1),'s')
    C=(.62,.58,.52);col={'pillow1':(.52,.30,.27),'pillow2':(.12,.045,.09),'pillow3':(.60,.56,.50),'throw':(.42,.22,.20)};items=[(p['P'],p['F'],col.get(n,C)) for n,p in PARTS.items()]
    Z.view(items,'/tmp/sofa1.jpg',(4.6,-1.3,F+1.35),(1.4,1.8,F+.40),40,W=1200,H=700)
    Z.view(items,'/tmp/sofa2.jpg',(4.3,.1,F+1.15),(2.55,1.75,F+.42),32,W=1000,H=700)
    for n,p in PARTS.items():
        if n[:4] in('back','pill','thro'):print(n,p['P'].min(0).round(3),p['P'].max(0).round(3))
