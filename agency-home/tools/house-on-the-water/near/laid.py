# The table laid for dinner, made finely like the rest (list.py), without tracing their light again: the plain versions were lit
# in this same room, corner by corner, so each new crossing takes the light of the plain corners nearest to it that look the same way.
#   python3 laid.py     (after list.py, points.mjs and light.py)     -> laid/: the same files as near/ has, with these added on the end. Then NEAR=.../laid/ python3 pack.py
import sys,json,math,os,gzip,subprocess,shutil,numpy as np
sys.path[:0]=['/home/claude/lounge','/home/claude/house'];HERE='/home/claude/near/';TO=HERE+'laid/';os.makedirs(TO,exist_ok=True);ME=os.path.dirname(os.path.realpath(__file__));D=os.path.join(ME,'../../../showcase/moonrise/house/');sys.path.append(os.path.join(ME,'..'))
import house,everyday as E,dinner,scene
from kit import parts
from scipy.spatial import cKDTree as KD
FIN={**scene.FIN,**E.FIN_EXTRA,**dinner.FIN_DINNER}
SKIN={'d_plate':'glaze','d_linen':'cloth','d_crust':'berry','d_bottle':'berry','d_wood':'wood','d_leaf':'leaf'}
FEET=dinner.feet();FORMS=[];WHO=[]
for k in SKIN:
    p=parts[k];col=np.array(FIN[k][0]);at=np.concatenate([[0],np.cumsum([len(v) for v in p.v])]).astype(int)
    for i,(v,f,r) in enumerate(zip(p.v,p.f,p.r)):
        if r is None:continue
        if r['op']=='gone':continue
        q={a:b for a,b in r.items() if a!='at'};q['at']=r['at'];q['skin']={'loaf':'crust'}.get(r['op'],r.get('skin',SKIN[k]));t=np.array(r['tone'],float);q['tone']=(t*col).tolist()
        for n in('tones',):
            if n in q:q[n]=(np.array(q[n])*col).tolist()
        for n in('rim','pale'):
            if n in q:q[n]=(np.array(q[n])*col).tolist()
        q['rough'],q['metal']=({'d_bottle':.07,'d_crust':.16}.get(k,FIN[k][1])),0.;q['in']='laid'
        q['foot']=[round(float(x),4) for x in FEET[k][at[i]]]      # the foot of the piece it belongs to, and when that is set down
        FORMS.append(q);WHO.append(k)
def plain(x):
    if isinstance(x,np.ndarray):return plain(x.tolist())
    if isinstance(x,dict):return {a:plain(b) for a,b in x.items()}
    if isinstance(x,(list,tuple)):return [plain(y) for y in x]
    if isinstance(x,(float,np.floating)):return round(float(x),5) if abs(x)>=1e-5 else 0
    return bool(x) if isinstance(x,np.bool_) else int(x) if isinstance(x,np.integer) else x
for q in FORMS:q['at']=np.asarray(q['at']).reshape(-1)
FORMS=plain(FORMS);json.dump(FORMS,open(TO+'mine.json','w'));subprocess.check_call(['node',ME+'/points.mjs',TO+'mine.json',TO+'mine.bin',TO+'mine-points.json'])
A=json.load(open(TO+'mine-points.json'));n=A['points'];raw=open(TO+'mine.bin','rb').read();P,N,C=(np.frombuffer(raw,np.float32,n*3,i*n*12).reshape(n,3) for i in range(3));I=np.frombuffer(raw,np.uint32,A['corners'],n*36)
# --- the light the plain ones were given, as the page keeps it ------------------------------------------------------------------------------------
import fold
def unfold(b,lists):
    b=bytearray(b)
    for o,m,c,w in lists:
        p=np.frombuffer(bytes(b[o:o+m*c*w]),np.uint8).reshape(c,w,m).astype(np.uint32);z=sum(p[:,j]<<(8*j) for j in range(w));d=(z>>1).astype(np.int64)^-(z&1).astype(np.int64);v=(np.cumsum(d,1)&((1<<(8*w))-1)).T;b[o:o+m*c*w]=v.astype({1:np.uint8,2:np.uint16,4:np.uint32}[w]).tobytes()
    return bytes(b)
H=json.load(open(D+'house.json'));T=json.load(open(D+'table.json'));b=unfold(gzip.open(D+'table.pack').read(),T['fold']);LIT={}
for f in T['finishes']:
    if f['name'] in SKIN:
        g=lambda k,t,d=4:np.frombuffer(b,t,f['count']*d,f[k]).reshape(-1,d)[:,:3].astype(float);v=g('pos',np.int16)*T['scale']+np.array(T['origin']);w=g('nor',np.int8)/127
        LIT[f['name']]=(np.stack([v[:,0],-v[:,2],v[:,1]],1),np.stack([w[:,0],-w[:,2],w[:,1]],1),(g('sky',np.uint8)/255)**2*H['corner']['sky'],(g('lamp',np.uint8)/255)**2*H['corner']['lamp'])
sky=np.zeros((n,3));lamp=np.zeros((n,3));worst={}
for f,o,k,nu,nv in A['about']:
    name=WHO[f];V,W,s,l=LIT[name];size=.016;tree=LIT.setdefault(name+'*',KD(np.concatenate([V,W*size],1)));d,j=tree.query(np.concatenate([P[o:o+k],N[o:o+k]*size],1),k=5);w=1/(d+.0015)**2;w/=w.sum(1,keepdims=True)
    sky[o:o+k]=(s[j]*w[...,None]).sum(1);lamp[o:o+k]=(l[j]*w[...,None]).sum(1);worst[name]=max(worst.get(name,0),float(np.percentile(d[:,0],95)))
print('how far the borrowed light came from, mm',{k:round(v*1e3,1) for k,v in worst.items()})
# --- all of it together ----------------------------------------------------------------------------------------------------------------------------
B=json.load(open(HERE+'points.json'));m=B['points'];raw=open(HERE+'points.bin','rb').read();old=[np.frombuffer(raw,np.float32,m*3,i*m*12).reshape(m,3) for i in range(3)];J=np.frombuffer(raw,np.uint32,B['corners'],m*36);F=json.load(open(HERE+'forms.json'))
open(TO+'points.bin','wb').write(b''.join(np.concatenate([a,b]).astype(np.float32).tobytes() for a,b in zip(old,(P,N,C)))+np.concatenate([J,I+m]).astype(np.uint32).tobytes())
json.dump({'points':m+n,'corners':len(J)+len(I),'about':B['about']+[[f+len(F),o+m,k,a,b] for f,o,k,a,b in A['about']]},open(TO+'points.json','w'));json.dump(F+FORMS,open(TO+'forms.json','w'),separators=(',',':'))
L=np.load(HERE+'light.npz');TINT=np.array([1.035,1.01,.95]);np.savez(TO+'light.npz',sky=np.concatenate([L['sky'],sky/TINT]),lamp=np.concatenate([L['lamp'],lamp]))
for x in('old.npz','top.npz','lit.npz','glows.json'):shutil.copy(HERE+x,TO+x)
json.dump(list(SKIN),open(TO+'laid.json','w'));print(len(FORMS),'forms added,',n,'crossings')
