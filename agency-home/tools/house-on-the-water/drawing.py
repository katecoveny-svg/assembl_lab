# The house's floor plan, drawn the way an architect draws one: straight down, cut a little above the bench, walls solid, everything to
# scale. All sizes are the model's own (house.py, everyday.py, terrace.py, lounge.py). Two sheets for the lab page, one for a wide
# screen and one turned for a phone, and a third with no words or boards on it that is laid on the real deck at full size.
import cairocffi as cairo,numpy as np,math,os,sys,cv2,random
from PIL import Image,ImageDraw,ImageFont
PAGE='/home/claude/assembl_lab/lab/ui/journey/';SCENE='/home/claude/assembl_lab/agency-home/showcase/moonrise/house/'
INK=(51,33,47)
T=math.tau
def font(px):
    t='/tmp/plex-mono.ttf'
    if not os.path.exists(t):
        from fontTools.ttLib import TTFont
        f=TTFont('/home/claude/assembl_lab/lab/v3/plex-mono.woff2');f.flavor=None;f.save(t)
    return ImageFont.truetype(t,px)
class Sheet:
    # centre and size in metres on the plan, pixels to a metre, quarter turned or not
    def __init__(s,cx,cy,w,h,k,turned=False,heavy=1.):
        s.k=k;s.W,s.H=round(w*k),round(h*k);s.im=cairo.ImageSurface(cairo.FORMAT_A8,s.W,s.H);c=s.c=cairo.Context(s.im);c.set_antialias(cairo.ANTIALIAS_BEST)
        c.translate(s.W/2,s.H/2)
        # plan axes: x to the right, y up the sheet. Turned for a phone, x runs down the sheet and y to the right.
        c.transform(cairo.Matrix(k,0,0,-k,0,0) if not turned else cairo.Matrix(0,k,k,0,0,0));c.translate(-cx,-cy);s.turned=turned;s.cx,s.cy=cx,cy;s.w=heavy/k;c.set_line_join(cairo.LINE_JOIN_ROUND);c.set_line_cap(cairo.LINE_CAP_ROUND)
    def px(s,x,y):return s.c.user_to_device(x,y)
    def go(s,w=1.6,a=1.,fill=None):
        c=s.c
        if fill is not None:
            c.set_operator(cairo.OPERATOR_CLEAR);c.fill_preserve();c.set_operator(cairo.OPERATOR_OVER)
            if fill>0:c.set_source_rgba(0,0,0,fill);c.fill_preserve()
        c.set_source_rgba(0,0,0,a);c.set_line_width(w*s.w);c.stroke()
    def path(s,P,shut=False):
        c=s.c;c.new_path();c.move_to(*P[0])
        for p in P[1:]:c.line_to(*p)
        if shut:c.close_path()
        return s
    def box(s,x0,x1,y0,y1,r=0,at=None,turn=0):
        c=s.c;c.save()
        if at:c.translate(*at);c.rotate(math.radians(turn))
        c.new_path()
        if r<=0:c.rectangle(x0,y0,x1-x0,y1-y0)
        else:
            c.arc(x1-r,y1-r,r,0,T/4);c.arc(x0+r,y1-r,r,T/4,T/2);c.arc(x0+r,y0+r,r,T/2,T*.75);c.arc(x1-r,y0+r,r,T*.75,T);c.close_path()
        c.restore();return s
    def ring(s,x,y,r,a0=0,a1=T):s.c.new_path();s.c.arc(x,y,r,a0,a1);return s
    def line(s,*P):return s.path(P)
def dashes(s,P,on=.26,off=.15,w=1.2,a=.55):
    s.c.save();s.path(P,True);s.c.set_dash([on,off]);s.go(w,a);s.c.restore()
def leaf(s,x,y,a,L,w,bend=0,k=1.,mid=True):
    # one leaf seen from above
    c=s.c;c.save();c.translate(x,y);c.rotate(a);c.new_path();c.move_to(0,0);c.curve_to(L*.3,w,L*.72,w*.9+bend,L,bend);c.curve_to(L*.72,-w*.9+bend,L*.3,-w,0,0);c.restore();s.go(1.1*k,.92,0)
    if mid:c.save();c.translate(x,y);c.rotate(a);c.new_path();c.move_to(0,0);c.curve_to(L*.35,0,L*.7,bend*.6,L*.94,bend);c.restore();s.go(.8*k,.6)
def frond(s,x,y,a,L,w,bend,n=15,k=1.):
    # a feather leaf: a spine with leaflets either side
    c=s.c;S=lambda t:(L*t,bend*t*t);co,si=math.cos(a),math.sin(a);at=lambda u,v:(x+u*co-v*si,y+u*si+v*co)
    c.new_path();c.move_to(x,y)
    for i in range(1,13):c.line_to(*at(*S(i/12)))
    s.go(1.2*k,1)
    for i in range(2,n):
        t=i/n;u,v=S(t);l=w*math.sin(math.pi*min(1,t*1.05))**.7
        for q in(-1,1):s.path([at(u,v),at(u+l*.62,v+q*l)]);s.go(.95*k,.9)
def plan(s,words,floor=True,solid=True,q=1.):
    c=s.c;R=random.Random(4)
    # --- the terrace, the steps and the deck
    if floor:
        X0,X1,Y0,Y1=-17.6,16.6,-11.52,-6.0;rows=9;d=(Y1+11.2)/rows
        for j in range(1,rows):s.line((X0,-11.2+j*d),(X1,-11.2+j*d));s.go(.8,.20)
        for j in range(rows):
            x=X0-(j%2)*.6+1.2
            while x<X1:s.line((x,-11.2+j*d),(x,-11.2+(j+1)*d));s.go(.8,.20);x+=1.2
        s.line((X0,-11.2),(X1,-11.2));s.go(.9,.45);s.box(X0,X1,Y0,Y1);s.go(1.5,.9)
        s.box(-15,15,-6.6,6.6);s.go(2.2,1,0)
        for y in np.arange(-6.46,6.6,.14):s.line((-14.96,y),(14.96,y));s.go(.75,.17)
        for j,y in enumerate(np.arange(-6.6,6.5,.14)):
            x=-14.96+3.6*R.random()
            while x<14.9:s.line((x,y),(x,y+.14));s.go(.75,.30);x+=3.6
    else:s.box(-15,15,-6.6,6.6);s.go(1.6,.8)
    if floor:
        for i in range(4):s.box(-12.6,-6.2,-6.6-.46*(i+1),-6.6-.46*i);s.go(1.7,1,0)
        # which way is up
        s.line((-9.4,-8.28),(-9.4,-6.82));s.go(1.3,.9);s.path([(-9.54,-7.02),(-9.4,-6.8),(-9.26,-7.02)]);s.go(1.3,.9);s.ring(-9.4,-8.28,.05);s.go(1.2,.9,1)
    # --- indoors: a clean floor, boards only just there
    s.box(-9.55,9.55,-3.65,4.62);s.go(0,0,0)
    if floor:
        for j,y in enumerate(np.arange(-3.6,4.3,.38)):
            s.line((-9.5,y),(9.5,y));s.go(.7,.085)
    # --- kitchen
    s.box(-9.2,-4.8,3.68,4.30);s.go(1.7*q,1,0);s.box(-7.72,-7.02,3.80,4.16,.05);s.go(1.2*q,.95);s.box(-6.42,-5.70,3.78,4.18,.03);s.go(1.2*q,.95)
    for x in(-6.24,-5.88):
        for y in(3.89,4.07):s.ring(x,y,.068);s.go(1.0*q,.9)
    s.ring(-7.37,3.98,.02);s.go(1.0*q,.9)
    dashes(s,[(-9.2,3.90),(-4.8,3.90),(-4.8,4.30),(-9.2,4.30)],.12,.08,.9*q,.5)
    s.box(-8.6,-5.3,-.95,.15);s.go(1.9*q,1,0);s.box(-7.62,-6.98,-.62,-.22,.05);s.go(1.2*q,.95);s.ring(-7.3,-.42,.02);s.go(1*q,.9);s.line((-7.3,-.10),(-7.3,-.30));s.go(1.6*q,.95)
    for x in(-7.9,-6.95,-6.0):s.ring(x,-1.42,.19);s.go(1.6*q,1,0);s.ring(x,-1.42,.145);s.go(.9*q,.6)
    # --- living room: rug, sofa, two easy chairs, a round table
    s.box(-1.15,3.15,-1.0,2.1);s.go(1.3*q,.85,0)
    for x in np.arange(-1.05,3.1,.10):
        for y,e in((-1.0,-1),(2.1,1)):s.line((x,y),(x+.01,y+e*.055));s.go(.8*q,.55)
    s.box(-.911,2.911,1.310,2.360,.03);s.go(1.9*q,1,0);s.line((-.738,2.232),(2.738,2.232));s.go(1.2*q,.95)
    for x in(-.738,2.738):s.line((x,1.32),(x,2.35));s.go(1.4*q,1)
    for i in range(3):s.box(-.735+i*1.159,-.735+(i+1)*1.159-.006,1.312,2.215,.03);s.go(1.2*q,.95);s.box(-.715+i*1.159,-.735+(i+1)*1.159-.024,2.01,2.225,.09);s.go(1.2*q,.95,0)
    s.box(-.24,.24,-.10,.10,.05,(-.38,1.86),14);s.go(1.1*q,.95,0);s.box(-.20,.20,-.09,.09,.05,(2.30,1.86),-10);s.go(1.1*q,.95,0)
    for x,t in((-.1,18),(2.1,-16)):
        at=(x,-1.35);s.box(-.36,.36,-.42,.38,.05,at,t);s.go(1.7*q,1,0);s.box(-.28,.28,-.24,.36,.06,at,t);s.go(1.1*q,.9);s.box(-.28,.28,-.40,-.24,.05,at,t);s.go(1.1*q,.9)
        for e in(-.33,.33):s.box(e-.03,e+.03,-.38,.38,.02,at,t);s.go(1.1*q,1,0)
    s.ring(1.05,.35,.555);s.go(1.9*q,1,0);s.ring(1.05,.35,.525);s.go(.9*q,.5)
    # --- dining: a long table laid for six
    for x in(6.15,7.0,7.85):
        for y,e in((-.32,-1),(1.38,1)):
            s.box(x-.23,x+.23,y-.21,y+.21,.07);s.go(1.6*q,1,0);s.ring(x,y+e*.02,.255,(T/2 if e<0 else 0)+.12,(T if e<0 else T/2)-.12);s.go(2.0*q,1)
    s.box(5.5,8.5,.02,1.045);s.go(1.9*q,1,0);s.box(5.5,8.5,.44,.63);s.go(.9*q,.55)
    for x in(6.15,7.0,7.85):
        for y in(.24,.83):s.ring(x,y,.13);s.go(1.0*q,.85)
    # --- shelves along the back, the lamps, the painting
    s.box(-2.2,4.6,4.02,4.30);s.go(1.6*q,1,0)
    for x in(-.5,1.2,2.9):s.line((x,4.02),(x,4.30));s.go(1.2*q,.9)
    s.box(5.6,8.4,4.25,4.30);s.go(1.2*q,.9)
    s.ring(3.3,2.7,.18);s.go(1.4*q,1,0);s.ring(3.3,2.7,.03);s.go(1.2*q,1);c.save();s.path([(3.22,2.62),(2.86,2.2),(2.32,1.66)]);c.set_dash([.09,.06]);s.go(1.1*q,.8);s.ring(2.1,1.45,.25);s.go(1.1*q,.8);c.restore()
    # --- plants
    for x,y,n,L,sd in((-3.70,-2.16,8,1.02,5),):
        s.ring(x,y,.20);s.go(1.3*q,1,0);r=random.Random(sd)
        for i in range(n):frond(s,x,y,T*(i+.2*r.random())/n+.2,L*(.78+.3*r.random()),.20,.18*(r.random()-.5),k=q)
    r=random.Random(3);s.ring(4.6,-2.62,.265);s.go(1.3*q,1,0)
    for i in range(13):a=i*2.39996+.3;leaf(s,4.6+.05*math.cos(a),-2.62+.05*math.sin(a),a,.72-.028*i,.125-.004*i,.04*(r.random()-.5),q)
    s.ring(-1.58,1.60,.11);s.go(1.2*q,1,0)
    for i in range(11):frond(s,-1.58,1.60,T*i/11+.1*r.random(),.36+.08*r.random(),.075,.06*(r.random()-.5),11,q*.8)
    if floor:
        # --- outdoors: the fire bowl, chairs, a side table, flax in a pot
        s.ring(-9.4,-5.05,.62);s.go(1.8,1,0);s.ring(-9.4,-5.05,.40);s.go(1.2,.9);r=random.Random(9)
        for i in range(5):a=T*i/5+.3;s.line((-9.4+.05*math.cos(a),-5.05+.05*math.sin(a)),(-9.4+.27*math.cos(a+.25),-5.05+.27*math.sin(a+.25)));s.go(3.4,.95)
        for x,y,t in((-11.55,-4.92,98),(-7.42,-4.75,-104),(12.05,-4.55,40),(13.45,-3.75,12)):
            at=(x,y);s.box(-.35,.35,-.40,.38,.05,at,180+t);s.go(1.6,1,0);s.box(-.28,.28,-.38,-.22,.05,at,180+t);s.go(1.1,.9);s.box(-.28,.28,-.20,.36,.05,at,180+t);s.go(1.1,.9)
        s.ring(12.95,-4.85,.26);s.go(1.5,1,0)
        for i in range(17):a=T*i/17;leaf(s,3.05,-4.28,a+.1*r.random(),.36+.14*r.random(),.026,0,1,False)
        s.ring(3.05,-4.28,.12);s.go(1.2,1,0)
    # --- glass: two fine lines and the steel between the panes. One panel of the front stands open, and one at the dining end.
    n=8;w=19/n
    for i in range(n):
        a,b=-9.5+i*w+.03,-9.5+(i+1)*w-.03
        if i==4:
            for y in(-3.50,-3.46):s.line((a+w*.98,y),(b+w*.98,y));s.go(1.1*q,.9)
            continue
        for y in(-3.628,-3.572):s.line((a,y),(b,y));s.go(1.2*q,.95)
    for x in(-9.5,9.5):
        for i in range(3):
            a,b=-3.6+i*8/3+.03,-3.6+(i+1)*8/3-.03
            if x>0 and i==0:
                for u in(9.36,9.40):s.line((u,a+2.62),(u,b+2.62));s.go(1.1*q,.9)
                continue
            for u in(x-.028,x+.028):s.line((u,a),(u,b));s.go(1.2*q,.95)
    P=[(-9.5+i*w,-3.6) for i in range(n+1)]+[(x,-3.6+i*8/3) for x in(-9.5,9.5) for i in(1,2,3)]
    for x,y in P:s.box(x-.055,x+.055,y-.075,y+.075);s.go(1.0,1,1)
    for x in(-11.9,-7.1,-2.4,2.4,7.1,10.9):s.ring(x,-5.95,.085);s.go(1.0,1,1)
    # curtains, drawn back
    for x0,x1,y,h in((-9.35,-8.2,-3.38,1),(8.0,9.2,-3.38,1),(-2.1,-1.35,-3.40,1)):
        k=int((x1-x0)/.075);s.path([(x0+(x1-x0)*i/k,y+(.05 if i%2 else -.05)) for i in range(k+1)]);s.go(1.1*q,.85)
    # --- the walls the plan cuts through: the hearth and the back
    hearth=[(-4.5,-1.7),(-2.7,-1.7),(-2.7,-.35),(-3.5,-.35),(-3.5,1.25),(-2.7,1.25),(-2.7,2.7),(-4.5,2.7)];back=[(-9.6,4.32),(9.6,4.32),(9.6,4.62),(-9.6,4.62)]
    s.box(-3.0,-2.35,-1.0,1.9);s.go(1.4*q,1,0)
    for P in(hearth,back):
        s.path(P,True)
        if solid:s.go(1.6,1,1)
        else:
            s.go(2.0*q,1,0);c.save();s.path(P,True);c.clip()
            x0,x1=min(p[0] for p in P),max(p[0] for p in P);y0,y1=min(p[1] for p in P),max(p[1] for p in P);u=x0-(y1-y0)
            while u<x1:s.line((u,y0),(u+(y1-y0),y1));s.go(1.3*q,.85);u+=.17
            c.restore()
    s.box(-3.5,-2.7,-.35,1.25);s.go(1.2*q,.95)
    for y,a in((.12,.12),(.42,-.1),(.72,.16)):s.line((-3.32,y-.22),(-2.92,y+.22+a));s.go(3.6 if floor else 2.4,.95)
    # the edge of the roof overhead
    dashes(s,[(-12.4,-6.3),(11.4,-6.3),(11.4,5.4),(-12.4,5.4)],.34,.17,1.3*q,.62)
def words(s,u,tall):
    a=Image.frombuffer('L',(s.W,s.H),np.ndarray((s.H,s.im.get_stride()),np.uint8,s.im.get_data())[:,:s.W].copy().tobytes(),'raw','L',0,1).copy();dr=ImageDraw.Draw(a)
    def text(x,y,t,size=12.5,tone=238):
        F=font(round(size*u));p=s.px(x,y);bb=dr.textbbox(p,t,font=F,anchor='mm');m=5*u;dr.rounded_rectangle((bb[0]-m*1.5,bb[1]-m,bb[2]+m*1.5,bb[3]+m),radius=3*u,fill=0);dr.text(p,t,font=F,fill=tone,anchor='mm')
    def dim(p0,p1,t):
        a0,a1=np.array(s.px(*p0)),np.array(s.px(*p1));d=(a1-a0)/np.linalg.norm(a1-a0);n=np.array([-d[1],d[0]])*u;lw=max(1,round(1.1*u));dr.line([*(a0-d*u*9),*(a1+d*u*9)],fill=205,width=lw)
        for p in(a0,a1):r=(d*u+n)*5;dr.line([*(p-r),*(p+r)],fill=240,width=max(1,round(1.7*u)));dr.line([*(p-n*9),*(p+n*9)],fill=150,width=lw)
        F=font(round(12.5*u));c=(a0+a1)/2;bb=dr.textbbox(tuple(c),t,font=F,anchor='mm');dr.rectangle((bb[0]-7*u,bb[1]-4*u,bb[2]+7*u,bb[3]+4*u),fill=0);dr.text(tuple(c),t,font=F,fill=240,anchor='mm')
    dim((-9.5,5.92),(9.5,5.92),'19.0 m');dim((12.7,-3.6),(12.7,4.4),'8.0 m') if not tall else dim((-13.2,-3.6),(-13.2,4.4),'8.0 m')
    for t,x,y in(('Kitchen',-7.0,1.7),('Living',.95,-2.45),('Dining',7.0,-1.55),('Deck',-2.6 if not tall else -.2,-4.85)):text(x,y,t)
    return np.asarray(a)
def save(al,path,q):
    r=np.zeros((*al.shape,4),np.uint8);r[...,:3]=INK[::-1];r[...,3]=al;cv2.imwrite(path,r,[cv2.IMWRITE_WEBP_QUALITY,q]);print(path.split('/')[-1],al.shape,os.path.getsize(path)//1024,'KB')
    k=(al/255.)[...,None].astype(np.float32);cv2.imwrite('/tmp/'+path.split('/')[-1].replace('.webp','.jpg'),np.full((*al.shape,3),(242,246,249),np.float32)*(1-k)+np.array(INK[::-1],np.float32)*k,[1,90])
# As the camera overhead sees the deck: 27 m up through a 40 degree lens on a wide screen, 35 m up through 46 on a phone.
F=1.1
if __name__=='__main__':
    hw=2*(27-F)*math.tan(math.radians(20));s=Sheet(-1.6,-2.2,hw*3600/1600,hw,1600/hw);plan(s,True);save(words(s,1600/900,False),PAGE+'plan-wide.webp',86);print('wide',hw*2.25,hw)
    ht=2*(35-F)*math.tan(math.radians(23));s=Sheet(2.6,-.7,ht*1200/2130,ht,2130/ht,True);plan(s,True);save(words(s,2130/850,True),PAGE+'plan-tall.webp',86);print('tall',ht)
    # laid on the deck: lines only, a little heavier, so they hold from the water's edge
    s=Sheet(0,0,30.4,13.6,3072/30.4,heavy=2.1);plan(s,False,floor=False,solid=False,q=1.25);a=np.ndarray((s.H,s.im.get_stride()),np.uint8,s.im.get_data())[:,:s.W].copy();cv2.imwrite(SCENE+'plan.webp',a,[cv2.IMWRITE_WEBP_QUALITY,82]);print('deck',a.shape,os.path.getsize(SCENE+'plan.webp')//1024,'KB');cv2.imwrite('/tmp/plan-deck.jpg',a)
