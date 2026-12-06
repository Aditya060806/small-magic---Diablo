# The medallions of the three spells that had none painted (ui/playtest 2026-12-04), drawn from the game's own renders
# (tools/spell-portraits.mjs) in the manner of the painted ones: the subject on a mottled indigo ground, a soft glow
# of its own colour behind it, the edges of it softened as a brush leaves them, set in the gold ring of runes and vines
# every medallion has (the Shrine's, public/ui/14.webp, as the Ashen King's is: tools/king-ink.py).
#   public/ui/10.webp   the Void Lance: its orb, gathered at the staff
#   public/ui/11.webp   Nova Within: its barrier, the magic drawn in under it
#   public/ui/12.webp   Mahoraga: his head and the wheel over it
# Pillow only.   python tools/spell-medallions.py
import os
import random
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageOps

here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
work = os.path.join(here, 'shots', 'work')
ui = os.path.join(here, 'public', 'ui')
clamp = lambda v: max(0, min(255, int(v)))
RING = Image.open(os.path.join(ui, '14.webp')).convert('RGBA')
R = RING.width
INNER = 0.33 * R
S = 3 * R  # (worked at three times the size, and brought down at the end: the brush's softness survives it)


def load(name):
    return Image.open(os.path.join(work, name)).convert('RGB')


def ground(glow, seed):
    """The painted ground inside the ring: indigo, mottled as a wash dries, lighter behind the subject in its colour."""
    rnd = random.Random(seed)
    g = Image.new('RGB', (S, S), (30, 22, 62))
    for size, k in ((6, 26), (14, 14), (32, 7)):
        n = Image.new('L', (size, size))
        n.putdata([rnd.randint(0, 255) for _ in range(size * size)])
        n = n.resize((S, S), Image.BICUBIC).filter(ImageFilter.GaussianBlur(S / size / 2.5))
        tint = Image.new('RGB', (S, S), (62, 46, 112))
        g = Image.composite(tint, g, n.point(lambda v: clamp(v * k / 100)))
    halo = Image.new('L', (S, S), 0)
    ImageDraw.Draw(halo).ellipse((S * 0.2, S * 0.2, S * 0.8, S * 0.8), fill=255)
    halo = halo.filter(ImageFilter.GaussianBlur(S * 0.12))
    g = Image.composite(Image.new('RGB', (S, S), glow), g, halo.point(lambda v: clamp(v * 0.3)))
    # (and darker toward the ring)
    edge = Image.new('L', (S, S), 0)
    ImageDraw.Draw(edge).ellipse((S * 0.08, S * 0.08, S * 0.92, S * 0.92), fill=255)
    edge = edge.filter(ImageFilter.GaussianBlur(S * 0.08))
    return Image.composite(g, Image.new('RGB', (S, S), (16, 10, 34)), edge)


def brushed(img):
    """Edges softened and flats evened, as paint leaves them, and a little more colour."""
    img = img.filter(ImageFilter.ModeFilter(5)).filter(ImageFilter.SMOOTH_MORE)
    return ImageEnhance.Color(img).enhance(1.25)


def ringed(art, name):
    # (the art is what shows inside the ring: brought to the disc's size, a hair over, and laid on its middle)
    D = int(INNER * 2) + 4
    art = art.resize((D, D), Image.LANCZOS).convert('RGBA')
    disc = Image.new('L', (D, D), 0)
    ImageDraw.Draw(disc).ellipse((2, 2, D - 2, D - 2), fill=255)
    art.putalpha(disc.filter(ImageFilter.GaussianBlur(1.0)))
    art, inner = Image.new('RGBA', (R, R), (0, 0, 0, 0)), art
    art.alpha_composite(inner, ((R - D) // 2, (R - D) // 2))
    # (over the ring's own painting, to its gold edge, as the Ashen King's is)
    medal = RING.copy()
    medal.alpha_composite(art)
    medal.save(os.path.join(ui, name), 'WEBP', quality=90, method=6)


def glowing(render, centre, side, glow, seed, gain=1.0):
    """A light-giving effect, drawn on the renders' dark ground: that ground taken off, and what is left laid on the
    painted ground by screen, so that only the light of it shows."""
    cx, cy = centre
    crop = render.crop((int(cx - side / 2), int(cy - side / 2), int(cx + side / 2), int(cy + side / 2))).resize((S, S), Image.LANCZOS)
    dark = Image.new('RGB', crop.size, render.getpixel((4, 4)))
    crop = ImageChops.subtract(crop, dark).point(lambda v: clamp((v - 28) * 1.5 * gain))
    bloom = crop.filter(ImageFilter.GaussianBlur(S * 0.03))
    art = ImageChops.screen(ground(glow, seed), crop)
    art = ImageChops.screen(art, ImageEnhance.Brightness(bloom).enhance(0.35))
    return brushed(art)


def brightest(img):
    """Where the light of it is: the middle of its brightest part, the brighter the more it counts."""
    l = img.convert('L')
    w, h = l.size
    sx = sy = sw = 0
    for y in range(0, h, 3):
        for x in range(0, w, 3):
            v = l.getpixel((x, y))
            if v > 150:
                k = (v / 255) ** 6
                sx += x * k; sy += y * k; sw += k
    return sx / sw, sy / sw


# ---- the Void Lance: its orb and its light, filling most of the disc ----
vl = load('sp-vl.png')
ringed(glowing(vl, brightest(vl), vl.width * 0.42, (150, 70, 230), 10, 1.0), '10.webp')

# ---- Nova Within: its barrier, the dome and the magic going up through it ----
nv = load('sp-nova.png')
W, H = nv.size
ringed(glowing(nv, (W * 0.5, H * 0.5), W * 0.62, (170, 90, 255), 11, 0.9), '11.webp')

# ---- Mahoraga: his head and his wheel; told from the dark by drawing it twice, with him and without ----
a, b = load('sp-mh.png'), load('sp-mh-b.png')
m = ImageChops.difference(a, b).convert('L').point(lambda v: clamp(v * 9))
m = m.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.2))
x0, y0, x1, y1 = m.point(lambda v: 255 if v > 50 else 0).getbbox()
# (the render looks down on his head a little, the wheel over it seen as a ring: a square from just over the wheel to
# his chest, on his middle line)
side = a.height * 0.6
cx, top = a.width / 2, y0 - side * 0.07
box = (int(cx - side / 2), int(top), int(cx + side / 2), int(top + side))
# (his bone drawn toward the painted medallions' palette: cool shade, warm light; the gold of the wheel kept)
lum = ImageEnhance.Contrast(a.convert('L')).enhance(1.35)
bone = ImageOps.colorize(lum, black=(30, 20, 58), mid=(118, 104, 150), white=(238, 222, 196))
sat = a.convert('HSV').getchannel('S').point(lambda v: clamp((v - 40) * 3))
him = Image.composite(ImageEnhance.Color(a).enhance(1.4), bone, sat)
fig = him.crop(box).resize((S, S), Image.LANCZOS)
fm = m.crop(box).resize((S, S), Image.LANCZOS)
art = ground((150, 110, 170), 12)
art.paste(fig, (0, 0), fm)
rim = fm.filter(ImageFilter.GaussianBlur(S * 0.02))
art = ImageChops.screen(art, Image.composite(Image.new('RGB', (S, S), (120, 90, 60)), Image.new('RGB', (S, S), 0), ImageChops.subtract(rim, fm)))
ringed(brushed(art), '12.webp')
print('public/ui/10.webp, 11.webp, 12.webp written')
