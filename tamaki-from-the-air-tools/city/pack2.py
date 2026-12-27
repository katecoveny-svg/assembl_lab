# the buildings into one small file: outlines as steps from corner to corner, heights in decimetres
import pickle,numpy as np,json,gzip,math,cv2
from shapely.geometry import Point,Polygon
from shapely.strtree import STRtree
from pyproj import Transformer
M=pickle.load(open('mesh2.pkl','rb'))
# the Sky Tower is a model of its own, so only what stands at its foot is kept
SKY={635,1232,8347}
for m in M:
    if m['id'] in SKY:
        zz=lambda l:float(np.median(l[2])) if l[1]!=2 else float(np.median(l[3][1]))
        m['lev']=[l for l in m['lev'] if zz(l)<78];m['top']=max([zz(l) for l in m['lev']] or [m['g0']]);print('tower foot',m['id'],[round(zz(l)) for l in m['lev']])
M=[m for m in M if m['lev']]
def hil(x,y,n=64):
    d=0;s=n//2
    while s:
        rx=int((x&s)>0);ry=int((y&s)>0);d+=s*s*((3*rx)^ry)
        if ry==0:
            if rx:x=n-1-x;y=n-1-y
            x,y=y,x
        s//=2
    return d
EX=pickle.load(open('extras.pkl','rb'))
for i,x in enumerate(EX['X']):M.append(dict(id=0,g0=x['g0'],lev=x['lev'],area=x['area'],c=x['c'],top=0,nom=0,st=x['st'],drop=x['drop'],kind=x['kind']))
M.sort(key=lambda m:hil(min(63,max(0,int(m['c'][0]/68))),min(63,max(0,int(m['c'][1]/68))))) # neighbours sit together in the file
h,w=8080,8640;rf=np.load('roof.npy');gd=np.load('ground.npy');top=np.where(rf>gd+2.2,rf,gd);land_=np.load('land.npy');yy,xx=np.ogrid[0:h,0:w];tw=((xx*.5-1589.5)**2+(yy*.5-1471.7)**2<24**2)&(top>84);top[tw]=48;top[~land_&(rf<=gd+2.2)]=-.55;xi=np.fromfile('ex/id.i32',np.int32).reshape(h,w);xh=np.fromfile('ex/hs.f32',np.float32).reshape(h,w);nsh=30;m_=xi>0;top[m_]=np.where(xi[m_]<=nsh,xh[m_],xh[m_]+gd[m_]);del xh;W0,N0=1755520,5921960
# the towers' neighbours are asked about their own floors, not the ragged picture
for m in M:
    if m.get('tower'):
        for l in sorted(m['lev'],key=lambda l:l[2] if l[2] is not None else 999):cv2.fillPoly(top,[np.round((np.array(l[0].exterior.coords)*2-.5)*16).astype(np.int32)],float(l[2] if l[2] is not None else np.median(l[3][1])),cv2.LINE_8,4)
T=Transformer.from_crs(4326,2193,always_xy=True);NM=[]
for e in json.load(open('names.json'))['elements']:
    t=e['tags'];c=e.get('center')
    if c:E,N=T.transform(c['lon'],c['lat']);NM.append((t['name'],E-W0,N0-N,t.get('building'),t.get('building:levels'),t.get('height')))
import re
O=pickle.load(open('feet2.pkl','rb'));P=[O[m['id']-1][0] if m['id'] else Point(-9e3,-9e3).buffer(.1) for m in M];tree=STRtree(P);named={}
for n in NM:
    k=[int(i) for i in tree.query(Point(n[1],n[2])) if P[i].buffer(.5).contains(Point(n[1],n[2]))]
    if not k:k=[int(tree.nearest(Point(n[1],n[2])))];k=[i for i in k if P[i].distance(Point(n[1],n[2]))<6]
    for i in k[:1]:
        if i not in named or (n[5] and not named[i][5]):named[i]=n
print(len(named),'buildings with a name')
# how each is built. Known towers by name; the rest by how tall and how wide they are
KNOW={'PwC':(4,1),'Commercial Bay':(4,1),'Vero Centre':(4,2),'The Pacifica':(5,1),'Seascape':(5,3),'Metropolis':(2,5),'ANZ Centre':(4,3),'ANZ Building':(4,3),'Deloitte Tower':(4,0),'SAP Tower':(4,2),'Auckland War Memorial Museum':(6,0),'Ferry Building':(7,0),'Auckland Town Hall':(6,1),'Hilton Auckland':(5,0),'The Cloud':(1,0),'Spark Arena':(1,2),'Park Hyatt':(3,2)}
def style(m,i):
    H=m['top']-m['g0'];r=((m['id']*2654435761)>>7)%1000/1000;A=m['area'];n=named.get(i);b=(n[3] if n else '') or ''
    if n and b=='silo':return (8,1)
    if n:
        for k,v in KNOW.items():
            if k.lower() in n[0].lower():return v
    if b in('house','detached','terrace') or (H<11 and A<330):return (0,int(r*6))
    if H<11:return (1,int(r*5))
    if b in('apartments','dormitory','hotel') and H>16:return (5 if r<.6 else 2,int(r*97)%5)
    if H>62:return ((4 if r<.62 else 5 if r<.8 else 3),int(r*89)%5)
    if H>26:return ((4 if r<.30 else 5 if r<.52 else 3 if r<.76 else 2),int(r*89)%6)
    return ((3 if r<.34 else 2 if r<.82 else 4),int(r*89)%6)
def out(x,y):
    i,j=int(x*2),int(y*2);return float(top[min(h-1,max(0,j)),min(w-1,max(0,i))])
B=[];LV=[];XY=[];Z=[];DR=[];TP=[];TR=[];RN=[];names=[];lx=ly=0;hid=0;seen=0
def corner(x,y):
    global lx,ly
    X,Y=round(x*10),round(y*10);XY.append((X-lx,Y-ly));lx,ly=X,Y
for i,m in enumerate(M):
    s,t=m['st'] if 'st' in m else style(m,i);nm=0;fix=m.get('drop')
    if i in named:names.append(named[i][0]);nm=len(names)
    B.append((round(m['g0']*10),len(m['lev']),s,t,nm))
    for a,k,z,V,tri in sorted(m['lev'],key=lambda l:-l[0].area):
        if k==2:rings=[V[0][:V[2]]]
        else:rings=[np.array(a.exterior.coords)[:-1]]
        rings=[r if Polygon(r).exterior.is_ccw else r for r in rings];holes=[np.array(q.coords)[:-1] for q in a.interiors] if k==0 else []
        LV.append((k,len(rings[0]),len(holes),0 if tri is None else len(tri),0 if tri is None else len(V[0])-V[2]))
        for ri,r in enumerate(rings+holes):
            if ri:RN.append(len(r))
            zs=[z]*len(r) if k==0 else list(z) if k==1 else list(V[1][:V[2]])
            if k==0:
                if ri==0:Z.append(round(z*10))
            else:Z.extend(round(q*10) for q in zs)
            for q in r:corner(*q)
            cw=np.sign(sum(r[j-1][0]*r[j][1]-r[j][0]*r[j-1][1] for j in range(len(r)))) or 1
            if ri:cw=-cw
            for j in range(len(r)):
                u,v=r[j],r[(j+1)%len(r)];d=v-u;l=math.hypot(*d)
                if l<.05:DR.append(0);continue
                n=np.array([d[1],-d[0]])/l*cw;k_=max(1,min(8,int(l/3)+1))
                if fix:DR.append(round(fix*10));continue
                o=[min(out(*(u+d*f+n*.9)),out(*(u+d*f+n*1.5))) for f in (np.arange(k_)+.5)/k_];zt=max(zs[j],zs[(j+1)%len(r)]);lo=min(o);seen+=1
                if lo>zt-.35:DR.append(0);hid+=1
                else:DR.append(max(1,round((zt-lo+.7)*10)))
        if k==2:
            X0,Y0=V[0][0]
            for q,zq in zip(V[0][V[2]:],V[1][V[2]:]):TP.append((round((q[0]-X0)*10),round((q[1]-Y0)*10),round(zq*10)))
            TR.extend(tri.ravel().tolist())
print('walls',seen,'hidden',hid,'names',len(names))
def z16(a):a=np.asarray(a,np.int32).ravel();u=((a<<1)^(a>>31)).astype(np.uint16);return (u&255).astype(np.uint8).tobytes()+(u>>8).astype(np.uint8).tobytes()
B=np.array(B,np.int32);LV=np.array(LV,np.int32);XY=np.array(XY,np.int32);TP=np.array(TP,np.int32).reshape(-1,3);TR=np.array(TR,np.int32);Zd=np.diff(np.array(Z,np.int32),prepend=0)
assert np.abs(XY).max()<32767 and TR.max()<256*256,(XY.max(),TR.max())
parts=[('bg',z16(np.diff(B[:,0],prepend=0))),('bn',B[:,1].astype(np.uint8).tobytes()),('bs',(B[:,2]*16+B[:,3]).astype(np.uint8).tobytes()),('bm',z16(B[:,4])),('lk',LV[:,0].astype(np.uint8).tobytes()),('ln',z16(LV[:,1])),('lh',LV[:,2].astype(np.uint8).tobytes()),('lt',z16(LV[:,3])),('lp',z16(LV[:,4])),('rn',z16(RN)),('x',z16(XY[:,0])),('y',z16(XY[:,1])),('z',z16(Zd)),('d',z16(DR)),('tp',z16(TP[:,0])+z16(TP[:,1])+z16(TP[:,2])),('tr',z16(TR))]
hd={'names':names,'parts':[[k,len(b)] for k,b in parts]};j=json.dumps(hd,ensure_ascii=False,separators=(',',':')).encode();raw=len(j).to_bytes(4,'little')+j+b''.join(b for _,b in parts);g=gzip.compress(raw,9,mtime=0);open('town2.bin','wb').write(g);print('raw',len(raw)//1024,'KB packed',len(g)//1024,'KB',{k:len(gzip.compress(b,9))//1024 for k,b in parts})
