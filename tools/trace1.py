# Vektorisiert eine einzelne Figur (weiß auf Kreis) zu einem 100er-SVG-Pfad: python3 trace1.py bild.png name
import sys, json, numpy as np, potrace
from PIL import Image
src,name=sys.argv[1],sys.argv[2]
im=np.asarray(Image.open(src).convert('RGB')).astype(int)
blue=(im[:,:,2]-im[:,:,0]>60)&(im[:,:,2]>120)
ys,xs=np.where(blue)
cx,cy=(xs.min()+xs.max())/2,(ys.min()+ys.max())/2; r=max(xs.max()-xs.min(),ys.max()-ys.min())/2
S=max(1,int(1024/(2*r)))
crop=Image.fromarray(im[int(cy-r):int(cy+r),int(cx-r):int(cx+r)].astype('uint8'))
crop=crop.resize((int(2*r)*S,)*2,Image.LANCZOS)
c=np.asarray(crop).astype(int)
white=c.min(2)>170
yy,xx=np.mgrid[0:white.shape[0],0:white.shape[1]]; R=white.shape[0]/2
white&=((yy-R)**2+(xx-R)**2)<(R*0.985)**2
pl=potrace.Bitmap(~white).trace(turdsize=30,alphamax=1.0,opttolerance=0.4)
k=100/white.shape[0]; d=''
for cv in pl:
    sp=cv.start_point; d+=f'M{sp.x*k:.1f} {sp.y*k:.1f}'
    for s in cv.segments:
        d+= f'L{s.c.x*k:.1f} {s.c.y*k:.1f}L{s.end_point.x*k:.1f} {s.end_point.y*k:.1f}' if s.is_corner else f'C{s.c1.x*k:.1f} {s.c1.y*k:.1f} {s.c2.x*k:.1f} {s.c2.y*k:.1f} {s.end_point.x*k:.1f} {s.end_point.y*k:.1f}'
    d+='Z'
json.dump({'d':d},open(f'vec/{name}.json','w')); print(name,len(d))
