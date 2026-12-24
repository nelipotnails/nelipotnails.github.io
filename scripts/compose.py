"""Builds the narrated walkthrough video from /tmp/film (shots + narration).
   python3 compose.py preview   -> a few full-size stills
   python3 compose.py render    -> /tmp/film/out/Nelipot Nails app walkthrough.mp4"""
import json, os, subprocess, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FILM = "/tmp/film"; OUTD = f"{FILM}/out"; os.makedirs(OUTD, exist_ok=True)
W, H, FPS = 1920, 1080, 30
LEAD, TAIL, XF_SHOT, XF_SCENE = 0.45, 0.65, 0.30, 0.50
sc = json.load(open(f"{FILM}/scenes.json"))
F = lambda p, s: ImageFont.truetype(p, s)
SCRIPT, REG, MED, SEMI = "/tmp/GreatVibes.ttf", "/tmp/Poppins-Regular.ttf", "/tmp/Poppins-Medium.ttf", "/tmp/Poppins-SemiBold.ttf"
TEAL, GOLD, GOLDL, INK = (60, 201, 187), (214, 166, 58), (240, 205, 110), (244, 241, 234)

# phone geometry
SCR_H = 944; SCR_W = round(SCR_H * 412 / 860)          # screen 452 x 944
PX, PY = 560 - SCR_W // 2, (H - SCR_H) // 2              # screen top-left
BZ = 16                                                  # bezel

def rounded_mask(w, h, r):
    m = Image.new("L", (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), r, fill=255); return m

SCR_MASK = np.array(rounded_mask(SCR_W, SCR_H, 34), dtype=np.float32)[..., None] / 255.0

def gold_text(img, xy, text, font):
    """Paste text filled with a gold gradient."""
    d = ImageDraw.Draw(img); box = d.textbbox(xy, text, font=font)
    w, h = box[2] - box[0] + 4, box[3] - box[1] + 4
    grad = Image.new("RGB", (w, h)); gd = ImageDraw.Draw(grad)
    stops = [(0, (184, 134, 42)), (0.45, (233, 194, 93)), (0.7, (201, 150, 51)), (1, (243, 217, 138))]
    for x in range(w):
        t = x / max(1, w - 1)
        for (a, ca), (b, cb) in zip(stops, stops[1:]):
            if a <= t <= b:
                k = (t - a) / (b - a); gd.line([(x, 0), (x, h)], fill=tuple(int(ca[i] + (cb[i] - ca[i]) * k) for i in range(3))); break
    mask = Image.new("L", (w, h), 0); ImageDraw.Draw(mask).text((xy[0] - box[0] + 2, xy[1] - box[1] + 2), text, font=font, fill=255)
    img.paste(grad, (box[0] - 2, box[1] - 2), mask)

def wrap(d, text, font, maxw):
    words, lines, cur = text.split(), [], ""
    for w_ in words:
        t = (cur + " " + w_).strip()
        if d.textlength(t, font=font) <= maxw: cur = t
        else: lines.append(cur); cur = w_
    return lines + [cur]

# shared background (drawn once)
logo = Image.open("/home/claude/nelipot/public/logo.jpg").convert("RGB")
bg = logo.resize((W, round(W * logo.height / logo.width))).crop((0, 60, W, 60 + H)).filter(ImageFilter.GaussianBlur(28))
bg = Image.blend(Image.new("RGB", (W, H), (8, 10, 10)), bg, 0.30)
shade = Image.new("L", (W, H)); ImageDraw.Draw(shade).rectangle((900, 0, W, H), fill=120)
bg.paste(Image.new("RGB", (W, H), (8, 10, 10)), (0, 0), shade.filter(ImageFilter.GaussianBlur(80)))
icon = Image.open("/home/claude/nelipot/public/icon-192.png").convert("RGB").resize((64, 64))

def panel(i, s):
    img = bg.copy(); d = ImageDraw.Draw(img)
    # phone body
    d.rounded_rectangle((PX - BZ - 3, PY - BZ - 3, PX + SCR_W + BZ + 3, PY + SCR_H + BZ + 3), 54, fill=(150, 112, 40))
    d.rounded_rectangle((PX - BZ, PY - BZ, PX + SCR_W + BZ, PY + SCR_H + BZ), 51, fill=(14, 16, 16))
    # text panel
    x0 = 990
    d.text((x0, 150), s["kicker"].upper() if False else s["kicker"], font=F(MED, 34), fill=TEAL)
    gold_text(img, (x0 - 6, 205), s["title"], F(SCRIPT, 132 if len(s["title"]) < 16 else 104))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((x0, 395, x0 + 120, 401), 3, fill=GOLD)
    y = 450
    for btxt in s["bullets"]:
        lines = wrap(d, btxt, F(REG, 40), 780)
        d.ellipse((x0, y + 17, x0 + 16, y + 33), fill=TEAL)
        for ln in lines:
            d.text((x0 + 40, y), ln, font=F(REG, 40), fill=INK); y += 54
        y += 26
    # footer + progress
    img.paste(icon, (x0, 940)); d.text((x0 + 84, 944), "Nelipot Nails and Beauty", font=F(SEMI, 30), fill=INK)
    d.text((x0 + 84, 982), "built by The Butcher Apps", font=F(REG, 24), fill=(159, 176, 173))
    n = len(sc); bw = 760
    d.rounded_rectangle((x0, 900, x0 + bw, 906), 3, fill=(42, 52, 52))
    d.rounded_rectangle((x0, 900, x0 + max(14, round(bw * (i + 1) / n)), 906), 3, fill=GOLD)
    d.text((x0 + bw + 20, 886), f"{i + 1}/{n}", font=F(REG, 24), fill=(159, 176, 173))
    return np.array(img)  # RGB uint8

def frame(base, shot_rgb):
    f = base.copy()
    region = f[PY:PY + SCR_H, PX:PX + SCR_W].astype(np.float32)
    f[PY:PY + SCR_H, PX:PX + SCR_W] = (shot_rgb.astype(np.float32) * SCR_MASK + region * (1 - SCR_MASK)).astype(np.uint8)
    return f

def load_shot(path):
    im = cv2.cvtColor(cv2.imread(path), cv2.COLOR_BGR2RGB)
    return cv2.resize(im, (SCR_W, SCR_H), interpolation=cv2.INTER_AREA)

def tap_overlay(f, tap, t):
    """Gold ring that pops in over 0.35 s at the tap point (tap in device pixels of an 824x1720 shot)."""
    x = int(PX + tap[0] * SCR_W / 824); y = int(PY + tap[1] * SCR_H / 1720)
    k = min(1.0, t / 0.35); r = int(16 + 14 * k)
    ov = f.copy()
    cv2.circle(ov, (x, y), r, (240, 205, 110), -1, cv2.LINE_AA)
    f = cv2.addWeighted(ov, 0.28 * k, f, 1 - 0.28 * k, 0)
    cv2.circle(f, (x, y), r, (240, 205, 110), 4, cv2.LINE_AA)
    return f

def scene_frames(i, s, prev_last):
    """Yields RGB frames for scene i."""
    T = LEAD + s["dur"] + TAIL
    base = panel(i, s)
    shots = s["shots"]; ws = [sh["w"] for sh in shots]; tot = sum(ws)
    durs = [T * w / tot for w in ws]
    nF = round(T * FPS); out_i = 0
    imgs = [frame(base, load_shot(sh["file"])) for sh in shots]
    starts = np.cumsum([0] + durs[:-1])
    for fi in range(nF):
        t = fi / FPS
        k = max(0, int(np.searchsorted(starts, t, side="right")) - 1)
        f = imgs[k]
        if shots[k]["tap"]: f = tap_overlay(f, shots[k]["tap"], t - starts[k])
        dt = t - starts[k]
        if k > 0 and dt < XF_SHOT:                      # crossfade from previous shot
            prev = imgs[k - 1]
            if shots[k - 1]["tap"]: prev = tap_overlay(prev, shots[k - 1]["tap"], 1)
            a = dt / XF_SHOT; f = cv2.addWeighted(f, a, prev, 1 - a, 0)
        if prev_last is not None and t < XF_SCENE:      # crossfade from previous scene
            a = t / XF_SCENE; f = cv2.addWeighted(f, a, prev_last, 1 - a, 0)
        if i == 0 and t < 0.6: f = (f.astype(np.float32) * (t / 0.6)).astype(np.uint8)
        if i == len(sc) - 1 and t > T - 1.0: f = (f.astype(np.float32) * max(0, (T - t) / 1.0)).astype(np.uint8)
        yield f
    return

if sys.argv[1] == "preview":
    for i in [0, 14, 17]:
        s = sc[i]; n = round((LEAD + s["dur"] + TAIL) * FPS)
        pick = {n // 3, n * 2 // 3} if i != 0 else {n // 2}
        for p, f in enumerate(scene_frames(i, s, None)):
            if p in pick: cv2.imwrite(f"{OUTD}/preview_{i + 1:02d}_{p}.jpg", cv2.cvtColor(f, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 85])
    print("previews in", OUTD); sys.exit()

# ---- full render: one file per scene, then concat + audio ----
parts, prev_last = [], None
for i, s in enumerate(sc):
    tmp, fin = f"{OUTD}/scene{i + 1:02d}.tmp.mp4", f"{OUTD}/scene{i + 1:02d}.mp4"
    enc = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-r", str(FPS), tmp], stdin=subprocess.PIPE)
    last = None
    for f in scene_frames(i, s, prev_last):
        enc.stdin.write(f.tobytes()); last = f
    enc.stdin.close()
    if enc.wait() != 0: sys.exit("encode failed at scene %d" % (i + 1))
    os.replace(tmp, fin); parts.append(fin); prev_last = last
    # narration for this scene, padded to the scene length
    T = round(LEAD + s["dur"] + TAIL, 3)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", os.path.join(FILM, s["audio"]), "-af", f"adelay={int(LEAD * 1000)}:all=1,apad,atrim=0:{round(T * FPS) / FPS},aresample=44100",
                    "-ac", "1", f"{OUTD}/a{i + 1:02d}.wav"], check=True)
    print("scene", i + 1, "done", flush=True)

open(f"{OUTD}/v.txt", "w").write("".join(f"file '{p}'\n" for p in parts))
open(f"{OUTD}/a.txt", "w").write("".join(f"file '{OUTD}/a{i + 1:02d}.wav'\n" for i in range(len(sc))))
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", f"{OUTD}/v.txt", "-c", "copy", f"{OUTD}/video.mp4"], check=True)
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", f"{OUTD}/a.txt", "-c", "copy", f"{OUTD}/narration.wav"], check=True)
final = f"{OUTD}/Nelipot Nails and Beauty walkthrough.mp4"
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", f"{OUTD}/video.mp4", "-i", f"{OUTD}/narration.wav", "-map", "0:v", "-map", "1:a",
                "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-af", "loudnorm=I=-16:TP=-1.5", "-movflags", "+faststart", "-shortest", final + ".tmp.mp4"], check=True)
os.replace(final + ".tmp.mp4", final)
print("DONE", final)
