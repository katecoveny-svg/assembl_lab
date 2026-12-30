"""The evening the page shows since 30 December 2026 (Poly Haven, kloppenheim_06_puresky, CC0), as light: the photograph's own high range, turned the way
tools/house-on-the-water/sky lays it out, in the house's axes (x along its front, y inland, z up)."""
import numpy as np,cv2,math
SUN_,SUNEL,AT,FOOT,RISE,TH=38.45,6.5,9.8,1.6,1.06,math.degrees(math.atan2(11.2,28.8))
_h=cv2.imread('/home/claude/gdn/hdr/kloppenheim_06_puresky_4k.hdr',cv2.IMREAD_UNCHANGED)[:,:,::-1].astype(np.float32)
_h=cv2.resize(_h,(1024,512),interpolation=cv2.INTER_AREA)*np.array([1.08,.985,1.0],np.float32)*.36
SUN=None
def look(az,el):
    """az: degrees from inland towards the right-hand end of the house; el: degrees up"""
    p=SUN_+AT-(az-TH);e=np.clip(FOOT+RISE*np.maximum(el,-1.4),-89,89);u=((p/360+.5)%1)*1024;v=(.5-e/180)*512;return _h[np.clip(v.astype(int),0,511),u.astype(int)%1024]
if __name__=='__main__':
    k=np.unravel_index((_h@np.array([.3,.5,.2])).argmax(),(512,1024));print('brightest in the photograph: azimuth',(k[1]+.5)/1024*360-180,'height',90-(k[0]+.5)/512*180,'value',_h[k])
