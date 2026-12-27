import numpy as np,cv2,subprocess,os
W,H=4096,160;s=np.fromfile('/tmp/bay/strip.f32',np.float32).reshape(H,W,8);al=s[...,3];w=np.maximum(al,1e-4)[...,None];c=s[...,:3]/w;n=s[...,4:6]/w;d=s[...,6:7]/w
m=(al<.02).astype(np.uint8)
def fill(a): # carry the edge colours outwards, so nothing dark shows along the skyline
    k=a.copy();k[m>0]=0;g=(1-m).astype(np.float32);o=k.copy();r=1
    for r in (1,2,4,8,16,32,64):
        b=cv2.GaussianBlur(k*g[...,None],(0,0),r);q=cv2.GaussianBlur(g,(0,0),r);hole=(o.sum(2)==0)&(q>.002)&(m>0);b=b.reshape(o.shape);o[hole]=(b/np.maximum(q,1e-6)[...,None])[hole]
    return o
c=fill(c);d=fill(np.repeat(d,3,2))[...,:1];n2=n.copy();n2[m>0]=0
sr=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.maximum(a,1e-6)**(1/2.4)-.055)
# a photo taken from above is darker than leaves seen from the side in the sun: lifted so the page's own light can do the rest
A=np.dstack([np.clip(sr(np.clip(c*1.55,0,1)),0,1)*255,al*255]).round().astype(np.uint8)
B=np.dstack([n2[...,0]*127.5+127.5,n2[...,1]*127.5+127.5,np.clip((d[...,0]-np.log(300))/(np.log(95000)-np.log(300)),0,1)*255]).clip(0,255).round().astype(np.uint8)
D='/home/claude/ph/tides/';cv2.imwrite('/tmp/a.png',A[...,[2,1,0,3]]);cv2.imwrite('/tmp/b.png',B[...,::-1])
subprocess.run(['node','-e',"const s=require('/opt/npm-tools/node_modules/sharp');Promise.all([s('/tmp/a.png').webp({quality:84,alphaQuality:95,effort:6,smartSubsample:true}).toFile('%sland.webp'),s('/tmp/b.png').webp({quality:88,effort:6,smartSubsample:true}).toFile('%sland-n.webp')])"%(D,D)],check=True)
print([(f,os.path.getsize(D+f)//1024) for f in('land.webp','land-n.webp')])
al=al[...,None];dd=np.exp(d);nz=np.sqrt(np.clip(1-(n**2).sum(2,keepdims=True),0,1));V=[]
for (saz,sel,sc,sk,hz,L) in ((300,38,(2.5,2.35,2.1),(.5,.62,.85),(.62,.74,.87),30000),(262,9,(2.6,1.7,.95),(.42,.45,.55),(.80,.68,.62),30000),(245,-3,(0,0,0),(.75,.62,.74),(.62,.46,.50),26000)):
    sun=np.array([np.sin(np.radians(saz))*np.cos(np.radians(sel)),np.cos(np.radians(saz))*np.cos(np.radians(sel)),np.sin(np.radians(sel))]);l=np.clip(n[...,:1]*sun[0]+n[...,1:2]*sun[1]+nz*sun[2],0,1)
    v=c*(l*np.array(sc)+(.5+.5*nz)*np.array(sk));T=np.exp(-dd/L);v=v*T+np.array(hz)*(1-T);v=v*al+np.array(hz)*(1-al);im=(np.clip(sr(np.clip(v,0,1)),0,1)*255).astype(np.uint8)[...,::-1];V+=[im[:,650:2150],im[:,2150:3650]]
cv2.imwrite('/tmp/z.jpg',np.vstack(V),[1,94])
