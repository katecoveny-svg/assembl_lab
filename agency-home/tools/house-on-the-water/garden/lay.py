# What the planting, the light and the ground all have to agree on: how high the soil lies and where the garden lamps stand.
import math
BED=[(17.2,-10.9),(17.2,-5.6),(17.3,7.0),(26,8.6),(43.4,8.6),(43.0,-.9),(28,-8.1)]
def _s(a,b,x):x=max(0.,min(1.,(x-a)/(b-a)));return x*x*(3-2*x)
def wall(x,y):
    # metres inland of the wall along the right-hand bed
    if x<28:return (y-(-11.5+(x-16.6)*2.9/11.4))*.969
    return (y-(-8.6+(x-28)*7.6/16))*.903
def shore(x):
    # the back of the land, where it meets the sea: never a straight line
    k=[(-90,26),(-40,20),(0,16),(40,24),(76,33),(110,40)]
    for (a,p),(b,q) in zip(k,k[1:]):
        if x<=b or b==110:y=p+(q-p)*(x-a)/(b-a);break
    return y+1.5*math.sin(x*.19+.4)+.8*math.sin(x*.47+1.3)+.35*math.sin(x*1.21)
def gz(x,y):
    # level behind the walls, then rising into a low mound that shows the planting in layers, and running down to the water at the back
    base=.50+.035*math.sin(x*1.3+y*.7)+.03*math.sin(y*1.9-x*.4)
    if x>17.2 and y<12:base+=.42*_s(.9,6.5,wall(x,y))*_s(17.2,20.5,x)*(1-_s(6.5,12,y))*(1-_s(40,46,x))
    if abs(x)<17.15 and -6.7<y<7:base=.44
    d=shore(x)-y
    return base if d>4.2 else -.22+(base+.22)*_s(0,4.2,d)
# x, y, how far above the soil, strength, which way it leans, how wide it opens
LAMP=[(-19.35,-6.95,.12,470,.10,.30,96),(-22.6,-6.1,.12,380,.22,.20,92),(-20.1,-2.7,.12,330,-.05,-.18,96),
 (18.15,1.75,.10,300,.05,.24,64),(21.45,4.15,.10,430,-.16,.20,60),(23.35,1.25,.10,260,-.18,.20,64),(17.95,-2.05,.10,95,.16,.10,82),(20.55,-2.75,.10,120,.16,.12,80),(20.4,6.4,.10,110,-.10,.16,80),
 (26.35,-2.55,.10,300,-.14,.18,56),(29.1,.55,.10,330,-.12,.18,54),(35.4,.45,.10,240,-.04,.18,58),(28.3,10.3,.10,420,.10,.26,94),(31.4,10.7,.10,360,-.12,.22,94),(42.4,11.6,.10,420,.10,.22,92)]
