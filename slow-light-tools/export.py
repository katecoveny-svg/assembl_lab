# Opens the packed shapes the page loads and lays them out for the light tracer: every triangle in the house's own frame (x along its
# front, y up, z towards the water), its colour, and where its light is kept (a picture, or its corners).
import json,gzip,numpy as np
import os,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent;WORK=Path(os.environ.get('WORK','/tmp/slow-light'));WORK.mkdir(parents=True,exist_ok=True)
B=str(HERE.parent/'agency-home/showcase/moonrise/house')+'/'
def unfold(raw,lists):
    b=np.frombuffer(gzip.decompress(open(B+raw,'rb').read()),np.uint8).copy()
    for at,n,c,w in lists:
        f=b[at:at+n*c*w].copy();z=np.zeros((c,n),np.uint32)
        for k in range(c):
            q=k*n*w
            for e in range(w):z[k]|=f[q+e*n:q+(e+1)*n].astype(np.uint32)<<(8*e)
        v=((z>>1).astype(np.int64)^-(z&1).astype(np.int64));v=np.cumsum(v,1)
        dt={1:np.uint8,2:np.uint16,4:np.uint32}[w];out=(v.T.reshape(-1)&((1<<(8*w))-1)).astype(dt);b[at:at+n*c*w]=np.frombuffer(out.tobytes(),np.uint8)
    return b
H=json.load(open(B+'house.json'));TB=json.load(open(B+'table.json'));L=json.load(open(B+'lounge.json'))
hp=unfold('house.pack',H['fold']);hi=unfold('house-in.pack',H['near']);tp=unfold('table.pack',TB['fold']);lp=unfold('lounge.pack',L['fold']);li=unfold('lounge-in.pack',L['near'])
def take(b,o,t,n):return np.frombuffer(b.tobytes()[o:o+n*np.dtype(t).itemsize],t) if False else np.frombuffer(b[o:o+n*np.dtype(t).itemsize].tobytes(),t)
parts=[]
def part(name,kind,b,f,scale,origin,rgb,where):
    n=f['count'];p=take(b,f['pos'],np.int16,n*4).reshape(-1,4)[:,:3]*scale+np.array(origin);no=take(b,f['nor'],np.int8,n*4).reshape(-1,4)[:,:3].astype(np.float32)/127
    ix=take(b,f['idx'],np.uint32 if f['wide'] else np.uint16,f['index']).astype(np.int64).reshape(-1,3);uv=take(b,f['uv'],np.uint16,n*2).reshape(-1,2)/65535 if where in(0,1) and 'uv' in f else np.zeros((n,2))
    parts.append(dict(name=name,kind=kind,p=p.astype(np.float32),n=no,ix=ix,uv=uv.astype(np.float32),rgb=rgb.astype(np.float32),where=where))
for f in H['finishes']:
    b=hi if f.get('in') else hp;n=f['count'];t=take(b,f['tone'],np.uint8,n*4).reshape(-1,4)[:,:3]/128.
    c=np.array(f['color']) if 'color' in f else np.array([.7,.7,.7]) if f['name'] in('shade','bulb') else np.array([.02,.02,.02]) if f['name']=='core' else np.array([.5,.5,.5])
    part(f['name'],'house',b,f,H['scale'],[0,0,0],np.clip(c*t if 'color' in f else np.broadcast_to(c,(n,3)),0,.86),2 if f.get('corner') else 0)
for f in TB['finishes']:
    n=f['count'];t=take(tp,f['tone'],np.uint8,n*4).reshape(-1,4)[:,:3]/128.
    part(f['name'],'table',tp,f,TB['scale'],TB['origin'],np.clip(np.array(f['color'])*t,0,.86),2 if f.get('corner') else 3)
for f in L['parts']:
    b=li if f.get('in') else lp;n=f['count'];c=take(b,f['col'],np.uint8,n*4).reshape(-1,4)[:,:3]/184.;c=c*c*(np.array(L['fabric']) if f['kind']=='boucle' else 1)
    part(f['kind'],'lounge',b,f,L['scale'],L['origin'],np.clip(c,0,.86),1 if 'uv' in f else 2)
# The dark hull in the painting by the table never had a place of its own in the house's light picture. It gets a free one for this page.
from PIL import Image
import cv2
full=np.zeros((2048,2048),np.uint8)
for q in parts:
    if q['where']==0:cv2.fillPoly(full,list(np.round(q['uv'][q['ix']]*2048).astype(np.int32)),1)
clear=cv2.distanceTransform(1-full,cv2.DIST_L2,5);cy,cx=np.unravel_index(np.argmax(clear[40:-40,40:-40]),(1968,1968));cx+=40;cy+=40;wide,high=44,14;assert clear[cy,cx]>30
hull=[q for q in parts if q['kind']=='house' and q['name']=='walnut'][0];at=np.where((abs(hull['p'][:,2]+4.236)<.002)&(hull['p'][:,1]<2.3)&(hull['p'][:,1]>1.9)&(hull['p'][:,0]>6.3)&(hull['p'][:,0]<7.7))[0];assert at[-1]-at[0]==len(at)-1 and np.ptp(hull['uv'][at],0).max()<1e-6
hp_=hull['p'][at];lo_=hp_.min(0);hi_=hp_.max(0);to=np.stack([(cx-wide/2+(hp_[:,0]-lo_[0])/(hi_[0]-lo_[0])*wide)/2048,(cy-high/2+(hp_[:,1]-lo_[1])/(hi_[1]-lo_[1])*high)/2048],1);to=np.round(to*65535);hull['uv'][at]=to/65535
fin=[f for f in H['finishes'] if f['name']=='walnut'][0];json.dump(dict(part='house:'+('i' if fin.get('in') else '')+str(fin['pos']),first=int(at[0]),uv=[int(v) for v in to.reshape(-1)]),open(WORK/'spare.json','w'));print('hull: corners',len(at),'moved to',int(cx),int(cy))
tri=sum(len(q['ix']) for q in parts);print('parts',len(parts),'triangles',tri)
names=[];P=[];N=[];C=[];U=[];W=[];K=[];I=[];base=0;rows=[]
for i,q in enumerate(parts):
    P.append(q['p']);N.append(q['n']);C.append(q['rgb']);U.append(q['uv']);I.append(q['ix']+base);W.append(np.full(len(q['ix']),q['where']));K.append(np.full(len(q['ix']),i));rows.append((i,q['kind'],q['name'],q['where'],base,len(q['p']),len(q['ix']),[round(float(v),2) for v in q['p'].min(0)],[round(float(v),2) for v in q['p'].max(0)],[round(float(v),3) for v in q['rgb'].mean(0)]));base+=len(q['p'])
for r in rows:print(*r)
np.savez(WORK/'room.npz',P=np.concatenate(P),N=np.concatenate(N),C=np.concatenate(C),U=np.concatenate(U),I=np.concatenate(I),W=np.concatenate(W),K=np.concatenate(K))
json.dump([dict(i=r[0],set=r[1],name=r[2],where=r[3],base=r[4],count=r[5],tris=r[6]) for r in rows],open(WORK/'room.json','w'))
