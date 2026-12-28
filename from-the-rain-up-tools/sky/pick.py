import json,os,subprocess,numpy as np,cv2
from concurrent.futures import ThreadPoolExecutor
os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
d=json.load(open('hdris.json'));os.makedirs('k1',exist_ok=True)
want=[k for k,v in d.items() if 'outdoor' in v['categories'] and ('partly cloudy' in v['categories']) and ('morning-afternoon' in v['categories'] or 'sunrise-sunset' in v['categories'] or 'midday' in v['categories']) and ('skies' in v['categories'] or 'puresky' in k) and 'urban' not in v['categories']]
print(len(want))
def get(k):
    f=f'k1/{k}.hdr'
    if not os.path.exists(f):subprocess.run(['curl','-s','-m','90','-o',f,f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/{k}_1k.hdr'])
    return k
with ThreadPoolExecutor(6) as p:list(p.map(get,want))
out=[]
for k in want:
    a=cv2.imread(f'k1/{k}.hdr',-1)
    if a is None:continue
    l=a.max(-1);b=cv2.GaussianBlur(l,(0,0),2);j,i=np.unravel_index(b.argmax(),b.shape);H,W=l.shape;el=90-(j+.5)/H*180;out.append((round(el,1),k,round(i/W,3),float(l.max()),round(float(np.median(l[int(H*.2):int(H*.47)])),3)))
out.sort();json.dump(out,open('sun.json','w'));[print(o) for o in out]
