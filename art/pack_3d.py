"""Packs rendered 3D frames into the strips the app loads. Usage: python3 pack_3d.py <folder with frames> <bamboo.png> <file with the SPOTS lines>"""
import glob, os, sys
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'parts3d'); os.makedirs(OUT, exist_ok=True)
N = dict(dizzy=24, cry=8, jet=8, wave=8, stand=12, joy=6, blink=1, sit=12, eat=16, sleep=12, held=12, bar=12, hug=12, paw=12, walk=16, climb=16, slide=8); X, Y, W, H = 60, 64, 356, 380   # the part of each 436 x 480 frame that is used
for a, n in N.items():
    f = sorted(glob.glob(f'{sys.argv[1]}/{a}_*.png')); assert len(f) == n, (a, len(f)); o = Image.new('RGBA', (W*n, H))
    for i, p in enumerate(f):
        m = Image.open(p).convert('RGBA'); c = Image.new('RGBA', (436, 480)); c.paste(m, (0, 480-m.height)); b = c.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
        assert b[0] >= X and b[1] >= Y and b[2] <= X+W and b[3] <= Y+H, (a, i, b); o.paste(c.crop((X, Y, X+W, Y+H)), (i*W, 0))
    o.save(f'{OUT}/{a}.webp', quality=90, method=5)
Image.open(sys.argv[2]).convert('RGBA').save(f'{OUT}/bamboo.webp', quality=90, method=5)
import json
S = {}                                                                     # lines 'SPOTS cry 3 [[x, y], [x, y]]' printed by rig_panda.py
for l in open(sys.argv[3]):
    if l.startswith('SPOTS'): _, a, i, q = l.split(' ', 3); S.setdefault(a, {})[int(i)] = json.loads(q)
S = {a: [v[i] for i in range(N[a])] for a, v in S.items()}; json.dump(S, open(f'{OUT}/spots.json', 'w'))
print('packed', sum(N.values()), 'frames,', sum(os.path.getsize(q) for q in glob.glob(OUT+'/*'))//1024, 'KB')
