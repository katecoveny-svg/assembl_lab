from linz import *;import cv2,time,json
def inside(p,r):
    x,y=p;c=False;j=len(r)-1
    for i in range(len(r)):
        if (r[i][1]>y)!=(r[j][1]>y) and x<(r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0]:c=not c
        j=i
    return c
d=json.load(open('data/doc.json'));L=(1335680,5063620)
for dx in (-300,0,300):
    for dy in (-300,0,300):print((dx,dy),[f['attributes']['Name'] for f in d['features'] if sum(inside((L[0]+dx,L[1]+dy),r) for r in f['geometry']['rings'])%2])
t=time.time()
# 1 m heights 2.4 km square, photo 0.15-0.3 m near, 0.6 m over 4.8 km
z,h=patch('e',DEM,['CA14'],L[0]-1200,L[1]-1200,L[0]+1200,L[1]+1200,1);print('z1',h.mean(),round(time.time()-t,1));np.save('data/z1.npy',z[0])
for nm,st in (('a25','otago/otago_2025-2026_0.15m/rgb/2193/'),('a19','otago/otago_2019-2021_0.3m/rgb/2193/'),('m21','canterbury/mackenzie_2021_0.3m/rgb/2193/'),('c17','canterbury/canterbury_2017-2018_0.3m/rgb/2193/')):
    i,hi=patch('i',[st],['CA14'],L[0]-300,L[1]-300,L[0]+300,L[1]+300,.25,(1,2,3),0);print(nm,hi.mean(),round(time.time()-t,1));q=np.transpose(i,(1,2,0)).astype(np.uint8);np.save(f'data/near_{nm}.npy',q);cv2.imwrite(f'look/near_{nm}.jpg',cv2.resize(q,(900,900),interpolation=cv2.INTER_AREA)[...,::-1])
