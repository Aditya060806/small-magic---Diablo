# Orvane's book art, drawn from his own renders (tools/king-portrait.mjs) in the wizard's ink:
#   public/book/study-king.webp   his study: the whole of him, crown to hem, and his face under the crown drawn again
#                                 larger, in sepia line and hatching
#   public/ui/15.webp               his medallion: his face in ember and black, in the ring every medallion has
# He is told from the meadow by drawing each view twice, with him and without him: what differs is him.
# Pillow only.   python tools/king-ink.py
import os
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
work = os.path.join(here, 'shots', 'work')
INK = (0x35, 0x26, 0x1a)
clamp = lambda v: max(0, min(255, int(v)))


def load(name):
    return Image.open(os.path.join(work, name)).convert('RGB')


def mask_of(a, b):
    d = ImageChops.difference(a, b).convert('L').point(lambda v: clamp(v * 9))
    # (closed over small holes, and its edge softened)
    return d.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.2))


def hatching(size, period, way):
    img = Image.new('L', size, 0)
    d = ImageDraw.Draw(img)
    w, h = size
    for k in range(-h, w + h, period):
        d.line([(k, 0), (k + way * h, h)] if way > 0 else [(k, 0), (k - h, h)], fill=255, width=1)
    return img


def ink(rgb, m, scale=1.0):
    """Line where his form turns into shade, hatching where he is in shade, the black of him laid in flat; in brown ink."""
    lum = rgb.convert('L')
    soft = lum.filter(ImageFilter.GaussianBlur(1.0 * scale))
    broad = lum.filter(ImageFilter.GaussianBlur(3.0 * scale))
    line = ImageChops.subtract(broad, soft, scale=1 / 13.0)
    edge = m.filter(ImageFilter.FIND_EDGES).point(lambda v: clamp(v * 1.4))
    shade = ImageOps.invert(soft)
    p = max(4, int(7 * scale))
    h1 = ImageChops.multiply(hatching(rgb.size, p, 1), shade.point(lambda v: clamp((v / 255 - 0.58) * 4 * 255)))
    h2 = ImageChops.multiply(hatching(rgb.size, p, -1), shade.point(lambda v: clamp((v / 255 - 0.76) * 4 * 255)))
    hatch = ImageChops.lighter(h1, h2).point(lambda v: clamp(v * 0.85))
    solid = soft.point(lambda v: clamp((0.16 - v / 255) * 8 * 255))
    a = ImageChops.lighter(ImageChops.lighter(line, hatch), ImageChops.lighter(solid, edge))
    a = ImageChops.multiply(a, m)
    out = Image.new('RGBA', rgb.size, INK + (0,))
    out.putalpha(a)
    return out


def bbox(m, pad=20):
    x0, y0, x1, y1 = m.point(lambda v: 255 if v > 50 else 0).getbbox()
    return (max(0, x0 - pad), max(0, y0 - pad), min(m.width, x1 + pad), min(m.height, y1 + pad))


# ---- the study: the whole of him, and his face again in a ring, as the wizard draws a detail ----
ba, bb = load('kp-body-a.png'), load('kp-body-b.png')
bm = mask_of(ba, bb)
body = ink(ba, bm, 1.0).crop(bbox(bm))
fa, fb = load('kp-face-a.png'), load('kp-face-b.png')
fm = mask_of(fa, fb)
face = ink(fa, fm, 1.6).crop(bbox(fm, 40))
W, H = 1000, 747
sheet = Image.new('RGBA', (W, H), (0, 0, 0, 0))
k = (H - 40) / body.height
body = body.resize((int(body.width * k), int(body.height * k)), Image.LANCZOS)
sheet.alpha_composite(body, (70, 20))
fw = 300
f = face.resize((int(face.width * fw / face.height), fw), Image.LANCZOS)
cx, cy, r = 790, 215, 148
circle = Image.new('L', f.size, 0)
ImageDraw.Draw(circle).ellipse((f.width / 2 - r, f.height / 2 - r, f.width / 2 + r, f.height / 2 + r), fill=255)
f.putalpha(ImageChops.multiply(f.getchannel('A'), circle))
sheet.alpha_composite(f, (int(cx - f.width / 2), int(cy - f.height / 2)))
d = ImageDraw.Draw(sheet)
ic = INK + (235,)
d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=ic, width=3)
d.line((cx - r * 0.72, cy + r * 0.72, 70 + body.width * 0.6, 20 + body.height * 0.1), fill=ic, width=2)
sheet.save(os.path.join(here, 'public', 'book', 'study-king.webp'), 'WEBP', quality=88, method=6)

# ---- the medallion: his face in ember and black, set in the ring the medallions share (14's) ----
ring = Image.open(os.path.join(here, 'public', 'ui', '14.webp')).convert('RGBA')
R = ring.width
duo = ImageOps.colorize(fa.convert('L').point(lambda v: clamp((v / 255 * 1.25) ** 1.2 * 255)), black=(8, 3, 2), white=(255, 128, 44))
bg = Image.new('RGB', fa.size, (16, 5, 2))
portrait = Image.composite(duo, bg, fm)
x0, y0, x1, y1 = bbox(fm, 0)
# (the face render is aimed at his face: a square from the middle of it, the points of his crown to his chin)
side = fa.height * 0.74
cxp, cyp = fa.width / 2, fa.height * 0.46
portrait = portrait.crop((int(cxp - side / 2), int(cyp - side / 2), int(cxp + side / 2), int(cyp + side / 2))).resize((R, R), Image.LANCZOS).convert('RGBA')
inner = 0.335 * R
disc = Image.new('L', (R, R), 0)
ImageDraw.Draw(disc).ellipse((R / 2 - inner, R / 2 - inner, R / 2 + inner, R / 2 + inner), fill=255)
portrait.putalpha(disc.filter(ImageFilter.GaussianBlur(1.2)))
medal = ring.copy()
medal.alpha_composite(portrait)
medal.save(os.path.join(here, 'public', 'ui', '15.webp'), 'WEBP', quality=90, method=6)
print('public/book/study-king.webp, public/ui/15.webp written')
