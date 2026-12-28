# pack.py  writes everything the page draws as small numbers. python3 pack.py [house] [plants] [bush] [land] [air]
import sys,json,gzip,struct,os;sys.path.insert(0,'/home/claude/thirty/make')
import numpy as np
D='/home/claude/thirty/data/';O='/home/claude/wt/thirty/year-thirty/light/';M=json.load(open(D+'mats.json'))
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def write(name,arrays,meta={}):
    # arrays: name -> (numbers, per item, delta). small steps from one corner to the next squeeze better than the numbers themselves
    h={'meta':meta,'arrays':{}};blob=b'';at=0
    for k,(a,n,d) in arrays.items():
        a=np.ascontiguousarray(a);raw=a.reshape(-1,n)
        if d==2: # corners by how long ago each was first used
            v=raw[:,0].astype(np.int64);hi=np.maximum.accumulate(np.r_[-1,v[:-1]])+1;raw=(hi-v).astype(a.dtype).reshape(-1,1)
        elif d:raw=np.concatenate([raw[:1],raw[1:]-raw[:-1]]).astype(a.dtype)
        # one component after another, low bytes apart from high
        b=raw.T.copy().tobytes();
        if a.itemsize>1:b=np.frombuffer(b,np.uint8).reshape(-1,a.itemsize).T.copy().tobytes()
        h['arrays'][k]=[a.dtype.str[1:],n,len(raw),at,int(d)];blob+=b;at+=len(b)
    j=json.dumps(h,separators=(',',':')).encode();j+=b' '*(-len(j)%4);z=gzip.compress(struct.pack('<I',len(j))+j+blob,9);open(O+name+'.pack','wb').write(z);print(name,len(z)>>10,'KB from',(len(blob))>>10)
def order(p,i):
    # corners in the order the triangles use them, triangles near one another together
    c=p[i].mean(1);lo,hi=c.min(0),c.max(0);q=((c-lo)/np.maximum(hi-lo,1e-6)*1023).astype(np.int64);k=np.zeros(len(q),np.int64)
    for b in range(10):
        for a in range(3):k|=((q[:,a]>>b)&1)<<(3*b+a)
    return i[np.argsort(k,kind='stable')]
def renum(i,n):
    f=np.full(n,-1,np.int64);u,first=np.unique(i.ravel(),return_index=True);o=u[np.argsort(first)];f[o]=np.arange(len(o));return f[i],o
sq=lambda v:np.clip(np.sqrt(np.clip(v,0,1))*255+.5,0,255).astype(np.uint8)
def house():
    H=np.load(D+'house.npz');R=np.load(D+'ribs.npz');see=np.load(D+'seen.npy') if os.path.exists(D+'seen.npy') else None
    P=np.concatenate([H['p'],R['p']]);N=np.concatenate([H['n'],R['n']]);U=np.concatenate([H['u'],R['u']]);C=np.concatenate([H['c'],R['c']]);m=np.concatenate([H['m'],R['m']]);r=np.concatenate([H['r'],R['r']]);I=np.concatenate([H['i'],R['i']+len(H['p'])])
    if see is not None:I=I[see]
    # what is drawn together
    G={'boards':['cedar','door'],'wood':['deck','stair','frame','pile','bank','soffit','teak'],'steel':['roof','flash','black','metal'],'ribs':['ribs'],'inside':['paint','oak','cloth','rug','stone','lacquer','tile','thing','concrete','core']}
    tm=m[I[:,0]];gi=[];new=[]
    for g,ks in G.items():q=I[np.isin(tm,[M[k] for k in ks])];new.append(order(P,q));gi.append(len(q))
    I=np.concatenate(new);I,o=renum(I,len(P));P,N,U,C,m,r=P[o],N[o],U[o],C[o],m[o],r[o];lo,hi=P.min(0),P.max(0);ul,uh=U.min(0),U.max(0);uh=np.maximum(uh,ul+1e-3)
    pos=np.clip((P-lo)/(hi-lo)*65535+.5,0,65535).astype(np.uint16);nor=np.round(N*127).astype(np.int8);r16=np.clip(r*65535,0,65535).astype(np.uint32);mark=np.stack([m,r16>>8,r16&255,0*m],1).astype(np.uint8);uv=np.clip((U-ul)/(uh-ul)*65535+.5,0,65535).astype(np.uint16);col=sq(C)
    np.save(D+'house_order.npy',o);meta=dict(n=len(P),lo=lo.tolist(),size=(hi-lo).tolist(),uv=[*ul.tolist(),*(uh-ul).tolist()],groups=dict(zip(G,gi)),mats=M);A=dict(pos=(pos,3,1),nor=(nor,3,1),mark=(mark,4,1),uv=(uv,2,1),col=(col,3,1),idx=(I.astype(np.uint32).reshape(-1,1),1,2))
    L=np.load(D+'house_light.npz') if os.path.exists(D+'house_light.npz') else None
    if L is not None:
        E=L['E'][:,o];meta['light']=float(L['top']);meta['ages']=L['ages'].tolist();e=np.sqrt(np.clip(E/L['top'],0,1)).astype('f4');y=(e[...,0]+2*e[...,1]+e[...,2])/4;A['ly']=(np.round(y*255/3).astype(np.uint8).T,len(e),1);yy=np.maximum(np.round(y*255/3)*3/255,.012);A['lb']=(np.clip(np.round((e[...,2]-y)/yy*32),-127,127).astype(np.int8).T,len(e),1);A['lr']=(np.clip(np.round((e[...,0]-y)/yy*32),-127,127).astype(np.int8).T,len(e),1)
    if os.path.exists(D+'house_wear.npz'):
        W=np.load(D+'house_wear.npz')['W'][:,o];A['wear']=(np.clip(np.round(W*255/3),0,85).astype(np.uint8).transpose(1,0,2).reshape(len(P),-1),W.shape[0]*W.shape[2],1)
    g=np.load(D+'glass.npz');A['gwall']=(g['wall'].astype('<f4').reshape(-1,3),3,0);A['grail']=(g['rail'].astype('<f4').reshape(-1,3),3,0);write('house',A,meta);print('corners',len(P),'triangles',len(I),dict(zip(G,gi)))
def plants():
    import nz,fronds
    F=np.load(D+'plan.npz');A={};kinds={};Z=np.array([[1.,0,0],[0,0,1],[0,-1,0]]);rng=np.random.default_rng(4)
    ao=np.load(D+'sprig_ao.npz') if os.path.exists(D+'sprig_ao.npz') else None
    for k in [q[2:] for q in F.files if q.startswith('I_')]:
        v=F['I_'+k]
        if k in('po_0','po_1','fl'):s=np.argsort(v[:,10],kind='stable')
        else:s=np.argsort(np.round(v[:,0])*100+v[:,2])
        v=v[s];a=ao[k][s] if ao is not None and k in ao.files else np.ones(len(v))
        lo=v[:,[0,1,2,7,8,9]].min(0);hi=v[:,[0,1,2,7,8,9]].max(0);hi=np.maximum(hi,lo+1e-3);q=np.clip((v[:,[0,1,2,7,8,9]]-lo)/(hi-lo)*65535+.5,0,65535).astype(np.uint16)
        A['i_'+k]=(q,6,1);A['q_'+k]=(np.round(v[:,3:7]*127).astype(np.int8),4,0);t=np.stack([np.clip((v[:,10]+7)/40,0,1),np.clip((v[:,11]+7)/110,0,1),v[:,12]/3,v[:,13]/3,v[:,14]/20,np.clip((v[:,15]+6)/26,0,1)],1);A['t_'+k]=(np.clip(t*65535+.5,0,65535).astype(np.uint16),6,1);A['a_'+k]=(np.clip(a*160+.5,0,255).astype(np.uint8).reshape(-1,1),1,0);kinds[k]=dict(n=len(v),lo=lo.tolist(),size=(hi-lo).tolist())
        if k=='fl':
            # a brush of flowers: a round head seen from above and one from the side, crossed
            P=[];N=[];T=[];UV=[]
            def quad(o,x,y,n,u0,u1,w,h):
                b=len(P)
                for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1)):P.append(np.array(o)+np.array(x)*sx*w+np.array(y)*sy*h);N.append(unit(np.array(P[-1])*8+np.array(n)*.6));UV.append((u0+(u1-u0)*(sx+1)/2,1-(sy+1)/2))
                T.extend([[b,b+1,b+2],[b,b+2,b+3]])
            quad((0,0,.018),(1,0,0),(0,1,0),(0,0,1),0,.5,.075,.075)
            for w in(0,1.047,2.094):quad((0,0,.022),(np.cos(w),np.sin(w),0),(0,0,1),(0,0,1),.5,1,.078,.078)
            P=np.array(P)[:,[0,2,1]]*[1,1,-1];N=np.array(N)[:,[0,2,1]]*[1,1,-1];C=np.tile([1,1,1,1.],(len(P),1));T=np.array(T);UV=np.array(UV);side=None
            P=np.array(P)
        elif k=='gr':
            # a tuft of rank grass, knee high
            s_=nz.S();rr=np.random.default_rng(2)
            for i in range(10):
                a_=rr.random()*6.283;le=.10+.55*np.sqrt(rr.random());d=[np.sin(le)*np.cos(a_),np.sin(le)*np.sin(a_),np.cos(le)];g=.8+.4*rr.random();dry=rr.random()<.28;nz.hair(s_,np.array([np.cos(a_),np.sin(a_),0])*.045*rr.random(),d,.30+.30*rr.random(),.0040,.35+.6*rr.random(),np.array([.10,.145,.045] if not dry else [.33,.26,.125])*g,np.array([.21,.24,.085] if not dry else [.46,.375,.20])*g,2,rr,(.30,1.))
            P,N,C,T=s_.done();side=s_.side();UV=None
        elif k=='sk':
            q_=nz.S();nz.tube(q_,[[0,0,0],[0,0,.9],[0,0,1.95]],.030,(.40,.30,.17),4);nz.tube(q_,[[-.03,0,1.25],[.0,0,1.3],[.42,.1,1.25]],.012,(.10,.09,.07),4);P,N,C,T=q_.done();P=np.asarray(P)[:,[0,2,1]]*[1,1,-1];N=np.asarray(N)[:,[0,2,1]]*[1,1,-1];side=None;UV=None
        elif k in fronds.SHAPES:P,N,C,T,UV=fronds.SHAPES[k];side=None;C=C.copy();stalk=C[:,3]<0;C[:,:3]=np.where(stalk[:,None],C[:,:3],C[:,:3]*.68);C[:,3]=np.where(stalk,0,.05+.95*C[:,3])
        else:P,N,C,T=nz.SHAPES[k] if k!='tk' else nz.tikouka();side=nz.SIDES.get(k);UV=None
        if k!='fl':P,N=np.asarray(P),np.asarray(N)
        # kept in the frame they were drawn in: each one's turn already stands it up
        kk=float(np.abs(P).max());A['p_'+k]=(np.round(P/kk*32767).astype(np.int16),3,1);A['n_'+k]=(np.round(N*127).astype(np.int8),3,1);A['c_'+k]=(np.concatenate([sq(C[:,:3]),np.clip(C[:,3:]*255,0,255).astype(np.uint8)],1),4,1);A['x_'+k]=(np.asarray(T).astype(np.uint16 if len(P)<65536 else np.uint32),3,1);kinds[k].update(k=kk,v=len(P),t=len(T))
        if UV is not None:A['u_'+k]=(np.asarray(UV,'<f4'),2,0)
        if side is not None:A['s_'+k]=(np.round(np.asarray(side)*127).astype(np.int8),3,0)
    # a plainer shoot for the sun to see, and for small screens
    import pohu
    P,N,C,T=[np.asarray(q) for q in nz.several(pohu.leafy(5,3,.088,.30,2),3,1)];kk=float(np.abs(P).max());A['p_ps']=(np.round(P/kk*32767).astype(np.int16),3,1);A['n_ps']=(np.round(N*127).astype(np.int8),3,1);A['c_ps']=(np.concatenate([sq(C[:,:3]),np.clip(C[:,3:]*255,0,255).astype(np.uint8)],1),4,1);A['x_ps']=(T.astype(np.uint16),3,1);plain=dict(k=kk,v=len(P),t=len(T))
    # wood: rings of a branch, one after another. each knows the ring before it and the year both were reached
    rp,rr_,ry,rk,rn=[F[q] for q in('rp','rr','ry','rk','rn')];lo,hi=rp.min(0),rp.max(0);A['rp']=(np.clip((rp-lo)/(hi-lo)*65535+.5,0,65535).astype(np.uint16),3,1);A['rr']=(np.clip(np.sqrt(rr_/.5)*65535,0,65535).astype(np.uint16).reshape(-1,1),1,1);A['ry']=(np.clip((ry+7)/40*65535,0,65535).astype(np.uint16).reshape(-1,1),1,1);A['rn']=(np.stack([rn,np.array([rk[s] for s in np.r_[0,np.cumsum(rn)[:-1]]])],1).astype(np.uint16),2,0)
    write('plants',A,dict(kinds=kinds,plain=plain,ring=dict(lo=lo.tolist(),size=(hi-lo).tolist()),po=F['po'].tolist()))
def floor():
    F=np.load(D+'floor.npz');top=float(np.percentile(F['E'],99.9));e=np.clip(np.sqrt(np.clip(F['E']/top,0,1))*255+.5,0,255).astype(np.uint8);x0,z0,c,nx,nz=F['grid'].tolist();write('floor',dict(e=(e.reshape(-1,3),3,1),open=(np.clip(F['open']*255+.5,0,255).astype(np.uint8).reshape(-1,1),1,1)),dict(grid=[x0,z0,c,int(nx),int(nz)],ages=F['ages'].tolist(),top=top))
def air():
    F=np.load(D+'air.npz');top=float(np.percentile(F['n0'],99.9));q=lambda a:np.clip(np.sqrt(np.clip(a/top,0,1))*255+.5,0,255).astype(np.uint8);d=lambda b:np.clip(np.round(b*127),-127,127).astype(np.int8);write('air',dict(n0=(q(F['n0']).reshape(-1,3),3,1),n1=(d(F['n1']).reshape(-1,3),3,1),w0=(q(F['w0']).reshape(-1,3),3,1),w1=(d(F['w1']).reshape(-1,3),3,1),m=((((X_:=np.load(D+'mist.npz'))['v'].astype(int)+4)//8*8).clip(0,255).astype(np.uint8).reshape(-1,1),1,1)),dict(mist=json.loads(str(X_['box'])),near=json.loads(str(F['near'])),wide=json.loads(str(F['wide'])),ages=F['ages'].tolist(),top=top))
def trees():
    V=np.load(D+'bush.npy',allow_pickle=True);F=np.load(D+'plan.npz');A={};meta=dict(kinds=[]);Z=np.array([[1.,0,0],[0,0,1],[0,-1,0]])
    for j,t in enumerate(V):
        c=t['card'];a,d,u,s=c['at']@Z.T,c['d']@Z.T,c['up']@Z.T,c['s'];sd=np.cross(d,u);n=len(a);o=c['out']@Z.T;ord_=np.argsort(np.random.default_rng(j).random(n));a,d,u,s,sd,o,pic=a[ord_],d[ord_],u[ord_],s[ord_],sd[ord_],o[ord_],c['pic'][ord_]
        # a card folded along its twig: three across, two along
        W=.46;P=np.stack([a+d*s[:,None]*x+sd*s[:,None]*y*W+u*s[:,None]*z for x,y,z in((0,-1,.06),(0,0,-.05),(0,1,.06),(1,-1,-.02),(1,0,-.06),(1,1,-.02))],1);N=np.stack([unit(u*.8+o*.75+sd*y*.35) for y in(-1,0,1,-1,0,1)],1);uv=np.stack([np.stack([((pic%2)+(.02+.96*x))/2,((pic//2)+(.5+y*.45))/2],1) for x,y in((0,-1),(0,0),(0,1),(1,-1),(1,0),(1,1))],1)
        A[f'cp{j}']=(np.round(P.reshape(-1,3)/1.3*32767).astype(np.int16),3,1);A[f'cn{j}']=(np.round(N.reshape(-1,3)*127).astype(np.int8),3,0);A[f'cu{j}']=(np.clip(uv.reshape(-1,2)*65535,0,65535).astype(np.uint16),2,0);p=[];r=[];m=[]
        for l in sorted(t['limbs'],key=lambda l:-t['rad'][l[min(1,len(l)-1)]]):st=2 if len(l)>7 else 1;l=np.array(l)[np.unique(np.r_[0:len(l):st,len(l)-1])];p.append(t['X'][l]@Z.T);r.append(np.where(np.arange(len(l))==0,t['rad'][l[min(1,len(l)-1)]]*1.1,t['rad'][l]));m.append(len(l))
        A[f'wp{j}']=(np.round(np.concatenate(p)/1.3*32767).astype(np.int16),3,1);A[f'wr{j}']=(np.clip(np.concatenate(r)*2e6,0,65535).astype(np.uint16).reshape(-1,1),1,1);A[f'wn{j}']=(np.array(m,np.uint16).reshape(-1,1),1,0);meta['kinds'].append(n)
    for nm in('old','new'):
        v=F[nm];v=v[np.argsort((v[:,0]-4)**2+(v[:,2]-8)**2)];A[nm]=(v.astype('<f4'),8,0);meta[nm]=len(v)
    write('bush',A,meta)
def land():
    G=np.load(D+'ground.npy');far=np.fromfile(D+'far.f32','<f4').reshape(201,201);A=dict(near=(np.round((G+80)*400).astype(np.uint16).reshape(-1,1),1,1),far=(np.round((far+80)*400).astype(np.uint16).reshape(-1,1),1,1));write('land',A,dict(near=[-94.29,-96.15,.5,401],far=[-494.29,-496.15,5,201]))
    # the aerial photographs are only wanted for the colour of the ground under the trees further off, so they are kept very small
    import cv2
    for n,s in(('near',160),('far',128)):q=cv2.imread(D+n+'.jpg');q=cv2.resize(q,(s,s),interpolation=cv2.INTER_AREA);cv2.imwrite(O+n+'.webp',cv2.GaussianBlur(q,(0,0),.8),[cv2.IMWRITE_WEBP_QUALITY,80])
def mirror():
    # what the windows see: a small traced picture of the garden for each age, laid one above the other, with how much of it is glass-side sky in the last channel
    import cv2;from PIL import Image
    f=np.load(D+'mirror.npz');E=f['E'].astype('f4');top=2.2;h,w=E.shape[1:3];sheet=np.zeros((h*len(E),w,4),'u1')
    for i,e in enumerate(E):
        v=np.clip(e[...,3],0,1);c=e[...,:3]/np.maximum(1-v,.02)[...,None];m=(v<.9).astype('f4');b=cv2.GaussianBlur(c*m[...,None],(0,0),6)/np.maximum(cv2.GaussianBlur(m,(0,0),6),1e-3)[...,None];c=c*m[...,None]+b*(1-m[...,None])
        c=cv2.bilateralFilter(np.sqrt(np.clip(c/top,0,1)).astype('f4'),5,.12,1.2);sheet[i*h:(i+1)*h,:,:3]=(np.clip(c,0,1)*255+.5).astype('u1');sheet[i*h:(i+1)*h,:,3]=(v*255+.5).astype('u1')
    Image.fromarray(sheet,'RGBA').save(O+'mirror.webp',quality=72,alpha_quality=70,method=6);print('mirror',sheet.shape)
if __name__=='__main__':
    for a in sys.argv[1:] or ['house','plants','trees','land','floor','air','mirror']:globals()[a]()
