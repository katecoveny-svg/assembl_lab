# Bark and floor for the garden, from CC0 photographs at Poly Haven, with their own shade folded in so they hold up without a normal map.
import json,urllib.request,os,numpy as np,cv2
H={'User-Agent':'assembl-lab-build'};R='/home/claude/ph/assets/skin/';os.makedirs(R,exist_ok=True);D='/home/claude/assembl_lab/agency-home/showcase/moonrise/garden/'
def get(a,k,res='1k'):
    p=f'{R}{a}_{k}.jpg'
    if not os.path.exists(p):
        j=json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/'+a,headers=H),timeout=60));u=j[k][res]['jpg']['url'];open(p,'wb').write(urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=120).read());open('/home/claude/ph/SOURCES.txt','a').write(f'https://polyhaven.com/a/{a}  CC0  {k} {res}\n')
    return cv2.imread(p).astype(np.float32)/255
lin=lambda x:np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
srgb=lambda x:np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,1e-6)**(1/2.4)-.055)
def make(a,out,size,mean,sat=1.,relief=.9,ao=1.,crop=None,q=78):
    d=lin(get(a,'Diffuse'));o=get(a,'AO')[:,:,:1];n=get(a,'nor_gl')[:,:,::-1]*2-1            # n is x,y,z with y up the picture
    s=np.clip(1+relief*(n[:,:,0:1]*.55+n[:,:,1:2]*.62),.15,2.2)*(1-ao+ao*o**1.3);c=d*s;g=c.mean(2,keepdims=True);c=g+(c-g)*sat;c*=np.array(mean[::-1],np.float32)/c.mean((0,1))
    if crop:c=c[:int(len(c)*crop[1]),:int(c.shape[1]*crop[0])]
    im=(np.clip(srgb(cv2.resize(np.clip(c,0,1.5).astype(np.float32),size,interpolation=cv2.INTER_AREA)),0,1)*255).astype(np.uint8);cv2.imwrite(D+out,im,[cv2.IMWRITE_WEBP_QUALITY,q]);print(out,os.path.getsize(D+out)//1024,'KB');return im
A=[make('forest_leaves_03','floor.webp',(800,800),(.088,.096,.048),1.15,.8,1.,None,62),make('palm_bark','ponga.webp',(512,512),(.098,.068,.046),1.1,1.0,1.,None,74),make('palm_tree_bark','nikau.webp',(512,512),(.205,.205,.150),.8,.9,1.,None,76),make('bark_brown_02','cabbage.webp',(448,448),(.215,.190,.155),.55,1.0,1.,None,70)]
cv2.imwrite('/tmp/skin.jpg',np.hstack([cv2.resize(x,(560,560),interpolation=cv2.INTER_AREA) for x in A]),[1,88])
