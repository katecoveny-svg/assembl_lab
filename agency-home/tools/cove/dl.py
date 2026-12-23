import json,urllib.request,os,sys,concurrent.futures as cf
H={'User-Agent':'assembl-lab/1.0'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=120).read()
def save(u,p):
    if os.path.exists(p) and os.path.getsize(p)>0: return
    os.makedirs(os.path.dirname(p),exist_ok=True); open(p,'wb').write(get(u))
A=dict(a.split(':') for a in sys.argv[1:])
jobs=[]
for a,res in A.items():
    f=json.loads(get(f'https://api.polyhaven.com/files/{a}'))
    if 'gltf' in f and 'blend' in f and 'Diffuse' in f and False: pass
    if a.startswith('kloof') or 'puresky' in a:
        print(a,{k:list(v) if isinstance(v,dict) else v for k,v in f.items()}); continue
    g=f['blend'][res]['blend']; jobs.append((g['url'],f'as/{a}/{a}.blend'))
    for p,v in g.get('include',{}).items(): jobs.append((v['url'],f'as/{a}/{p}'))
with cf.ThreadPoolExecutor(8) as ex: list(ex.map(lambda j:save(*j),jobs))
print(len(jobs))
