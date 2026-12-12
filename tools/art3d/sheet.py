# Trim alpha, square-pad, contact sheet. python3 tools/art3d/sheet.py out_dir sheet.png [cols]
import sys, glob, os
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 7
files = sorted(glob.glob(os.path.join(src, '*.png')))
cell = 200; rows = (len(files) + cols - 1) // cols
sheet = Image.new('RGBA', (cols * cell, rows * cell), (238, 226, 200, 255))
for i, f in enumerate(files):
    im = Image.open(f).convert('RGBA'); bb = im.getbbox()
    if bb: im = im.crop(bb)
    im.thumbnail((cell - 16, cell - 16), Image.LANCZOS)
    x, y = (i % cols) * cell, (i // cols) * cell
    if (i % cols + i // cols) % 2: sheet.paste((228, 214, 184, 255), (x, y, x + cell, y + cell))
    sheet.alpha_composite(im, (x + (cell - im.width) // 2, y + (cell - im.height) // 2))
sheet.convert('RGB').save(dst)
print(dst, len(files))
