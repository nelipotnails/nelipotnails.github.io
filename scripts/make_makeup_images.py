"""Placeholder make-up pictures for the demo (palette and lip swatches)."""
import cairocffi as cairo, math, random
from PIL import Image
W = H = 1080
def bg(c, rnd):
    g = cairo.LinearGradient(0, 0, W, H); g.add_color_stop_rgb(0, .97, .94, .92); g.add_color_stop_rgb(1, .90, .86, .84); c.set_source(g); c.paint()
    for _ in range(40):
        c.set_source_rgba(.85, .65, .25, rnd.uniform(.03, .07)); c.arc(rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(30, 150), 0, 6.3); c.fill()
def palette(path, cols, seed):
    rnd = random.Random(seed); s = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H); c = cairo.Context(s); bg(c, rnd)
    c.set_source_rgb(.12, .12, .13); c.rectangle(140, 260, 800, 560); c.fill()
    for i, col in enumerate(cols):
        x, y = 260 + (i % 4) * 187, 400 + (i // 4) * 280
        gr = cairo.RadialGradient(x - 25, y - 25, 5, x, y, 80); gr.add_color_stop_rgb(0, *[min(1, v + .25) for v in col]); gr.add_color_stop_rgb(1, *col)
        c.set_source(gr); c.arc(x, y, 78, 0, 6.3); c.fill()
        for _ in range(40):
            c.set_source_rgba(1, 1, 1, rnd.uniform(.2, .6)); c.arc(x + rnd.uniform(-60, 60), y + rnd.uniform(-60, 60), rnd.uniform(.8, 2.2), 0, 6.3); c.fill()
    s.write_to_png(path + '.png')
def swatches(path, cols, seed):
    rnd = random.Random(seed); s = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H); c = cairo.Context(s); bg(c, rnd)
    for i, col in enumerate(cols):
        y = 230 + i * 130; c.set_source_rgb(*col); c.set_line_width(70); c.set_line_cap(cairo.LINE_CAP_ROUND)
        c.move_to(220, y + 10); c.curve_to(420, y - 30, 640, y + 40, 860, y - 5); c.stroke()
        c.set_source_rgba(1, 1, 1, .25); c.set_line_width(14); c.move_to(260, y - 10); c.curve_to(420, y - 38, 600, y + 10, 800, y - 22); c.stroke()
    s.write_to_png(path + '.png')
palette('public/demo/eyeshadow-palette', [(.78, .55, .45), (.6, .35, .3), (.85, .7, .4), (.35, .2, .18), (.2, .55, .55), (.75, .6, .7), (.5, .3, .45), (.9, .82, .7)], 1)
swatches('public/demo/lip-swatches', [(.7, .1, .2), (.8, .35, .4), (.55, .2, .25), (.85, .5, .45), (.6, .3, .35)], 2)
for n in ['eyeshadow-palette', 'lip-swatches']:
    Image.open(f'public/demo/{n}.png').convert('RGB').save(f'public/demo/{n}.jpg', quality=85)
import os; [os.remove(f'public/demo/{n}.png') for n in ['eyeshadow-palette', 'lip-swatches']]
print('ok')
