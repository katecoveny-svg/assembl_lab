# get.py res name...   fetch Poly Haven (CC0) assets as .blend with their textures; keeps a list of where each came from
import json,urllib.request,os,sys,concurrent.futures as cf
H={'User-Agent':'assembl-lab-build'};R='/home/claude/ph/assets'
def j(u):return json.load(urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=60))
def save(u,p):
    if os.path.exists(p) and os.path.getsize(p)>0:return
    os.makedirs(os.path.dirname(p),exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=600) as r,open(p+'.part','wb') as f:
        while (b:=r.read(1<<20)):f.write(b)
    os.rename(p+'.part',p)
res=sys.argv[1];jobs=[]
for a in sys.argv[2:]:
    f=j('https://api.polyhaven.com/files/'+a);b=f['blend'].get(res) or f['blend'][sorted(f['blend'])[0]];b=b['blend'];d=f'{R}/{a}'
    jobs.append((b['url'],f'{d}/{a}.blend'))
    for k,v in b.get('include',{}).items():jobs.append((v['url'],f'{d}/{k}'))
    with open('/home/claude/ph/SOURCES.txt','a') as s:s.write(f'https://polyhaven.com/a/{a}  CC0  {res}\n')
with cf.ThreadPoolExecutor(8) as ex:list(ex.map(lambda q:save(*q),jobs))
print('ok',len(jobs))
