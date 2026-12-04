"""Writes the hand-drawn words into the pages.

Every handwritten word on the site is a real single-stroke path (Hershey script, a pen-plotter
alphabet), so the page can draw it the way a pencil would: stroke after stroke, each one taking
as long as its length. Run after changing a phrase:

    pip install Hershey-Fonts
    python3 tools/handwriting.py

It rewrites everything between <!--hand:KEY--> and <!--/hand--> in index.html and about.html.
"""
import math, pathlib, random, re
from HersheyFonts import HersheyFonts

ROOT = pathlib.Path(__file__).resolve().parent.parent
SPEED = 560        # font units per second (font is normalised to 100 units tall)
LIFT = 0.05        # pen lift between strokes, seconds

PHRASES = {
    # key: (text, font, extra) — extra adds hand-drawn marks after the words
    'name':      ('a_localite', 'scripts', 'slashes'),
    'madurai':   ('Madurai', 'scripts', None),
    'tsrd':      ('Tsrd', 'scripts', 'slashes'),
    'hello':     ('say hello', 'scripts', None),
    'turn':      ('turn the page', 'scripts', None),
    'why':       ('why it started', 'scripts', None),
    'rest':      ('the rest can wait', 'scripts', None),
    'someday':   ('someday.', 'scripts', None),
    'glenelg':   ('Glenelg beach', 'scripts', None),
    'blr':       ('Blr', 'scripts', 'slashes'),
    'bangalore': ('Bangalore', 'scripts', None),
    'closer':    ('look closer', 'scripts', None),
    'warmup':    ('warm up', 'scripts', None),
}


def raw(text, font):
    h = HersheyFonts(); h.load_default_font(font); h.normalize_rendering(100)
    return [[(x, -y) for x, y in seg] for seg in h.strokes_for_text(text) if len(seg) > 1]


def merge(strokes):
    out = []
    for s in strokes:
        if out and math.dist(out[-1][-1], s[0]) < 2.5:
            out[-1] = out[-1] + s[1:]
        else:
            out.append(list(s))
    return out


def smooth(pts):
    d = f'M{pts[0][0]:.1f} {pts[0][1]:.1f}'
    if len(pts) == 2:
        return d + f'L{pts[1][0]:.1f} {pts[1][1]:.1f}'
    for i in range(len(pts) - 1):
        p0 = pts[i - 1] if i else pts[i]; p1 = pts[i]; p2 = pts[i + 1]
        p3 = pts[i + 2] if i + 2 < len(pts) else p2
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f'C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p2[0]:.1f} {p2[1]:.1f}'
    return d


def length(pts):
    return sum(math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1))


def build(key, text, font, extra):
    rnd = random.Random(key)
    strokes = merge(raw(text, font))
    # a hand never sits exactly on the line: tiny drift per stroke
    strokes = [[(x + rnd.uniform(-0.4, 0.4), y + rnd.uniform(-0.4, 0.4)) for x, y in s] for s in strokes]
    xs = [x for s in strokes for x, _ in s]; ys = [y for s in strokes for _, y in s]
    if extra == 'slashes':
        x0 = max(xs) + 22; base = max(ys) - 4; top = min(ys) + 18
        strokes.append([(x0, base + 6), (x0 + 9, (base + top) / 2), (x0 + 19, top)])
        strokes.append([(x0 + 17, base + 6), (x0 + 26, (base + top) / 2), (x0 + 36, top)])
        xs += [x0 + 40]
    minx, maxx, miny, maxy = min(xs), max(xs), min(ys), max(ys)
    pad = 6
    vb = f'{minx - pad:.0f} {miny - pad:.0f} {maxx - minx + 2 * pad:.0f} {maxy - miny + 2 * pad:.0f}'
    t = 0.0; paths = []
    for s in strokes:
        L = length(s)
        dur = max(0.1, L / SPEED)
        paths.append(f'<path pathLength="1" style="--d:{t:.2f}s;--t:{dur:.2f}s" d="{smooth(s)}"/>')
        t += dur + LIFT
    w = maxx - minx + 2 * pad; h = maxy - miny + 2 * pad
    return (f'<svg class="hand" viewBox="{vb}" style="--ar:{w / h:.3f};--total:{t:.2f}s" aria-hidden="true" focusable="false">'
            f'<g class="hand__ink">{"".join(paths)}</g></svg>')


def main():
    snippets = {k: build(k, *v) for k, v in PHRASES.items()}
    for page in ('index.html', 'about.html'):
        f = ROOT / page
        if not f.exists():
            continue
        html = f.read_text()
        def sub(m):
            key = m.group(1)
            return f'<!--hand:{key}-->{snippets[key]}<!--/hand-->' if key in snippets else m.group(0)
        html2 = re.sub(r'<!--hand:([a-z]+)-->.*?<!--/hand-->', sub, html, flags=re.S)
        f.write_text(html2)
        print(page, 'updated' if html2 != html else 'unchanged')


if __name__ == '__main__':
    main()
