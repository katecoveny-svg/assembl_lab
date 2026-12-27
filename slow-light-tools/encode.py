# Writes what the page loads from what the tracer found: python3 encode.py [quick]
import numpy as np,json,cv2,gzip
import os,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent;WORK=Path(os.environ.get('WORK','/tmp/slow-light'));WORK.mkdir(parents=True,exist_ok=True)
from PIL import Image
QUICK='quick' in sys.argv;z=np.load(WORK/('light-quick.npz' if QUICK else 'light.npz'),allow_pickle=True);OUT=str(HERE.parent/'slow-light/room')+'/'
D=z['D'].astype(np.float32);B=z['B'].astype(np.float32);COL=z['COL'];G=z['G'];maps=list(z['maps']);PIC=z['PIC'];corner=z['corner'];on=z['on']
FIRE=(D[:,4:5]*COL[4]+B[:,4])                     # the fire was burning before anything else: straight and bounced together
code=lambda e,most:np.clip((np.maximum(e,0)/most)**.375,0,1)*255
def spread(a,ok):
    # every empty pixel takes the nearest full one, so nothing dark creeps in from between the pieces
    _,lab=cv2.distanceTransformWithLabels((~ok).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);idx=np.zeros(lab.max()+1,np.int64);yy,xx=np.where(ok);idx[lab[yy,xx]]=yy*a.shape[1]+xx;return a.reshape(-1,a.shape[-1])[idx[lab]].reshape(a.shape)
def sheet(q,v):
    w,h=PIC[q];m=maps[q].astype(np.int64);a=np.zeros((h*w,v.shape[1]),np.float32);ok=m>=0;a[ok]=v[m[ok]];return a.reshape(h,w,-1),ok.reshape(h,w)
def half(a,ok):
    h,w=ok.shape;k=ok[...,None].astype(np.float32);s=lambda x:x.reshape(h//2,2,w//2,2,-1).sum((1,3));n=s(k);return s(a*k)/np.maximum(n,1),n[...,0]>0
def put(name,a,q):
    # AVIF keeps three lamps in three colours without one leaking into the next. WebP is there for a browser that can't open it.
    im=Image.fromarray(np.clip(a+.5,0,255).astype(np.uint8));im.save(OUT+name+'.webp','WEBP',quality=88,method=6);im.save(OUT+name+'.avif','AVIF',quality=q,subsampling='4:4:4',speed=4)
    back=np.asarray(Image.open(OUT+name+'.avif').convert('RGB')).astype(np.float32);print(name,im.size,os.path.getsize(OUT+name+'.avif')//1024,'KB  off by',np.round(np.abs(back-a).mean((0,1)),2));return back
most=lambda v,p:float(np.percentile(v[on[:len(v)]>0] if len(v)==len(on) else v,p))
rng={};SRC=str(HERE.parent/'agency-home/showcase/moonrise/house')+'/';LUM=np.array([.3,.6,.1],np.float32)
GAIN=[.72,1.,1.,.72]                                  # how bright each lamp is set, once the room was seen with it on
DUSK=np.array([1.35,1.42,1.70],np.float32);EMBER=2.4   # the evening through the glass, and the fire
for l in range(4):D[:,l]*=GAIN[l];B[:,l]*=GAIN[l]
# nothing lights the plate above the ceiling boards: it is only there to close the gaps between them
void=(z['RP'][:,1]>4.185)&(abs(z['RP'][:,0])<9.3)&(z['RP'][:,2]<3.7)&(z['RP'][:,2]>-4.4);D[void]=0;B[void]=0;FIRE[void]=0
FIRE=FIRE*EMBER
def evening(q):
    # what the evening gives, as the homepage has it: the house's own picture, and the upper half of the living room's
    a=np.asarray(Image.open(SRC+('sky.webp' if q==0 else 'lounge.webp')).convert('RGB')).astype(np.float32)/255;k=4.0 if q==0 else LJ['light'][0];w,h=PIC[q]
    if q==1:a=a[:a.shape[0]//2]
    a=a**(2/.75)*k;a=a if a.shape[0]==h else cv2.resize(a,(int(w),int(h)),interpolation=cv2.INTER_AREA)
    if q==0:
        # the hull in the painting takes its evening from the wall beside it
        m=np.array(maps[0],dtype=np.int64);RP=z['RP'];RN=z['RN'];wall=np.where((m>=0))[0];p=RP[m[wall]];n=RN[m[wall]][:,2];pic=(p[:,0]>5.55)&(p[:,0]<8.45)&(p[:,1]>1.7)&(p[:,1]<3.6)
        mine=np.where(pic&(abs(p[:,2]+4.236)<.002)&(p[:,1]<2.3))[0];near=np.where(~pic&(p[:,2]<-4.2)&(n>.8)&(abs(p[:,0]-7)<2.2))[0];b=a.reshape(-1,3);far_=np.linalg.norm(p[mine][:,None]-p[near][None],axis=2).argsort(1)[:,:40];b[wall[mine]]=b[wall[near[far_]]].mean(1);print('hull lit from',len(mine),len(near))
    return a
LJ=json.load(open(SRC+'lounge.json'))
for q,pre in enumerate(('','cloth-')):
    a,ok=sheet(q,FIRE);full=evening(q)*DUSK
    if q==0:h_=np.array(maps[0],dtype=np.int64);h_=h_.reshape(full.shape[:2]);full[(h_>=0)&void[np.maximum(h_,0)]]*=.05
    base=full+a;r0=float(np.percentile(base[ok].max(1),99.95));kept=[put(pre+'before',spread(code(base,r0),ok),80)]
    LB=np.stack([B[:,l]@LUM for l in range(4)],-1);top_=lambda v,p=99.97:max(.05,float(np.percentile(v,p)))
    a,ok=sheet(q,D[:,:4]);rs=[max(1.,top_(a[ok][:,i])) for i in range(4)];b_,_=sheet(q,LB);rb=[top_(b_[ok][:,i]) for i in range(4)]
    kept.append(put(pre+'straight',spread(np.stack([code(a[...,i],rs[i]) for i in range(3)],-1),ok),80));kept.append(put(pre+'bounced',spread(np.stack([code(b_[...,i],rb[i]) for i in range(3)],-1),ok),80));kept.append(put(pre+'fourth',spread(np.stack([code(a[...,3],rs[3]),code(b_[...,3],rb[3]),code(b_[...,3],rb[3])],-1),ok),80))
    if q==0:HOUSE=(kept,r0,rs,rb)
    tiles=[]
    for l in range(4):
        c=B[:,l]/np.maximum(B[:,l]@LUM,1e-6)[:,None];c[(B[:,l]@LUM)<1e-6]=[1.6,.8,.35];a,ok=sheet(q,c);a,k=half(a,ok);a,k=half(a*1.,k);tiles.append(spread(np.clip(a/2.5,0,1)*255,k))
    put(pre+'tint',np.vstack([np.hstack(tiles[:2]),np.hstack(tiles[2:])]),78);rng[pre+'before']=r0;rng[pre+'straight']=rs;rng[pre+'bounced']=rb
w,h=PIC[2];rows=[];a,ok=sheet(2,D[:,:4]);rs=[max(.5,float(np.percentile(a[ok][:,i],99.97))) for i in range(4)];e=lambda i:code(a[...,i],rs[i]);rows=[spread(np.stack([e(0),e(1),e(2)],-1),ok),spread(np.stack([e(3)]*3,-1),ok)];rb=[]
for l in range(5):v=B[:,l] if l<4 else FIRE;a,ok=sheet(2,v);r_=max(.03,float(np.percentile(a[ok].max(1),99.97)));rb.append(r_);rows.append(spread(code(a,r_),ok))
put('top',np.vstack(rows),86)
# The sides of a board take their light from right on the line between it and whatever lies next to it in the picture. Where that reads wrong,
# they are told to look at the nearest place on the board itself.
import room as R
from scipy.spatial import cKDTree
(bf,st,bo,fo),r0,rs_,rb_=HOUSE;op=lambda c,m_:(c/255)**(1/.375)*np.array(m_,np.float32);LL=op(bf,r0)@LUM+op(st,rs_[:3]).sum(-1)*.7+op(bo,rb_[:3]).sum(-1)+op(fo[...,0],rs_[3])*.7+op(fo[...,1],rb_[3])
m=np.array(maps[0],dtype=np.int64).reshape(PIC[0][1],PIC[0][0]);RP=z['RP'];wide=int(PIC[0][0]);uvp=R.shapes(PIC);sel=np.where((R.TL[:,0]==1)&(R.TL[:,1]==0))[0];ua=uvp[R.I[sel]]
fl=abs((ua[:,1,0]-ua[:,0,0])*(ua[:,2,1]-ua[:,0,1])-(ua[:,1,1]-ua[:,0,1])*(ua[:,2,0]-ua[:,0,0]));a2=R.area2[sel];dens=np.median(fl[a2>1e-4]/a2[a2>1e-4]);edge=sel[(fl<=.08*dens*a2)&R.inside(R.cen[sel])&(R.cen[sel][:,2]<3.9)]
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
v=np.unique(R.I[edge]);at_=np.full(len(R.P),-1);at_[v]=np.arange(len(v));e_=at_[R.I[edge]];_,comp=connected_components(coo_matrix((np.ones(2*len(e_)),(np.r_[e_[:,0],e_[:,1]],np.r_[e_[:,1],e_[:,2]])),shape=(len(v),len(v))),directed=False)
def samp(uv):
    x=uv[:,0]-.5;y=uv[:,1]-.5;x0=np.floor(x).astype(int);y0=np.floor(y).astype(int);f=x-x0;g=y-y0;p=lambda a,b:LL[np.clip(b,0,wide-1),np.clip(a,0,wide-1)];return (p(x0,y0)*(1-f)+p(x0+1,y0)*f)*(1-g)+(p(x0,y0+1)*(1-f)+p(x0+1,y0+1)*f)*g
yy,xx=np.where(m>=0);far_,j=cKDTree(RP[m[yy,xx]]).query(R.P[v]);s_=samp(uvp[v]);t_=LL[yy[j],xx[j]];bad=np.where((s_>1.6*t_+.004)|(s_<.4*t_-.004))[0];new={};lost=set()
for i in bad:
    x0,y0=(int(c) for c in uvp[v[i]]);y1=max(0,y0-3);x1=max(0,x0-3);w=m[y1:y0+4,x1:x0+4];ok=np.argwhere(w>=0);d=np.linalg.norm(RP[w[w>=0]]-R.P[v[i]],axis=1) if len(ok) else np.array([9.])
    if d.min()<.08:b=ok[d.argmin()];new[i]=(x1+b[1],y1+b[0])
    else:lost.add(comp[i])
for c in lost:
    q=np.where(comp==c)[0];b=q[far_[q].argmin()]
    for i in q:new[i]=(xx[j[b]],yy[j[b]])
spare=json.load(open(WORK/'spare.json'));SPARE=[dict(part=spare['part'],at=[spare['first']]+[1]*(len(spare['uv'])//2-1),uv=spare['uv'])];HJ=json.load(open(SRC+'house.json'));rows_=json.load(open(WORK/'room.json'))
for r,fin in zip(rows_,HJ['finishes']):
    q=np.array(sorted(i for i in new if r['base']<=v[i]<r['base']+r['count']),int)
    if len(q):SPARE.append(dict(part='house:'+('i' if fin.get('in') else '')+str(fin['pos']),at=[int(k) for k in np.diff(v[q]-r['base'],prepend=0)],uv=[int(round((c+.5)/wide*65535)) for i in q for c in new[i]]))
print('edges',len(v),'read wrong',len(bad),'whole pieces moved',len(lost),'told where to look',sum(len(p['at']) for p in SPARE))
# the corners of small and soft things
vi=np.where(corner>=0)[0];c=corner[vi];v2=lambda e,m:np.clip(np.sqrt(np.maximum(e,0)/m),0,1)*255;ins=on[c]>0
cr=[max(.5,float(np.percentile(D[c][ins][:,i],99.9))) for i in range(4)];br=[max(.05,float(np.percentile(B[c][ins][:,l].max(1),99.9))) for l in range(4)];f=(FIRE[c]/COL[4]).mean(1);fr_=max(.03,float(np.percentile(f[ins],99.9)))
# straight from four lamps, then what bounced from each; the fire has the first one's spare place
C=np.zeros((len(c),20),np.uint8)
for i in range(4):C[:,i]=v2(D[c][:,i],cr[i])+.5;C[:,4+4*i:7+4*i]=v2(B[c][:,i],br[i])+.5
C[:,7]=v2(f,fr_)+.5
def steps(a):d=np.diff(a.astype(np.int16),axis=0,prepend=np.zeros((1,a.shape[1]),np.int16)).astype(np.uint8);return d.T.tobytes()
raw=steps(C);open(OUT+'corners.pack','wb').write(gzip.compress(raw,9));print('corners',C.shape,os.path.getsize(OUT+'corners.pack')//1024,'KB')
# when the bounced light had come, at points in the air
H=z['H'][:,:4];good=z['good'];nx,ny,nz=z['grid'];ds=float(z['ds']);K=H.shape[2];S=np.concatenate([np.arange(0,12,.25),np.arange(12,20,.5),np.arange(20,37,1.)]);S=S[S<K*ds-.2]
cum=np.concatenate([np.zeros((len(H),4,1)),np.cumsum(H,2)],2);at=S/ds;i0=np.floor(at).astype(int);fr=at-i0;U=cum[:,:,i0]*(1-fr)+cum[:,:,np.minimum(i0+1,K)]*fr;U=U/np.maximum(cum[:,:,-1:],1e-9)
U=U.reshape(nz,ny,nx,4,-1);filled=0
for l in range(4):
    # a point that stands in something solid, or that this lamp never reaches, goes by its neighbours
    V=U[...,l,:];have=good.reshape(nz,ny,nx)&(cum[:,l,-1].reshape(nz,ny,nx)>1e-6);filled+=int((~have).sum())
    for _ in range(40):
        if have.all():break
        s_=np.zeros_like(V);n_=np.zeros(have.shape)
        for ax in range(3):
            for d in(1,-1):h2=np.roll(have,d,ax).copy();sl=[slice(None)]*3;sl[ax]=0 if d==1 else -1;h2[tuple(sl)]=False;s_+=np.roll(V,d,ax)*h2[...,None];n_+=h2
        new=(~have)&(n_>0);V[new]=s_[new]/n_[new][:,None];have|=new
W=np.clip(np.moveaxis(U,3,0)*255+.5,0,255).astype(np.uint8);W[...,-1]=255;W=np.maximum.accumulate(W,-1);open(OUT+'when.pack','wb').write(gzip.compress(W.tobytes(),9));print('when',W.shape,os.path.getsize(OUT+'when.pack')//1024,'KB','points filled in',filled)
# how light it is round each lamp while the others are on: what has bounced, at the points in the air nearest to it, in the pictures' own units
tot=cum[:,:,-1]*np.array(GAIN)[None];ax_=[np.linspace(z['lo'][i],z['hi'][i],int(z['grid'][i])) for i in range(3)];pts=z['at'];sf=np.where((on>0)&(np.arange(len(on))<len(on)-len(vi)))[0][::97]
from scipy.spatial import cKDTree
gd=np.where(good)[0];tree=cKDTree(pts[gd]);dd,jj=tree.query(z['RP'][sf]);ratio=[float(np.median((B[sf,l]@LUM)[dd<.4]/np.maximum(tot[gd[jj],l][dd<.4],1e-9))) for l in range(4)]
AROUND=[]
for l in range(4):
    c=np.mean([g[2:5] for g in G if g[0]==l and g[1]!=1],0);k_=tree.query(c,k=6)[1];AROUND.append([round(float(tot[gd[k_],i].mean()*ratio[i]),4) for i in range(4)])
print('round each lamp',AROUND,'by',np.round(ratio,3))
# the whole room, lamp by lamp: how much of all its light has landed by each distance
RP=z['RP'];sel=np.where((on>0)&(np.arange(len(on))<len(on)-len(vi))&(abs(RP[:,0])<9.5)&(RP[:,2]<3.7)&(RP[:,2]>-4.4))[0][::7];curve=[]
for i in range(4):
    d=np.min([np.linalg.norm(RP[sel]-g[2:5],axis=1)-g[5] for g in G if g[0]==i and g[1]!=1],0);q=np.clip(np.round((RP[sel]-z['lo'])/((z['hi']-z['lo'])/(z['grid']-1))),0,z['grid']-1).astype(int);w1=D[sel,i];w2=B[sel,i]@np.array([.3,.6,.1]);u=U[q[:,2],q[:,1],q[:,0],i]
    t=(w1[:,None]*(d[:,None]<=S[None])+w2[:,None]*u).sum(0);curve.append([round(float(v),4) for v in t/(w1.sum()+w2.sum())]);print('lamp',i,'straight share',round(float(w1.sum()/(w1.sum()+w2.sum())),3),'99% by',round(float(S[np.argmax(np.array(curve[-1])>.99)]),1),'m')
rows_=json.load(open(WORK/'room.json'));src=SRC;HJ=json.load(open(src+'house.json'));TJ=json.load(open(src+'table.json'));LJ=json.load(open(src+'lounge.json'));flist=[('house',f) for f in HJ['finishes']]+[('table',f) for f in TJ['finishes']]+[('lounge',f) for f in LJ['parts']]
z2=np.load(WORK/'room.npz');VC=z2['C'];parts={}
start=0
for r,(s,f) in zip(rows_,flist):
    k=s+':'+('i' if f.get('in') else '')+str(f['pos']);p=dict(name=r['name'],rgb=[round(float(v),3) for v in VC[r['base']:r['base']+r['count']].mean(0)])
    if r['where']==2:p['corner']=start;start+=r['count']
    assert k not in parts,k;parts[k]=p
name=['the sofa lamp','the globe lamps','the paper lantern','the kitchen lights'];meta=dict(
 lamps=[dict(name=name[i],balls=[[round(float(v),3) for v in(g[2],g[3],g[4],g[5])] for g in G if g[0]==i and g[1]!=1],colour=[float(round(v,2)) for v in COL[i]],strength=[float(round(g[8],2)) for g in G if g[0]==i and g[1]!=1],about=[1,.75,.6,.6][i],curve=curve[i]) for i in range(4)],
 air=dict(n=[int(v) for v in z['grid']],lo=[float(v) for v in z['lo']],hi=[float(v) for v in z['hi']],steps=[float(v) for v in S]),
 range=dict(house=[rng['before'],rng['straight'],rng['bounced']],cloth=[rng['cloth-before'],rng['cloth-straight'],rng['cloth-bounced']],top=[rs,rb],corner=[cr,br,fr_]),quarter=int(PIC[0][0]//4),clothQuarter=int(PIC[1][0]//4),top=[int(PIC[2][0]),int(PIC[2][1])],
 dusk=[float(round(v,3)) for v in DUSK],ember=[float(round(v,2)) for v in COL[4]],corners=dict(rows=len(C),across=20),spare=SPARE,around=AROUND,parts=parts,rays=int(z['rays']))
json.dump(meta,open(OUT+'room.json','w'),separators=(',',':'));print('json',os.path.getsize(OUT+'room.json')//1024,'KB','rays',meta['rays'])
