# place.py  what stands past the fence: other people's trees, with gaps for the sky between them. y up, metres
import numpy as np
from yard import LAWN,X0,X1,Z1
r=np.random.default_rng(12)
NEAR=[(-7.4,-7.5,6.8),(-1.2,-11.5,8.6),(4.6,-15.5,7.2),(15.8,-9.5,9.2),(20.5,-3.0,7.4),(-12.5,-1.0,7.9),(-8.1,7.2,5.0),(-9.6,15.4,6.6),(-7.7,23.6,5.2),(18.2,5.6,5.4),(18.9,13.8,6.9),(17.9,22.4,5.5),(-2.4,31.4,5.8),(5.8,33.4,7.2),(13.2,31.0,6.1),(-9.8,31.0,6.6),(20.4,30.0,7.0)]
OLD=[(x,LAWN,z,h,h*.25*(1+.25*r.random()),r.random()*6.283,int(r.integers(0,4)),-99.) for x,z,h in NEAR]
n=0
while n<150:
    # thickest behind the house and down the sides, thinning out towards the shore
    a=r.random()*6.283;d=21+66*r.random()**1.25;x,z=5+d*np.sin(a),9+d*np.cos(a)
    if X0-8.5<x<X1+8.5 and -13<z<Z1+9:continue
    if any((x-q[0])**2+(z-q[2])**2<11 for q in OLD):continue
    h=3.6+3.7*r.random()**1.3+(1.6 if r.random()<.10 else 0)-max(0,d-50)*.02;OLD.append((x,LAWN-max(0,d-34)*.13,z,h,h*(.30+.10*r.random()),r.random()*6.283,int(r.integers(0,4)),-99.));n+=1
# and under them the scrub that comes up along any fence
def scrub(x,z,h):OLD.append((x,LAWN-max(0,np.hypot(x-5,z-9)-34)*.13-.05,z,h,h*(.30+.12*r.random()),r.random()*6.283,4,-99.))
for side in(-1,1):
    z=-9.
    while z<29:x=(X0-1.5-1.3*r.random()) if side<0 else (X1+1.5+1.3*r.random());scrub(x,z,1.7+1.5*r.random());z+=1.5+1.5*r.random()
x=X0
while x<X1:scrub(x,-9.5-3*r.random(),1.8+1.5*r.random());x+=1.6+1.4*r.random()
n=0
while n<230:
    a=r.random()*6.283;d=16+46*r.random()**.8;x,z=5+d*np.sin(a),9+d*np.cos(a)
    if X0-2.5<x<X1+2.5 and -9<z<Z1+3:continue
    scrub(x,z,1.6+2.2*r.random());n+=1
OLD=np.array(OLD)
