"""Draws illustrative nail-design placeholder pictures for the demo gallery."""
import cairocffi as cairo, math, random

W = H = 1080
STYLES = [
    ("teal-gold-glitter", (0.13, 0.75, 0.70), (0.85, 0.65, 0.20), "glitter"),
    ("classic-french", (0.97, 0.86, 0.84), (1, 1, 1), "french"),
    ("nude-ombre", (0.88, 0.70, 0.62), (0.97, 0.90, 0.86), "ombre"),
    ("ruby-chrome", (0.62, 0.05, 0.12), (0.95, 0.45, 0.50), "chrome"),
    ("spring-florals", (0.98, 0.93, 0.95), (0.85, 0.35, 0.55), "flowers"),
    ("black-gold-marble", (0.07, 0.07, 0.08), (0.85, 0.65, 0.20), "marble"),
    ("lilac-jelly", (0.72, 0.60, 0.88), (0.90, 0.85, 0.98), "ombre"),
    ("emerald-cat-eye", (0.05, 0.35, 0.28), (0.45, 0.95, 0.75), "chrome"),
    ("natural-before", (0.92, 0.80, 0.76), (0.97, 0.92, 0.90), "plain"),
]
SKIN = [(0.93, 0.76, 0.64), (0.78, 0.56, 0.42), (0.55, 0.37, 0.27), (0.90, 0.70, 0.58)]


def rr(ctx, x, y, w, h, r):
    ctx.new_path()
    ctx.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    ctx.arc(x + w - r, y + r, r, 1.5 * math.pi, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, 0.5 * math.pi)
    ctx.arc(x + r, y + h - r, r, 0.5 * math.pi, math.pi)
    ctx.close_path()


def nail_path(ctx, w, h):
    ctx.new_path()
    ctx.move_to(-w / 2, h * 0.35)
    ctx.curve_to(-w / 2, -h * 0.25, -w * 0.25, -h * 0.5, 0, -h * 0.55)
    ctx.curve_to(w * 0.25, -h * 0.5, w / 2, -h * 0.25, w / 2, h * 0.35)
    ctx.curve_to(w / 2, h * 0.55, -w / 2, h * 0.55, -w / 2, h * 0.35)
    ctx.close_path()


def draw(name, base, accent, kind, seed):
    rnd = random.Random(seed)
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H)
    c = cairo.Context(s)
    g = cairo.LinearGradient(0, 0, W, H)
    g.add_color_stop_rgb(0, 0.96, 0.94, 0.92)
    g.add_color_stop_rgb(1, 0.84, 0.92, 0.91)
    c.set_source(g); c.paint()
    # soft teal splash
    for _ in range(60):
        c.set_source_rgba(0.2, 0.75, 0.7, rnd.uniform(0.03, 0.08))
        c.arc(rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(20, 160), 0, 2 * math.pi); c.fill()
    skin = SKIN[seed % len(SKIN)]
    fingers = [(-330, 110, 150, 0.30), (-140, -60, 165, 0.10), (60, -110, 170, -0.02), (255, -40, 160, -0.14), (420, 140, 135, -0.30)]
    for i, (dx, dy, fw, ang) in enumerate(fingers):
        c.save(); c.translate(W / 2 + dx * 0.95, H / 2 + dy + 120); c.rotate(ang)
        fl = 760
        rr(c, -fw / 2, -fw / 2, fw, fl, fw / 2)
        sg = cairo.LinearGradient(-fw / 2, 0, fw / 2, 0)
        sg.add_color_stop_rgb(0, *[v * 0.85 for v in skin]); sg.add_color_stop_rgb(0.5, *skin); sg.add_color_stop_rgb(1, *[v * 0.82 for v in skin])
        c.set_source(sg); c.fill()
        nw, nh = fw * 0.78, fw * 1.45
        c.translate(0, -fw * 0.05)
        nail_path(c, nw, nh)
        c.save(); c.clip()
        if kind == "french":
            c.set_source_rgb(*base); c.paint()
            c.set_source_rgb(*accent); c.rectangle(-nw, -nh, 2 * nw, nh * 0.42); c.fill()
        elif kind == "ombre":
            og = cairo.LinearGradient(0, -nh / 2, 0, nh / 2)
            og.add_color_stop_rgb(0, *accent); og.add_color_stop_rgb(1, *base)
            c.set_source(og); c.paint()
        elif kind == "chrome":
            cg = cairo.LinearGradient(-nw / 2, -nh / 2, nw / 2, nh / 2)
            cg.add_color_stop_rgb(0, *base); cg.add_color_stop_rgb(0.45, *accent); cg.add_color_stop_rgb(0.55, *base); cg.add_color_stop_rgb(1, *[v * 0.6 for v in base])
            c.set_source(cg); c.paint()
        elif kind == "marble":
            c.set_source_rgb(*base); c.paint()
            c.set_line_width(3)
            for _ in range(5):
                c.set_source_rgba(*accent, 0.9)
                c.move_to(rnd.uniform(-nw, nw), -nh)
                c.curve_to(rnd.uniform(-nw, nw), rnd.uniform(-nh / 2, 0), rnd.uniform(-nw, nw), rnd.uniform(0, nh / 2), rnd.uniform(-nw, nw), nh)
                c.stroke()
        elif kind == "glitter":
            c.set_source_rgb(*base); c.paint()
            for _ in range(140):
                y = rnd.uniform(-nh / 2, nh / 2)
                if rnd.random() < (0.5 - y / nh):
                    c.set_source_rgba(*accent, rnd.uniform(0.6, 1)); c.arc(rnd.uniform(-nw / 2, nw / 2), y, rnd.uniform(1.5, 4.5), 0, 2 * math.pi); c.fill()
        elif kind == "plain":
            c.set_source_rgb(*base); c.paint()
            c.set_source_rgba(1, 1, 1, 0.5); c.rectangle(-nw, -nh, 2 * nw, nh * 0.25); c.fill()
        elif kind == "flowers":
            c.set_source_rgb(*base); c.paint()
            if i % 2 == 0:
                cx, cy = 0, -nh * 0.08
                for k in range(5):
                    a = k * 2 * math.pi / 5
                    c.set_source_rgb(*accent); c.arc(cx + 13 * math.cos(a), cy + 13 * math.sin(a), 11, 0, 2 * math.pi); c.fill()
                c.set_source_rgb(0.95, 0.8, 0.3); c.arc(cx, cy, 7, 0, 2 * math.pi); c.fill()
        # gloss highlight
        hg = cairo.LinearGradient(-nw / 2, 0, nw / 2, 0)
        hg.add_color_stop_rgba(0, 1, 1, 1, 0); hg.add_color_stop_rgba(0.3, 1, 1, 1, 0.35); hg.add_color_stop_rgba(0.42, 1, 1, 1, 0)
        c.set_source(hg); c.paint()
        c.restore()
        nail_path(c, nw, nh); c.set_source_rgba(0, 0, 0, 0.18); c.set_line_width(2); c.stroke()
        c.restore()
    s.write_to_png(f"public/demo/{name}.png")


for i, st in enumerate(STYLES):
    draw(*st, seed=i)
print("ok")
