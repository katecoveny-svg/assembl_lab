# The stone terrace between the house and the water, and the low walls that hold the ground each side of it.
import math
from kit import *
TOP=.125   # the terrace, one step above the sea
rr=random.Random(11)
def slabs(x0,x1,y0,y1,w=1.2,d=.6,z=TOP,skip=None):
    # large bluestone slabs laid in staggered rows, each its own tone, with a thin open joint
    rows=round((y1-y0)/d);d=(y1-y0)/rows
    for j in range(rows):
        x=x0-(j%2)*w*.5
        while x<x1-.01:
            a,b=max(x,x0),min(x+w,x1);x+=w
            if b-a<.15:continue
            if skip and skip((a+b)/2,y0+(j+.5)*d):continue
            k=1+.22*(rr.random()*2-1);box('bluestone',a+.003,b-.003,y0+j*d+.003,y0+(j+1)*d-.003,z-.05,z+.0015*rr.random(),.003,(k*1.0,k*1.0,k*(1+.05*rr.random())))
X0,X1,Y0,Y1=-17.6,16.6,-11.2,-6.0
slabs(X0,X1,Y0,Y1)
box('concrete_dark',X0+.0,X1-.0,Y0+.02,Y1,TOP-.09,TOP-.052,.002,.5)
# the edge over the water: a thicker nosing, a dark gap, and a line of light tucked under it
for i in range(round((X1-X0)/1.8)):
    n=round((X1-X0)/1.8);w=(X1-X0)/n;k=1+.16*(rr.random()*2-1);box('bluestone',X0+i*w+.003,X0+(i+1)*w-.003,Y0-.32,Y0-.003,TOP-.075,TOP+.001,.006,k)
box('concrete_dark',X0,X1,Y0-.10,Y0+.4,-1.2,TOP-.076,.004,.6)
box('led',X0+.1,X1-.1,Y0-.115,Y0-.103,TOP-.10,TOP-.088,.001)
# walls either side: smooth concrete, coming forward on the left and running back on the right. Kept as lines; built finely in land.py
WALLS=[((-17.6,-11.5),(-17.6,-6.4)),((-17.6,-11.5),(-27,-15.2)),((16.6,-11.5),(16.6,-6.4)),((16.6,-11.5),(28,-8.6)),((28,-8.6),(44,-1.0)),((44,-1),(60,14))]
# a low wall holds the ground back under the house
WALLS.append(((-17.6,-6.05),(16.6,-6.05),.52))
WALL_TOP=.62
