from linz import *;import cv2,time,sys
t=time.time();P='i'
SH=[a+b for a in('CA','BZ','BY') for b in('11','12','13','14')]
S=['otago/otago_2019-2021_0.3m/rgb/2193/','otago/otago_2017-2019_0.3m/rgb/2193/','canterbury/canterbury_2017-2018_0.3m/rgb/2193/','canterbury/mackenzie_2021_0.3m/rgb/2193/','west-coast/west-coast_2015-2016_0.3m/rgb/2193/','west-coast/west-coast_2016-2017_0.3m/rgb/2193/','west-coast/west-coast_2024-2026_0.2m/rgb/2193/','otago/otago_2013-2014_0.4m/rgb/2193/','canterbury/canterbury_2013-2014_0.4m/rgb/2193/','west-coast/west-coast_2009-2011_0.4m/rgb/2193/','southland/southland-central-otago_2015-2017_0.4m/rgb/2193/','otago/otago_2005-2011_0.75m/rgb/2193/']
w,s,e,n=1255000,5046000,1345000,5140000;R=24
k=int(sys.argv[1]);parts=np.linspace(s,n,7);s0,n0=int(round(parts[k]/R)*R),int(round(parts[k+1]/R)*R)
w=int(round(w/R)*R);e=int(round(e/R)*R)
i,h=patch('i',S,SH,w,s0,e,n0,R,(1,2,3),0);print(k,(w,s0,e,n0),i.shape,h.mean().round(3),round(time.time()-t,1));np.save(f'data/far_{k}.npy',np.transpose(i,(1,2,0)).astype(np.uint8))
