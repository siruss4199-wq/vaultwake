#!/usr/bin/env python3
"""Playgama covers for Vaultwake Merge: the three slots the Playgama form takes, square 800x800, portrait 1080x1920 and
landscape 1920x1080.

The square cover is the CrazyGames one (tools/release-covers.py, release/crazygames-basic/covers), copied unchanged.
Portrait and landscape are made here, only from art already in the game: the Home picture
(v5/assets/premium/coast/home/home-bg.webp) and the Vaultwake Merge logo, with the CrazyGames covers' scrim, blur and
tint. 2026-11-29 (owner): the three decorative item icons under the logo were removed from both; the logo is placed
alone (portrait: centred in the lower third; landscape: centred in the open sky and sea on the right). The only words
are the title, in the logo.

  python3 tools/playgama-covers.py OUT_DIR
"""
import sys, os, shutil
from PIL import Image, ImageFilter, ImageDraw, ImageEnhance

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
A = lambda p: os.path.join(ROOT, 'v5/assets/premium', p)
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
home = Image.open(A('coast/home/home-bg.webp')).convert('RGB')
logo = Image.open(A('coast/home/logo.webp')).convert('RGBA')
items = [Image.open(A(f'coast/icons/shell-{t}.webp')).convert('RGBA') for t in (3, 4, 5)]
assert home.size == (941, 1672) and logo.size == (1200, 435)

def scaled(im, w):
    return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)

def shadowed(im, blur=10, offset=(0, 8), alpha=.55):
    pad = blur * 3
    base = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad), (0, 0, 0, 0))
    sh = Image.new('RGBA', im.size, (8, 30, 40, 255))
    sh.putalpha(im.split()[3].point(lambda v: int(v * alpha)))
    base.alpha_composite(sh, (pad + offset[0], pad + offset[1]))
    base = base.filter(ImageFilter.GaussianBlur(blur))
    base.alpha_composite(im, (pad, pad))
    return base

def put(canvas, im, cx, cy, **kw):
    s = shadowed(im, **kw)
    canvas.alpha_composite(s, (round(cx - s.width / 2), round(cy - s.height / 2)))

def scrim(size, top, bottom, colour=(9, 44, 58)):
    w, h = size
    m = Image.new('L', (1, h))
    for y in range(h):
        t = y / (h - 1)
        m.putpixel((0, y), int(255 * (top + (bottom - top) * t * t)))
    s = Image.new('RGBA', size, colour + (255,))
    s.putalpha(m.resize(size))
    return s

def glow(size, colour, radius):
    g = Image.new('RGBA', size, (0, 0, 0, 0))
    w, h = size
    ImageDraw.Draw(g).ellipse((w * .18, h * .18, w * .82, h * .82), fill=colour)
    return g.filter(ImageFilter.GaussianBlur(radius))

def shell_row(canvas, cx, cy, size):
    sizes = [round(size * .8), round(size * .9), size]
    gap = round(size * .22)
    x = cx - (sum(sizes) + 2 * gap) / 2
    for k, (it, s) in enumerate(zip(items, sizes)):
        c = x + s / 2
        if k == 2:
            canvas.alpha_composite(glow((s * 2, s * 2), (255, 236, 170, 200), s * .22), (round(c - s), round(cy - s)))
        put(canvas, it.resize((s, s), Image.LANCZOS), c, cy, blur=8, offset=(0, 6))
        x += s + gap

# 2026-11-29 (owner): no decorative item icons under the logo; the logo alone carries the title, placed so the
# picture and the title balance. Both slots are made here from the same art; the square cover is unchanged.
W, H = 1080, 1920
p = home.resize((W, H), Image.LANCZOS).convert('RGBA')
p.alpha_composite(scrim((W, H), 0, .62))
put(p, scaled(logo, 980), W / 2, 1585, blur=12, offset=(0, 10), alpha=.6)
p.convert('RGB').save(os.path.join(out, 'cover-portrait-1080x1920.png'), optimize=True)

# 1920 x 1080: the CrazyGames landscape recipe (tools/release-covers.py): the Home picture at 1:1 on the left, a
# blurred and tinted copy of its sky and sea beyond it, the logo centred in the open space on the right.
W, H = 1920, 1080
bg = home.crop((760, 120, 941, 760)).resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(30))
bg = ImageEnhance.Color(ImageEnhance.Brightness(bg).enhance(.95)).enhance(1.3).convert('RGBA')
sea = Image.new('RGBA', (1, H))
for y in range(H):
    t = y / (H - 1)
    sea.putpixel((0, y), (round(70 - 40 * t), round(150 + 20 * t), round(220 - 40 * t), 120))
bg.alpha_composite(sea.resize((W, H)))
panel = home.crop((0, 0, 941, 1080)).convert('RGBA')
mask = Image.new('L', panel.size, 255)
for x in range(941 - 220, 941):
    ImageDraw.Draw(mask).line([(x, 0), (x, H)], fill=int(255 * (941 - x) / 220))
panel.putalpha(mask)
bg.alpha_composite(panel, (0, 0))
bg.alpha_composite(scrim((W, H), 0, .25))
put(bg, scaled(logo, 880), 1430, 530, blur=14, offset=(0, 10), alpha=.6)
bg.convert('RGB').save(os.path.join(out, 'cover-landscape-1920x1080.png'), optimize=True)

src = os.path.join(ROOT, 'release/crazygames-basic/covers')
shutil.copyfile(os.path.join(src, 'cover-square-800x800.png'), os.path.join(out, 'cover-square-800x800.png'))
for n in ('cover-square-800x800.png', 'cover-portrait-1080x1920.png', 'cover-landscape-1920x1080.png'):
    im = Image.open(os.path.join(out, n))
    print(n, im.size, im.mode, os.path.getsize(os.path.join(out, n)))
