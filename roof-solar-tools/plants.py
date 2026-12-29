# plants.py  which of the tall things round the example are plants: their colour in the photograph says so. Written into home.json as run lengths
import json,numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter,label,binary_opening
L='/home/claude/wt/thirty/roof-solar/light/home.json';d=json.load(open(L));
def g_(x):
    v=0;o=[]
    for q in x['d']:
        if q is None:o.append(np.nan);continue
        v+=q;o.append(v/100)
    return np.array(o).reshape(x['n'],x['n'])
C=np.nan_to_num(g_(d['dsm'])-g_(d['dem']));n=C.shape[0];p=d['point'];im=np.asarray(Image.open('/home/claude/solar/near.png').convert('RGB')).astype('f4');W=im.shape[0];s=W/245.76
x0=d['dsm']['originE']-p['e'];y0=d['dsm']['originN']-p['n'];sm=np.stack([uniform_filter(im[...,k],11) for k in range(3)],-1);V=np.zeros((n,n),bool)
for j in range(n):
    for i in range(n):
        x=int((x0+i+122.88)*s);y=int((122.88-(y0-j))*s)
        if 0<=x<W and 0<=y<W:r,g,b=sm[y,x];q=.3*r+.6*g+.1*b;V[j,i]=((g>=r*1.005) and (g>b) and q<112) or (C[j,i]>2.6 and g>=r*.965 and g>b*.985 and q<118)
from PIL import ImageDraw
m=Image.new('L',(n,n));dr=ImageDraw.Draw(m)
for b in d['buildings']:
    for r_ in b['rings']:dr.polygon([(e-d['dsm']['originE'],d['dsm']['originN']-q) for e,q in r_],fill=1)
from scipy.ndimage import binary_dilation
B=binary_dilation(np.asarray(m)>0,iterations=1);C=np.where(B,0,C)
# the deck and steps on the end of the club are not a hedge
yy,xx=np.mgrid[0:n,0:n];ex=x0+xx;no=y0-yy;C=np.where((ex>-12)&(ex<14)&(no>-2)&(no<24)&(C<5)&(np.hypot(ex-3,no-6)<17),0,C)
T=(C>1.0)&V;lab,k=label(T,np.ones((3,3)));cnt=np.bincount(lab.ravel());keep=cnt>=5;keep[0]=False;T=keep[lab]
# a cell in a crown that is itself in shade or a pale leaf still belongs to it
near=uniform_filter(T.astype('f4'),5);T|=(C>2.2)&(near>.45)
r=[];v=0;k=0
for q in T.ravel():
    if q!=v:r.append(k);k=0;v=int(q)
    k+=1
r.append(k);d['plants']=r;json.dump(d,open(L,'w'),separators=(',',':'));print(T.sum(),len(r));ov=np.asarray(Image.open('/home/claude/solar/near.png').convert('RGB').resize((n*4,n*4))).copy();ov=ov.astype('f4');M=np.kron(T,np.ones((4,4)))[...,None];ov=ov*(1-.45*M)+np.array([255,0,120])*.45*M;Image.fromarray(ov.astype('uint8')).save('/home/claude/solar/look/plants.jpg')
