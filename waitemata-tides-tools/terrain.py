"""Build the two-island terrain for the Waitematā and Shore Study cameras.

python3 waitemata-tides-tools/terrain.py /path/to/BA32.ovr
Requires numpy, scipy, pyproj, tifffile and imagecodecs (LERC).
BA32.ovr is bytes 0..17849046 inclusive of
https://nz-elevation.s3.ap-southeast-2.amazonaws.com/new-zealand/new-zealand/dem_1m/2193/BA32.tiff
These contain the 4 m overview, not all the underlying 1 m cells.
Toitū Te Whenua LINZ and Auckland Council, CC BY 4.0. See media/SOURCES.md.
"""
import hashlib, json, math, struct, sys
from pathlib import Path
from pyproj import Transformer, CRS
from scipy.ndimage import label, binary_erosion, map_coordinates
from scipy.spatial import Delaunay
import numpy as np
import tifffile

src=Path(sys.argv[1])
assert hashlib.sha256(src.read_bytes()[:17849047]).hexdigest()=='40d500bf7a7f02d8af78533f4d6b5bb34bb109848302a0226befa920055c80f9'
lat,lon=-36.8441,174.8312
eye=CRS.from_proj4(f'+proj=aeqd +lat_0={lat} +lon_0={lon} +ellps=GRS80 +units=m')
nztm=Transformer.from_crs(eye,2193,always_xy=True)
with tifffile.TiffFile(src) as tif:
    page=tif.pages[2]
    dem=page.asarray()
    assert dem.shape==(9000,6000) and page.nodata==-9999
    assert tif.geotiff_metadata['ProjectedCSTypeGeoKey']==2193
    assert tif.geotiff_metadata['ModelTiepoint'][3:5]==[1756000.,5946000.]
    peak=np.unravel_index(dem.argmax(),dem.shape)
    px,py=nztm.transform(1756002+4*peak[1],5945998-4*peak[0],direction='INVERSE')
    print('BA32 peak',px,py,float(dem[peak]),math.degrees(math.atan2(px,py)),math.hypot(px,py))
    assert 258<dem[peak]<259 and abs(math.degrees(math.atan2(px,py))-21)<.1

def elevations(east,north):
    x,y=nztm.transform(east,north)
    return map_coordinates(dem,[(5946000.-y)/4-.5,(x-1756000.)/4-.5],order=1,cval=-9999)

# Use the connected land component containing the crater and the causeway.
# Exclude nodata, the city, unrelated islands and the sea. No inferred bathymetry.
grid=8
x,y=np.meshgrid(np.arange(-512,9712,grid),np.arange(12896,3696,-grid))
h=elevations(x,y)
dist=np.hypot(x,y)
ids,n=label(h>.3)
land=ids==ids[np.unravel_index(h.argmax(),h.shape)]
assert 36<land.sum()*grid**2/1e6<42
edge=land&~binary_erosion(land)
az=np.arctan2(x,y)
slope=(h-dist**2/(2*6371000)-2)/dist
bucket=np.floor(az/.0009).astype(int)+300
maxima=np.full(1800,-1.)
np.maximum.at(maxima,bucket[land],slope[land])
ridge=land&(slope==maxima[bucket])
# Exact sightline samples, more detail near the crater, fewer triangles
# on the hidden back slopes. Weighted drainage and relief are in the DEM.
rng=np.random.default_rng(260)
stride=np.where(h>165,2,np.where((h>75)|(y<5850),5,9))
choose=land&(((x//grid % stride==0)&(y//grid % stride==0))|ridge|(edge&(rng.random(h.shape)<.27)))
X,Y,Z=x[choose],y[choose],h[choose]
X=np.append(X,round(px))
Y=np.append(Y,round(py))
Z=np.append(Z,dem[peak])
pos=np.stack([X,Y],axis=1)
triangles=Delaunay(pos).simplices
mid=pos[triangles].mean(axis=1)
ix=np.rint((mid[:,0]+512)/grid).astype(int)
iy=np.rint((12896-mid[:,1])/grid).astype(int)
longest=np.linalg.norm(pos[triangles]-pos[np.roll(triangles,1,axis=1)],axis=2).max(axis=1)
triangles=triangles[land[iy,ix]&(longest<=188)]
assert len(pos)<65536 and len(triangles)<85000
# Millimetre precision would imply survey fidelity the overview does not have.
# Store east/north in metres and heights in decimetres relative to NZVD2016.
out=Path(__file__).resolve().parents[1]/'waitemata-tides/data/rangitoto.bin'
points=np.stack([X,Y,np.rint(Z*10)],axis=1).astype('<i2')
out.write_bytes(struct.pack('<4sII',b'RGT1',len(pos),len(triangles))+points.tobytes()+triangles.astype('<u2').tobytes())
print('Peak preserved',int(points[:,2].max())/10,'m. Visible ridge',int(ridge.sum()),'points.')
print(len(pos),'positions',len(triangles),'triangles',out.stat().st_size,'bytes',hashlib.sha256(out.read_bytes()).hexdigest())
