"""film.py IN.npy OUT.webp [OUT-s.webp]     the fire as one picture: 144 small ones, 16 across and 9 down, a thirtieth of a second apart, the end melting into the start.
Kept as the square root of the light, so that the thin edges of the flames keep their steps."""
import sys,numpy as np
from PIL import Image
A=np.load(sys.argv[1]);W=1.34;h=W/A.shape[2];N=144;M=min(32,len(A)-N);w=int(round(1.16/h));t=int(round(.72/h))
a=(A.shape[2]-w)//2;A=A[:,-t:,a:a+w].copy()
for i in range(M):k=(i+.5)/M;k=k*k*(3-2*k);A[i]=A[N+i]*(1-k)+A[i]*k
A=A[:N];n=np.percentile(A[A>1e-4],99.6);print(A.shape,'brightest',A.max()/n)
q=(np.clip(A/n,0,1)**.5*255).astype(np.uint8)
def sheet(tw,th,out,quality):
    o=Image.new('L',(16*tw,9*th))
    for i in range(N):o.paste(Image.fromarray(q[i]).resize((tw,th),Image.LANCZOS if tw>w else Image.BOX),(i%16*tw,i//16*th))
    o.convert('RGB').save(out,quality=quality,method=6);import os;print(out,o.size,os.path.getsize(out)//1024,'KB')
sheet(192,120,sys.argv[2],74)
if len(sys.argv)>3:sheet(96,60,sys.argv[3],70)
