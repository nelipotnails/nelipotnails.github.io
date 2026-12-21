"""Illustrated placeholder portraits for the demo team (not real people)."""
import cairocffi as cairo, math
from PIL import Image
S = 600
PEOPLE = [('karin', (0.84, 0.65, 0.23), (0.25, 0.18, 0.12), 'long'), ('thandi', (0.18, 0.77, 0.71), (0.08, 0.06, 0.05), 'bun'),
          ('mia', (0.90, 0.45, 0.60), (0.45, 0.25, 0.12), 'bob'), ('precious', (0.56, 0.49, 0.94), (0.10, 0.07, 0.06), 'curls'), ('sonja', (0.37, 0.70, 0.94), (0.80, 0.66, 0.38), 'bob')]
SKIN = [(0.95, 0.80, 0.68), (0.55, 0.36, 0.25), (0.88, 0.70, 0.56), (0.40, 0.26, 0.18), (0.96, 0.84, 0.74)]
for (name, col, hair, style), skin in zip(PEOPLE, SKIN):
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, S, S); c = cairo.Context(s)
    g = cairo.RadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S * 0.75); g.add_color_stop_rgb(0, *[min(1, v + .25) for v in col]); g.add_color_stop_rgb(1, *[v * .55 for v in col]); c.set_source(g); c.paint()
    c.set_source_rgb(.08, .09, .09); c.arc(S / 2, S * 1.05, S * .42, math.pi, 2 * math.pi); c.fill()          # shoulders / top
    c.set_source_rgb(*skin); c.rectangle(S / 2 - 38, S * .55, 76, 80); c.fill()                                 # neck
    if style in ('long', 'curls'):
        c.set_source_rgb(*hair); c.arc(S / 2, S * .42, 150, 0, 2 * math.pi); c.fill(); c.rectangle(S / 2 - 150, S * .42, 300, 170); c.fill()
    c.set_source_rgb(*skin); c.save(); c.translate(S / 2, S * .43); c.scale(1, 1.22); c.arc(0, 0, 105, 0, 2 * math.pi); c.restore(); c.fill()   # face
    c.set_source_rgb(*hair)
    if style == 'bun': c.arc(S / 2, S * .17, 55, 0, 2 * math.pi); c.fill()
    if style == 'curls':
        for k in range(14): a = math.pi + k * math.pi / 13; c.arc(S / 2 + 120 * math.cos(a), S * .40 + 120 * math.sin(a), 42, 0, 2 * math.pi); c.fill()
    c.save(); c.translate(S / 2, S * .40); c.scale(1, .75 if style != 'short' else .6); c.arc(0, -40, 112, math.pi * 1.02, math.pi * 1.98); c.restore(); c.fill()   # fringe
    if style == 'bob': c.rectangle(S / 2 - 120, S * .30, 40, 170); c.fill(); c.rectangle(S / 2 + 80, S * .30, 40, 170); c.fill()
    c.set_source_rgba(.15, .1, .1, .85)
    for dx in (-38, 38): c.arc(S / 2 + dx, S * .44, 9, 0, 2 * math.pi); c.fill()                              # eyes
    c.set_source_rgb(.75, .3, .35); c.set_line_width(7); c.set_line_cap(cairo.LINE_CAP_ROUND); c.arc(S / 2, S * .50, 34, .25 * math.pi, .75 * math.pi); c.stroke()  # smile
    c.set_source_rgb(*col); c.set_line_width(14); c.arc(S / 2, S / 2, S / 2 - 7, 0, 2 * math.pi); c.stroke()
    s.write_to_png(f'/tmp/{name}.png'); Image.open(f'/tmp/{name}.png').convert('RGB').save(f'public/demo/staff-{name}.jpg', quality=85)
print('ok')
