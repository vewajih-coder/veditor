"""Draws the app icon: three rising bars on black, the last one in the accent orange."""
import sys

from PIL import Image, ImageDraw

u = 2
im = Image.new("RGBA", (1024 * u, 1024 * u), (0, 0, 0, 0))
d = ImageDraw.Draw(im)
box = [40 * u, 40 * u, 984 * u, 984 * u]
d.rounded_rectangle(box, radius=230 * u, fill=(5, 5, 5, 255), outline=(255, 122, 0, 255), width=34 * u)
for x, h in ((262, 220), (446, 360), (630, 500)):
    colour = (255, 122, 0, 255) if x == 630 else (247, 243, 237, 255)
    d.rounded_rectangle([x * u, (762 - h) * u, (x + 132) * u, 762 * u], radius=44 * u, fill=colour)
im.resize((1024, 1024), Image.LANCZOS).save(sys.argv[1])
