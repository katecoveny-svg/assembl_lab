# cards.py  what a shoot of kānuka looks like flat: hundreds of narrow leaves a centimetre long on hair-thin twigs, and in December small white flowers. Drawn at sixty centimetres across
import cairocffi as cairo,numpy as np,math,cv2
N=1024
def shoot(seed,flowers=1.):
    r=np.random.default_rng(seed);im=cairo.ImageSurface(cairo.FORMAT_ARGB32,N,N);g=cairo.Context(im);g.set_line_cap(cairo.LINE_CAP_ROUND);leaves=[];blooms=[]
    def twig(x,y,a,L,w,depth,bend):
        n=max(4,int(L/16));pts=[(x,y,a)]
        for i in range(n):a+=bend/n+r.normal(0,.035);x+=math.cos(a)*L/n;y+=math.sin(a)*L/n;pts.append((x,y,a))
        g.set_source_rgba(.20,.13,.085,1)
        for i in range(n):g.set_line_width(max(1.3,w*(1-.8*i/n)));g.move_to(*pts[i][:2]);g.line_to(*pts[i+1][:2]);g.stroke()
        if depth<3:
            k={0:19,1:12,2:0}[depth];
            for j in range(k):
                t=(j+.8+r.random()*.4)/(k+.6);i=min(n-1,int(t*n));px,py,pa=pts[i];s=1 if j%2 else -1;l=L*{0:.52,1:.46}[depth]*(1.12-t*.80)*(.75+.5*r.random());twig(px,py,pa+s*(.62+.30*r.random()),l,w*.42,depth+1,-s*.35*r.random())
        # leaves crowd the outer part of every twig
        if depth>=1 or True:
            m=int(L/(2.0 if depth else 6))
            for j in range(m):
                t=(.10 if depth else .55)+(.90 if depth else .45)*r.random()**.8;i=min(n-1,int(t*n));px,py,pa=pts[i];s=1 if r.random()<.5 else -1;leaves.append((px+r.normal(0,1.5),py+r.normal(0,1.5),pa+s*(.45+.5*r.random()),(11+8*r.random())*(1.1-.3*t),t,depth))
            if depth>=1:
                for j in range(r.poisson(L/70*flowers)):
                    t=.35+.6*r.random();i=min(n-1,int(t*n));blooms.append((pts[i][0]+r.normal(0,5),pts[i][1]+r.normal(0,5)))
    twig(N*.05,N*.5,r.normal(0,.05),N*.80,9,0,r.normal(0,.22));r.shuffle(leaves);leaves.sort(key=lambda q:-q[5]*.0+r.random())
    for k,(x,y,a,l,t,d) in enumerate(leaves):
        young=max(0,t-.55)*1.6*r.random();sh=.42+.58*(k/len(leaves));c=(np.array([.262,.330,.150])*(1-young)+np.array([.43,.49,.225])*young)*(.72+.5*r.random())*sh;g.set_source_rgba(*np.clip(c,0,1),1);w=l*.19;g.save();g.translate(x,y);g.rotate(a);g.move_to(0,0);g.curve_to(l*.35,-w,l*.75,-w*.9,l,0);g.curve_to(l*.75,w*.9,l*.35,w,0,0);g.fill();g.restore()
    for x,y in blooms:
        R=6.2*(.8+.4*r.random());a0=r.random()*6.28;sq=.55+.45*r.random();g.save();g.translate(x,y);g.rotate(r.random()*3.14);g.scale(1,sq)
        for q in range(5):a=a0+q*1.2566;g.set_source_rgba(.93,.92,.88,1);g.arc(math.cos(a)*R*.62,math.sin(a)*R*.62,R*.46,0,6.2832);g.fill()
        g.set_source_rgba(.42,.34,.20,1);g.arc(0,0,R*.28,0,6.2832);g.fill();g.restore()
    a=np.frombuffer(im.get_data(),np.uint8).reshape(N,N,4).astype('f4');return a
def bleed(rgb,al):
    # colour carried outward under the clear parts, so that no dark rim shows when it is seen small
    k=al>8;out=rgb.copy();m=k.astype('f4');c=rgb*m[...,None]
    for s in(3,7,17,41,97):
        b=cv2.GaussianBlur(c,(0,0),s);w=cv2.GaussianBlur(m,(0,0),s)[...,None];f=b/np.maximum(w,1e-4);h=(~k)&(w[...,0]>1e-3);out[h]=f[h];k=k|h
    return out
if __name__=='__main__':
    A=np.zeros((N*2,N*2,4),'f4')
    for i in range(4):
        a=shoot(20+i,[1.1,.55,.15,.8][i]);al=a[...,3];rgb=np.where(al[...,None]>0,a[...,:3]*255/np.maximum(al[...,None],1),0);A[(i//2)*N:(i//2+1)*N,(i%2)*N:(i%2+1)*N]=np.dstack([bleed(rgb,al),al])
        print(i,'covers',round(float((al>128).mean()),3))
    s=cv2.resize(A,(1024,1024),interpolation=cv2.INTER_AREA);cv2.imwrite('/home/claude/thirty/tex/kanuka.png',np.clip(s,0,255).astype('u1'));b=s[...,:3]*(s[...,3:]/255)+np.array([235,225,215])*(1-s[...,3:]/255);cv2.imwrite('/home/claude/thirty/look/kanuka.jpg',b)
