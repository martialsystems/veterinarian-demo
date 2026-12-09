#!/usr/bin/env python3
"""Build the whole site into _site/ from ONE file: site.config.yml (plus the pictures in photos/).

    python build.py        ->  writes _site/ (open _site/index.html to look at it)

GitHub Actions runs this on every push to main and publishes _site/ to GitHub Pages.
Nothing here needs editing to re-brand the site: change site.config.yml and the photos.
"""
import datetime
import hashlib
import json
import math
import pathlib
import re
import shutil
import subprocess
import sys

import yaml
from jinja2 import Environment, FileSystemLoader, StrictUndefined
from markupsafe import Markup, escape
from PIL import Image, ImageDraw, ImageOps

from sep import sep

ROOT = pathlib.Path(__file__).resolve().parent
CONFIG = "site.config.yml"
OUT = ROOT / "_site"
CACHE = ROOT / ".imgcache"
SIZES = {"hero": "(min-width: 960px) 560px, 100vw",
         "card": "(min-width: 1100px) 340px, (min-width: 640px) 45vw, 100vw",
         "half": "(min-width: 960px) 520px, 100vw"}
MAX_W = 1600  # phone uploads are often 4000 px wide; nothing on the page needs more than this
ARROW = Markup('<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M7 4l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>')
WARN = []


def fail(msg):
    sys.exit(f"\nsite.config.yml: {msg}\n")


def load_config():
    try:
        cfg = yaml.safe_load((ROOT / CONFIG).read_text(encoding="utf-8")) or {}
    except yaml.YAMLError as e:
        fail(f"the file is not valid YAML (check indentation and quotes). {e}")
    for key in ("site", "business", "theme", "logo", "labels", "home", "feature", "estimate", "chat"):
        if not isinstance(cfg.get(key), dict):
            fail(f"the '{key}:' section is missing")
    return cfg


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", str(s).lower()).strip("-") or "item"


PRICE = re.compile(r"[$€£]\s?\d|\b\d+\.\d{2}\b|\b\d+\s?(?:dollars|bucks)\b", re.I)


def _strings(node):
    if isinstance(node, str):
        yield node
    elif isinstance(node, list):
        for x in node:
            yield from _strings(x)
    elif isinstance(node, dict):
        for x in node.values():
            yield from _strings(x)


def check_menu(menu):
    """The optional menu page lists dishes and descriptions only. Prices are refused on purpose (see CUSTOMIZE.md)."""
    for key in ("nav_label", "button", "title", "intro", "sections"):
        if not menu.get(key):
            fail(f"menu.{key} is missing")
    ids = set()
    for sec in menu["sections"]:
        if not sec.get("title") or not sec.get("items"):
            fail("every menu section needs a title and a list of items")
        sec["id"] = sec.get("id") or slug(sec["title"])
        if sec["id"] in ids:
            fail(f"two menu sections share the id '{sec['id']}'")
        ids.add(sec["id"])
        for it in sec["items"]:
            if not it.get("name") or not it.get("text"):
                fail(f"every dish in '{sec['title']}' needs a name and a description")
            it["tags"] = [str(t) for t in it.get("tags") or []]
    for text in _strings(menu):
        if PRICE.search(text):
            fail(f"menu text looks like a price: '{text[:60]}'. This template lists dishes and descriptions only, with no prices. Ask in person or by phone.")
    return menu


def digits(phone):
    d = re.sub(r"\D", "", str(phone))
    if len(d) == 10:
        d = "1" + d
    if len(d) != 11:
        fail(f"phone number '{phone}' needs 10 digits, like (555) 010-0142")
    return d


def fill_tokens(node, tokens):
    """Replace {phone}, {email}, {company}, {short}, {city}, {region}, {state}, {street}, {hours} in every text value of the config."""
    if isinstance(node, str):
        for k, v in tokens.items():
            node = node.replace("{" + k + "}", v)
        return node
    if isinstance(node, list):
        return [fill_tokens(x, tokens) for x in node]
    if isinstance(node, dict):
        return {k: fill_tokens(v, tokens) for k, v in node.items()}
    return node


FONTS = {  # system fonts only: nothing is downloaded, so pages stay fast and private
    "sans": 'system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif',
    "serif": 'Georgia,"Iowan Old Style","Palatino Linotype",Palatino,"Times New Roman",serif',
    "rounded": 'ui-rounded,"SF Pro Rounded","Hiragino Maru Gothic ProN",Quicksand,Nunito,system-ui,"Segoe UI",Roboto,Arial,sans-serif',
}


# ---------- colours ----------
def rgb(h):
    h = str(h).strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if not re.fullmatch(r"[0-9a-fA-F]{6}", h):
        fail(f"'{h}' is not a colour. Use a hex code like #2f6b3a")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def hexs(c):
    return "#%02x%02x%02x" % tuple(round(max(0, min(255, v))) for v in c)


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def lum(c):
    def f(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (f(v) for v in c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def make_theme(t):
    primary, accent = rgb(t["primary"]), rgb(t["accent"])
    white, black = (255, 255, 255), (0, 0, 0)
    if contrast(accent, white) < 4.5:
        fail(f"theme.accent {t['accent']} is too light for white button text (contrast {contrast(accent, white):.1f}, needs 4.5). Pick a darker accent.")
    if contrast(primary, white) < 7:
        fail(f"theme.primary {t['primary']} is too light for white text on it (contrast {contrast(primary, white):.1f}, needs 7). Pick a darker primary.")
    acc_d = mix(accent, black, 0.22)
    acc_l = rgb(t["accent_light"]) if t.get("accent_light") else mix(accent, white, 0.5)
    if contrast(acc_l, primary) < 4.5:
        fail(f"theme.accent_light is too dark to read on the primary colour (contrast {contrast(acc_l, primary):.1f}, needs 4.5). Pick a lighter accent_light.")
    link = rgb(t["link"]) if t.get("link") else acc_d
    if contrast(link, white) < 4.5:
        fail("theme.link is too light to read on white. Pick a darker link colour.")
    font = t.get("heading_font") or "sans"
    if font not in FONTS:
        fail(f"theme.heading_font '{font}' is not one of: {', '.join(FONTS)}")
    radius = t.get("radius", 4)
    if not isinstance(radius, (int, float)) or not 0 <= radius <= 24:
        fail("theme.radius must be a number from 0 to 24 (pixels of corner rounding)")
    return dict(font=FONTS[font], radius=radius, primary=hexs(primary), primary2=hexs(mix(primary, white, 0.08)), accent=hexs(accent), accent_dark=hexs(acc_d),
                accent_light=hexs(acc_l), link=hexs(link), tint=hexs(mix(accent, white, 0.9)), ring=hexs(mix(accent, white, 0.68)))


# ---------- logo mark ----------
def _arc(cx, cy, r, a0, a1, n=14):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def _lens(p0, p1, bulge):
    """A leaf shape: two arcs between p0 and p1. bulge is the arc height as a fraction of the length."""
    (x0, y0), (x1, y1) = p0, p1
    mx, my, dx, dy = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0
    nx, ny = -dy, dx
    n = 14
    top = [(x0 + dx * t / n + nx * bulge * math.sin(math.pi * t / n), y0 + dy * t / n + ny * bulge * math.sin(math.pi * t / n)) for t in range(n + 1)]
    bot = [(x0 + dx * t / n - nx * bulge * math.sin(math.pi * t / n), y0 + dy * t / n - ny * bulge * math.sin(math.pi * t / n)) for t in range(n, -1, -1)]
    return top + bot[1:-1]


def _spokes(cx, cy, r, count=3):
    return [("line", [(cx + r * math.cos(math.pi * k / count), cy + r * math.sin(math.pi * k / count)),
                      (cx - r * math.cos(math.pi * k / count), cy - r * math.sin(math.pi * k / count))], 2.6, "accent") for k in range(count)]


ICONS = {  # drawn on a 38 x 38 grid. ("line", points, width, colour)  ("poly", points, colour)
    "gable": [("line", [(7, 22), (19, 11), (31, 22)], 3.4, "accent"), ("line", [(11, 27.5), (27, 27.5)], 2.4, "white")],
    "tree": [("poly", [(19, 6), (28, 18), (10, 18)], "accent"), ("poly", [(19, 12), (30, 26), (8, 26)], "accent"),
             ("line", [(19, 26), (19, 32)], 3.4, "white")],
    "hammer": [("line", [(12, 30), (24, 16)], 3.6, "white"), ("line", [(15, 10), (29, 22)], 5.4, "accent")],
    "house": [("poly", [(19, 7), (31, 18), (27, 18), (27, 30), (11, 30), (11, 18), (7, 18)], "accent"),
              ("poly", [(16.5, 30), (16.5, 22), (21.5, 22), (21.5, 30)], "primary")],
    "wrench": [("line", [(11, 29), (24, 16)], 4.2, "white"), ("line", [(20, 10), (28, 18)], 6.2, "accent")],
    "drop": [("poly", [(19, 5)] + _arc(19, 23, 10, -48, 228, 24), "accent"), ("poly", _arc(15.5, 24, 3, 0, 360, 10), "white")],
    "bolt": [("poly", [(23, 4), (10, 21), (17.5, 21), (14, 34), (28, 15.5), (20, 15.5)], "accent")],
    "leaf": [("poly", _lens((9, 29), (30, 8), 0.3), "accent"), ("line", [(8, 31), (19, 20)], 2.6, "white")],
    "snowflake": _spokes(19, 19, 13) + [("poly", _arc(19, 19, 3.2, 0, 360, 12), "white")],
    "flame": [("poly", [(19, 4), (27, 15), (29, 24), (24, 32), (14, 32), (9, 24), (11, 16), (15, 20), (16, 12)], "accent"),
              ("poly", [(19, 32), (14, 29), (15, 24), (19, 20), (23, 24), (24, 29)], "white")],
    "paw": [("poly", _arc(19, 25, 7.5, 0, 360, 16), "accent"), ("poly", _arc(9.5, 17, 3, 0, 360, 10), "accent"), ("poly", _arc(15, 10.5, 3, 0, 360, 10), "accent"),
            ("poly", _arc(23, 10.5, 3, 0, 360, 10), "accent"), ("poly", _arc(28.5, 17, 3, 0, 360, 10), "accent")],
    "scissors": [("line", [(11, 6), (27, 26)], 2.8, "accent"), ("line", [(27, 6), (11, 26)], 2.8, "accent"),
                 ("poly", _arc(10.5, 29, 4.2, 0, 360, 14), "accent"), ("poly", _arc(27.5, 29, 4.2, 0, 360, 14), "accent"),
                 ("poly", _arc(10.5, 29, 1.9, 0, 360, 10), "primary"), ("poly", _arc(27.5, 29, 1.9, 0, 360, 10), "primary")],
    "scales": [("line", [(19, 6), (19, 30)], 2.6, "accent"), ("line", [(7, 11), (31, 11)], 2.6, "accent"), ("line", [(11, 31), (27, 31)], 3, "accent"),
               ("line", [(7, 11), (4, 21), (10, 21), (7, 11)], 1.6, "white"), ("line", [(31, 11), (28, 21), (34, 21), (31, 11)], 1.6, "white"),
               ("poly", [(4, 21), (10, 21), (9, 24), (5, 24)], "accent"), ("poly", [(28, 21), (34, 21), (33, 24), (29, 24)], "accent")],
    "chart": [("poly", [(7, 22), (13, 22), (13, 31), (7, 31)], "accent"), ("poly", [(16, 15), (22, 15), (22, 31), (16, 31)], "accent"),
              ("poly", [(25, 8), (31, 8), (31, 31), (25, 31)], "accent"), ("line", [(5, 33.5), (33, 33.5)], 2, "white")],
    "sparkle": [("poly", [(19, 5), (22.5, 15.5), (33, 19), (22.5, 22.5), (19, 33), (15.5, 22.5), (5, 19), (15.5, 15.5)], "accent"),
                ("poly", _arc(19, 19, 2.4, 0, 360, 10), "white")],
    "cup": [("poly", [(9, 14), (27, 14), (26, 28), (10, 28)], "accent"), ("line", [(27, 17), (31, 17), (31, 23), (26.5, 23)], 2.6, "accent"),
            ("line", [(15, 5), (15, 10)], 2.2, "white"), ("line", [(21, 5), (21, 10)], 2.2, "white"), ("line", [(8, 31.5), (28, 31.5)], 2.4, "white")],
    "spine": [("line", [(19, 4), (19, 34)], 1.8, "white"),
              ("poly", [(13, 6), (25, 6), (25, 11), (13, 11)], "accent"), ("poly", [(12, 13), (26, 13), (26, 18), (12, 18)], "accent"),
              ("poly", [(11, 20), (27, 20), (27, 25), (11, 25)], "accent"), ("poly", [(12, 27), (26, 27), (26, 32), (12, 32)], "accent")],
}


def logo_svg(icon, th, size=None, root_svg=False):
    if icon not in ICONS:
        fail(f"logo.icon '{icon}' is not one of: {', '.join(ICONS)}")
    col = dict(accent=th["accent_light"], white="#ffffff", primary=th["primary"])
    parts = [f'<rect width="38" height="38" rx="5" fill="{th["primary"]}"/>']
    for sh in ICONS[icon]:
        if sh[0] == "line":
            pts = " ".join(f"{x},{y}" for x, y in sh[1])
            parts.append(f'<polyline points="{pts}" fill="none" stroke="{col[sh[3]]}" stroke-width="{sh[2]}" stroke-linejoin="miter" stroke-linecap="butt"/>')
        else:
            pts = " ".join(f"{x},{y}" for x, y in sh[1])
            parts.append(f'<polygon points="{pts}" fill="{col[sh[2]]}"/>')
    attrs = 'xmlns="http://www.w3.org/2000/svg" ' if root_svg else 'width="38" height="38" aria-hidden="true" focusable="false" '
    return f'<svg {attrs}viewBox="0 0 38 38">' + "".join(parts) + "</svg>"


def logo_png(icon, th, path, size=180):
    k = size / 38 * 4  # draw 4x then shrink for smooth edges
    im = Image.new("RGB", (round(38 * k), round(38 * k)), th["primary"])
    dr = ImageDraw.Draw(im)
    col = dict(accent=th["accent_light"], white="#ffffff", primary=th["primary"])
    for sh in ICONS[icon]:
        pts = [(x * k, y * k) for x, y in sh[1]]
        if sh[0] == "line":
            dr.line(pts, fill=col[sh[3]], width=round(sh[2] * k), joint="curve")
        else:
            dr.polygon(pts, fill=col[sh[2]])
    im.resize((size, size), Image.LANCZOS).save(path)


# ---------- photos ----------
_done = {}


def photo_path(value):
    if not value:
        fail("a photo field is empty. Every photo needs a picture, like photos/hero.jpg")
    p = (ROOT / str(value).lstrip("/")).resolve()
    if ROOT / "photos" not in p.parents or not p.is_file():
        fail(f"photo '{value}' was not found in the photos folder")
    return p


def variants(value):
    """Make AVIF and WebP sizes once per source file. Names carry a content hash so a swapped photo never shows a stale cached copy."""
    src = photo_path(value)
    if src in _done:
        return _done[src]
    digest = hashlib.sha256(src.read_bytes()).hexdigest()[:8]
    stem = f"{slug(src.stem)}-{digest}"
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    if im.width > MAX_W:
        im = im.resize((MAX_W, round(im.height * MAX_W / im.width)), Image.LANCZOS)
    w0, h0 = im.size
    ws = [640, 960, w0] if w0 >= 1280 else [480, 800, w0]
    ws = sorted({w for w in ws if w <= w0})
    CACHE.mkdir(exist_ok=True)
    (OUT / "img").mkdir(parents=True, exist_ok=True)
    for w in ws:
        r = im.resize((w, round(h0 * w / w0)), Image.LANCZOS) if w != w0 else im
        for ext, kw in (("avif", {"quality": 58, "speed": 4}), ("webp", {"quality": 80, "method": 6})):
            name = f"{stem}-{w}.{ext}"
            cached = CACHE / name
            if not cached.exists():
                r.save(cached, **kw)
            shutil.copy(cached, OUT / "img" / name)
    _done[src] = (stem, ws, (w0, h0))
    return _done[src]


def srcset(stem, ws, ext):
    return ", ".join(f"img/{stem}-{w}.{ext} {w}w" for w in ws)


def img(value, kind, alt):
    stem, ws, (w, h) = variants(value)
    if not alt:
        WARN.append(f"photo {value} has no description; screen readers will skip it")
    att = 'fetchpriority="high"' if kind == "hero" else 'loading="lazy" decoding="async"'
    mid = ws[min(1, len(ws) - 1)]
    a = escape(alt or "")
    return Markup(f'<picture><source type="image/avif" srcset="{srcset(stem, ws, "avif")}" sizes="{SIZES[kind]}">'
                  f'<source type="image/webp" srcset="{srcset(stem, ws, "webp")}" sizes="{SIZES[kind]}">'
                  f'<img src="img/{stem}-{mid}.webp" alt="{a}" width="{w}" height="{h}" {att}></picture>')


# ---------- text ----------
LINK = re.compile(r"\[([^\]]+)\]\(([^)\s]+)\)")


def inline(s):
    """Escape owner text, then allow [link text](page.html) links."""
    out, last = [], 0
    for m in LINK.finditer(s):
        out.append(escape(s[last:m.start()]))
        url = m.group(2)
        if not re.match(r"^(https?:|mailto:|tel:|[\w./#-]+$)", url):
            url = "#"
        out.append(Markup('<a href="{}">{}</a>').format(url, m.group(1)))
        last = m.end()
    out.append(escape(s[last:]))
    return Markup("").join(out)


def para(s):
    parts = [p.strip() for p in re.split(r"\n\s*\n", str(s or "")) if p.strip()]
    return Markup("").join(Markup("<p>{}</p>").format(inline(" ".join(p.split()))) for p in parts)


def unquote(s):
    return str(s or "").strip().strip('"“”').strip()


# ---------- hours for search engines ----------
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def day_index(tok):
    t = tok.strip().lower()[:3]
    for i, d in enumerate(DAYS):
        if d.lower().startswith(t) and len(t) >= 2:
            return i
    return None


def parse_days(text):
    out = []
    for chunk in re.split(r"[,&/]|\band\b", text):
        ends = [x for x in re.split(r"\s*(?:–|—|-|to|through|thru)\s*", chunk.strip()) if x]
        idx = [day_index(x) for x in ends]
        if not idx or None in idx or len(idx) > 2:
            return None
        a, b = idx[0], idx[-1]
        out += [DAYS[i % 7] for i in range(a, (b if b >= a else b + 7) + 1)]
    return out


def parse_time(t):
    t = t.strip().lower().replace(".", "")
    if t == "noon":
        return "12:00"
    if t == "midnight":
        return "24:00"
    m = re.fullmatch(r"(\d{1,2})(?::(\d\d))?\s*(am|pm)", t)
    if not m:
        return None
    h = int(m.group(1)) % 12 + (12 if m.group(3) == "pm" else 0)
    return f"{h:02d}:{m.group(2) or '00'}"


def opening_hours(rows):
    specs = []
    for r in rows or []:
        days, time = str(r.get("days", "")), str(r.get("time", ""))
        if time.strip().lower() == "closed":
            continue
        d = parse_days(days)
        span = re.split(r"\s*(?:–|—|-|to)\s*", time.strip())
        oc = [parse_time(x) for x in span] if len(span) == 2 else [None]
        if not d or None in oc:
            WARN.append(f"hours row '{days}: {time}' kept on the page but left out of the Google data (format not recognised)")
            continue
        specs.append({"@type": "OpeningHoursSpecification", "dayOfWeek": d if len(d) > 1 else d[0], "opens": oc[0], "closes": oc[1]})
    return specs


def hours_sentence(rows):
    parts = []
    for r in rows or []:
        t = str(r.get("time", "")).strip()
        parts.append(f"{r.get('days', '')}: {t}" if t.lower() != "closed" else f"{r.get('days', '')}: closed")
    return ", ".join(parts)


# ---------- chat widget data ----------
def chat_config(chat, biz):
    out = {k: v for k, v in chat.items() if k not in ("items", "answers", "no_price")}
    out["business"] = biz["name"]
    default_np = chat.get("no_price")
    items = []
    for it in chat.get("items") or []:
        it = dict(it, k=[str(w) for w in it.get("k") or []])  # a keyword like 911 is read by YAML as a number
        if it.pop("free", False) is False and default_np and "noPrice" not in it:
            it["noPrice"] = default_np
        items.append(it)
    out["items"] = items
    out["answers"] = [dict(a, k=[str(w) for w in a.get("k") or []]) for a in chat.get("answers") or []]
    return out


def opts(lst):
    """Choices can be plain words or {value:, label:} pairs. Return pairs."""
    out = []
    for o in lst or []:
        o = o if isinstance(o, dict) else {"value": str(o)}
        out.append({"value": str(o["value"]), "label": str(o.get("label") or o["value"])})
    return out


def write_sitemap(site, pages):
    base = site["url"].rstrip("/") + "/"
    today = datetime.date.today().isoformat()
    urls = "\n".join(f"<url><loc>{base}{'' if p == 'index.html' else p}</loc><lastmod>{today}</lastmod></url>" for p in pages)
    (OUT / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}\n</urlset>\n', encoding="utf-8")
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {base}sitemap.xml\n", encoding="utf-8")


def main():
    cfg = load_config()
    biz0 = cfg["business"]
    d = digits(biz0["phone"])
    a0 = biz0["address"]
    tokens = {"phone": str(biz0["phone"]), "email": str(biz0["email"]), "company": str(biz0["name"]), "city": str(a0["city"]),
              "state": str(a0["state"]), "region": str(a0.get("state_full") or a0["state"]), "street": str(a0["street"]),
              "short": str(biz0.get("short_name") or biz0["name"]), "hours": hours_sentence(biz0.get("hours"))}
    cfg = fill_tokens(cfg, tokens)
    biz, home, site, ui, feat, est = cfg["business"], cfg["home"], cfg["site"], cfg["labels"], cfg["feature"], cfg["estimate"]
    if not str(site.get("url", "")).startswith("http"):
        fail("site.url must be the full web address, like https://yourname.github.io/your-repo/")
    site["url"] = site["url"].rstrip("/") + "/"
    est["needs"] = opts(est.get("needs"))
    est["radios"] = [dict(r, options=opts(r.get("options"))) for r in est.get("radios") or []]
    theme = make_theme(cfg["theme"])
    icon = cfg["logo"].get("icon", "house")
    if hp_layout := home["hero"].get("layout", "split"):
        if hp_layout not in ("split", "overlay"):
            fail("home.hero.layout must be split or overlay")
        if hp_layout == "overlay":
            SIZES["hero"] = "100vw"  # the photo fills the whole screen width, so ask for the big file
    feature_page = f"{slug(feat['slug'])}.html"
    menu = cfg.get("menu") or {}
    menu_page = f"{slug(menu.get('slug', 'menu'))}.html" if menu else ""
    if menu:
        check_menu(menu)
    pages = ["index.html"] + ([menu_page] if menu_page else []) + ["estimate.html", feature_page, "privacy.html", "404.html"]

    services = []
    for s in home["services"]["items"]:
        s = dict(s)
        s["id"] = s.get("anchor") or slug(s["title"])
        s["page"] = feature_page if str(s.get("page", "")).lower() == "feature" else ""
        services.append(s)

    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    hp = home["hero"]
    hero_html = img(hp["photo"], "hero", hp.get("photo_description"))
    stem, ws, _ = variants(hp["photo"])
    a = biz["address"]
    ld = {"@context": "https://schema.org", "@type": biz.get("schema_type", "LocalBusiness"), "name": biz["name"],
          "description": f"Fictional {biz['trade']} used as a website demo." if site.get("demo") else home["search"]["description"],
          "url": site["url"], "telephone": f"+{d[0]}-{d[1:4]}-{d[4:7]}-{d[7:]}", "email": biz["email"],
          "address": {"@type": "PostalAddress", "streetAddress": a["street"], "addressLocality": a["city"],
                      "addressRegion": a["state"], "postalCode": str(a["zip"]), "addressCountry": "US"},
          "openingHoursSpecification": opening_hours(biz.get("hours"))}
    if menu_page:
        ld["hasMenu"] = site["url"] + menu_page
    biz["social"] = [s for s in biz.get("social") or [] if s.get("url")]  # a link with no address is simply not shown
    if biz["social"]:
        ld["sameAs"] = [s["url"] for s in biz["social"]]
    env = Environment(loader=FileSystemLoader(ROOT / "templates"), autoescape=True, undefined=StrictUndefined)
    env.filters.update(para=para, unquote=unquote)
    ctx = dict(biz=biz, home=home, site=site, ui=ui, feat=feat, est=est, theme=theme, services=services, feature_page=feature_page, menu=menu, menu_page=menu_page,
               img=img, arrow=ARROW, tel=f"tel:+{d}", year=datetime.date.today().year, logo=Markup(logo_svg(icon, theme)),
               form=dict(endpoint=site.get("form_endpoint") or "", extra=site.get("form_extra_fields") or {}),
               hero=dict(html=hero_html, avif=srcset(stem, ws, "avif"), sizes=SIZES["hero"], og=f"img/{stem}-{ws[-1]}.webp"),
               ld_json=Markup(json.dumps(ld, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")))
    tmp = ROOT / ".tmp"
    tmp.mkdir(exist_ok=True)
    for page in pages:
        tpl = "feature.html" if page == feature_page else "menu.html" if page == menu_page else page
        h = env.get_template(tpl).render(page=page, B="" if page == "index.html" else "./", **ctx)
        assert "{{" not in h and "{%" not in h, page
        assert "&#34;" not in h.split("</style>")[0], f"{page}: a CSS value was HTML-escaped"
        (tmp / page).write_text(h, encoding="utf-8")
        subprocess.run(["npx", "--no-install", "html-minifier-terser", "--collapse-whitespace", "--conservative-collapse",
                        "--remove-comments", "--minify-css", "true", "--minify-js", "true",
                        "-o", str(OUT / page), str(tmp / page)], check=True, cwd=ROOT)
        (OUT / page).write_text(sep((OUT / page).read_text(encoding="utf-8")), encoding="utf-8")
        if page == "index.html" and hp.get("layout") == "overlay":
            built = (OUT / page).read_text(encoding="utf-8")
            assert ".hero.overlay{position:relative" in built and ".hero.overlay .hero-img{position:absolute" in built, "the minifier dropped a full-width hero rule"
    if menu_page:
        assert ".dishes{" in (OUT / menu_page).read_text(encoding="utf-8"), "the minifier dropped the menu rules"
    for f in (ROOT / "static").iterdir():
        shutil.copy(f, OUT / f.name)
    (OUT / "chat-config.json").write_text(json.dumps(chat_config(cfg["chat"], biz), ensure_ascii=False, indent=1), encoding="utf-8")
    (OUT / "favicon.svg").write_text(logo_svg(icon, theme, root_svg=True), encoding="utf-8")
    logo_png(icon, theme, OUT / "apple-touch-icon.png")
    write_sitemap(site, [p for p in pages if p != "404.html"])
    (OUT / ".nojekyll").write_text("")
    for w in WARN:
        print("warning:", w)
    print("built", len(pages), "pages,", len(list((OUT / "img").iterdir())), "images ->", OUT)


if __name__ == "__main__":
    main()
