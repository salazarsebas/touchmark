"""Shared primitives for Touchmark diagrams. Each build_*.py writes a light and a dark SVG into docs/diagrams/."""
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")

SK = {
    "light": dict(paper="#FBFCFD", ink="#0D1420", muted="#566276", soft="#6B7891", accent="#004D98",
                  tint="rgba(0,77,152,0.08)", zone_fill="rgba(13,20,32,0.02)", zone_stroke="rgba(13,20,32,0.14)",
                  user_fill="#EEF2F7", rule="rgba(13,20,32,0.12)", life="rgba(13,20,32,0.22)", act="rgba(13,20,32,0.06)",
                  frame="rgba(13,20,32,0.02)", frame_stroke="rgba(13,20,32,0.22)", ok="#0D7A3E", bad="#B0204F"),
    "dark": dict(paper="#06080C", ink="#E8EDF5", muted="#8995AA", soft="#7C889D", accent="#6AAEFF",
                 tint="rgba(106,174,255,0.12)", zone_fill="rgba(232,237,245,0.02)", zone_stroke="rgba(232,237,245,0.14)",
                 user_fill="#10151F", rule="rgba(232,237,245,0.12)", life="rgba(232,237,245,0.22)", act="rgba(232,237,245,0.08)",
                 frame="rgba(232,237,245,0.03)", frame_stroke="rgba(232,237,245,0.22)", ok="#5FD0A0", bad="#FF7AA2"),
}
SANS = "Inter, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif"
MONO = "'JetBrains Mono', 'SF Mono', Menlo, Consolas, monospace"
F_NAME, F_SUB, F_TAG, F_LBL, F_LEG, F_NOTE = 16, 12, 8, 10, 12, 14


def esc(t):
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def node(c, x, y, w, h, tag, name, sub="", kind="default", sub2=""):
    """kind: default | focal | user | external | rejected"""
    styles = {
        "focal": (c["tint"], c["accent"], 1.4, "", c["ink"], c["accent"]),
        "user": (c["user_fill"], c["muted"], 1, "", c["ink"], c["muted"]),
        "external": (c["paper"], c["muted"], 1, ' stroke-dasharray="4,3"', c["ink"], c["muted"]),
        "rejected": (c["paper"], c["bad"], 1, ' stroke-dasharray="4,3"', c["muted"], c["bad"]),
        "default": (c["paper"], c["ink"], 1, "", c["ink"], c["muted"]),
    }
    fill, stroke, sw, dash, tc, sc = styles[kind]
    out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{c["paper"]}"/>',
           f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{dash}/>']
    if tag:
        tw = max(40, int(len(tag) * 0.62 * F_TAG) + 14)
        out += [f'<rect x="{x+8}" y="{y+8}" width="{tw}" height="14" rx="2" fill="none" stroke="{sc}" stroke-opacity="0.5" stroke-width="0.8"/>',
                f'<text x="{x+8+tw/2}" y="{y+18}" fill="{sc}" font-size="{F_TAG}" font-family="{MONO}" text-anchor="middle" letter-spacing="0.08em">{esc(tag)}</text>']
    cx = x + w / 2
    lines = [s for s in (sub, sub2) if s]
    base = y + h / 2 + (6 if tag else 2) - 9 * (len(lines) - 1)
    if not lines:
        base = y + h / 2 + (10 if tag else 6)
    out.append(f'<text x="{cx}" y="{base}" fill="{tc}" font-size="{F_NAME}" font-weight="600" font-family="{SANS}" text-anchor="middle">{esc(name)}</text>')
    for i, s in enumerate(lines):
        out.append(f'<text x="{cx}" y="{base+19+16*i}" fill="{sc}" font-size="{F_SUB}" font-family="{MONO}" text-anchor="middle">{esc(s)}</text>')
    return "\n".join(out)


def lw(text, size=F_LBL):
    v = int(len(text) * 0.62 * size) + 10
    return v + (4 - v % 4) % 4


def label(c, x, y, w, text):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="16" rx="2" fill="{c["paper"]}"/>'
            f'<text x="{x+w/2}" y="{y+12}" fill="{c["soft"]}" font-size="{F_LBL}" font-family="{MONO}" text-anchor="middle" letter-spacing="0.06em">{esc(text)}</text>')


def zone(c, x, y, w, h, text, off=16):
    l = int(len(text) * 0.62 * 9) + 18
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="{c["zone_fill"]}" stroke="{c["zone_stroke"]}" stroke-width="0.8"/>'
            f'<rect x="{x+off}" y="{y-8}" width="{l}" height="16" rx="2" fill="{c["paper"]}"/>'
            f'<text x="{x+off+l/2}" y="{y+4}" fill="{c["soft"]}" font-size="9" font-family="{MONO}" text-anchor="middle" letter-spacing="0.14em">{esc(text)}</text>')


def arrow(c, d, kind="default", dash=False):
    col = {"default": c["muted"], "accent": c["accent"], "bad": c["bad"]}[kind]
    mk = {"default": "arrow", "accent": "arrow-accent", "bad": "arrow-bad"}[kind]
    sw = 1.6 if kind == "accent" else 1.2
    da = ' stroke-dasharray="5,4"' if dash else ""
    return f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{sw}"{da} marker-end="url(#{mk})"/>'


def defs(c):
    m = lambda i, col: f'<marker id="{i}" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="{col}"/></marker>'
    return ("<defs>" + m("arrow", c["muted"]) + m("arrow-accent", c["accent"]) + m("arrow-bad", c["bad"]) +
            f'<marker id="arrow-open" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polyline points="0 0, 8 3, 0 6" fill="none" stroke="{c["muted"]}" stroke-width="1.2"/></marker></defs>')


def note(c, x, y, text):
    return f'<text x="{x}" y="{y}" fill="{c["muted"]}" font-size="{F_NOTE}" font-style="italic" font-family="{SANS}">{esc(text)}</text>'


def legend(c, y, items, width):
    out = [f'<line x1="32" y1="{y-24}" x2="{width-32}" y2="{y-24}" stroke="{c["rule"]}" stroke-width="0.8"/>',
           f'<text x="32" y="{y+4}" fill="{c["muted"]}" font-size="9" font-family="{MONO}" letter-spacing="0.14em">LEGEND</text>']
    x = 104
    for kind, text in items:
        sw = {
            "focal": f'<rect x="{x}" y="{y-6}" width="20" height="14" rx="3" fill="{c["tint"]}" stroke="{c["accent"]}" stroke-width="1.2"/>',
            "external": f'<rect x="{x}" y="{y-6}" width="20" height="14" rx="3" fill="{c["paper"]}" stroke="{c["muted"]}" stroke-width="1" stroke-dasharray="4,3"/>',
            "rejected": f'<rect x="{x}" y="{y-6}" width="20" height="14" rx="3" fill="{c["paper"]}" stroke="{c["bad"]}" stroke-width="1" stroke-dasharray="4,3"/>',
            "user": f'<rect x="{x}" y="{y-6}" width="20" height="14" rx="3" fill="{c["user_fill"]}" stroke="{c["muted"]}" stroke-width="1"/>',
            "line": f'<line x1="{x}" y1="{y+1}" x2="{x+20}" y2="{y+1}" stroke="{c["muted"]}" stroke-width="1.2"/>',
            "dashed": f'<line x1="{x}" y1="{y+1}" x2="{x+20}" y2="{y+1}" stroke="{c["muted"]}" stroke-width="1.2" stroke-dasharray="5,4"/>',
            "accentline": f'<line x1="{x}" y1="{y+1}" x2="{x+20}" y2="{y+1}" stroke="{c["accent"]}" stroke-width="1.6"/>',
        }.get(kind, f'<rect x="{x}" y="{y-6}" width="20" height="14" rx="3" fill="{c["paper"]}" stroke="{c["ink"]}" stroke-width="1"/>')
        out += [sw, f'<text x="{x+28}" y="{y+6}" fill="{c["ink"]}" font-size="{F_LEG}" font-family="{SANS}">{esc(text)}</text>']
        x += 28 + int(len(text) * 7.2) + 32
    return "\n".join(out)


def page(slug_base, skin, title, desc, w, h, body):
    c = SK[skin]
    slug = slug_base + ("-dark" if skin == "dark" else "")
    svg = (f'<svg viewBox="0 0 {w} {h}" width="{w}" height="{h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="{slug}-title {slug}-desc">\n'
           f'<title id="{slug}-title">{esc(title)}</title>\n<desc id="{slug}-desc">{esc(desc)}</desc>\n{defs(c)}\n'
           f'<rect width="100%" height="100%" fill="{c["paper"]}"/>\n{body}\n</svg>\n')
    with open(os.path.join(OUT, f"{slug}.svg"), "w") as f:
        f.write(svg)


def seq(c, actors, msgs, top=40, bottom=None, act_bars=(), frames=(), aw=150):
    """actors: [(x, name, sub, kind)]; msgs: [(y, from_x, to_x, text, style)], style in call|return|async|accent|self|selfaccent."""
    p = []
    bottom = bottom or max(m[0] for m in msgs) + 48
    for (fx, fy, fw, fh, op, guard) in frames:
        p += [f'<rect x="{fx}" y="{fy}" width="{fw}" height="{fh}" rx="4" fill="{c["frame"]}" stroke="{c["frame_stroke"]}" stroke-width="1"/>',
              f'<rect x="{fx}" y="{fy}" width="44" height="16" rx="2" fill="{c["paper"]}" stroke="{c["frame_stroke"]}" stroke-width="1"/>',
              f'<text x="{fx+22}" y="{fy+12}" fill="{c["muted"]}" font-size="8" font-family="{MONO}" text-anchor="middle" letter-spacing="0.12em">{op}</text>',
              f'<text x="{fx+56}" y="{fy+12}" fill="{c["muted"]}" font-size="10" font-family="{MONO}" letter-spacing="0.04em">{esc(guard)}</text>']
    for (x, name, sub, kind) in actors:
        p.append(f'<line x1="{x}" y1="{top+48}" x2="{x}" y2="{bottom}" stroke="{c["life"]}" stroke-width="1" stroke-dasharray="3,3"/>')
    for (x, y1, y2) in act_bars:
        p.append(f'<rect x="{x-4}" y="{y1}" width="8" height="{y2-y1}" fill="{c["act"]}" stroke="{c["muted"]}" stroke-width="0.8"/>')
    xs = sorted(x for x, *_ in actors)
    for (y, a, b, text, style) in msgs:
        if style in ("self", "selfaccent"):
            col = c["accent"] if style == "selfaccent" else c["muted"]
            mk = "arrow-accent" if style == "selfaccent" else "arrow"
            p.append(f'<path d="M{a+4},{y} H{a+36} Q{a+44},{y} {a+44},{y+8} V{y+16} Q{a+44},{y+24} {a+36},{y+24} H{a+6}" fill="none" stroke="{col}" stroke-width="{1.6 if style == "selfaccent" else 1.2}" marker-end="url(#{mk})"/>')
            p.append(label(c, a + 52, y + 4, lw(text), text))
            continue
        d = 1 if b > a else -1
        x1, x2 = a + 4 * d, b - 6 * d
        stroke = {"return": (c["muted"], 1.2, ' stroke-dasharray="5,4"', "arrow"), "async": (c["muted"], 1.2, ' stroke-dasharray="5,4"', "arrow-open"),
                  "accent": (c["accent"], 1.6, "", "arrow-accent")}.get(style, (c["muted"], 1.2, "", "arrow"))
        p.append(f'<line x1="{x1}" y1="{y}" x2="{x2}" y2="{y}" stroke="{stroke[0]}" stroke-width="{stroke[1]}"{stroke[2]} marker-end="url(#{stroke[3]})"/>')
        w = lw(text)
        nxt = min((xx for xx in xs if (xx - a) * d > 0), key=lambda xx: abs(xx - a))
        p.append(label(c, (a + nxt) / 2 - w / 2, y - 24, w, text))
    for (x, name, sub, kind) in actors:
        p.append(node(c, x - aw / 2, top, aw, 48, "", name, sub, kind))
    return "\n".join(p)
