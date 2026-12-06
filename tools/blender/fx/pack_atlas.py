# Packs ash_billow.py's frames into one 8x8 flipbook (see that file for the channels).
#   python tools/blender/fx/pack_atlas.py <frames dir> <out .webp>
import sys, os
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
N, G = 64, 8
first = Image.open(os.path.join(src, 'top_00.png')); S = first.size[0]
atlas = np.zeros((S * G, S * G, 4), np.float32)
for i in range(N):
    top = np.asarray(Image.open(os.path.join(src, f'top_{i:02d}.png')).convert('RGBA'), np.float32) / 255
    bot = np.asarray(Image.open(os.path.join(src, f'bot_{i:02d}.png')).convert('RGBA'), np.float32) / 255
    a = np.maximum(top[..., 3], bot[..., 3])
    lum = lambda im: im[..., 0] * 0.2126 + im[..., 1] * 0.7152 + im[..., 2] * 0.0722
    y, x = divmod(i, G)
    cell = atlas[y * S:(y + 1) * S, x * S:(x + 1) * S]
    cell[..., 0] = np.clip(lum(top), 0, 1)
    cell[..., 1] = np.clip(lum(bot), 0, 1)
    # (how thick: the coverage pushed, so that the middle of the puff reads as its body)
    cell[..., 2] = np.clip(a ** 2.0, 0, 1)
    cell[..., 3] = a
# (each frame's light normalised over the whole flipbook, so that the game's steps fall in the same places)
for c in (0, 1):
    hi = np.percentile(atlas[..., c][atlas[..., 3] > 0.05], 99) if (atlas[..., 3] > 0.05).any() else 1
    atlas[..., c] = np.clip(atlas[..., c] / max(hi, 1e-3), 0, 1)
os.makedirs(os.path.dirname(os.path.abspath(dst)), exist_ok=True)
Image.fromarray((atlas * 255 + 0.5).astype(np.uint8), 'RGBA').save(dst, 'WEBP', quality=92, method=6, exact=True)
print('wrote', dst, os.path.getsize(dst), 'bytes')
