#!/usr/bin/env python3
"""Crops the two public pages and composes Fig. 2 (analysis/figures/fig2_public_pages.png).
Card positions (CSS px) are printed by screenshot.js; the screenshots use a 360 px viewport at 2x."""
import os
from PIL import Image, ImageDraw, ImageFont

D = os.path.dirname(os.path.abspath(__file__))


def crop(f, y0, y1, x0=8, x1=352, pad=10, s=2):
    im = Image.open(os.path.join(D, f)).convert('RGB')
    return im.crop((x0 * s, int((y0 - pad) * s), x1 * s, int((y1 + pad) * s))), im.getpixel((6, int(y0 * s) - 6))


a, bg = crop('lacak_full.png', 376, 669 + 430)        # status card to end of animal card
b, _ = crop('verif_full.png', 444.5, 779.5 + 273.5)   # verified banner to end of origin card
H = max(a.height, b.height)


def panel(im):
    p = Image.new('RGB', (im.width, H), bg)
    p.paste(im, (0, 0))
    ImageDraw.Draw(p).rectangle([0, 0, p.width - 1, p.height - 1], outline=(120, 120, 120), width=3)
    return p


a, b = panel(a), panel(b)
gap, cap = 36, 96
out = Image.new('RGB', (a.width + b.width + gap, H + cap), 'white')
out.paste(a, (0, 0))
out.paste(b, (a.width + gap, 0))
font = ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf', 46)
d = ImageDraw.Draw(out)
for txt, x0, w in [('(a) Donor tracking page', 0, a.width), ('(b) Parcel QR verification', a.width + gap, b.width)]:
    d.text((x0 + (w - d.textlength(txt, font=font)) / 2, H + 24), txt, fill='black', font=font)
out.save(os.path.join(D, '..', 'figures', 'fig2_public_pages.png'), dpi=(600, 600))
