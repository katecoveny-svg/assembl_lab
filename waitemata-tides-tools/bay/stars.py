# the stars you can see without help, from the Yale Bright Star Catalogue (5th edition, public domain): where, how bright, how warm
import json,re,numpy as np,collections
L=json.load(open('/tmp/bay/bsc5-short.json')) if False else json.loads(open('/tmp/bay/bsc.json').read())
o=[]
for s in L:
    try:
        v=float(s['V']);r=[float(x) for x in re.findall(r'[\d.]+',s['RA'])];d=[float(x) for x in re.findall(r'[\d.]+',s['Dec'])]
    except Exception:continue
    if v>5.3:continue
    ra=(r[0]+r[1]/60+r[2]/3600)*15;dec=(d[0]+d[1]/60+d[2]/3600)*(-1 if s['Dec'].strip()[0] in '-−' else 1);k=float(s.get('K') or 6500)
    if dec>58:continue # never up from here
    o.append((v,ra,dec,k))
o.sort();a=np.array(o);print(len(a),a[:4])
b=np.zeros((len(a),3),np.uint16);b[:,0]=a[:,1]/360*65535;b[:,1]=(a[:,2]+90)/180*65535;b[:,2]=(np.clip((a[:,0]+1.5)/7*255,0,255).astype(int)<<8)|np.clip((a[:,3]-2500)/12500*255,0,255).astype(int)
b.tofile('/home/claude/ph/tides/sky/stars.bin');print(b.nbytes)
