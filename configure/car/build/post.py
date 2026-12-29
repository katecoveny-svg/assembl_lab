"""Finish the film: a soft bloom from the lamps and hot highlights, a light vignette, fine grain, cuts and fades. No frame is generated or interpolated."""
import numpy as np, subprocess, sys, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W,H,FPS=1280,536,24
ORDER=[('S1',54),('S2',54),('S3',58),('S4',66),('S5',46),('S6',96)]
out=sys.argv[1]; card=sys.argv[2]=='card'
yy,xx=np.mgrid[0:H,0:W]; vig=1-0.20*np.clip(((xx/W-.5)**2*1.5+(yy/H-.5)**2*1.1)*2.2,0,1); rng=np.random.default_rng(7)
def frame(p):
    im=Image.open(p).convert('RGB'); a=np.asarray(im).astype(np.float32)/255; lin=a**2.2; hot=np.clip(lin-0.62,0,None)*1.6
    s=cv2.resize(np.clip(hot,0,1),(W//2,H//2),interpolation=cv2.INTER_AREA); b1=cv2.resize(cv2.GaussianBlur(s,(0,0),5),(W,H),interpolation=cv2.INTER_CUBIC); b2=cv2.resize(cv2.GaussianBlur(s,(0,0),26),(W,H),interpolation=cv2.INTER_CUBIC)
    lin=lin+0.16*np.clip(b1,0,None)+0.09*np.clip(b2,0,None); a=np.clip(lin*vig[...,None],0,1)**(1/2.2); return a
def grain(a): 
    g=rng.normal(0,1,(H,W,1)).astype(np.float32)*0.0065; return np.clip(a+g*(0.75+a),0,1)
enc=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-preset','slow','-crf','17','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv','-movflags','+faststart',out],stdin=subprocess.PIPE)
def put(a): enc.stdin.write((grain(a)*255+0.5).astype(np.uint8).tobytes())
n=0
for k,(s,c) in enumerate(ORDER):
    for i in range(c):
        a=frame(f'fr/{s}_{i:04d}.png'); f=1.0
        if k==0: f=min(1,i/14)
        if s=='S6' and i<8: f=i/8
        if s=='S6' and not card and i>c-9: f=(c-1-i)/8
        put(a*f); n+=1; last=a
if card:
    F=lambda w,z: ImageFont.truetype(f'fonts/IS{w}.ttf',z)
    def cardim(t):
        im=Image.fromarray((last*255).astype(np.uint8)); L=Image.new('L',(W,H),0); d=ImageDraw.Draw(L)
        d.text((W/2,58),'assembl.',font=F('500',34),fill=int(255*t),anchor='mm'); d.text((W/2,H-34),'Our own design, modelled and rendered in Blender. Not a production car.',font=F('400',15),fill=int(170*t),anchor='mm')
        return np.asarray(Image.composite(Image.new('RGB',(W,H),(249,246,242)),im,L)).astype(np.float32)/255
    for i in range(62):
        t=min(1,i/14); o=1 if i<48 else max(0,(61-i)/13); put(cardim(t*t*(3-2*t))*o); n+=1
enc.stdin.close(); enc.wait(); print(out,n,'frames',round(n/FPS,1),'s')
