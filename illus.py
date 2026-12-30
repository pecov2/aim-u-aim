"""AIM UNIVERSITY のイラスト(SVG)を描く部品。

白地に黒の細い線画 + 差し色のオレンジ1色、という落ち着いた編集誌風の絵をコードで作る。
同じ seed からは毎回同じ絵ができる(ビルドし直しても変わらない)。
"""
import hashlib, math, random, re

INK = "#17181C"
AC = "#FF5A1F"          # 差し色(オレンジ)
PAPER = "#F4F2EE"       # 絵の背景(あたたかいグレー)
W = "#FFFFFF"
SW = 3.2                # 線の太さ(200px 四方の絵に対して)
SEC_LABEL = {"pc": "PC SETTINGS", "fps": "FPS", "network": "NETWORK", "device": "DEVICE", "journal": "JOURNAL"}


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


def _g(x, y, s, inner, rot=0, sw=SW):
    return (f'<g transform="translate({x:.1f} {y:.1f}) rotate({rot}) scale({s:.3f})" stroke="{INK}" stroke-width="{sw:.2f}" '
            f'stroke-linecap="round" stroke-linejoin="round" fill="none">{inner}</g>')


# ---- もの(原点が中心、だいたい 200x200 の大きさ)。a = 差し色を入れるか ----
def monitor(a=True):
    return (f'<rect x="-92" y="-82" width="184" height="122" rx="6" fill="{W}"/>'
            f'<rect x="-80" y="-70" width="160" height="98" rx="2"/>'
            f'<g class="reticle"><circle cx="0" cy="-22" r="24"/><path d="M0 -60v16M0 0v16M-38 -22h16M22 -22h16"/>'
            f'<circle class="reticle-dot" cx="0" cy="-22" r="4.5" fill="{AC if a else INK}" stroke="none"/></g>'
            f'<path d="M-12 40l-6 32M12 40l6 32M-44 74h88"/>')


def frames(a=True):
    """コマの多さの違い(Hz比較)。上は少ないコマ、下は多いコマ。"""
    row = lambda y, xs: "".join(f'<circle cx="{x}" cy="{y}" r="12" fill="{AC if a and x == xs[-1] else W}"/>' for x in xs)
    return (f'<rect x="-96" y="-78" width="192" height="68" rx="8" fill="{W}"/>{row(-44, (-62, 62))}'
            f'<rect x="-96" y="10" width="192" height="68" rx="8" fill="{W}"/>{row(44, (-66, -33, 0, 33, 66))}')


def mouse(a=True):
    return (f'<path d="M0 -86C42 -86 56 -50 56 -6V28C56 70 30 88 0 88S-56 70 -56 28V-6C-56 -50 -42 -86 0 -86Z" fill="{W}"/>'
            f'<path d="M0 -86V-24M-56 -14H56"/><rect x="-7" y="-62" width="14" height="24" rx="7" fill="{AC if a else W}"/>')


def keyboard(a=True):
    keys = "".join(f'<rect x="{-94 + 24 * i}" y="{-26 + 22 * j}" width="16" height="13" rx="2" fill="{AC if (a and i == 2 and j == 1) else W}"/>'
                   for j in range(3) for i in range(8) if not (j == 2 and 2 <= i <= 5))
    return (f'<rect x="-110" y="-44" width="220" height="90" rx="6" fill="{W}"/>{keys}'
            f'<rect x="-46" y="18" width="88" height="13" rx="2" fill="{W}"/>')


def headset(a=True):
    return (f'<path d="M-62 10V-10C-62 -60 -32 -84 0 -84S62 -60 62 -10V10"/>'
            f'<rect x="-82" y="-4" width="36" height="62" rx="12" fill="{W}"/><rect x="46" y="-4" width="36" height="62" rx="12" fill="{W}"/>'
            f'<path d="M-64 56C-60 80 -36 88 -14 86"/><circle cx="-10" cy="86" r="6" fill="{AC if a else INK}" stroke="none"/>')


def router(a=True):
    return (f'<path d="M-44 -66V-6M44 -66V-6"/>'
            f'<rect x="-86" y="-8" width="172" height="60" rx="6" fill="{W}"/>'
            f'<circle cx="-52" cy="22" r="5" fill="{AC if a else INK}" stroke="none"/><circle cx="-32" cy="22" r="5"/><circle cx="-12" cy="22" r="5"/>'
            f'<path d="M-30 -92a60 60 0 0 1 60 0M-17 -76a32 32 0 0 1 34 0"/>')


def chip(a=True):
    pins = "".join(f'<path d="M{-42 + 21 * i} -72v-14M{-42 + 21 * i} 72v14M-72 {-42 + 21 * i}h-14M72 {-42 + 21 * i}h14"/>' for i in range(5))
    return (f'{pins}<rect x="-72" y="-72" width="144" height="144" rx="6" fill="{W}"/>'
            f'<rect x="-36" y="-36" width="72" height="72" rx="2" fill="{AC if a else W}"/>')


def crosshair(a=True):
    return (f'<circle r="76" fill="{W}"/><circle r="46"/>'
            f'<path d="M0 -98v40M0 58v40M-98 0h40M58 0h40"/><circle r="7" fill="{AC if a else INK}" stroke="none"/>')


def notebook(a=True):
    lines = "".join(f'<path d="M-30 {-40 + 24 * i}h64"/>' for i in range(4))
    return (f'<rect x="-64" y="-84" width="136" height="172" rx="4" fill="{W}"/><path d="M-40 -84V88"/>{lines}'
            + (f'<path d="M40 -84V-40L50 -50 60 -40V-84" fill="{AC}" stroke="none"/>' if a else ""))


def phone(a=True):
    return (f'<rect x="-50" y="-92" width="100" height="184" rx="16" fill="{W}"/><rect x="-40" y="-74" width="80" height="140" rx="3"/>'
            f'<circle cx="0" cy="-4" r="20"/><path d="M0 -34v14M0 12v14M-30 -4h14M16 -4h14"/>'
            f'<circle cx="0" cy="-4" r="4" fill="{AC if a else INK}" stroke="none"/><path d="M-12 80h24"/>')


def pad(a=True):
    return (f'<rect x="-104" y="-70" width="208" height="140" rx="12" fill="{W}"/>'
            f'<path d="M-104 44H104" stroke-dasharray="4 6"/>'
            f'<g transform="translate(30 -12) scale(.42)"><path d="M0 -86C42 -86 56 -50 56 -6V28C56 70 30 88 0 88S-56 70 -56 28V-6C-56 -50 -42 -86 0 -86Z" fill="{W}"/>'
            f'<path d="M0 -86V-24M-56 -14H56"/></g>'
            f'<path d="M-74 -20h40M-74 0h28" stroke="{AC if a else INK}"/>')


def mixamp(a=True):
    ticks = "".join(f'<path d="M0 -50v-9" transform="translate(-26 0) rotate({d})"/>' for d in (-120, -60, 0, 60, 120))
    return (f'<rect x="-100" y="-66" width="200" height="132" rx="18" fill="{W}"/>{ticks}'
            f'<circle cx="-26" cy="0" r="38" fill="{W}"/><path d="M-26 -14V-32" stroke="{AC if a else INK}" stroke-width="9"/>'
            f'<circle cx="62" cy="-30" r="11"/><circle cx="62" cy="-30" r="3" fill="{INK}" stroke="none"/><circle cx="62" cy="6" r="7" fill="{AC if a else W}"/><path d="M52 36h20"/>'
            f'<path d="M-60 66v22M0 66v22M62 66v22"/>')


OBJ = {"mixamp": mixamp, "phone": phone, "pad": pad, "monitor": monitor, "frames": frames, "mouse": mouse, "keyboard": keyboard, "headset": headset, "router": router,
       "chip": chip, "crosshair": crosshair, "notebook": notebook}
SEC_OBJ = {"pc": ["chip", "monitor"], "fps": ["crosshair", "monitor"], "network": ["router"],
           "device": ["mouse", "headset", "keyboard"], "journal": ["notebook"]}


def _marks(r, w, h, n=3):
    """余白に置く小さな「+」の目盛り。"""
    out = ""
    for _ in range(n):
        x, y = r.uniform(w * .06, w * .94), r.uniform(h * .1, h * .9)
        if abs(x - w / 2) < w * .26 and abs(y - h / 2) < h * .34:
            continue
        out += f'<path d="M{x - 5:.1f} {y:.1f}h10M{x:.1f} {y - 5:.1f}v10" stroke="{INK}" stroke-width="1.4" opacity=".45"/>'
    return out


def scene(section, seed, w=480, h=300, uid="a"):
    """記事の絵(写真がない記事のアイキャッチなど)。セクションに合うものを1つ、線画で描く。"""
    r = rng(seed)
    objs = SEC_OBJ[section]
    obj = objs[r.randrange(len(objs))]
    s = min(w, h) / 300
    cx, cy = w / 2, h * .53
    no = int(seed) % 1000 if str(seed).isdigit() else 0
    return (f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" preserveAspectRatio="xMidYMid slice">'
            f'<rect width="{w}" height="{h}" fill="{PAPER}"/>'
            f'<path d="M0 {h * .84:.1f}H{w}" stroke="{INK}" stroke-width="1" opacity=".18"/>'
            f'<circle cx="{cx + w * .08:.1f}" cy="{cy - h * .05:.1f}" r="{h * .3:.1f}" fill="none" stroke="{AC}" stroke-width="{1.6 * s:.2f}"/>'
            f'{_marks(r, w, h)}'
            f'<text x="{w * .05:.1f}" y="{h * .13:.1f}" font-family="ui-monospace,Menlo,monospace" font-size="{11 * s:.1f}" letter-spacing="2" fill="{INK}" opacity=".55">{SEC_LABEL[section]} / No.{no:03d}</text>'
            f'{_g(cx, cy, s * .92, OBJ[obj](True), r.randint(-5, 5), SW / .92)}</svg>')


def hero():
    """トップの大きな絵: 線画のデスク(モニター・キーボード・マウス・ヘッドセット)。
    線が描かれていくアニメーションのため、線に pathLength="1" を付け、まとまりごとに順番(--d)を持たせる。"""
    w, h = 640, 500

    def drawable(svg, i):
        svg = re.sub(r"<(path|rect|circle)(?![^>]*stroke=\"none\")", r'<\1 pathLength="1"', svg)
        return f'<g class="dr" style="--d:{i}">{svg}</g>'
    parts = [
        f'<circle class="ring" cx="360" cy="205" r="172" fill="none" stroke="{AC}" stroke-width="1.8" pathLength="1"/>',
        drawable(f'<path d="M30 452H610" stroke="{INK}" stroke-width="1.6"/>', 0),
        drawable(_g(330, 225, 1.35, monitor(True), 0, 2.2), 1),
        drawable(_g(300, 400, 0.95, keyboard(False), -2, 2.6), 2),
        drawable(_g(515, 392, 0.55, mouse(True), 12, 4.2), 3),
        drawable(_g(112, 300, 0.7, headset(False), -10, 3.4), 4),
        f'<g class="marks">{_marks(rng("hero"), w, h, 7)}</g>',
        f'<text class="fig" x="30" y="34" font-family="ui-monospace,Menlo,monospace" font-size="12" letter-spacing="2" fill="{INK}" opacity=".5">FIG.01 — YOUR SETUP</text>',
    ]
    return f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">{"".join(parts)}</svg>'


def section_badge(section, size=56):
    """セクションの小さな線画アイコン(見出しの横に置く)。"""
    obj = SEC_OBJ[section][0]
    return (f'<svg viewBox="0 0 120 120" width="{size}" height="{size}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
            f'<rect x="1" y="1" width="118" height="118" rx="6" fill="{PAPER}"/>'
            f'{_g(60, 60, 0.36, OBJ[obj](True), 0, 6)}</svg>')


def guide_art():
    w, h = 420, 300
    return (f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
            f'<circle cx="236" cy="150" r="118" fill="none" stroke="{AC}" stroke-width="1.6"/>'
            f'{_g(220, 150, 0.92, notebook(True), -4, 3.2)}{_g(332, 218, 0.5, chip(False), 8, 5)}{_marks(rng("guide"), w, h, 4)}</svg>')


def tool_art(obj):
    return (f'<svg viewBox="0 0 160 120" aria-hidden="true"><rect x="0" y="0" width="160" height="120" rx="6" fill="{PAPER}"/>'
            f'<circle cx="88" cy="56" r="40" fill="none" stroke="{AC}" stroke-width="1.4"/>{_g(80, 62, 0.4, OBJ[obj](True), 0, 6)}</svg>')
