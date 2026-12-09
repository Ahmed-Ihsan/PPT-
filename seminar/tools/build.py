"""Inline fonts, CSS and JS into one self-contained HTML file that works offline."""
import base64, os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC, FONTS = os.path.join(ROOT, "src"), os.path.join(ROOT, "build")

FACES = [  # family, file, weight, style
    ("Narrow", "Narrow-Bold", 700, "normal"),
    ("Sans", "Sans-Regular", 400, "normal"),
    ("Sans", "Sans-Bold", 700, "normal"),
    ("Sans", "Sans-Italic", 400, "italic"),
    ("Stix", "Stix-Regular", 400, "normal"),
    ("Stix", "Stix-Italic", 400, "italic"),
    ("Mono", "Mono-Regular", 400, "normal"),
    ("Mono", "Mono-Semibold", 600, "normal"),
    ("Arabic", "Arabic", "100 900", "normal"),
]


def read(name):
    with open(os.path.join(SRC, name), encoding="utf-8") as f:
        return f.read()


faces = []
for fam, file, weight, style in FACES:
    with open(os.path.join(FONTS, file + ".woff2"), "rb") as f:
        data = base64.b64encode(f.read()).decode()
    faces.append(f'@font-face{{font-family:"{fam}";src:url(data:font/woff2;base64,{data}) format("woff2");'
                 f'font-weight:{weight};font-style:{style};font-display:block}}')

THEMES = [  # output file, extra stylesheet, browser theme colour
    ("Adversarial-Attacks.html", None, "#141b2d"),
    ("Adversarial-Attacks-Cream.html", "theme-cream.css", "#efe9dc"),
]
js = "\n".join(read(n) for n in ["model.js", "art.js", "scenes.js", "demo.js", "engine.js"])
assert "</script" not in js

for out, theme, colour in THEMES:
    css = read("style.css") + ("\n" + read(theme) if theme else "")
    html = read("index.html")
    html = html.replace("<!--FONTS-->", "<style>" + "\n".join(faces) + "</style>")
    html = html.replace("/*CSS*/", css)
    html = html.replace('<meta name="theme-color" content="#141b2d">', '<meta name="theme-color" content="' + colour + '">')
    html = html.replace("/*JS*/", js)
    path = os.path.join(ROOT, out)
    with open(path, "w", encoding="utf-8") as f:
        f.write(html)
    print("wrote", path, round(os.path.getsize(path) / 1024), "KB")
