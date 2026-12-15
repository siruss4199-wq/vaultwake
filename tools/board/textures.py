# Tileable material textures for the board prototypes (v0.20). Noise is filtered in the frequency
# domain, so every texture wraps seamlessly. python3 tools/board/textures.py -> v5/assets/tex-*.webp
import numpy as np
from PIL import Image
rng = np.random.default_rng(20)
S = 256
def field(sx, sy, seed):
    r = np.random.default_rng(seed).standard_normal((S, S))
    fy = np.fft.fftfreq(S)[:, None]; fx = np.fft.fftfreq(S)[None, :]
    g = np.exp(-((fx / sx) ** 2 + (fy / sy) ** 2))
    f = np.real(np.fft.ifft2(np.fft.fft2(r) * g)); f -= f.mean(); return f / (f.std() + 1e-9)
def save(a, name):
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'v5/assets/tex-{name}.webp', quality=82, method=6)
# 1. light maple: long grain along x (stretched noise), slow colour drift, a few fine pores
# grain: thin growth lines running along x, wandering a little (a warped sine, periodic in both axes)
yy, xx = np.mgrid[0:S, 0:S] / S
warp = 0.07 * field(0.005, 0.012, 1) + 0.012 * field(0.03, 0.05, 2)
ring = np.sin(2 * np.pi * (22 * yy + warp * 6))
lines = np.clip(ring, 0, 1) ** 6                     # sharp late-wood lines
fine = field(0.004, 0.5, 3)                          # fibre streaks
drift = field(0.006, 0.012, 4)
base = np.array([231, 211, 176], float)
a = base[None, None, :] - lines[..., None] * np.array([16, 17, 18]) + fine[..., None] * 2.4 + drift[..., None] * np.array([5, 4, 2])
save(a, 'maple')
# 2. painted steel: matte, very fine orange-peel speckle and a faint brushed streak under the paint
peel = field(0.18, 0.18, 5); brush = field(0.004, 0.35, 6); cloud = field(0.012, 0.012, 7)
base = np.array([106, 128, 132], float)
a = base[None, None, :] + peel[..., None] * 2.6 + brush[..., None] * 2.2 + cloud[..., None] * np.array([3, 3, 4])
save(a, 'paint')
# 3. assembly mat: a soft rubber with a fine pebble and almost no colour drift
peb = field(0.3, 0.3, 8); cloud = field(0.015, 0.015, 9)
base = np.array([206, 212, 204], float)
a = base[None, None, :] + peb[..., None] * 3.2 + cloud[..., None] * 2.5
save(a, 'mat')
