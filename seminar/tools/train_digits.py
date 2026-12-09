"""Train a small digit classifier for the live demo, using only local resources.

Training data is synthesized on this machine (no downloads):
  * stroke digits: parametric pen strokes with random jitter, drawn with a round brush
    so they look like digits drawn with a mouse;
  * font digits: glyphs from the fonts installed on this machine.
Both are normalised the same way the browser normalises a drawing (MNIST style:
fit the ink into 20x20, then centre its mass in a 28x28 grid).

Output: ../src/model.js  (int8-quantised MLP weights + a few sample digits)
"""
import base64, glob, json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

rng = np.random.default_rng(7)
random.seed(7)
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "src", "model.js")
S = 112  # render canvas size


# ---------------------------------------------------------------- stroke digits
def arc(cx, cy, rx, ry, a0, a1, n=24):
    return [(cx + rx * math.cos(math.radians(a)), cy + ry * math.sin(math.radians(a)))
            for a in np.linspace(a0, a1, n)]


def j(v, s):
    return v + random.uniform(-s, s)


def strokes_for(d):
    """Return a list of polylines (unit square, y down) for digit d, with jitter."""
    J = 0.04
    if d == 0:
        return [arc(j(.5, J), j(.5, J), j(.28, J), j(.4, J), -90 + random.uniform(-20, 20), 275 + random.uniform(-10, 25))]
    if d == 1:
        x = j(.5, .05)
        s = [[(x + random.uniform(-.06, .06), j(.1, J)), (x, j(.9, J))]]
        if random.random() < .5:
            s.append([(x - random.uniform(.08, .2), j(.25, J)), (x, j(.1, J))])
        if random.random() < .25:
            s.append([(x - .15, .9), (x + .15, .9)])
        return s
    if d == 2:
        top = arc(j(.5, J), j(.3, J), j(.25, J), j(.2, J), 200, 360 + random.uniform(10, 40), 16)
        return [top + [(j(.25, J), j(.88, J)), (j(.8, J), j(.88, J))]]
    if d == 3:
        a = arc(j(.48, J), j(.3, J), j(.24, J), j(.19, J), 200, 450, 16)
        b = arc(j(.48, J), j(.69, J), j(.27, J), j(.21, J), 270, 520, 16)
        return [a + b]
    if d == 4:
        x = j(.62, J)
        if random.random() < .5:
            return [[(x, j(.1, J)), (j(.2, J), j(.62, J)), (j(.82, J), j(.62, J))], [(x, j(.35, J)), (x, j(.92, J))]]
        return [[(j(.28, J), j(.1, J)), (j(.24, J), j(.55, J)), (j(.8, J), j(.55, J))], [(x, j(.12, J)), (x, j(.92, J))]]
    if d == 5:
        b = arc(j(.48, J), j(.64, J), j(.26, J), j(.24, J), 230, 500 + random.uniform(0, 20), 16)
        return [[(j(.75, J), j(.12, J)), (j(.32, J), j(.12, J)), (j(.3, J), j(.45, J))] + b]
    if d == 6:
        loop = arc(j(.5, J), j(.66, J), j(.24, J), j(.22, J), 180, 540, 20)
        return [[(j(.68, J), j(.1, J)), (j(.42, J), j(.3, J)), (j(.28, J), j(.55, J))] + loop]
    if d == 7:
        s = [[(j(.22, J), j(.12, J)), (j(.8, J), j(.12, J)), (j(.42, J), j(.9, J))]]
        if random.random() < .3:
            s.append([(.35, .5), (.68, .5)])
        return s
    if d == 8:
        a = arc(j(.5, J), j(.29, J), j(.2, J), j(.18, J), 90, 450, 20)
        b = arc(j(.5, J), j(.69, J), j(.25, J), j(.21, J), -90, 270, 20)
        return [a, b]
    if d == 9:
        loop = arc(j(.48, J), j(.32, J), j(.23, J), j(.2, J), 0, 360, 20)
        return [loop, [(j(.71, J), j(.32, J)), (j(.66, J) - random.uniform(0, .2), j(.9, J))]]


def render_strokes(d):
    img = Image.new("L", (S, S), 0)
    dr = ImageDraw.Draw(img)
    w = random.randint(7, 15)
    ang = math.radians(random.uniform(-14, 14))
    sh = random.uniform(-.25, .25)
    sx, sy = random.uniform(.7, 1.1), random.uniform(.85, 1.1)

    def T(p):
        x, y = (p[0] - .5) * sx, (p[1] - .5) * sy
        x += sh * y
        x, y = x * math.cos(ang) - y * math.sin(ang), x * math.sin(ang) + y * math.cos(ang)
        return (S / 2 + x * S * .8, S / 2 + y * S * .8)

    for line in strokes_for(d):
        pts = [T(p) for p in line]
        dr.line(pts, fill=255, width=w, joint="curve")
        for p in (pts[0], pts[-1]):
            dr.ellipse([p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2], fill=255)
    return img


# ---------------------------------------------------------------- font digits
FONT_FILES = [f for f in glob.glob("/usr/share/fonts/**/*", recursive=True)
              if f.lower().endswith((".ttf", ".otf"))
              and not any(k in f for k in ("Emoji", "Symbol", "Math", "CJK", "Fallback", "Ethiopic", "Thaana",
                                           "Mono-CJK", "Jomolhari", "Symbola", "opens___", "madan", "D050000L",
                                           "Padauk", "Meera", "Rachana", "Kufi", "Naskh", "Arabic", "Vazir"))]
FONTS = []
for f in FONT_FILES:
    try:
        FONTS.append(ImageFont.truetype(f, 80))
    except Exception:
        pass


def render_font(d):
    font = random.choice(FONTS)
    img = Image.new("L", (S, S), 0)
    dr = ImageDraw.Draw(img)
    try:
        dr.text((S / 2, S / 2), str(d), fill=255, font=font, anchor="mm")
    except Exception:
        return None
    img = img.rotate(random.uniform(-12, 12), resample=Image.BILINEAR)
    k = random.choice([0, 0, 3, 5])
    if k:
        img = img.filter(ImageFilter.MaxFilter(k))
    return img


# ---------------------------------------------------------------- MNIST-style normalisation
def normalise(img):
    a = np.asarray(img, dtype=np.float32) / 255.0
    ys, xs = np.nonzero(a > 0.1)
    if len(xs) == 0:
        return None
    crop = img.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    w, h = crop.size
    sc = 20.0 / max(w, h)
    nw, nh = max(1, round(w * sc)), max(1, round(h * sc))
    crop = crop.resize((nw, nh), Image.LANCZOS)
    c = np.asarray(crop, dtype=np.float32) / 255.0
    m = c.sum()
    cy = (c.sum(1) * np.arange(nh)).sum() / m
    cx = (c.sum(0) * np.arange(nw)).sum() / m
    out = np.zeros((28, 28), np.float32)
    ox, oy = int(round(14 - cx)), int(round(14 - cy))
    for yy in range(nh):
        for xx in range(nw):
            ty, tx = yy + oy, xx + ox
            if 0 <= ty < 28 and 0 <= tx < 28:
                out[ty, tx] = c[yy, xx]
    return np.clip(out, 0, 1)


def make(n_stroke, n_font):
    X, Y = [], []
    for i in range(n_stroke + n_font):
        d = i % 10
        img = render_strokes(d) if i < n_stroke else render_font(d)
        if img is None:
            continue
        v = normalise(img)
        if v is None:
            continue
        X.append(v.reshape(-1)); Y.append(d)
    return np.array(X, np.float32), np.array(Y, np.int64)


print("fonts:", len(FONTS))
Xtr, Ytr = make(36000, 14000)
Xva, Yva = make(3000, 0)       # validation on hand-drawn-style digits only
print("train", Xtr.shape, "val", Xva.shape)

# ---------------------------------------------------------------- MLP 784-128-10, Adam
H = 128
W1 = (rng.standard_normal((784, H)) * math.sqrt(2 / 784)).astype(np.float32); b1 = np.zeros(H, np.float32)
W2 = (rng.standard_normal((H, 10)) * math.sqrt(2 / H)).astype(np.float32); b2 = np.zeros(10, np.float32)
params = [W1, b1, W2, b2]
m = [np.zeros_like(p) for p in params]; v = [np.zeros_like(p) for p in params]
lr, t = 1e-3, 0


def forward(X):
    z1 = X @ W1 + b1; a1 = np.maximum(z1, 0)
    z2 = a1 @ W2 + b2
    z2 = z2 - z2.max(1, keepdims=True)
    p = np.exp(z2); p /= p.sum(1, keepdims=True)
    return z1, a1, p


for ep in range(14):
    idx = rng.permutation(len(Xtr))
    for s in range(0, len(idx), 128):
        bi = idx[s:s + 128]
        X = Xtr[bi]
        # light pixel noise augmentation
        X = np.clip(X + rng.normal(0, .03, X.shape).astype(np.float32), 0, 1)
        z1, a1, p = forward(X)
        g = p.copy(); g[np.arange(len(bi)), Ytr[bi]] -= 1; g /= len(bi)
        gW2 = a1.T @ g; gb2 = g.sum(0)
        ga1 = g @ W2.T; ga1[z1 <= 0] = 0
        gW1 = X.T @ ga1; gb1 = ga1.sum(0)
        t += 1
        for i, (pp, gg) in enumerate(zip(params, [gW1, gb1, gW2, gb2])):
            m[i] = .9 * m[i] + .1 * gg; v[i] = .999 * v[i] + .001 * gg * gg
            pp -= lr * (m[i] / (1 - .9 ** t)) / (np.sqrt(v[i] / (1 - .999 ** t)) + 1e-8)
    if ep == 9:
        lr = 3e-4
    acc_tr = (forward(Xtr[:5000])[2].argmax(1) == Ytr[:5000]).mean()
    acc_va = (forward(Xva)[2].argmax(1) == Yva).mean()
    print(f"epoch {ep + 1}: train {acc_tr:.3f}  val(hand-style) {acc_va:.3f}")


# ---------------------------------------------------------------- quantise and check
def q(a):
    s = float(np.abs(a).max() / 127.0)
    return np.round(a / s).astype(np.int8), s


qW1, s1 = q(W1); qW2, s2 = q(W2)
W1q, W2q = qW1.astype(np.float32) * s1, qW2.astype(np.float32) * s2


def fq(X):
    a1 = np.maximum(X @ W1q + b1, 0); return a1 @ W2q + b2


acc_q = (fq(Xva).argmax(1) == Yva).mean()
print("quantised val acc:", round(float(acc_q), 4))


# FGSM sanity check (iterative sign steps on the quantised model)
def fgsm_flip(x, y, step=0.01, max_eps=0.3):
    xa = x.copy()
    for k in range(1, int(max_eps / step) + 1):
        z1 = x @ W1q + b1  # not used
        a_z1 = xa @ W1q + b1; a1 = np.maximum(a_z1, 0); z2 = a1 @ W2q + b2
        p = np.exp(z2 - z2.max()); p /= p.sum()
        if p.argmax() != y:
            return k * step - step
        g = p.copy(); g[y] -= 1
        ga1 = W2q @ g; ga1[a_z1 <= 0] = 0
        gx = W1q @ ga1
        xa = np.clip(x + np.clip(xa + step * np.sign(gx) - x, -k * step, k * step), 0, 1)
    return None


eps = [fgsm_flip(Xva[i], Yva[i]) for i in range(300)]
ok = [e for e in eps if e is not None]
print(f"FGSM flips {len(ok)}/300, median eps {np.median(ok):.3f}")

# ---------------------------------------------------------------- samples (one clean, correctly classified per digit)
samples = []
for d in range(10):
    for i in range(len(Xva)):
        if Yva[i] == d and fq(Xva[i:i + 1]).argmax() == d:
            samples.append([int(round(x * 255)) for x in Xva[i]])
            break


def b64(a):
    return base64.b64encode(a.tobytes()).decode()


js = "window.DIGIT_MODEL=" + json.dumps({
    "hidden": H,
    "w1": b64(qW1), "s1": s1, "b1": [round(float(x), 6) for x in b1],
    "w2": b64(qW2), "s2": s2, "b2": [round(float(x), 6) for x in b2],
    "samples": samples,
    "valAcc": round(float(acc_q), 4),
}) + ";\n"
with open(OUT, "w") as f:
    f.write(js)
print("wrote", OUT, len(js), "bytes")
