"""Bigdomainhost brand kit (black/white "B" logo, adopted 2026-11-13).

Usage: python make_brand.py <source-artwork.webp>
The source is the two-panel artwork (black B on white | white B on black).
Writes everything into this folder.
"""
import sys, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = pathlib.Path(__file__).parent
SRC = sys.argv[1]
FONT = 'C:/Users/parth/AppData/Local/Temp/claude/1d51ac5ef84fe861/f1623d0b-7e61-4086-a739-b34c1c581c63/scratchpad/ttf/space-grotesk-600.ttf'
if not pathlib.Path(FONT).exists():
    FONT = 'C:/Windows/Fonts/segoeuib.ttf'

# ---- 1. a crisp, high-resolution mask of the mark -------------------------
g = np.asarray(Image.open(SRC).convert('L')).astype(np.float32) / 255
left = g[:, : g.shape[1] // 2 - 8]                       # black B on white
a = np.clip((0.92 - left) / 0.84, 0, 1)
mask = Image.fromarray((a * 255).astype(np.uint8), 'L')
mask = mask.crop(mask.point(lambda v: 255 if v > 20 else 0).getbbox())
# upscale 4x, soften, then re-threshold with a narrow ramp: smooth curves, sharp edges
big = mask.resize((mask.width * 4, mask.height * 4), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2.2))
arr = np.asarray(big).astype(np.float32)
arr = np.clip((arr - 112) / 32, 0, 1) * 255
MASK = Image.fromarray(arr.astype(np.uint8), 'L')
MASK = MASK.crop(MASK.point(lambda v: 255 if v > 20 else 0).getbbox())
MW, MH = MASK.size
print('mark', MW, MH)

def mark(color, height):
    m = MASK.resize((round(MW * height / MH), height), Image.LANCZOS)
    im = Image.new('RGBA', m.size, color + (0,))
    im.putalpha(m)
    return im

BLACK, WHITE = (0, 0, 0), (255, 255, 255)
mark(BLACK, 1600).save(HERE / 'mark-black.png', optimize=True)
mark(WHITE, 1600).save(HERE / 'mark-white.png', optimize=True)

# ---- 2. square profile pictures (safe inside a circle crop) -------------
def square(fg, bg, size=1024, mark_h=0.50):
    im = Image.new('RGBA', (size, size), bg + (255,))
    m = mark(fg, round(size * mark_h))
    im.alpha_composite(m, ((size - m.width) // 2, (size - m.height) // 2))
    return im.convert('RGB')

square(WHITE, BLACK).save(HERE / 'profile-dark-1024.png', optimize=True)    # white B on black: main avatar
square(BLACK, WHITE).save(HERE / 'profile-light-1024.png', optimize=True)   # black B on white
square(WHITE, BLACK, 400).save(HERE / 'profile-dark-400.png', optimize=True)
square(WHITE, BLACK, 800).save(HERE / 'profile-dark-800.png', optimize=True)

# ---- 3. horizontal wordmark (mark + BIG / DOMAIN / HOST) -----------------
def wordmark(color, out, W=3228, H=1299):
    im = Image.new('RGBA', (W, H), color + (0,))
    mh = round(H * 0.80)
    m = mark(color, mh)
    im.alpha_composite(m, (round(H * 0.08), (H - mh) // 2))
    d = ImageDraw.Draw(im)
    x = round(H * 0.08) + m.width + round(H * 0.16)
    lines = ['BIG', 'DOMAIN', 'HOST']
    for size in range(400, 80, -4):
        f = ImageFont.truetype(FONT, size)
        lh = round(size * 0.98)
        if lh * 3 <= mh and max(d.textlength(l, font=f) for l in lines) <= W - x - 40:
            break
    y = (H - lh * 3) // 2
    for l in lines:
        bbox = d.textbbox((0, 0), l, font=f)
        d.text((x, y - bbox[1] + (lh - (bbox[3] - bbox[1])) // 2), l, font=f, fill=color + (255,))
        y += lh
    im = im.crop(im.getbbox())
    pad = round(im.height * 0.06)
    canvas = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad), color + (0,))
    canvas.alpha_composite(im, (pad, pad))
    canvas.save(HERE / out, optimize=True)

wordmark(BLACK, 'logo-full-light.png')   # for light backgrounds
wordmark(WHITE, 'logo-full-dark.png')    # for dark backgrounds

# ---- 4. banners: black, mark + name, nothing else ------------------------
def banner(W, H, out, safe_h):
    im = Image.new('RGBA', (W, H), BLACK + (255,))
    d = ImageDraw.Draw(im)
    mh = round(safe_h * 0.42)
    m = mark(WHITE, mh)
    f = ImageFont.truetype(FONT, round(mh * 0.62))
    name = 'Bigdomainhost'
    tw = d.textlength(name, font=f)
    gap = round(mh * 0.28)
    total = m.width + gap + tw
    x0 = round((W - total) / 2)
    y0 = (H - mh) // 2
    im.alpha_composite(m, (x0, y0))
    d.text((x0 + m.width + gap, H // 2), name, font=f, fill=WHITE + (255,), anchor='lm')
    sub = ImageFont.truetype(FONT.replace('600', '500') if '600' in FONT else FONT, round(mh * 0.20))
    d.text((W // 2, H // 2 + round(mh * 0.85)), 'Web hosting, KVM VPS and dedicated servers in India',
           font=sub, fill=(163, 163, 163, 255), anchor='mm')
    im.convert('RGB').save(HERE / out, optimize=True)

banner(1500, 500, 'banner-x-1500x500.png', 360)
banner(2560, 1440, 'banner-youtube-2560x1440.png', 423)    # YouTube safe area 1546x423
banner(1640, 624, 'banner-facebook-1640x624.png', 460)
print('done')
