"""The light world map: colour 4096, height 2048 (dry land below sea level lifted to +2 m), land mask for coasts. Input: a folder with world-c.webp, world-h and clouds.jpg"""
import os, json, shutil, numpy as np, math
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S = os.environ.get('MAPS', R + '/../travel-2026/data/maps/'); O = R + '/data/'
c = Image.open(S + 'world-c.webp').convert('RGB'); c.resize((4096, 4096), Image.LANCZOS).save(O + 'world-c.webp', quality=82, method=6)
h = np.asarray(Image.open(S + 'world-h.png')).astype(np.int32); m = h[..., 0] * 256 + h[..., 1] - 11000; N = m.shape[0]; col = np.asarray(c.resize((m.shape[1], N), Image.BOX)).astype(float)
wet = (col[..., 2] > col[..., 0] * 1.05) & (col.mean(2) < 75); X = lambda lo: int((lo + 180) / 360 * m.shape[1]); Y = lambda la: int((.5 - math.asinh(math.tan(math.radians(la))) / (2 * math.pi)) * N)
BOX = json.load(open(O + 'below-sea.json'))
for lo0, lo1, la0, la1 in BOX: s = (slice(Y(la1), Y(la0) + 1), slice(X(lo0), X(lo1) + 1)); q = m[s]; q[(q <= 1) & ~wet[s]] = 2
v = np.clip(m + 11000, 0, 65535); Image.fromarray(np.dstack([v >> 8, v & 255, v * 0]).astype(np.uint8)).save(O + 'world-h.png', optimize=True)  # then halved to 1024 (see README)
shutil.copy(S + 'clouds.jpg', R + '/.cache/clouds.jpg'); Image.open(S + 'clouds.jpg').resize((2048, 1024), Image.LANCZOS).save(O + 'clouds.jpg', quality=82); json.dump(dict(w=4096, h=4096, hw=m.shape[1], hh=N), open(O + 'world.json', 'w')); np.save(R + '/.cache/world-m.npy', m.astype(np.int16)); print(m.shape)
