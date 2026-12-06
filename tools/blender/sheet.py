"""Tile look.py's renders into one sheet (plain Python + Pillow): python sheet.py <json from look.py>"""
import sys, json, os
from PIL import Image, ImageDraw
J = json.loads(sys.argv[1]); tiles = J['tiles']; cols = J['cols']
ims = [Image.open(p).convert('RGB') for p in tiles]; w, h = ims[0].size; rows = (len(ims) + cols - 1) // cols
S = Image.new('RGB', (cols * w, rows * h), (20, 20, 20))
for i, (im, p) in enumerate(zip(ims, tiles)):
    d = ImageDraw.Draw(im); d.text((6, 4), os.path.basename(p)[:-4], fill=(255, 220, 0)); S.paste(im, ((i % cols) * w, (i // cols) * h))
S.save(J['out']); print(J['out'])
