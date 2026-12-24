# What the planting, the light and the ground all have to agree on: how high the soil lies and where the garden lamps stand.
import math
BED=[(17.2,-10.9),(17.2,-5.6),(17.3,7.0),(26,8.6),(43.4,8.6),(43.0,-.9),(28,-8.1)]
def _s(a,b,x):x=max(0.,min(1.,(x-a)/(b-a)));return x*x*(3-2*x)
def wall(x,y):
    # metres inland of the wall along the right-hand bed
    if x<28:return (y-(-11.5+(x-16.6)*2.9/11.4))*.969
    return (y-(-8.6+(x-28)*7.6/16))*.903
def gz(x,y):
    # level behind the walls, then rising into a low mound that shows the planting in layers
    base=.50+.035*math.sin(x*1.3+y*.7)+.03*math.sin(y*1.9-x*.4)
    if x>17.2 and y<12:base+=.42*_s(.9,6.5,wall(x,y))*_s(17.2,20.5,x)*(1-_s(6.5,12,y))*(1-_s(40,46,x))
    return .44 if abs(x)<17.15 and -6.7<y<7 else base
# x, y, how far above the soil, strength, which way it leans, how wide it opens
LAMP=[(-17.75,-7.2,.12,900,.02,.42,85),(-15.9,-5.75,-.30,800,-.30,.10,80),(-20.6,-6.6,.12,650,.25,.35,80),
 (18.15,1.75,.10,300,.05,.24,64),(21.45,4.15,.10,430,-.16,.20,60),(23.35,1.25,.10,260,-.18,.20,64),(17.95,-2.05,.10,95,.16,.10,82),(20.55,-2.75,.10,120,.16,.12,80),(20.4,6.4,.10,110,-.10,.16,80),
 (26.35,-2.55,.10,300,-.14,.18,56),(29.1,.55,.10,330,-.12,.18,54),(35.4,.45,.10,240,-.04,.18,58),(28.7,8.4,.10,900,.14,.24,84),(31.9,8.7,.10,620,-.10,.22,84),(41.5,10.5,.10,700,.1,.2,80)]
