import json,urllib.request,sys,os,concurrent.futures as cf,cv2,numpy as np
H={'User-Agent':'assembl-lab-build'}
def go(a,res='1k'):
    p=f'/home/claude/thirty/sky/{a}_{res}.hdr'
    if not os.path.exists(p):
        f=json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/'+a,headers=H),timeout=60));u=f['hdri'][res]['hdr']['url'];open(p,'wb').write(urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=300).read())
    return a,p
if __name__=='__main__':
    with cf.ThreadPoolExecutor(6) as ex:R=list(ex.map(lambda a:go(a,sys.argv[1]),sys.argv[2:]))
    T=[]
    for a,p in R:
        i=cv2.imread(p,-1)[:,:,:3];h,w=i.shape[:2];k=np.unravel_index(i.sum(2).argmax(),(h,w));el=90-(k[0]+.5)/h*180;t=cv2.resize(i[:h//2],(720,180),interpolation=cv2.INTER_AREA);t=t*.55;t=np.clip(t*(2.51*t+.03)/(t*(2.43*t+.59)+.14),0,1)**(1/2.2);t=(t*255).astype('u1');cv2.putText(t,f'{a} sun {el:.0f}',(6,172),0,.5,(0,0,0),3);cv2.putText(t,f'{a} sun {el:.0f}',(6,172),0,.5,(255,255,255),1);T.append(t)
    while len(T)%2:T.append(T[0]*0)
    cv2.imwrite('/home/claude/thirty/look/skies.jpg',np.vstack([np.hstack(T[i:i+2]) for i in range(0,len(T),2)]))
