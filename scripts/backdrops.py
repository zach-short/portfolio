"""Make the backdrop of each project page from the project's own art.

A backdrop is the light parts of a picture, in white on a clear ground, so the page only has to
dim it (`backdrop` in src/lib/projects.ts). The sources are in the projects' own repositories,
which are under ~/Developer on the Mac mini, so this runs there, or on a copy of those files:

    python3 scripts/backdrops.py ~/Developer src/assets/projects

It needs Pillow. The Automachy robot is `art/icon.svg` without its yellow `rect`, drawn as a
1024px PNG (sharp does it: `sharp(svg, { density: 144 }).resize(1024).png()`), and this script
reads it as `robot.png` at the top of the source folder.
"""
import math
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

SRC = Path(sys.argv[1]).expanduser()
OUT = Path(sys.argv[2])

# Slug: (source, options). `black` and `white` are the levels of lightness that become clear and
# solid, so a dark ground falls away. `gain` turns a solid shape down, because it is louder than
# line art at the same dimness. `fade` is for a picture that runs to the edge of its file.
JOBS = {
    'ezhomesteading': ('dan-short/ezhomesteading/web/public/images/celebrations/store-goes-live-dark.webp', {}),
    'furlough': ('zach-short/furlough/site/public/icon-1024.png', {'crop': (290, 150, 734, 870), 'black': 0.17}),
    'emoney': ('zach-short/emoney/frontend/public/hotel.png', {'white': 0.42, 'gain': 0.6}),
    'pdfmailer': (
        'zach-short/pdf-mailer/scripts/brand/app-icon-source.png',
        {'crop': (268, 294, 762, 738), 'black': 0.5, 'white': 0.95, 'gain': 0.42},
    ),
    'kessik': ('zach-short/kessik/Kessik/Assets.xcassets/EmptyLink.imageset/EmptyLink.png', {'white': 0.75}),
    'automachy': ('robot.png', {'black': 0.14, 'gain': 0.6}),
    'buy-in': ('zach-short/buy-in/web/public/web-app-manifest-512x512.png', {'black': 0.22, 'white': 0.7, 'gain': 0.8}),
    'us-deed': (
        'us-demtrac/usdeed/src/assets/generated/about-figure.png',
        {'invert': True, 'black': 0.04, 'white': 0.8, 'fade': True, 'margin': 0.03},
    ),
}


def levels(lum, black, white):
    scale = 255.0 / max(1.0, (white - black) * 255.0)
    return lum.point(lambda v: max(0, min(255, int((v - black * 255.0) * scale))))


def save(name, alpha):
    """Write the white picture with this alpha, cut to the part that shows."""
    white = Image.new('RGB', alpha.size, (255, 255, 255))
    out = Image.merge('RGBA', (*white.split(), alpha))
    box = alpha.point(lambda v: 255 if v > 6 else 0).getbbox()
    if box:
        out = out.crop(box)
    dest = OUT / name / 'backdrop.png'
    dest.parent.mkdir(parents=True, exist_ok=True)
    out.save(dest, optimize=True)
    print(name, out.size, dest.stat().st_size)


def from_art(name, src, o):
    im = Image.open(SRC / src)
    im.seek(0)
    im = im.convert('RGBA')
    if 'crop' in o:
        im = im.crop(o['crop'])
    lum = im.convert('RGB').convert('L')
    if o.get('invert'):
        lum = ImageOps.invert(lum)
    alpha = ImageChops.multiply(levels(lum, o.get('black', 0.0), o.get('white', 1.0)), im.getchannel('A'))
    if o.get('fade'):
        w, h = im.size
        mask = Image.new('L', (w, h), 0)
        m = int(min(w, h) * o.get('margin', 0.12))
        ImageDraw.Draw(mask).rounded_rectangle((m, m, w - m, h - m), radius=min(w, h) * 0.3, fill=255)
        alpha = ImageChops.multiply(alpha, mask.filter(ImageFilter.GaussianBlur(max(8, m * 0.6))))
    if 'gain' in o:
        alpha = alpha.point(lambda v: int(v * o['gain']))
    save(name, alpha)


def wk_hive():
    """The wk hive as line art: one hexagon for each worktree around the base branch.

    The capture of the real hive (docs/images/wk-hive.png in the wk repository) is mostly small
    labels, which turn to noise at the size of a backdrop. This keeps its shape: 19 cells, the
    base in the middle, three cells marked as the ones that wait to land.
    """
    ss = 4  # drawn large, then reduced, for smooth lines
    radius = 62 * ss
    gap = 7 * ss
    size = int(radius * math.sqrt(3) * 5 + gap * 6)
    im = Image.new('L', (size, size), 0)
    draw = ImageDraw.Draw(im)
    step = radius * math.sqrt(3) + gap
    marked = {(2, -1), (1, 1), (-2, 1)}
    for q in range(-2, 3):
        for r in range(-2, 3):
            if abs(q + r) > 2:
                continue
            x = size / 2 + step * (q + r / 2)
            y = size / 2 + step * (math.sqrt(3) / 2) * r
            corners = [
                (x + radius * math.cos(math.radians(60 * k - 90)), y + radius * math.sin(math.radians(60 * k - 90)))
                for k in range(6)
            ]
            fill = 150 if (q, r) == (0, 0) else 46 if (q, r) in marked else 0
            draw.polygon(corners, fill=fill)
            draw.line(corners + [corners[0]], fill=235, width=2 * ss, joint='curve')
    save('wk', im.resize((size // ss, size // ss), Image.LANCZOS))


for slug, (source, options) in JOBS.items():
    from_art(slug, source, options)
wk_hive()
