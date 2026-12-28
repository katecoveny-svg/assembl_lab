from linz import *;import cv2,time
L=(1335144,5063170);t=time.time()
np.save('data/L.npy',np.array(L))
A='otago/otago_2019-2021_0.3m/rgb/2193/';M='canterbury/mackenzie_2021_0.3m/rgb/2193/';C='canterbury/canterbury_2017-2018_0.3m/rgb/2193/'
for nm,st in (('a19',A),('m21',M)):
    i,hi=patch('i',[st],['CA14'],L[0]-300,L[1]-300,L[0]+300,L[1]+300,.25,(1,2,3),0);np.save(f'data/near_{nm}.npy',np.transpose(i,(1,2,0)).astype(np.uint8));print(nm,'near',hi.mean(),round(time.time()-t,1))
    i,hi=patch('i',[st],['CA14'],L[0]-3000,L[1]-3000,L[0]+3000,L[1]+3000,.75,(1,2,3),0);np.save(f'data/mid_{nm}.npy',np.transpose(i,(1,2,0)).astype(np.uint8));print(nm,'mid',hi.mean(),round(time.time()-t,1))
z,h=patch('e',DEM,['CA14'],L[0]-1200,L[1]-1200,L[0]+1200,L[1]+1200,1);np.save('data/z1.npy',z[0]);print('z1',h.mean())
