#!/usr/bin/env python3
"""Draws the pictograms /frame.png shows under a date (public/frame/*.png).

Run from the repository root: python3 scripts/frame-icons.py
Needs Pillow. The icons are drawn large and scaled down for smooth edges.
"""
from PIL import Image, ImageDraw

S = 800          # working size; saved at 200
OUT = 200
WHITE = (255, 255, 255, 255)


def canvas():
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def save(im, name):
    im.resize((OUT, OUT), Image.LANCZOS).save(f'public/frame/{name}.png', optimize=True)


def darker(c, k=0.72):
    return tuple(int(v * k) for v in c[:3]) + (255,)


def bin_icon(color, glyph):
    """A wheelie bin in the colour of what goes in it, with a white mark on the front."""
    im, d = canvas()
    dark = darker(color)
    # wheel
    d.ellipse((470, 640, 610, 780), fill=(50, 48, 44, 255))
    d.ellipse((515, 685, 565, 735), fill=(190, 186, 178, 255))
    # body, narrower at the foot
    d.polygon([(170, 250), (630, 250), (585, 720), (215, 720)], fill=color)
    d.rounded_rectangle((205, 690, 595, 740), radius=24, fill=color)
    # lid and its handle
    d.rounded_rectangle((120, 150, 680, 250), radius=38, fill=dark)
    d.rounded_rectangle((330, 95, 470, 165), radius=26, fill=dark)
    glyph(d)
    return im


def apple(d):
    d.ellipse((262, 410, 432, 630), fill=WHITE)
    d.ellipse((368, 410, 538, 630), fill=WHITE)
    d.rounded_rectangle((386, 340, 414, 440), radius=12, fill=WHITE)
    d.ellipse((414, 322, 520, 392), fill=WHITE)


def bag(d):
    d.ellipse((280, 400, 520, 640), fill=WHITE)
    d.polygon([(400, 430), (330, 320), (470, 320)], fill=WHITE)


def sheets(d, color):
    d.rounded_rectangle((290, 340, 510, 640), radius=14, fill=WHITE)
    for y in (410, 470, 530):
        d.rounded_rectangle((330, y, 470, y + 24), radius=10, fill=color)


def bottle(d):
    d.rounded_rectangle((330, 440, 470, 650), radius=30, fill=WHITE)
    d.polygon([(330, 470), (372, 380), (428, 380), (470, 470)], fill=WHITE)
    d.rounded_rectangle((372, 320, 428, 400), radius=10, fill=WHITE)


def nothing(d):
    pass


def mail():
    """A letter: the day the post comes."""
    im, d = canvas()
    red = (214, 50, 40, 255)
    d.rounded_rectangle((60, 170, 740, 650), radius=56, fill=red)
    d.line([(96, 232), (400, 470), (704, 232)], fill=(255, 253, 247, 255), width=44, joint='curve')
    return im


FOOD = (74, 160, 78, 255)
REST = (92, 96, 104, 255)
PAPER = (47, 111, 176, 255)
GLASS = (226, 134, 36, 255)
PLASTIC = (146, 92, 190, 255)
OTHER = (120, 132, 112, 255)

save(bin_icon(FOOD, apple), 'bin-food')
save(bin_icon(REST, bag), 'bin-rest')
save(bin_icon(PAPER, lambda d: sheets(d, PAPER)), 'bin-paper')
save(bin_icon(GLASS, bottle), 'bin-glass')
save(bin_icon(PLASTIC, bottle), 'bin-plastic')
save(bin_icon(OTHER, nothing), 'bin')
save(mail(), 'mail')
