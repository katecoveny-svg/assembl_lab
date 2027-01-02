# The small things of the house, each as the few numbers it is made from, for showcase/moonrise/forms.js to make as finely as they are looked at.
#   python3 list.py     -> forms.json (what there is) and old.npz (the plain versions in the house's own file that these take the place of)
import sys,json,math,os,numpy as np
sys.path[:0]=['/home/claude/lounge','/home/claude/house'];HERE='/home/claude/near/';os.makedirs(HERE,exist_ok=True)
import house,everyday as E,scene
from kit import parts
import lounge as L
FIN={**scene.FIN,**E.FIN_EXTRA}
# which finish of the browser's (near.js) each of the house's own finishes is drawn with
SKIN={'ceramic':'glaze','clay':'clay','bisque':'bisque','fruit':'peel','print':'board','brass':'metal','black':'metal','bronze':'metal','oak':'wood','walnut':'wood','leaf':'stem','log':'soil','leather':'strap','glassware':'wax','cloth':'cord','puka':'leaf'}
thing={(k,i):n for n,q in E.THINGS.items() for k,i in q}
CEIL=4.1;FORMS=[];OLD=[]
# Five vases, each thrown as a potter would: a foot, a belly that turns without a corner, a neck, a lip with some thickness, and an inside.
POTS=[[(0,.003),(.034,.003),(.037,0),(.041,.002),(.058,.018),(.0725,.048),(.0745,.072),(.066,.100),(.044,.124),(.024,.142),(.0185,.160),(.0195,.184),(.0265,.1965),(.0255,.199),(.0225,.197),(.0160,.184),(.0150,.160),(0,.140)],
[(0,.003),(.038,.003),(.041,0),(.046,.002),(.060,.022),(.071,.060),(.0755,.100),(.072,.138),(.060,.164),(.050,.176),(.0485,.186),(.0525,.1945),(.0510,.1975),(.0475,.195),(.0445,.184),(.046,.172),(0,.150)],
[(0,.003),(.048,.003),(.0515,0),(.056,.003),(.0605,.014),(.0625,.050),(.0625,.098),(.0605,.124),(.050,.143),(.031,.153),(.0235,.161),(.0220,.176),(.0250,.1905),(.0240,.1935),(.0210,.191),(.0180,.176),(0,.155)],
[(0,.003),(.036,.003),(.039,0),(.044,.002),(.064,.022),(.0735,.050),(.068,.080),(.048,.100),(.0365,.110),(.0395,.126),(.0420,.142),(.0355,.160),(.0240,.172),(.0205,.184),(.0230,.196),(.0220,.199),(.0190,.196),(.0165,.184),(0,.165)],
[(0,.003),(.032,.003),(.035,0),(.039,.002),(.045,.020),(.055,.062),(.0655,.108),(.0715,.142),(.068,.166),(.052,.182),(.0395,.188),(.0385,.1935),(.0365,.1955),(.0345,.193),(.0345,.186),(0,.165)]]
def take(k,i,v,r):
    # is this one of the small things, near enough to be looked at closely?
    if k not in SKIN or r is None:return False
    n=thing.get((k,i));c=v.mean(0) if len(v) else r['at'][:,3]
    if c[2]>CEIL or L.gone(k,c) or k.startswith('book_') and c[2]>1.6:return False
    if r['op'] in('gone','heart','book','pages','frond') or not len(v):return True
    size=np.ptp(v,axis=0).max()
    if r['op']=='block':return n is not None and size<1.05 and k!='cloth'
    if k=='cloth':return False                                   # fringes, which hang from cloth that stays as it is
    if k=='log' and n is None:return r['op']=='tube' and False    # the firewood has a finish of its own
    return size<(3.2 if r['op']=='tube' and k in('brass','black') else 1.7)
SKIN.update({f'book_{x}':'board' for x in 'abcde'})
for k,p in parts.items():
    if not p:continue
    col=np.array(FIN[k][0]) if k in FIN else None
    for i,(v,f,r) in enumerate(zip(p.v,p.f,p.r)):
        if not take(k,i,v,r):continue
        if len(v):t=np.array([(q[0],q[j],q[j+1]) for q in f for j in range(1,len(q)-1)]);OLD.append((k,v[t-(t.min() if False else sum(len(x) for x in p.v[:i]))]))
        if r['op']=='gone':continue
        q={a:b for a,b in r.items() if a!='at'}
        if q['op']=='lathe' and len(q['prof'])==6 and abs(q['prof'][1][0]-.05)<1e-6 and abs(q['prof'][2][0]-.075)<1e-6:q['prof']=POTS[len(FORMS)%5]      # the plain vases on the shelves were all one shape
        q['at']=r['at'];q['skin']='leaf' if r['op'] in('heart','greens') else 'stem' if r['op'] in('brush','frond') else 'photo' if r['op']=='pages' else 'card' if r['op']=='block' and SKIN[k]=='board' else SKIN[k];q['tone']=(np.array(r['tone'])*col).tolist()
        for n_ in('tones','tip'):
            if n_ in q:q[n_]=(np.array(q[n_])*col).tolist()
        c_=r['at'][:,3];q['rough'],q['metal']=FIN[k][1],float(k in('brass','black','bronze'));q['in']=thing.get((k,i),'the house')
        if q['op']=='book' and q['in']=='the house':q['lit']=2       # the three on the coffee table
        if q['in']=='on the coffee table' and k in('black','glassware'):q['ghost']=1      # wires too fine for any stored light to hold their shadow: near.js draws it
        FORMS.append(q)
# Lamps glow, so no light is traced on them: only their shapes are made again. The shade over the sofa is spun metal, with a rolled rim and a white inside.
GLOWS=[];LIT=[]
for k in('shade','bulb'):
    p=parts[k]
    for i,(v,f,r) in enumerate(zip(p.v,p.f,p.r)):
        if r is None or not len(v) or v.mean(0)[2]>CEIL:continue
        b=sum(len(x) for x in p.v[:i]);t=v[np.array([(q[0],q[j],q[j+1]) for q in f for j in range(1,len(q)-1)])-b];q=dict(op=r['op'],at=np.asarray(r['at'],float).copy(),prof=r['prof'],glow=k,tone=[1,1,1])
        if abs(v.mean(0)[0]-2.1)<.1:
            # storey.py made this one smaller than house.py did, about the point it hangs from
            hang,by=np.array([2.1,1.45,3.18]),np.array([.74,.74,.80] if k=='shade' else [.8,.8,.8]);t=hang+(t-hang)*by;q['at'][:,3]=hang+(q['at'][:,3]-hang)*by;q['prof']=[(x*by[0],z*by[2]) for x,z in r['prof']]
            if k=='shade':
                H=.192;o=[(.1855*math.cos(t_*1.42)**.80,H*math.sin(t_*1.5708)) for t_ in np.linspace(0,1,15)];w=.0020;q.update(prof=o+[(.022,H+.0003),(.020,H-w)]+[(max(.015,x-w),z-w*(z/H)) for x,z in o[::-1]]+[(.1834,-.0011),(.1846,-.0014),(.1855,0)],tones=[[1,1,1]]*(len(o)+1)+[[0,0,0]]*(len(o)+1)+[[0,0,0],[1,1,1],[1,1,1]])
        if k=='shade' and abs(v.mean(0)[0]-5.02)<.1:
            # The paper lantern: paper drawn tight over a hoop every four and a half centimetres, a little slack between them.
            f_=lambda t:.185*(.40+.60*math.sin(math.pi*(.06+.88*t))**.62);H_=.56;q['prof']=[(f_(0)*.94,-.002)]+[(f_(t_)+.0030*abs(math.sin(math.pi*12*t_))**.8,H_*t_) for t_ in np.linspace(0,1,73)]+[(f_(1)*.80,H_+.003),(f_(1)*.78,H_-.004)];q['fine']=1
        LIT.append((k,t))
        q['at']=q['at'].reshape(-1).tolist();GLOWS.append(q)
# the books on the shelves, standing where lounge.py stood them
for i,((x0,x1,y0,y1,z0,z1,t,at),c) in enumerate(zip(L.BOOKS,L.COVERS)):
    a,b,w,h=math.cos(t),math.sin(t),x1-x0,z1-z0;low=min(0,w*b,h*a,w*b+h*a);M=np.array([[a,0,-b,x0+at+w/2*a],[0,1,0,y0],[b,0,a,z0+w/2*b-low]])
    FORMS.append(dict(op='book',at=M,size=[w,y1-y0,h],hard=bool(w>.017),open=False,seed=((i*97+31)%251)/250.,skin='board',tone=list(map(float,c)),rough=.62,metal=0.,**{'in':'the books'}))
# The seats of the sofa lie on its base and side by side, and between them you could see straight through. This is what they lie on and against.
# No light was found in there, so it is given a little: a seam between two cushions is deep brown, not black.
for c,sz,l in(((1.0,1.761,L.F+.203),[3.46,.877,.046],.15),((1.0,1.772,L.F+.290),[3.46,.868,.150],.10)):FORMS.append(dict(op='block',at=np.concatenate([np.eye(3),np.array(c).reshape(3,1)],1),size=sz,r=.004,skin='felt',tone=[.50,.46,.41],rough=.95,metal=0.,given=[l*1.25,l*.70,l*.38],**{'in':'the sofa'}))
# The lamp over the sofa hangs from its arm by a turned brass cap. (Its shade glows, so it is made in near.js, where the glow is.)
FORMS.append(dict(op='lathe',at=np.array([[1,0,0,2.1],[0,1,0,1.45],[0,0,1,L.F+2.070]]),prof=[[0,0],[.030,0],[.034,.004],[.033,.012],[.020,.020],[.0165,.030],[.0165,.046],[.010,.052],[0,.052]],skin='metal',tone=[.62,.42,.18],rough=.28,metal=1.,**{'in':'the lamp'}))
def plain(x):
    if isinstance(x,np.ndarray):return plain(x.tolist())
    if isinstance(x,(list,tuple)):return [plain(y) for y in x]
    if isinstance(x,(float,np.floating)):return round(float(x),5) if abs(x)>=1e-5 else 0
    return bool(x) if isinstance(x,np.bool_) else int(x) if isinstance(x,np.integer) else x
for q in FORMS:q['at']=plain(np.asarray(q['at']).reshape(-1))
json.dump([plain(q) if not isinstance(q,dict) else {a:plain(b) for a,b in q.items()} for q in FORMS],open(HERE+'forms.json','w'),separators=(',',':'))
names=sorted({k for k,_ in OLD});np.savez_compressed(HERE+'old.npz',**{k:np.concatenate([t for n,t in OLD if n==k]) for k in names})
json.dump([{a:plain(b) for a,b in q.items()} for q in GLOWS],open(HERE+'glows.json','w'),separators=(',',':'));np.savez_compressed(HERE+'lit.npz',**{k:np.concatenate([t for n,t in LIT if n==k]) for k in('shade','bulb')})
import collections;print(len(GLOWS),'lamps');print(len(FORMS),'forms',os.path.getsize(HERE+'forms.json')//1024,'KB',collections.Counter((q['in'],q['op']) for q in FORMS).most_common(60));print({k:sum(len(t) for n,t in OLD if n==k) for k in names})
