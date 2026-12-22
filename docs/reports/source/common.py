"""Outils communs aux rapports techniques DOXA : style d'impression A4 et petits
générateurs de schémas SVG (boîtes, flèches, tables d'ERD). Bibliothèque standard uniquement."""

from html import escape

INK = "#111310"
MUTED = "#5e645b"
LINE = "#8a9087"
LIME = "#94e054"
LIME_SOFT = "#e7f8d3"
OBSIDIAN = "#0d100c"
SKY = "#e0f0fb"
SKY_INK = "#0b4f71"
AMBER = "#fdf0d5"
AMBER_INK = "#8a5a00"
ROSE = "#fde4e4"
ROSE_INK = "#9b1c1c"
GREY = "#f5f6f3"
BORDER = "#c8ccc4"

CSS = """
@page { size: A4; margin: 16mm 15mm 16mm 15mm; }
@page landscape { size: A4 landscape; margin: 10mm; }
* { box-sizing: border-box; }
body { font-family: -apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif; color: #111310;
       font-size: 10.2pt; line-height: 1.45; margin: 0; }
h1 { font-size: 21pt; margin: 0 0 4pt; letter-spacing: -0.02em; }
h2 { font-size: 14.5pt; margin: 20pt 0 6pt; padding-bottom: 3pt; border-bottom: 2px solid #94e054;
     break-after: avoid; }
h3 { font-size: 11.5pt; margin: 12pt 0 4pt; break-after: avoid; }
p { margin: 0 0 6pt; }
ul { margin: 0 0 6pt; padding-left: 16pt; } li { margin: 0 0 2pt; }
code { font-family: Menlo, Consolas, monospace; font-size: 8.6pt; background: #f1f3ee; padding: 0 2pt;
       border-radius: 3px; }
table { border-collapse: collapse; width: 100%; margin: 4pt 0 9pt; font-size: 8.9pt; break-inside: auto; }
th, td { border: 1px solid #d8dcd3; padding: 3pt 5pt; text-align: left; vertical-align: top; }
th { background: #eff1ec; font-weight: 600; }
tr { break-inside: avoid; }
figure { margin: 8pt 0 12pt; break-inside: avoid; }
figcaption { font-size: 8.6pt; color: #5e645b; margin-top: 3pt; text-align: center; }
.cover { height: 255mm; display: flex; flex-direction: column; justify-content: space-between;
         break-after: page; }
.cover .band { background: #0d100c; color: #fff; border-radius: 14px; padding: 26pt 24pt; }
.cover .band .tag { color: #94e054; font-weight: 700; letter-spacing: 0.14em; font-size: 9pt; }
.cover .band h1 { color: #fff; font-size: 27pt; margin-top: 8pt; }
.cover .band p { color: #c9cec6; font-size: 11pt; margin: 6pt 0 0; }
.meta { width: 60%; font-size: 9.5pt; } .meta td { border: none; padding: 2pt 0; }
.meta td:first-child { color: #5e645b; width: 38%; }
.toc { columns: 2; font-size: 9.6pt; } .toc div { margin-bottom: 2pt; }
.kpis { display: flex; gap: 8pt; margin: 6pt 0 10pt; }
.kpi { flex: 1; border: 1px solid #e0e3dc; border-radius: 10px; padding: 7pt 9pt; background: #fbfcfa; }
.kpi b { display: block; font-size: 15pt; } .kpi span { font-size: 8.3pt; color: #5e645b; }
.note { border-left: 3px solid #94e054; background: #f5f9ef; padding: 6pt 9pt; margin: 6pt 0 10pt;
        font-size: 9.4pt; break-inside: avoid; }
.warn { border-left-color: #d97706; background: #fdf6e8; }
.legend { font-size: 8.4pt; color: #5e645b; }
.landscape { page: landscape; break-before: page; }
.landscape h2 { margin-top: 0; }
.pb { break-before: page; }
.small { font-size: 8.6pt; color: #5e645b; }
"""


def page(title: str, body: str) -> str:
    return (f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>{escape(title)}</title>'
            f"<style>{CSS}</style></head><body>{body}</body></html>")


def table(head: list[str], rows: list[list[str]], widths: list[str] | None = None) -> str:
    cols = "".join(f'<col style="width:{w}">' for w in widths) if widths else ""
    h = "".join(f"<th>{c}</th>" for c in head)
    r = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in row) + "</tr>" for row in rows)
    return f"<table><colgroup>{cols}</colgroup><thead><tr>{h}</tr></thead><tbody>{r}</tbody></table>"


def figure(svg_markup: str, caption: str) -> str:
    return f"<figure>{svg_markup}<figcaption>{caption}</figcaption></figure>"


# ------------------------------------------------------------------ SVG
def svg(w: int, h: int, body: str, max_height: str | None = None) -> str:
    style = f' style="max-height:{max_height}"' if max_height else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="100%"{style} '
        f'font-family="-apple-system, Helvetica Neue, Helvetica, Arial, sans-serif">'
        '<defs>'
        f'<marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
        f'<path d="M0,0 L10,5 L0,10 z" fill="{LINE}"/></marker>'
        f'<marker id="arrd" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
        f'<path d="M0,0 L10,5 L0,10 z" fill="{OBSIDIAN}"/></marker>'
        f'<marker id="dot" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5">'
        f'<circle cx="5" cy="5" r="4" fill="{LINE}"/></marker>'
        "</defs>" + body + "</svg>"
    )


def text(x, y, s, size=12, weight=400, fill=INK, anchor="middle", italic=False) -> str:
    st = ' font-style="italic"' if italic else ""
    return (f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" '
            f'text-anchor="{anchor}"{st}>{escape(str(s))}</text>')


def box(x, y, w, h, title, lines=(), fill="#ffffff", stroke=BORDER, ink=INK, title_size=13, line_size=10.5,
        rx=10, dashed=False, align="middle") -> str:
    dash = ' stroke-dasharray="5 4"' if dashed else ""
    out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" '
           f'stroke-width="1.3"{dash}/>']
    n = len(lines)
    block = title_size + n * (line_size + 3.5)
    ty = y + (h - block) / 2 + title_size - 1
    tx = x + w / 2 if align == "middle" else x + 10
    out.append(text(tx, ty, title, title_size, 700, ink, align if align == "middle" else "start"))
    for i, ln in enumerate(lines):
        out.append(text(tx, ty + (i + 1) * (line_size + 3.5), ln, line_size, 400,
                        MUTED if ink == INK else ink, align if align == "middle" else "start"))
    return "".join(out)


def arrow(x1, y1, x2, y2, label="", dashed=False, color=LINE, size=9.5, both=False, lx=None, ly=None) -> str:
    dash = ' stroke-dasharray="5 4"' if dashed else ""
    marker = "arrd" if color == OBSIDIAN else "arr"
    start = f' marker-start="url(#{marker})"' if both else ""
    out = (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="1.4"{dash} '
           f'marker-end="url(#{marker})"{start}/>')
    if label:
        mx = lx if lx is not None else (x1 + x2) / 2
        my = ly if ly is not None else (y1 + y2) / 2 - 4
        out += label_tag(mx, my, label, size)
    return out


def path_arrow(d, label="", lx=0, ly=0, dashed=False, color=LINE, size=9.5) -> str:
    dash = ' stroke-dasharray="5 4"' if dashed else ""
    out = f'<path d="{d}" fill="none" stroke="{color}" stroke-width="1.4"{dash} marker-end="url(#arr)"/>'
    if label:
        out += label_tag(lx, ly, label, size)
    return out


def label_tag(x, y, s, size=9.5, fill=MUTED) -> str:
    w = len(str(s)) * size * 0.55 + 8
    return (f'<rect x="{x - w / 2}" y="{y - size}" width="{w}" height="{size + 5}" rx="3" fill="#ffffff" '
            f'opacity="0.92"/>' + text(x, y + 1, s, size, 500, fill))


def group(x, y, w, h, title, fill="#fbfcfa", stroke=BORDER, ink=MUTED) -> str:
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="{fill}" stroke="{stroke}" '
            f'stroke-dasharray="6 4"/>' + text(x + 14, y + 20, title, 11.5, 700, ink, "start"))


def pill(x, y, w, h, s, fill=LIME_SOFT, ink="#1f4313", size=11) -> str:
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{h / 2}" fill="{fill}" stroke="none"/>'
            + text(x + w / 2, y + h / 2 + size / 2.8, s, size, 700, ink))


# ---------------------------------------------------------------- ERD
ROW = 14.5
HEAD = 22


class ErdTable:
    """Table d'ERD : rendu SVG + coordonnées des lignes pour tracer les relations."""

    def __init__(self, name, x, y, cols, w=232, color=OBSIDIAN):
        self.name, self.x, self.y, self.cols, self.w, self.color = name, x, y, cols, w, color

    @property
    def h(self):
        return HEAD + len(self.cols) * ROW + 6

    def row_y(self, col_name: str) -> float:
        for i, c in enumerate(self.cols):
            if c[0] == col_name:
                return self.y + HEAD + i * ROW + ROW / 2 + 3
        raise KeyError(f"{self.name}.{col_name}")

    def render(self) -> str:
        x, y, w = self.x, self.y, self.w
        out = [f'<rect x="{x}" y="{y}" width="{w}" height="{self.h}" rx="7" fill="#fff" stroke="{BORDER}" '
               f'stroke-width="1.2"/>',
               f'<path d="M{x},{y + HEAD} v-{HEAD - 7} a7,7 0 0 1 7,-7 h{w - 14} a7,7 0 0 1 7,7 v{HEAD - 7} z" '
               f'fill="{self.color}"/>',
               text(x + 9, y + 15, self.name, 11, 700, "#ffffff", "start")]
        for i, (cname, ctype, flag) in enumerate(self.cols):
            ry = y + HEAD + i * ROW + ROW / 2 + 7
            if i % 2:
                out.append(f'<rect x="{x + 1}" y="{y + HEAD + i * ROW + 3}" width="{w - 2}" height="{ROW}" '
                           f'fill="#f7f8f5"/>')
            badge, color = {"PK": ("PK", "#1f4313"), "FK": ("FK", SKY_INK), "PF": ("PK FK", "#1f4313"),
                            "UQ": ("UQ", AMBER_INK), "FU": ("FK UQ", SKY_INK)}.get(flag, ("", MUTED))
            weight = 700 if flag in ("PK", "PF") else 400
            out.append(text(x + 8, ry, cname, 9.6, weight, INK, "start"))
            out.append(text(x + w - 8, ry, ctype, 8.6, 400, MUTED, "end"))
            if badge:
                out.append(text(x + w - 8 - len(ctype) * 5.0 - 6, ry, badge, 7.6, 700, color, "end"))
        return "".join(out)


def rel(src: ErdTable, src_col: str, dst: ErdTable, dst_col: str = "id", side=None, offset=14,
        color="#6f7d6a") -> str:
    """Relation N:1 de src.src_col vers dst.dst_col (cercle côté « plusieurs », flèche côté « un »)."""
    y1, y2 = src.row_y(src_col), dst.row_y(dst_col)
    if side is None:
        side = "right" if dst.x > src.x + 10 else "left" if dst.x < src.x - 10 else "left"
    if dst.x > src.x + 10:  # vers la droite
        x1, x2 = src.x + src.w, dst.x
        c = (x2 - x1) * 0.5
        d = f"M{x1},{y1} C{x1 + c},{y1} {x2 - c},{y2} {x2},{y2}"
    elif dst.x < src.x - 10:  # vers la gauche
        x1, x2 = src.x, dst.x + dst.w
        c = (x1 - x2) * 0.5
        d = f"M{x1},{y1} C{x1 - c},{y1} {x2 + c},{y2} {x2},{y2}"
    else:  # même colonne : crochet sur le côté
        if side == "left":
            x1 = src.x
            d = f"M{x1},{y1} h-{offset} V{y2} h{offset}"
        else:
            x1 = src.x + src.w
            d = f"M{x1},{y1} h{offset} V{y2} h-{offset}"
    return (f'<path d="{d}" fill="none" stroke="{color}" stroke-width="1.3" marker-start="url(#dot)" '
            f'marker-end="url(#arr)"/>')
