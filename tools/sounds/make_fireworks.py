# Fireworks over water, as sound: worked out here, no recordings. python3 -I tools/sounds/make_fireworks.py auckland/fireworks
# Each take has its own slot in one file; the page cuts them out and lets each arrive when it would (343 metres a second).
import sys,subprocess,json,os,tempfile
import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
SR=44100;rng=np.random.default_rng(31)
def lp(x,f,o=2):return sosfilt(butter(o,min(f,SR*.45),'low',fs=SR,output='sos'),x)
def hp(x,f,o=2):return sosfilt(butter(o,f,'high',fs=SR,output='sos'),x)
def bp(x,a,b,o=2):return sosfilt(butter(o,[a,min(b,SR*.45)],'band',fs=SR,output='sos'),x)
T=lambda s:np.arange(int(s*SR))/SR
def falling(x,f0,f1,rate):
    # a one-pole filter that closes as the sound goes on: the air takes the top off first
    y=np.zeros_like(x);s=0.;s2=0.;f=f1+(f0-f1)*np.exp(-np.arange(len(x))/SR*rate);a=1-np.exp(-2*np.pi*f/SR)
    for i in range(len(x)):
        s+=a[i]*(x[i]-s);s2+=a[i]*(s-s2);y[i]=s2
    return y
def harbour(long=2.6,first=.16,wet=.42,dark=1.0):
    # what comes back: the water at once, then wharves, towers and the far shore, each duller than the last
    n=int(long*SR);h=np.zeros(n);h[0]=1;h[int(rng.uniform(.004,.008)*SR)]+=.55
    bands=[np.zeros(n) for _ in range(4)];t=first
    while t<long-.05:
        k=min(3,int(t/long*4*dark));bands[k][int(t*SR)]+=rng.choice([-1,1])*wet*np.exp(-t/.62)*rng.uniform(.35,1);t+=rng.exponential(.021+.02*t)
    for b,f in zip(bands,(3200,1700,900,520)):h+=lp(b,f,1)
    tail=lp(rng.standard_normal(n),420,1)*np.exp(-T(long)/.75)*(1-np.exp(-T(long)/.12))*.020;return h+tail
def boom(size=1.,long=2.9):
    t=T(1.1);d=.0052*size**.6;shock=np.where(t<2*d,np.sin(np.pi*t/d)*(1-t/(2*d)),0)*1.6
    body=falling(rng.standard_normal(len(t)),2600/size**.5,150,11)*np.exp(-t/(.13*size**.4))*(1-np.exp(-t/.0009));body/=abs(body).max()
    f=38+(74/size**.35)*np.exp(-t*13);thump=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/(.19*size**.5))*(1-np.exp(-t/.003))
    x=shock*.55+body*.95+thump*.85;y=fftconvolve(x,harbour(long,.13+.05*size))[:int(long*SR)]
    return np.tanh(y*1.25)
def pop(long=1.2):
    t=T(.35);x=falling(rng.standard_normal(len(t)),5200,420,22)*np.exp(-t/.032);x/=abs(x).max();f=95+150*np.exp(-t*40);x=x*.9+np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/.05)*.6
    return np.tanh(fftconvolve(x,harbour(long,.10,.26))[:int(long*SR)]*1.2)
def crackle(long=1.9,n=230):
    y=np.zeros(int(long*SR));at=np.sort(rng.beta(1.7,2.6,n)*(long-.35))
    for a in at:
        m=int(rng.uniform(.0016,.005)*SR);c=rng.standard_normal(m)*np.exp(-np.arange(m)/(m*.22));g=min(1.6,rng.lognormal(-1.1,.75));i=int(a*SR);y[i:i+m]+=c*g*(1-.45*a/long)
    y=hp(y,900,1);y=y*.9+lp(y,2600,1)*.8;return np.tanh(fftconvolve(y,harbour(.9,.05,.16,.8))[:len(y)]*.9)
def sizzle(long=2.7):
    t=T(long);x=bp(rng.standard_normal(len(t)),2400,8200,1)*(1-np.exp(-t/.35))*np.exp(-t/1.05);g=np.zeros(len(t))
    for a in rng.uniform(.1,long-.2,190):
        m=int(rng.uniform(.0008,.0022)*SR);i=int(a*SR);g[i:i+m]+=rng.standard_normal(m)*rng.lognormal(-1.5,.7)*np.exp(-a/1.3)
    return x*.32+hp(g,1500,1)*.8
def lift(long=.75):
    t=T(long);f=64+105*np.exp(-t*34);tube=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/.075)*(1-np.exp(-t/.0016))
    puff=falling(rng.standard_normal(len(t)),1500,190,18)*np.exp(-t/.055);puff/=abs(puff).max()
    away=bp(rng.standard_normal(len(t)),700,2600,1)*(1-np.exp(-t/.05))*np.exp(-t/.20)*.10
    return np.tanh((tube*1.0+puff*.62+away)*1.15)
def volley(long=1.1):
    y=np.zeros(int(long*SR))
    for a in np.sort(rng.uniform(0,.30,8)):
        p=pop(.6)*rng.uniform(.35,.8);i=int(a*SR);y[i:i+len(p)]+=p[:len(y)-i]
    return np.tanh(y*.9)
PARTS=[('lift',[lift() for _ in range(3)],.80),('boom',[boom(s) for s in(.8,1.,1.15,1.3)],.88),('big',[boom(s,3.3) for s in(1.9,2.4)],.92),('pop',[pop() for _ in range(3)],.62),('crackle',[crackle(),crackle(1.9,300)],.55),('sizzle',[sizzle()],.30),('volley',[volley(),volley()],.70)]
out=[];cuts={};at=.05;out.append(np.zeros(int(.05*SR)))
for name,takes,level in PARTS:
    cuts[name]=[]
    for x in takes:
        x=hp(x,26,1);x=x/abs(x).max()*level;n=len(x);e=int(.12*SR);x[-e:]*=np.linspace(1,0,e)**2;x[:22]*=np.linspace(0,1,22);cuts[name].append([round(at,4),round(n/SR,3)]);out+= [x,np.zeros(int(.06*SR))];at+=n/SR+int(.06*SR)/SR
y=np.concatenate(out);folder=sys.argv[1]
with tempfile.TemporaryDirectory() as d:
    raw=os.path.join(d,'a.f32');y.astype('<f4').tofile(raw);subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i',raw,'-c:a','libmp3lame','-b:a','96k',os.path.join(folder,'sounds.mp3')],check=True)
print(json.dumps(cuts));print(round(len(y)/SR,1),'s',os.path.getsize(os.path.join(folder,'sounds.mp3'))//1024,'KB')
for name,takes,_ in PARTS:
    x=takes[0];s=abs(np.fft.rfft(x))**2;f=np.fft.rfftfreq(len(x),1/SR);c=(s*f).sum()/s.sum();r=np.sqrt(np.convolve(x**2,np.ones(2205)/2205,'same'));p=r.argmax();q=np.nonzero(r[p:]<r.max()*.1)[0];print(name.ljust(8),'middle',int(c),'Hz','to a tenth in',round((q[0] if len(q) else len(x)-p)/SR,2),'s')
