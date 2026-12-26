# The last step before the scene goes out: sort each file by where its things are first seen from. What shows from the water stays in the
# first file, and what lies about in the rooms, or grows in the garden, goes in a second one that follows. So a phone has less than half as
# much to fetch before the scene can start. Nothing is rounded or drawn again: the numbers are only moved, and then read back to be sure.
# Run after pack3.py, table_pack.py, lounge/pack.py, garden/pack_garden.py and fold.py:   python3 parcel.py [moonrise folder]
import gzip,json,os,sys
D=os.path.join(sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(__file__),'../../showcase/moonrise'),'')
LISTS=('pos','nor','uv','tone','idx','sky','lamp','col','fin','leaf','mid','side','at')
# Too small to miss from the water: they can come in a moment after the house has.
SMALL=('log','print','fruit','leather','cloth','ceramic','clay','bisque','linen_white','linen_blue','linen_rust')
JOBS=[('house/house',('finishes',),'house/house','house/house-in',lambda p:p['name'] in SMALL),
      ('house/lounge',('parts',),'house/lounge','house/lounge-in',lambda p:p['kind'] not in('boucle','wood','book') or p['kind']=='boucle' and 'uv' not in p),
      ('garden/garden',('solids','shapes'),'garden/ground','garden/garden',lambda p:p['name'] not in('walls','soil'))]

def spans(parts,end):
    at=sorted((p[k],i,k) for i,p in enumerate(parts) for k in LISTS if type(p.get(k)) is int)
    return [(i,k,a,at[j+1][0] if j+1<len(at) else end) for j,(a,i,k) in enumerate(at)]

for name,keys,first,second,inside in JOBS:
    meta=json.load(open(D+name+'.json'))
    if 'near' in meta:print(name,'is sorted already');continue
    whole=gzip.open(D+name+'.pack').read();lists=len(meta['fold']);parts=[p for k in keys for p in meta[k]];was=json.loads(json.dumps(parts));out=(bytearray(),bytearray());folds=([],[])
    for i,k,a,b in spans(was,len(whole)):
        n=int(bool(inside(was[i])));to=out[n];to.extend(bytes(-len(to)%4));parts[i][k]=len(to)
        folds[n].extend([at-a+len(to),*rest] for at,*rest in meta['fold'] if a<=at<b);to.extend(whole[a:b])
        if n:parts[i]['in']=1
    meta['fold'],meta['near']=folds
    assert len(folds[0])+len(folds[1])==lists,'a list was lost'
    for i,k,a,b in spans(was,len(whole)):
        to,o=out[parts[i].get('in',0)],parts[i][k];assert to[o:o+b-a]==whole[a:b],(name,i,k)
    for f,b in zip((first,second),out):open(D+f+'.pack','wb').write(gzip.compress(bytes(b),9,mtime=0))
    json.dump(meta,open(D+name+'.json','w'),separators=(',',':'))
    print(name,'->',*(f'{f}.pack {os.path.getsize(D+f+".pack")//1024} KB' for f in(first,second)))
