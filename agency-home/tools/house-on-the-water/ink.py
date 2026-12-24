# turns the flat passes from plan.py into a drawing: ink where the shape, the surface or the material changes, solid where a wall is cut
import numpy as np,cv2,math,sys,os
from PIL import Image,ImageDraw,ImageFont
OUT='/home/claude/assembl_lab/lab/ui/journey/'
INK=(51,33,47)
def font(px,file='plex-mono'):
    t=f'/tmp/{file}.ttf'
    if not os.path.exists(t):
        from fontTools.ttLib import TTFont
        s='/home/claude/assembl_lab/lab/v3/'+{'plex-mono':'plex-mono.woff2','instrument':'instrument.woff'}[file];f=TTFont(s);f.flavor=None;f.save(t)
    return ImageFont.truetype(t,px)
def make(name,scale_out):
    d=np.load(f'/home/claude/house/plan-{name}.npz',allow_pickle=True);nor=d['nor'].astype(np.float32)*2-1;pos=d['pos'];names=d['names'].tolist();ex,ey,ez=d['eye'];fov=float(d['fov']);up=float(d['up'])
    h,w=pos.shape[:2];z=pos[...,0]*4;ID=np.round(pos[...,1]*64).astype(np.int16);empty=pos[...,2]<.25;ID[empty]=0;z[empty]=0;nor[empty]=0
    # the gaps between boards and between stones are part of the floor: remember them as fine lines, then close them
    big_=cv2.erode(cv2.dilate(z.astype(np.float32),np.ones((11,11),np.uint8)),np.ones((11,11),np.uint8));level=(np.abs(big_-1.09)<.022)|(np.abs(big_-.62)<.03)|(np.abs(big_-4.75)<.03);joint=(big_-z>.012)&(big_-z<6)&level
    ID[joint]=names.index('oak_floor')+1;z[joint]=big_[joint];nor[joint]=(0,0,1)
    f0=h/2/math.tan(math.radians(fov/2));v_,u_=np.mgrid[0:h,0:w].astype(np.float32);X=(u_-w/2)/f0*(ez-z);Y=-(v_-h/2)/f0*(ez-z);PT=np.stack([X,Y,z],-1).astype(np.float32);del u_,v_,X,Y
    # in the drawing's own axes, turned with the camera
    c_,s_=math.cos(math.radians(up)),math.sin(math.radians(up));nor=np.stack([nor[...,0]*c_+nor[...,1]*s_,-nor[...,0]*s_+nor[...,1]*c_,nor[...,2]],-1)
    floor=np.isin(ID,[names.index(k)+1 for k in('oak_floor','deck','bluestone','oak','render','cedar_soffit') if k in names])
    line=np.zeros((h,w),np.float32);faint=np.zeros((h,w),np.float32)
    for dy,dx in((0,1),(1,0)):
        a=(slice(0,h-dy),slice(0,w-dx));b=(slice(dy,h),slice(dx,w))
        D=PT[b]-PT[a];dz=np.maximum(np.abs((nor[a]*D).sum(-1)),np.abs((nor[b]*D).sum(-1)));dn=1-(nor[a]*nor[b]).sum(-1);di=ID[a]!=ID[b];e0=(ID[a]==0)&(ID[b]==0);ff=floor[a]&floor[b]&~di
        big=(dz>.10)|(di&(dz>.02));mid=(dz>.012)|(dn>.10)|di
        s=np.where(big,1.,np.where(mid,.55,0.));s[e0]=0
        line[a]=np.maximum(line[a],np.where(ff,0,s));faint[a]=np.maximum(faint[a],np.where(ff&mid,1.,0))
    faint=np.maximum(faint,joint.astype(np.float32));steep=(~floor)&(ID>0)&(np.abs(nor[...,2])<.35);glass=ID==names.index('glass')+1
    # metres on the drawing, at a height, to pixels
    f=h/2/math.tan(math.radians(fov/2));cu,su=math.cos(math.radians(up)),math.sin(math.radians(up))
    def px(x,y,zz=1.1):
        X,Y=x-ex,y-ey;u=X*cu+Y*su;v=-X*su+Y*cu;k=f/(ez-zz);return (w/2+u*k,h/2-v*k)
    k3=np.ones((3,3),np.uint8);L=cv2.dilate(line,k3);L=np.maximum(L,line)
    A=L*.92;A=np.maximum(A,cv2.dilate(faint,np.ones((2,2),np.uint8))*.17)
    A=np.maximum(A,steep*np.where(glass,.055,.20))
    # walls that are cut, in solid ink
    wall=np.zeros((h,w),np.uint8)
    for x0,x1,y0,y1 in((-4.5,-2.7,-1.7,2.7),(-9.6,9.6,4.30,4.62)):
        cv2.fillPoly(wall,[np.array([px(x0,y0,3.42),px(x1,y0,3.42),px(x1,y1,3.42),px(x0,y1,3.42)]).round().astype(np.int32)],255,cv2.LINE_AA)
    A=np.maximum(A,wall/255.)
    im=cv2.resize((np.clip(A,0,1)*255).astype(np.uint8),(round(w*scale_out),round(h*scale_out)),interpolation=cv2.INTER_AREA);H,W=im.shape
    a=Image.fromarray(im);dr=ImageDraw.Draw(a);sc=scale_out;q=lambda x,y,zz=1.1:tuple(v*sc for v in px(x,y,zz))
    u=H/900 if name=='wide' else H/850   # one css pixel at a usual window height
    def text(x,y,t,size=12.5,file='plex-mono',anchor='mm',tone=235,clear=True):
        F=font(round(size*u),file);p=q(x,y);bb=dr.textbbox(p,t,font=F,anchor=anchor);m=5*u
        if clear:dr.rounded_rectangle((bb[0]-m*1.3,bb[1]-m,bb[2]+m*1.3,bb[3]+m),radius=3*u,fill=0)
        dr.text(p,t,font=F,fill=tone,anchor=anchor)
    def dim(p0,p1,t,off):
        # a dimension: a thin line, a tick at each end, and the length
        a0,a1=np.array(q(*p0)),np.array(q(*p1));d_=(a1-a0)/np.linalg.norm(a1-a0);n=np.array([-d_[1],d_[0]])*u;lw=max(1,round(1.1*u))
        dr.line([*a0,*a1],fill=205,width=lw)
        for p in(a0,a1):r=(d_*u+n)*5;dr.line([*(p-r),*(p+r)],fill=235,width=max(1,round(1.5*u)));dr.line([*(p-n*9),*(p+n*9)],fill=150,width=lw)
        F=font(round(12.5*u));c=(a0+a1)/2;bb=dr.textbbox(tuple(c),t,font=F,anchor='mm');dr.rectangle((bb[0]-7*u,bb[1]-4*u,bb[2]+7*u,bb[3]+4*u),fill=0);dr.text(tuple(c),t,font=F,fill=240,anchor='mm')
    if name=='wide':
        dim((-9.5,6.35),(9.5,6.35),'19.0 m',0);dim((12.35,-3.6),(12.35,4.4),'8.0 m',0)
        for t,x,y in(('Kitchen',-7.0,1.9),('Living',.45,-2.45),('Dining',7.0,-1.45),('Deck',-2.35,-4.72)):text(x,y,t)
    else:
        dim((-9.5,5.22),(9.5,5.22),'19.0 m',0);dim((-13.2,-3.6),(-13.2,4.4),'8.0 m',0)
        for t,x,y in(('Kitchen',-6.6,1.95),('Living',.6,-2.3),('Dining',7.0,-1.5),('Deck',-2.4,-4.75)):text(x,y,t)
    al=np.asarray(a);rgba=np.zeros((*al.shape,4),np.uint8);rgba[...,0],rgba[...,1],rgba[...,2]=INK[2],INK[1],INK[0];rgba[...,3]=al
    cv2.imwrite(OUT+f'plan-{name}.webp',rgba,[cv2.IMWRITE_WEBP_QUALITY,80]);print(name,rgba.shape,os.path.getsize(OUT+f'plan-{name}.webp')//1024,'KB')
    paper=np.full((*al.shape,3),(245,248,251),np.float32);k=(al/255.)[...,None];cv2.imwrite(f'/tmp/plan-{name}.jpg',paper*(1-k)+np.array(INK[::-1],np.float32)*k,[1,88])
make('wide',.5);make('tall',.5)
