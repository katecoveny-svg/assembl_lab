import json,urllib.request,sys,os,concurrent.futures as cf
H={'User-Agent':'assembl-lab-build'}
def go(a,res='1k',maps=('Diffuse',)):
    f=json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/'+a,headers=H),timeout=60));o=[]
    for m in maps:
        k=m if m in f else next((q for q in f if q.lower().startswith(m.lower())),None)
        if not k:print('no',a,m,list(f));continue
        u=f[k][res].get('jpg',f[k][res].get('png'))['url'];p=f'/home/claude/thirty/tex/{a}_{m.lower()}_{res}.jpg'
        if not os.path.exists(p):open(p,'wb').write(urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=300).read())
        o.append(p)
    return a,o
if __name__=='__main__':
    res=sys.argv[1];maps=sys.argv[2].split(',')
    with cf.ThreadPoolExecutor(6) as ex:
        for r in ex.map(lambda a:go(a,res,maps),sys.argv[3:]):print(r[0],len(r[1]))
