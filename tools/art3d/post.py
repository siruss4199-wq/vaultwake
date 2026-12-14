# Post-process raw renders into game sprites: trim, colour grade, sticker outline,
# square pad, WebP. python3 tools/art3d/post.py raw_dir out_dir size
import sys, glob, os
from PIL import Image, ImageEnhance, ImageFilter, ImageChops
src, dst, size = sys.argv[1], sys.argv[2], int(sys.argv[3] if len(sys.argv) > 3 else 256)
# v0.12: no sticker outline. Sprites sit on the floor by their own contact shadow.
OUTLINE = os.environ.get('OUTLINE') == '1'
os.makedirs(dst, exist_ok=True)
for f in sorted(glob.glob(os.path.join(src, '*.png'))):
    name = os.path.basename(f)[:-4]
    im = Image.open(f).convert('RGBA')
    world = name.startswith('world-')
    rgb = im.convert('RGB'); a = im.getchannel('A')
    rgb = ImageEnhance.Color(rgb).enhance(1.06); rgb = ImageEnhance.Contrast(rgb).enhance(1.05)
    im = Image.merge('RGBA', (*rgb.split(), a))
    bb = im.getbbox(); im = im.crop(bb)
    if not world and OUTLINE:
        # outline: dilate the solid silhouette (ignore faint shadow pixels)
        solid = im.getchannel('A').point(lambda v: 255 if v > 150 else 0)
        w = max(3, im.width // 90)
        dil = solid.filter(ImageFilter.MaxFilter(2 * w + 1)).filter(ImageFilter.GaussianBlur(0.8))
        pad = w + 2
        canvas = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad), (0, 0, 0, 0))
        ol = Image.new('RGBA', canvas.size, (58, 38, 26, 0)); dl = Image.new('L', canvas.size, 0); dl.paste(dil, (pad, pad))
        ol.putalpha(dl.point(lambda v: int(v * 0.8)))
        canvas.alpha_composite(ol); canvas.alpha_composite(im, (pad, pad)); im = canvas
    if not world:
        side = max(im.width, im.height); sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
        sq.alpha_composite(im, ((side - im.width) // 2, side - im.height - (side - im.height) // 3)); im = sq.resize((size, size), Image.LANCZOS)
    im.save(os.path.join(dst, name + '.webp'), 'WEBP', quality=88, method=6)
    print(name, im.size)
