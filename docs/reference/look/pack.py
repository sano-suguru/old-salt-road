import glob,os
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
J=[(f'out/{l}{c}.ppm',f'site/img/{l}{c}.webp') for l in('f0','l0','i0','j0') for c in 'andefg']+[(f'out/{s}_{c}.ppm',f'site/img/{s}_{c}.webp') for s in('heroa','herob','heroc','cult','dead','deadb','deadc','lank','crawl','tower') for c in 'and']+[('out/grid.ppm','site/img/grid.webp')]
for c in 'abc':
  a=Image.open(f'out/pose{c}.ppm').convert('RGBA');a.putalpha(Image.open(f'out/pose{c}m.ppm').split()[0]);a.save(f'site/img/pose{c}.webp',lossless=True)
list(ThreadPoolExecutor(4).map(lambda j:Image.open(j[0]).save(j[1],lossless=True,quality=60,method=4,exact=True),J))
print(sum(os.path.getsize(b) for _,b in J)/1e6,'MB')
