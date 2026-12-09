"""AIM UNIVERSITY のイラスト(SVG)を描く部品。

太い線(インク色)+ パステルの塗り + やわらかい形(blob)の、手描き風の絵をコードで作る。
同じ seed からは毎回同じ絵ができる(ビルドし直しても変わらない)。
"""
import hashlib, math, random

INK = "#1E1F24"
Y, P, S, M, L, O = "#FFD84D", "#FF9BC2", "#8CCBFF", "#7FDDB9", "#C9B8FF", "#FF8D5C"
CREAM = "#FFF6E5"
PALETTE = [Y, P, S, M, L, O]
SEC_COLOR = {"pc": M, "fps": P, "network": S, "device": Y, "journal": L}
SEC_SOFT = {"pc": "#DDF6EC", "fps": "#FFE3EE", "network": "#E0F1FF", "device": "#FFF3C4", "journal": "#EEE8FF"}


def rng(seed):
    return random.Random(int(hashlib.md5(str(seed).encode()).hexdigest()[:8], 16))


def blob_path(seed, cx, cy, rx, ry, n=7, wob=0.22):
    """なめらかな丸い形(閉じたパス)。"""
    r = rng(seed)
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n + r.uniform(-0.25, 0.25)
        k = 1 + r.uniform(-wob, wob)
        pts.append((cx + math.cos(a) * rx * k, cy + math.sin(a) * ry * k))
    d = f"M{(pts[0][0] + pts[-1][0]) / 2:.1f} {(pts[0][1] + pts[-1][1]) / 2:.1f}"
    for i in range(n):
        p0, p1 = pts[i], pts[(i + 1) % n]
        d += f"Q{p0[0]:.1f} {p0[1]:.1f} {(p0[0] + p1[0]) / 2:.1f} {(p0[1] + p1[1]) / 2:.1f}"
    return d + "Z"


def _g(x, y, s, inner, rot=0):
    return f'<g transform="translate({x:.1f} {y:.1f}) rotate({rot}) scale({s:.3f})" stroke="{INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">{inner}</g>'


# ---- もの(原点が中心、だいたい 200x200 の大きさ) ----
def monitor(c=S, screen="crosshair"):
    scr = ""
    if screen == "crosshair":
        scr = (f'<circle cx="0" cy="-22" r="26" fill="none"/><path d="M0 -62v18M0 0v18M-40 -22h18M22 -22h18" fill="none"/>'
               f'<circle cx="0" cy="-22" r="4" fill="{INK}"/>')
    elif screen == "bars":
        scr = f'<path d="M-46 -2v-20M-28 -2v-34M-10 -2v-26M8 -2v-44M26 -2v-30M44 -2v-50" fill="none" stroke-width="9"/>'
    return (f'<rect x="-92" y="-82" width="184" height="122" rx="14" fill="#fff"/>'
            f'<rect x="-78" y="-68" width="156" height="94" rx="6" fill="{c}"/>{scr}'
            f'<path d="M-14 40l-8 34M14 40l8 34" fill="none"/><path d="M-46 76h92" fill="none"/>')


def mouse(c=P):
    return (f'<path d="M0 -86C44 -86 58 -50 58 -6V28C58 70 30 90 0 90S-58 70 -58 28V-6C-58 -50 -44 -86 0 -86Z" fill="{c}"/>'
            f'<path d="M0 -86V-22M-58 -12H58" fill="none"/><rect x="-8" y="-60" width="16" height="26" rx="8" fill="#fff"/>')


def keyboard(c=Y):
    keys = "".join(f'<rect x="{-96 + 24 * i}" y="{-26 + 22 * j}" width="16" height="14" rx="3" fill="#fff" stroke-width="3.5"/>'
                   for j in range(3) for i in range(8) if not (j == 2 and 2 <= i <= 5))
    return (f'<rect x="-110" y="-44" width="220" height="92" rx="14" fill="{c}"/>{keys}'
            f'<rect x="-48" y="18" width="88" height="14" rx="3" fill="#fff" stroke-width="3.5"/>')


def headset(c=L):
    return (f'<path d="M-62 10V-10C-62 -60 -32 -84 0 -84S62 -60 62 -10V10" fill="none" stroke-width="10"/>'
            f'<rect x="-84" y="-6" width="40" height="66" rx="18" fill="{c}"/><rect x="44" y="-6" width="40" height="66" rx="18" fill="{c}"/>'
            f'<path d="M-64 58C-60 82 -36 90 -14 88" fill="none"/><circle cx="-10" cy="88" r="7" fill="{INK}"/>')


def router(c=S):
    return (f'<path d="M-44 -70V-6M44 -70V-6" fill="none" stroke-width="7"/>'
            f'<rect x="-86" y="-8" width="172" height="62" rx="14" fill="{c}"/>'
            f'<circle cx="-52" cy="24" r="6" fill="{INK}"/><circle cx="-30" cy="24" r="6" fill="#fff"/><circle cx="-8" cy="24" r="6" fill="#fff"/>'
            f'<path d="M-30 -96a60 60 0 0 1 60 0M-18 -78a34 34 0 0 1 36 0" fill="none" transform="translate(0 6)"/>')


def chip(c=M):
    pins = "".join(f'<path d="M{-42 + 21 * i} -74v-16M{-42 + 21 * i} 74v16M-74 {-42 + 21 * i}h-16M74 {-42 + 21 * i}h16" fill="none"/>' for i in range(5))
    return (f'{pins}<rect x="-74" y="-74" width="148" height="148" rx="16" fill="{c}"/>'
            f'<rect x="-40" y="-40" width="80" height="80" rx="8" fill="#fff"/><path d="M-18 0h36M0 -18v36" fill="none"/>')


def crosshair(c=P):
    return (f'<circle r="78" fill="{c}"/><circle r="50" fill="#fff"/>'
            f'<path d="M0 -100v44M0 56v44M-100 0h44M56 0h44" fill="none" stroke-width="7"/><circle r="8" fill="{INK}"/>')


def notebook(c=L):
    lines = "".join(f'<path d="M-30 {-40 + 24 * i}h66" fill="none" stroke-width="4"/>' for i in range(4))
    return (f'<rect x="-66" y="-86" width="140" height="176" rx="12" fill="#fff"/><rect x="-66" y="-86" width="30" height="176" rx="10" fill="{c}"/>{lines}')


def sparkle(c=Y):
    return f'<path d="M0 -40C4 -12 12 -4 40 0C12 4 4 12 0 40C-4 12 -12 4 -40 0C-12 -4 -4 -12 0 -40Z" fill="{c}" stroke-width="4"/>'


def dot_ring(c=O):
    return f'<circle r="22" fill="none" stroke="{c}" stroke-width="7" stroke-dasharray="2 12"/>'


OBJ = {"monitor": monitor, "mouse": mouse, "keyboard": keyboard, "headset": headset, "router": router,
       "chip": chip, "crosshair": crosshair, "notebook": notebook}
SEC_OBJ = {"pc": ["chip", "monitor"], "fps": ["crosshair", "monitor"], "network": ["router"],
           "device": ["mouse", "headset", "keyboard"], "journal": ["notebook"]}


def scene(section, seed, w=480, h=300, uid="a"):
    """記事の絵(写真がない記事のアイキャッチなど)。セクションに合うものを1つ、blob の上に描く。"""
    r = rng(seed)
    soft, col = SEC_SOFT[section], SEC_COLOR[section]
    objs = SEC_OBJ[section]
    obj = objs[r.randrange(len(objs))]
    fill = PALETTE[r.randrange(len(PALETTE))]
    if fill == col:
        fill = PALETTE[(PALETTE.index(fill) + 2) % len(PALETTE)]
    blob = blob_path(f"{seed}b", w * 0.5, h * 0.54, w * 0.3, h * 0.38)
    s = min(w, h) / 300
    extra = ""
    for i in range(r.randint(2, 3)):
        x, y = r.uniform(w * 0.08, w * 0.92), r.uniform(h * 0.12, h * 0.88)
        if abs(x - w / 2) < w * 0.24 and abs(y - h / 2) < h * 0.3:
            x = w * (0.12 if x < w / 2 else 0.88)
        extra += _g(x, y, s * r.uniform(0.32, 0.5), sparkle(PALETTE[r.randrange(6)]) if i % 2 == 0 else dot_ring(PALETTE[r.randrange(6)]), r.randint(-20, 20))
    return (f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" preserveAspectRatio="xMidYMid slice">'
            f'<rect width="{w}" height="{h}" fill="{soft}"/><path d="{blob}" fill="{col}" opacity=".55"/>{extra}'
            f'{_g(w / 2, h * 0.53, s * 1.0, OBJ[obj](fill), r.randint(-8, 8))}</svg>')


def hero():
    """トップの大きな絵: モニター・マウス・キーボード・ヘッドセットと飾り。"""
    w, h = 640, 520
    parts = [
        f'<path d="{blob_path("hero1", 330, 270, 250, 210, n=8)}" fill="{Y}"/>',
        f'<path d="{blob_path("hero2", 470, 150, 120, 100)}" fill="{P}" opacity=".9"/>',
        f'<path d="{blob_path("hero3", 170, 400, 130, 90)}" fill="{S}" opacity=".9"/>',
        _g(320, 230, 1.35, monitor(M, "crosshair")),
        _g(300, 420, 0.95, keyboard("#fff"), -3),
        _g(520, 390, 0.62, mouse(P), 14),
        _g(120, 200, 0.7, headset(L), -12),
        _g(560, 90, 0.5, sparkle(Y), 10), _g(90, 70, 0.4, sparkle(S)), _g(610, 250, 0.36, sparkle(M)),
        _g(70, 330, 0.9, dot_ring(O)), _g(450, 40, 0.8, dot_ring(L)),
    ]
    return f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">{"".join(parts)}</svg>'


def section_badge(section, size=56):
    """セクションの丸いバッジ(見出しの横に置く)。"""
    obj = SEC_OBJ[section][0]
    return (f'<svg viewBox="0 0 120 120" width="{size}" height="{size}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
            f'<path d="{blob_path("badge" + section, 60, 60, 54, 52, n=6, wob=.12)}" fill="{SEC_COLOR[section]}"/>'
            f'{_g(60, 62, 0.34, OBJ[obj]("#fff"))}</svg>')


def guide_art():
    w, h = 420, 300
    return (f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
            f'<path d="{blob_path("guide", 220, 160, 170, 120)}" fill="{M}"/>'
            f'{_g(230, 150, 0.95, notebook(Y), -6)}{_g(330, 220, 0.55, chip(P), 10)}{_g(110, 90, 0.5, sparkle(S))}{_g(360, 60, 0.42, sparkle(Y))}</svg>')
