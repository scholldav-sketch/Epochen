import sys, json, numpy as np, cv2, potrace
from PIL import Image
src=sys.argv[1]; names=sys.argv[2].split(',')
im=np.asarray(Image.open(src).convert('RGB')).astype(int)
blue=((im[:,:,2]-im[:,:,0]>60)&(im[:,:,2]>120)).astype('uint8')
n,lab,st,cen=cv2.connectedComponentsWithStats(cv2.morphologyEx(blue,cv2.MORPH_CLOSE,np.ones((25,25),np.uint8)))
boxes=[tuple(int(v) for v in st[i][:4]) for i in range(1,n) if st[i][4]>5000]
boxes.sort(key=lambda b:(round((b[1]+b[3]/2)/150),b[0]))
assert len(boxes)==len(names),(len(boxes),len(names))
for (x,y,w,h),name in zip(boxes,names):
    if name=='-': continue
    crop=Image.fromarray(im[y:y+h,x:x+w].astype('uint8')).resize((1024,1024),Image.LANCZOS)
    c=np.asarray(crop).astype(int)
    white=c.min(2)>175
    yy,xx=np.mgrid[0:1024,0:1024]
    white&=((yy-512)**2+(xx-512)**2)<(512*0.975)**2
    pl=potrace.Bitmap(~white).trace(turdsize=60,alphamax=1.0,opttolerance=0.4)
    k=100/1024; d=''
    for cv in pl:
        sp=cv.start_point; d+=f'M{sp.x*k:.1f} {sp.y*k:.1f}'
        for s in cv.segments:
            d+= f'L{s.c.x*k:.1f} {s.c.y*k:.1f}L{s.end_point.x*k:.1f} {s.end_point.y*k:.1f}' if s.is_corner else f'C{s.c1.x*k:.1f} {s.c1.y*k:.1f} {s.c2.x*k:.1f} {s.c2.y*k:.1f} {s.end_point.x*k:.1f} {s.end_point.y*k:.1f}'
        d+='Z'
    json.dump({'d':d},open(f'vec/{name}.json','w')); print(name,len(d))
