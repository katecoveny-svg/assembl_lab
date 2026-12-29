#!/usr/bin/env python3
"""Auckland's whole timetable in one small file, for /auckland/buses/.

  curl -sSL -o /tmp/gtfs.zip https://gtfs.at.govt.nz/gtfs.zip
  python3 tools/transit/bake_day.py /tmp/gtfs.zip auckland/buses/data

Contains Auckland Transport data, CC BY 4.0. Nothing is added to it: the lines are thinned to a metre or two in the city (more further out), the
distance of each stop is measured along the thinned line, and the times are the timetable's own, to the second. Heights are the ground's, from the
lab's LINZ height grid, with the Harbour Bridge's road deck laid over it.

day.bin (gzip): u32 length of the head, the head as JSON, then the parts it lists. See timetable.js for how it is read."""
import sys,zipfile,csv,io,json,math,struct,gzip,datetime,collections,os
import numpy as np
SRC,OUT=sys.argv[1:3];HERE=os.path.dirname(os.path.abspath(__file__));LIVE=os.path.join(HERE,'../../auckland/live/')
E0,N0=1757500.,5920300.            # the middle of the city block in tamaki-from-the-air (x east, z south, metres)
z=zipfile.ZipFile(SRC);rd=lambda n:csv.DictReader(io.TextIOWrapper(z.open(n),'utf-8-sig'))
def nztm(lat,lon):
    a=6378137.;f=1/298.257222101;k0=.9996;e2=2*f-f*f;p=math.radians(lat);l=math.radians(lon-173.);s,c,t=math.sin(p),math.cos(p),math.tan(p)
    A0=1-e2/4-3*e2**2/64-5*e2**3/256;A2=3/8*(e2+e2**2/4+15*e2**3/128);A4=15/256*(e2**2+3*e2**3/4);A6=35*e2**3/3072
    m=a*(A0*p-A2*math.sin(2*p)+A4*math.sin(4*p)-A6*math.sin(6*p));nu=a/math.sqrt(1-e2*s*s);rho=a*(1-e2)/(1-e2*s*s)**1.5;psi=nu/rho;w=l
    N=m+nu*s*w*w*c/2+nu*s*w**4*c**3/24*(4*psi**2+psi-t*t)+nu*s*w**6*c**5/720*(8*psi**4*(11-24*t*t)-28*psi**3*(1-6*t*t)+psi**2*(1-32*t*t)-2*psi*t*t+t**4)
    E=nu*w*c*(1+w*w*c*c/6*(psi-t*t)+w**4*c**4/120*(4*psi**3*(1-6*t*t)+psi**2*(1+8*t*t)-2*psi*t*t+t**4))
    return 1600000.+k0*E,10000000.+k0*N
S=lambda h:(lambda a:a[0]*3600+a[1]*60+a[2])(list(map(int,h.split(':'))))
# ---- the days
cal=list(rd('calendar.txt'));exc=collections.defaultdict(list)
for e in rd('calendar_dates.txt'):exc[e['date']].append(e)
sid={c['service_id']:i for i,c in enumerate(cal)}
for l in exc.values():
    for e in l:sid.setdefault(e['service_id'],len(sid))
info=next(rd('feed_info.txt'));D0=datetime.datetime.strptime(info['feed_start_date'],'%Y%m%d').date();D1=datetime.datetime.strptime(info['feed_end_date'],'%Y%m%d').date()
days=(D1-D0).days+1;wide=(len(sid)+7)//8;bits=bytearray(days*wide)
for d in range(days):
    t=D0+datetime.timedelta(d);s=t.strftime('%Y%m%d');w=['monday','tuesday','wednesday','thursday','friday','saturday','sunday'][t.weekday()];on={c['service_id'] for c in cal if c[w]=='1' and c['start_date']<=s<=c['end_date']}
    for e in exc[s]:(on.add if e['exception_type']=='1' else on.discard)(e['service_id'])
    for v in on:bits[d*wide+(sid[v]>>3)]|=1<<(sid[v]&7)
# ---- the lines on the ground
trips={t['trip_id']:t for t in rd('trips.txt')};routes={r['route_id']:r for r in rd('routes.txt')};stops={s['stop_id']:s for s in rd('stops.txt')}
raw=collections.defaultdict(list)
for r in rd('shapes.txt'):raw[r['shape_id']].append((int(r['shape_pt_sequence']),float(r['shape_pt_lat']),float(r['shape_pt_lon']),float(r['shape_dist_traveled'] or 0)))
gm=json.load(open(LIVE+'data/ground-height.json'));gh=np.frombuffer(open(LIVE+'data/ground-height.bin','rb').read(),dtype='<i2')
def ground(x,z_):
    # bilinear in the lab's grid; past its edge, the nearest edge
    u=(x+E0-gm['nztmBox']['minX'])/gm['stepMetres'];v=(gm['nztmBox']['maxY']-(N0-z_))/gm['stepMetres'];W,H=gm['width'],gm['height'];u=min(max(u,0),W-1.001);v=min(max(v,0),H-1.001);i,j=int(u),int(v);a,b=u-i,v-j;q=lambda p,r:gh[r*W+p]/10.
    return max(0,(q(i,j)*(1-a)+q(i+1,j)*a)*(1-b)+(q(i,j+1)*(1-a)+q(i+1,j+1)*a)*b)
# The road deck of the Harbour Bridge (auckland/live/landmarks-data.mjs), moved into this frame.
BR=dict(x=-3662.7+1759296-E0,z=-1720.5-(5920704-N0),rot=1.0642);DECK=[(-510,15.2),(-480,15.7),(-420,19.6),(-360,24.5),(-300,28.0),(-240,33.0),(-180,37.4),(-120,40.8),(-60,43.0),(0,43.75),(60,43.0),(120,40.8),(180,37.4),(240,33.0),(300,28.0),(360,24.5),(420,19.6),(480,15.7),(510,15.2)]
def deck(x,z_):
    ux,uz=math.cos(BR['rot']),-math.sin(BR['rot']);dx,dz=x-BR['x'],z_-BR['z'];s,t=dx*ux+dz*uz,-dx*uz+dz*ux
    return float(np.interp(s,*zip(*DECK))) if abs(s)<=510 and abs(t)<=40 else None
def thin(p,tol):
    # Douglas-Peucker, closer in the city than out of it
    keep=np.zeros(len(p),bool);keep[0]=keep[-1]=True;st=[(0,len(p)-1)]
    while st:
        a,b=st.pop()
        if b-a<2:continue
        d=p[b]-p[a];L=np.hypot(*d);q=p[a+1:b]-p[a];e=np.abs(q[:,0]*d[1]-q[:,1]*d[0])/L if L>1e-6 else np.hypot(q[:,0],q[:,1]);e=e/tol[a+1:b];k=int(e.argmax())
        if e[k]>1:k+=a+1;keep[k]=True;st+=[(a,k),(k,b)]
    return keep
# ---- every way a trip is run
P=collections.defaultdict(list)
for r in rd('stop_times.txt'):P[r['trip_id']].append((int(r['stop_sequence']),S(r['arrival_time']),S(r['departure_time']),r['stop_id'],float(r['shape_dist_traveled'] or 0)))
lines={};pats={};TR=collections.defaultdict(list);used=set()
for tid,l in P.items():
    t=trips[tid]
    if t['shape_id'] not in raw:continue
    l.sort();b=l[0][2];sh=t['shape_id'];k=(sh,t['route_id'],t['trip_headsign'],tuple(x[3] for x in l),tuple(round(x[4],3) for x in l));lines.setdefault(k,len(lines));times=tuple((x[1]-b,x[2]-b) for x in l);times=((0,0),)+times[1:]
    TR[pats.setdefault((lines[k],times),len(pats))].append((b,sid[t['service_id']]));used.add(sh)
lk=sorted(lines,key=lambda k:(k[1],k[0],k[2]));LN={lines[k]:i for i,k in enumerate(lk)};shapes=sorted(used);SI={s:i for i,s in enumerate(shapes)}
sn,sx,sz,sy=[],[],[],[];far={}
for s in shapes:
    r=sorted(raw[s]);p=np.array([nztm(a,b) for _,a,b,_ in r]);p=np.stack([p[:,0]-E0,N0-p[:,1]],1);d=np.array([x[3] for x in r])
    ok=np.r_[True,np.hypot(*np.diff(p,axis=0).T)>.4];p,d=p[ok],d[ok]
    if len(p)<2:p=np.vstack([p,p+[[1,0]]]);d=np.r_[d,d+.001]
    near=np.hypot(np.maximum(0,np.abs(p[:,0]-180)-2160),np.maximum(0,np.abs(p[:,1]-360)-2020));k=thin(p,1.2+near*.0022);q=np.round(p[k]*2)/2
    along=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];full=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];far[s]=(d,np.interp(full,full[k],along))
    y=[deck(a,b) if deck(a,b) is not None else ground(a,b) for a,b in q]
    sn.append(len(q));sx.append(q[:,0]);sz.append(q[:,1]);sy.append(np.array(y))
zig=lambda v:(lambda v:np.where(v>=0,v*2,-v*2-1))(np.asarray(v,dtype=np.int64))
def two(v):v=zig(v);assert v.max(initial=0)<65536,v.max();v=v.astype('<u2');b=v.view(np.uint8).reshape(-1,2);return b[:,0].tobytes()+b[:,1].tobytes()
def step(v,k):
    # each line starts again from where the last one ended, so the numbers stay small; the first jump of each is kept apart
    first=[];o=[]
    for a in v:q=np.round(a*k).astype(np.int64);first.append(q[0]);o.append(np.diff(q))
    return np.array(first,dtype='<i4').tobytes(),two(np.concatenate(o))
names={};stopid={}
def name(s):
    n=stops[s]['stop_name'].strip();return names.setdefault(n,len(names))
heads={};rts={}
ln=[];lst=[];lsd=[]
for k in lk:
    s,rt,hd,st,di=k;d,al=far[s];r=routes[rt];key=(r['route_short_name'],int(r['route_type']),r['route_long_name']);ln.append((SI[s],rts.setdefault(key,len(rts)),heads.setdefault(hd.strip(),len(heads)),len(st)))
    m=np.interp(di,d,al);m=np.maximum.accumulate(np.round(m/2));m[0]=max(0,m[0]);lst+= [name(x) for x in st];lsd+=[m[0]]+list(np.diff(m))
pl=sorted(((LN[k[0]],k[1],TR[i]) for k,i in pats.items()),key=lambda q:(q[0],sum(b for _,b in q[1]),min(q[2])))
pi=[];pr=[];pd=[];tn=[];tb=[];ts=[];prev=None
for li,t,tr in pl:
    run=np.array([t[i][0]-t[i-1][1] for i in range(1,len(t))]);dw=[b-a for a,b in t[1:]];base=prev[1] if prev and prev[0]==li else np.full(len(run),60);pi.append(li);pr+=list(run-base);pd+=dw;prev=(li,run);tr.sort();tn.append(len(tr));last=0
    for b,s in tr:m=b//60;tb.append(m-last);last=m;ts.append(s)
parts=[('days',bytes(bits)),('sn',two(sn)),*zip(('sx0','sx'),step(sx,2)),*zip(('sz0','sz'),step(sz,2)),*zip(('sy0','sy'),step(sy,2)),('ls',two([a for a,*_ in ln])),('lr',two([a for _,a,*_ in ln])),('lh',two([a for *_,a,_ in ln])),('ln',two([a for *_,a in ln])),('lst',two(lst)),('lsd',two(np.array(lsd,dtype=int))),('pi',two(np.diff(pi,prepend=0))),('pr',two(pr)),('pd',two(pd)),('tn',two(tn)),('tb',two(tb)),('ts',two(ts)),
 ('names','\n'.join(names).encode()),('heads','\n'.join(heads).encode()),('routes','\n'.join(f'{a}\t{b}\t{c}' for a,b,c in rts).encode())]
head=json.dumps(dict(from_=D0.isoformat(),days=days,wide=wide,feed=info['feed_version'],source='Auckland Transport GTFS (static), https://gtfs.at.govt.nz/gtfs.zip',licence='Contains Auckland Transport data, CC BY 4.0',parts=[(n,len(b)) for n,b in parts]),separators=(',',':')).encode()
body=struct.pack('<I',len(head))+head+b''.join(b for _,b in parts);os.makedirs(OUT,exist_ok=True);gz=gzip.compress(body,9,mtime=0);open(os.path.join(OUT,'day.bin'),'wb').write(gz)
print(len(shapes),'shapes',sum(sn),'corners',len(ln),'lines',len(pl),'patterns',len(tb),'trips',len(names),'stops by name',len(rts),'routes',len(sid),'services',days,'days');print('raw',len(body),'packed',len(gz))
for n,b in parts:print(f'  {n:7}{len(b):9}{len(gzip.compress(b,9)):9}')
