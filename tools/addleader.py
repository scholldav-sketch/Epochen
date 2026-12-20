# Fügt drei Herrscherbilder (neutral, freundlich, feindlich) für ein Volk hinzu:
# python3 tools/addleader.py volk neutral.png freundlich.png feindlich.png
import sys, os, re
from PIL import Image
key=sys.argv[1]
for src,m in zip(sys.argv[2:5],('neutral','friendly','hostile')):
    im=Image.open(src).convert('RGB').resize((720,405),Image.LANCZOS)
    p=f'src/assets/leaders/{key}_{m}.webp'; im.save(p,'WEBP',quality=68,method=6); print(p,os.path.getsize(p))
p='src/render/leaderPics.js'; s=open(p).read()
if f"  {key}: {{" not in s:
    imp=''.join(f"import {key}{a} from '../assets/leaders/{key}_{b}.webp';\n" for a,b in (('H','hostile'),('N','neutral'),('F','friendly')))
    s=s.replace("\nexport const LPIC = {",imp+"\nexport const LPIC = {",1)
    s=s.replace("export const LPIC = {\n",f"export const LPIC = {{\n  {key}: {{ '-1': {key}H, 0: {key}N, 1: {key}F }},\n",1)
    open(p,'w').write(s)
