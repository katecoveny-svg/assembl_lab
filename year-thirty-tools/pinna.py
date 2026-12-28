# pinna.py  one side-leaflet of a ponga frond, flat: two dozen pairs of toothed leaflets on a pale rib. Drawn, not photographed
import cairocffi as cairo,numpy as np,math,cv2,sys;sys.path.insert(0,'/home/claude/thirty/make');from cards import bleed
W,H=1536,512;r=np.random.default_rng(4);im=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H);g=cairo.Context(im)
def leaf(x,y,a,l,w,c):
    # lance-shaped, with small round teeth, darker toward its own rib
    n=11;g.save();g.translate(x,y);g.rotate(a);up=[];
    for i in range(n+1):
        t=i/n;h=w*(math.sin(math.pi*min(1,.16+t*.84))**.75)*(1-.25*t);up.append((l*t,h))
    g.move_to(0,-up[0][1]*.8)
    for i in range(n):
        (x0,h0),(x1,h1)=up[i],up[i+1];m=(x0+x1)/2+l*.018;g.curve_to(x0+(x1-x0)*.2,-h0*1.16,m,-(h0+h1)/2*1.22,x1,-h1*.80)
    g.line_to(l*1.02,0)
    for i in range(n,0,-1):
        (x0,h0),(x1,h1)=up[i],up[i-1];m=(x0+x1)/2+l*.018;g.curve_to(m,(h0+h1)/2*1.22,x1+(x0-x1)*.2,h1*1.16,x1,h1*.80)
    g.close_path();p=cairo.LinearGradient(0,-w,0,w)
    for s,k in((0,1.18),(.40,.94),(.5,.72),(.60,.94),(1,1.12)):p.add_color_stop_rgba(s,*np.clip(c*k,0,1),1)
    g.set_source(p);g.fill();g.set_source_rgba(*np.clip(c*1.35+[.05,.05,.02],0,1),.8);g.set_line_width(2.2);g.move_to(0,0);g.line_to(l*.95,0);g.stroke();g.restore()
N=25;rib=lambda t:(12+t*(W-30),H/2+7*math.sin(t*3.1))
for i in range(N):
    t=(i+.3)/N;L=(H/2-14)*(math.sin(math.pi*min(1,.24+t*.76))**.62)*(1-.10*t)
    for s in(-1,1):
        x,y=rib(t+.012*(s>0));a=s*(1.33-.42*t)+r.normal(0,.03);c=np.array([.235,.400,.145])*(.86+.26*r.random())*(1+.12*t);leaf(x,y,a,L*(.95+.08*r.random()),(W/N)*.57*(1-.22*t),c)
leaf(*rib(.975),0,W*.030,(W/N)*.30,np.array([.27,.44,.17]))
g.set_source_rgba(.42,.36,.20,1);
for i in range(60):
    t0,t1=i/60,(i+1)/60;g.set_line_width(9*(1-.75*t0));g.move_to(*rib(t0));g.line_to(*rib(t1));g.stroke()
a=np.frombuffer(im.get_data(),np.uint8).reshape(H,W,4).astype('f4');al=a[...,3];rgb=np.where(al[...,None]>0,a[...,:3]*255/np.maximum(al[...,None],1),0);o=np.dstack([bleed(rgb,al),al]);o=cv2.resize(o,(768,256),interpolation=cv2.INTER_AREA);cv2.imwrite('/home/claude/wt/thirty/year-thirty/light/ponga.webp',np.clip(o,0,255).astype('u1'),[cv2.IMWRITE_WEBP_QUALITY,84])
b=o[...,:3]*(o[...,3:]/255)+np.array([235,225,215])*(1-o[...,3:]/255);cv2.imwrite('/home/claude/thirty/look/pinna.jpg',cv2.resize(b,(1152,384)));print('covers',(al>128).mean())
