import sys,json;sys.path.insert(0,'/home/claude/solar')
from linz import *
from PIL import Image
p=json.load(open('/home/claude/solar/point.json'));S=('auckland/auckland_2024_0.075m',1000)
Image.fromarray(photo(p['e'],p['n'],122.88,.12,*S)).save('near.png');Image.fromarray(photo(p['e'],p['n'],38.4,.075,*S)).save('close.png');Image.fromarray(photo(p['e'],p['n'],640,1.0,*S)).save('far.png')
