"""AIM UNIVERSITY: 探す・行き来するための部品(検索の索引、話題とゲームの分類、困りごとから探す、ツール一覧、一覧の絞り込み、履歴)。

build.py から使う。中身の設定は data/guide.yml、動きは assets/site.js、見た目は assets/ui.css。
"""
import hashlib, html, json, math, os, re
from collections import Counter

import yaml

esc = lambda s: html.escape(str(s), quote=True)
B = None        # build.py のモジュール(init で入る)
G = {}          # data/guide.yml
TOPIC, GAME = {}, {}
IDF = {}
JS_V = UI_V = IX_V = PR_V = ""


def deep(color, want=4.7):
    """白い字を載せても読めるように、同じ色あいのまま暗くする"""
    h = color.lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    rgb = [int(h[i:i + 2], 16) for i in (0, 2, 4)]
    lum = lambda c: sum(k * (v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4) for k, v in zip((.2126, .7152, .0722), [x / 255 for x in c]))
    while 1.05 / (lum(rgb) + .05) < want:
        rgb = [x * .97 for x in rgb]
    return "#%02X%02X%02X" % tuple(round(x) for x in rgb)


def init(b):
    global B, JS_V, UI_V
    B = b
    G.clear()
    G.update(yaml.safe_load(open(os.path.join(b.ROOT, "data", "guide.yml"), encoding="utf-8")))
    TOPIC.clear(); TOPIC.update({t["key"]: t for t in G["topics"]})
    GAME.clear(); GAME.update({g["key"]: g for g in G["games"]})
    ver = lambda n: hashlib.md5(open(os.path.join(b.ROOT, "assets", n), "rb").read()).hexdigest()[:8]
    JS_V, UI_V = ver("site.js"), ver("ui.css")
    for t in b.TOOLS:
        m = G["tools"].get(t["key"]) or {}
        t["short"] = m.get("short") or t["name"].split("(")[0]
        t["can"] = m.get("can") or []
        t["find"] = m.get("find") or []
        t["jump"] = m.get("jump")


def tool(key):
    return next((t for t in B.TOOLS if t["key"] == key), None)


# ---------- 分類 ----------
def classify(posts):
    """記事に話題とゲームをつける。front matter の topics / games があればそちらを使う。"""
    for p in posts:
        title, tags = p["title"], " ".join(p["tags"])
        hit = [t["key"] for t in G["topics"] if re.search(t["match"], title)]
        # タイトルの前の方に出てくる話題ほど、その記事の中心とみなす
        hit.sort(key=lambda k: re.search(TOPIC[k]["match"], title).start())
        p["_topics"] = [k for k in (p.get("topics") or hit) if k in TOPIC]
        p["_games"] = [k for k in (p.get("games") or [g["key"] for g in G["games"] if re.search(g["match"], title + " " + tags)]) if k in GAME]
        p["_game_main"] = [k for k in p["_games"] if re.search(GAME[k]["match"], title)]
    n = len(posts)
    c = Counter(x for p in posts for x in feats(p))
    IDF.clear(); IDF.update({k: math.log(n / v) for k, v in c.items()})


def feats(p):
    f = {"t:" + k for k in p["_topics"]} | {"g:" + k for k in p["_game_main"]} | {"#" + t for t in p["tags"]}
    for w in re.findall(r"[A-Za-z][A-Za-z0-9.+\-]{2,}|[ァ-ヴー]{4,}", p["title"]):
        f.add("w:" + w.lower())
    return f - {"w:fps", "w:ゲーム", "w:windows", "w:プレイヤー"}


def related(p, posts, n=6):
    """関係の深い順。話題・ゲーム・タグ・題名の言葉の重なりを、珍しいものほど重く数える。本文でもう案内した記事は出さない。"""
    a = feats(p)
    linked = {int(x) for x in re.findall(r"/archives/(\d+)/|\{\{card (\d+)", p["_md"]) for x in x if x}
    out = []
    for q in posts:
        if q is p or q["id"] in linked:
            continue
        s = sum(IDF.get(k, 0) * (1.5 if k[:2] in ("t:", "g:") else .8 if k[0] == "#" else 1.2) for k in a & feats(q))
        s += 3 if p["_topics"] and q["_topics"] and p["_topics"][0] == q["_topics"][0] else 1.2 if p["_topics"] and p["_topics"][0] in q["_topics"] else 0   # いちばんの話題が同じ記事を先に
        s -= 12 if q["_game_main"] and not set(q["_game_main"]) & set(p["_games"]) else 0   # 遊んでいない、ほかのゲームの記事は後ろに
        s += .6 if q["section"] == p["section"] else 0
        s += .5 if q["date"] >= "2026" else 0
        out.append((s, q["date"], q["id"], q))
    out.sort(key=lambda x: x[:3], reverse=True)
    return [x[3] for x in out[:n]]


def tools_for(p):
    """記事の話題に合うツールだけを、中心の話題から順に。合うものがなければ空。"""
    out = []
    for k in p["_topics"]:
        for t in TOPIC[k].get("tools") or []:
            if t not in out and tool(t):
                out.append(t)
    # 題名と小見出しに出てくる言葉が多いツールを前へ
    head = p["title"] * 3 + " ".join(re.findall(r"^#{2,3} .*$", p["_md"], re.M))
    sc = {k: sum(head.count(w) for w in tool(k)["words"] if w not in ("Hz", "fps", "240", "144", "360")) for k in out}
    rank = {k: i for i, k in enumerate(out)}
    return sorted(out, key=lambda k: rank[k] * 1.5 - min(6, sc[k]))[:3]


# ---------- 索引(検索・一覧の絞り込み・履歴で使う) ----------
def cover_bits(p):
    h = B.cover(p)
    m = re.search(r'class="thumb cov (cv\d) (cp\d)".*?style="([^"]*)"', h)
    t = re.search(r'<span class="cov-t" lang="ja">(.*?)</span></span></div>$', h).group(1)
    mi = (int(hashlib.md5(str(p["id"]).encode()).hexdigest()[:8], 16) // 3) % 3
    return [m.group(1) + " " + m.group(2), m.group(3), mi, t]


def body_words(p):
    """本文にだけ出てくる固有の言葉(英数字とカタカナ)。検索で本文の言葉にも当たるようにする。"""
    t = re.sub(r"https?://\S+|\{\{[^}]*\}\}|/[\w\-/%.]+", " ", p["_md"])
    ws = Counter(w for w in re.findall(r"[A-Za-z][A-Za-z0-9.+\-]{2,24}|[ァ-ヴー]{3,}|0x[0-9A-Fa-f]+", t))
    head = p["title"] + p["description"]
    return " ".join(w for w, _ in ws.most_common(90) if w not in head)


def full_name(brand, name):
    """メーカー名 + 製品名。「Logicool G」と「G PRO X」のように重なる言葉は1つにする。"""
    b, n = brand.split(), name.split()
    if name.lower().startswith(brand.lower()):
        return name
    if b[-1].lower() == n[0].lower():
        return " ".join(b[:-1] + n)
    return f"{brand} {name}"


def write_index(posts, games):
    global IX_V, PR_V
    rows = []
    for p in posts:
        hs = [re.sub(r"[*`]|\{[^}]*\}", "", x).strip() for x in re.findall(r"^#{2,3} (.+)$", p["_md"], re.M)]
        rows.append({"i": p["id"], "t": p["title"], "s": p["section"], "d": p["date"], "u": p["updated"], "x": p["description"][:90],
                     "k": p["_topics"], "g": p["_games"], "a": p["tags"], "h": hs, "w": body_words(p), "c": cover_bits(p)})
    pages = [("困りごとから探す", "/trouble/", "Pingが高い、カクつく、故障かもなど、症状から記事とツールへ", "トラブル 症状"),
             ("勝ちに直結するPC設定大全", "/aim/", "効果・難しさ・安全つきで、設定を63種類の図鑑に", "おすすめ設定 最適化 まとめ 図鑑"),
             ("FPSゲーム図鑑", "/games/", "ジャンル・機種・基本無料かどうかでゲームを探す", "シューター 一覧 無料ゲーム"),
             ("ラグ対策ツールの選び方", "/lag/", "GearUP Booster と ExitLag の違い(PR)", "GPN 経路 ping"),
             ("話題・ゲームから探す", "/topics/", "記事を話題とゲームごとに並べた一覧", "タグ カテゴリー 索引"),
             ("あとで読む・履歴", "/saved/", "あとで読むに入れた記事と、最近読んだ記事", "しおり ブックマーク 保存 続き"),
             ("お問い合わせ", "/contact/", "使い方や困りごとの調べかたの案内" if not B.SITE["contact"] else "フォームから送れます", "問い合わせ 連絡 連絡先 メール 質問 要望 間違い")]
    ix = {"v": 1, "sec": {k: v[1] for k, v in B.SECTIONS.items()}, "seck": {k: v[0] for k, v in B.SECTIONS.items()}, "motif": B.COVER_MOTIF,
          "topic": {t["key"]: t["name"] for t in G["topics"]}, "game": {g["key"]: g["name"] for g in G["games"]},
          "posts": rows,
          "tools": [{"k": t["key"], "t": t["short"], "u": t["url"], "x": B.TOOL_ONE.get(t["key"], ""), "w": " ".join(t["can"] + t["words"] + [t["name"]] + (t.get("find") or [])), "o": t["obj"] or "x"} for t in B.TOOLS]
          + [{"k": "tuner", "t": "AIM TUNER(Windows用ソフト)", "u": B.TUNER["article"], "x": "PC の設定と回線をまとめて診断", "w": "診断 最適化 ソフト ダウンロード 回線テスト 回線速度", "o": "monitor"}],
          "trouble": [{"t": t["name"], "u": f'/trouble/#{t["key"]}', "x": t["lead"], "w": t.get("words") or ""} for t in G["troubles"]],
          "pages": [{"t": a, "u": b, "x": c, "w": d} for a, b, c, d in pages],
          "games": [{"t": g["name"], "u": f'/games/#g-{g["id"]}', "x": g.get("one") or "", "w": " ".join(x for x in (g.get("name_en"), g.get("short")) if x),
                     "k": next((x["key"] for x in G["games"] if x.get("id") == g["id"]), None)} for g in games],
          "alias": G["aliases"]}
    js = json.dumps(ix, ensure_ascii=False, separators=(",", ":"))
    open(os.path.join(B.ROOT, "assets", "search.json"), "w", encoding="utf-8").write(js)
    IX_V = hashlib.md5(js.encode()).hexdigest()[:8]
    # 比較ツールに入っている製品の名前(検索から、その製品のくわしい情報を開く)
    out = []
    for key, d, url in (("mc", "mouse-compare/js/mice.js", "/app/mouse-compare/"), ("kc", "keyboard-compare/js/data.js", "/app/keyboard-compare/"),
                        ("mcmp", "monitor-compare/js/monitors.js", "/app/monitor-compare/"), ("hs", "headset-compare/js/data.js", "/app/headset-compare/"),
                        ("pad", "pad/js/pads.js", "/app/pad/"), ("mix", "mixamp-compare/js/data.js", "/app/mixamp-compare/")):
        f = os.path.join(B.ROOT, "app", d)
        if not tool(key) or not os.path.exists(f):
            continue
        s = open(f, encoding="utf-8").read()
        data = json.loads(s[s.index("=") + 1:].rstrip().rstrip(";"))
        out.append({"k": key, "t": tool(key)["short"].replace("比較", ""), "u": url, "p": [[m["id"], full_name(m["brand"], m["name"])] for m in data]})
    js = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    open(os.path.join(B.ROOT, "assets", "products.json"), "w", encoding="utf-8").write(js)
    PR_V = hashlib.md5(js.encode()).hexdigest()[:8]


# ---------- 小さな部品 ----------
I = {
    "search": '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    "save": '<path d="M6.5 4h11v16l-5.5-4-5.5 4z"/>',
    "x": '<path d="M5 5l14 14M19 5L5 19"/>',
    "list": '<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
    "chev": '<path d="M6 9l6 6 6-6"/>',
    "tune": '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
}


def ic(k, cls="ic"):
    return f'<svg class="{cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{I[k]}</svg>'


def tile(t, extra="", cls=""):
    """ツール1つの行。分かることを言葉で添える。"""
    can = "".join(f"<i>{esc(c)}</i>" for c in t["can"])
    return (f'<a class="tl{" " + cls if cls else ""}" href="{t["url"]}" data-tool="{t["key"]}"><span class="tl-ico">{B.illus.tool_art(t["obj"])}</span><span class="tl-b"><b>{esc(t["short"])}</b>'
            f'<span class="tl-d">{esc(B.TOOL_ONE.get(t["key"], ""))}</span>' + (f'<span class="tl-can">{can}</span>' if can and extra != "min" else "") + '</span><span class="tl-go" aria-hidden="true">→</span></a>')


def tuner_tile():
    return (f'<a class="tl tl-own" href="{B.TUNER["article"]}"><span class="tl-ico">{B.illus.tool_art("monitor")}</span><span class="tl-b"><b>AIM TUNER</b>'
            '<span class="tl-d">PC の設定と回線をまとめて診断。無料版あり</span><span class="tl-can"><i>無料診断</i><i>元に戻せる</i></span></span><span class="tl-go" aria-hidden="true">→</span></a>')


def groups(min_=False):
    out = ""
    for i, g in enumerate(G["tool_groups"]):
        ts = [tool(k) for k in g["tools"] if tool(k)]
        body = "".join(tile(t, "min" if min_ else "", "on-tf" if min_ and t["key"] in ("mouse", "at") else "") for t in ts)
        out += (f'<section class="tg" id="g{i + 1}"><div class="tg-h"><h{3 if min_ else 2}>{esc(g["name"])}</h{3 if min_ else 2}><p>{esc(g["lead"])}</p></div><div class="tg-l">{body}</div></section>')
    return out + f'<section class="tg-own"><h{3 if min_ else 2}>Windows に入れて使うソフト</h{3 if min_ else 2}>{tuner_tile()}</section>'


def trouble_chips(cls="tr-chips"):
    return f'<nav class="{cls}" aria-label="困りごとから探す">' + "".join(
        f'<a href="/trouble/#{t["key"]}"><span class="ch-l">{esc(t["name"])}</span><span class="ch-s">{esc(t["short"])}</span></a>' for t in G["troubles"]) + "</nav>"


# ---------- ヘッダーとメニュー ----------
def header(cur, active):
    p, sec = cur["path"], cur["sec"]
    on = lambda c: ' aria-current="page"' if c else ""
    here = lambda c: " is-here" if c else ""
    secs = "".join(f'<a href="/{k}/" data-sec="{k}"{on(p.startswith(f"/{k}/") or sec == k)}><b>{B.SECTIONS[k][1]}</b><small>{esc(SEC_ONE[k])}</small></a>' for k in B.SECTIONS if k in active)
    tl = "".join(f'<div class="nv-c"><p>{esc(g["name"])}</p>' + "".join(
        f'<a href="{tool(k)["url"]}"{on(p == tool(k)["url"])}>{esc(tool(k)["short"])}</a>' for k in g["tools"] if tool(k)) + "</div>" for g in G["tool_groups"])
    art = p != B.TUNER["article"] and (sec in B.SECTIONS or p.startswith(("/archives/", "/topics/", "/saved/")))
    return f"""<a class="skip" href="#main">本文へスキップ</a><header class="site google-anno-skip"><i class="rp" aria-hidden="true"></i><div class="in">
  {B.logo()}
  <nav id="gnav" aria-label="メイン">
    <button class="nv-find" type="button" data-find>{ic("search")}<span>記事・ツール・製品を探す</span></button>
    <a class="nv-tr" href="/trouble/"{on(p == "/trouble/")}>困りごと</a>
    <div class="nv-g{here(art)}"><button type="button" aria-expanded="false" aria-controls="nv-art">記事{ic("chev", "nv-ch")}</button>
      <div class="nv-p" id="nv-art"><p class="nv-t">記事</p><div class="nv-sec">{secs}</div><div class="nv-row"><a href="/archives/"{on(p == "/archives/")}>すべての記事</a><a href="/topics/"{on(p == "/topics/")}>話題・ゲームから探す</a><a href="/saved/"{on(p == "/saved/")}>あとで読む・履歴</a></div></div></div>
    <div class="nv-g{here(p.startswith("/app/"))}"><button type="button" aria-expanded="false" aria-controls="nv-tl">ツール{ic("chev", "nv-ch")}</button>
      <div class="nv-p nv-p-t" id="nv-tl"><p class="nv-t">無料ツール</p><div class="nv-cols">{tl}</div><div class="nv-row"><a href="/app/"{on(p == "/app/")}>ツール一覧(選び方つき)</a></div></div></div>
    <a href="/aim/"{on(p == "/aim/")}>PC設定大全</a><a href="/games/"{on(p == "/games/")}>ゲーム図鑑</a><a href="{B.TUNER["article"]}"{on(p == B.TUNER["article"])}>AIM TUNER</a><a href="/lag/" class="nav-lag"{on(p == "/lag/")}>ラグ対策<small>PR</small></a>
  </nav>
  <button class="find-btn" type="button" data-find aria-label="サイトの中を探す" aria-keyshortcuts="/">{ic("search")}<span>探す</span><kbd aria-hidden="true">/</kbd></button>
  <button class="nav-btn" type="button" aria-expanded="false" aria-controls="gnav" aria-label="メニューを開く"><span></span><span></span><span></span></button>
</div></header>"""


SEC_ONE = {"pc": "Windows・グラボ・パーツ", "fps": "ゲーム別・感度・上達・用語", "network": "Ping・ラグ・Wi-Fi", "device": "マウス・モニター・音", "journal": "ゲームの外の話"}


def scripts():
    return f'<noscript><style>.fd{{display:none}}</style></noscript>\n<script>window.UAIM={{ix:"/assets/search.json?v={IX_V}",pr:"/assets/products.json?v={PR_V}"}}</script>\n<script defer src="/assets/site.js?v={JS_V}"></script>'


# ---------- 一覧の絞り込み ----------
def finder(posts, scope=None):
    """一覧の上に置く、言葉・話題・ゲーム・並べ替えの絞り込み。動きは site.js(JS が無いときは出さない)。"""
    ct, cg = Counter(k for p in posts for k in p["_topics"]), Counter(k for p in posts for k in p["_games"])
    if len(posts) < 8:
        return ""
    chip = lambda n, k, name, c: f'<button type="button" data-{n}="{k}" aria-pressed="false">{esc(name)}<span>{c}</span></button>'
    tp = "".join(chip("t", t["key"], t["name"], ct[t["key"]]) for t in sorted(G["topics"], key=lambda t: -ct[t["key"]]) if 0 < ct[t["key"]] < len(posts))
    gm = "".join(chip("g", g["key"], g["name"], cg[g["key"]]) for g in sorted(G["games"], key=lambda g: -cg[g["key"]]) if 0 < cg[g["key"]] < len(posts))
    row = lambda name, h: f'<div class="fd-row" data-r="{name}"><span id="fd-{name}">{name}</span><div class="fd-chips" role="group" aria-labelledby="fd-{name}">{h}</div></div>' if h else ""
    return (f'<form class="fd google-anno-skip" role="search" data-scope="{esc(json.dumps(scope or {}, ensure_ascii=False))}" >'
            f'<div class="fd-top"><label class="fd-q">{ic("search")}<input type="search" name="q" placeholder="この一覧を言葉でしぼる" aria-label="この一覧を言葉でしぼる" autocomplete="off" enterkeyhint="search"></label>'
            '<button type="button" class="fd-t" aria-expanded="false">' + ic("tune") + '<span>話題・ゲーム</span>' + ic("chev") + '</button><label class="fd-s"><span>並べ替え</span><select name="s"><option value="">新しい順</option><option value="u">更新順</option><option value="o">古い順</option></select></label></div>'
            f'{row("話題", tp)}{row("ゲーム", gm) if gm.count("<button") > 1 else ""}'
            f'<button type="button" class="pn-go"><b>{len(posts)}</b>本を見る</button><p class="fd-n" role="status" aria-live="polite"><b>{len(posts)}本</b><span class="fd-on"></span><button type="button" class="fd-x" hidden>条件をすべて外す</button></p></form>')


# ---------- ページ ----------
def head(kicker, h1, lead, extra="", crumb=""):
    c = f'<nav class="crumb" aria-label="パンくず"><a href="/">トップ</a><span>›</span><span>{esc(crumb or h1)}</span></nav>'
    return f'<section class="uh"><div class="in">{c}<h1>{esc(h1)}</h1><p class="uh-d">{esc(lead)}</p>{extra}</div></section>'


def game_links(posts):
    out = ""
    for g in G["games"]:
        ps = [p for p in posts if g["key"] in p["_games"]]
        if ps:
            out += (f'<a class="gl" style="--gc:{deep(g["color"])}" href="/archives/?g={g["key"]}"><b>{esc(g["name"])}</b><small>{esc(g.get("ja") or "")}</small><span>{len(ps)}本</span></a>')
    return out + f'<a class="gl gl-all" href="/games/"><b>ほかのゲーム</b><small>図鑑で{len([g for g in B.load_games() if g.get("status") != "ended"])}タイトルから探す</small></a>'


def game_row():
    """スマホのトップの、ゲームからの近道(1行)。"""
    return '<p class="hx-gm"><span><i>遊んでいる</i>ゲーム</span>' + "".join(f'<a href="/archives/?g={g["key"]}">{esc(g["name"])}</a>' for g in G["games"][:5]) + '<a class="hx-gx" href="/topics/#games">ほか</a></p>'


def trouble_page(posts, by_id):
    toc_ = '<nav class="tr-nav google-anno-skip" aria-label="困りごと"><div class="in">' + "".join(f'<a href="#{t["key"]}">{esc(t["short"])}</a>' for t in G["troubles"]) + "</div></nav>"
    body = ""
    for i, t in enumerate(G["troubles"], 1):
        ts = [tool(k) for k in t.get("test") or [] if tool(k)]
        test = f'<div class="tr-test"><p class="tr-k">{"しぼりこむツール" if t["key"] == "buy" else "先に測る・確かめる"}</p><div class="tr-tl">' + "".join(tile(x, "min") for x in ts) + "</div></div>" if ts else ""
        reads = [(by_id[i], w) for i, w in t["read"].items() if i in by_id]
        lis = "".join(f'<li><a href="{p["path"]}" data-post="{p["id"]}"><span class="tr-w">{esc(w)}</span><span class="tr-t">{esc(p["title"])}</span></a></li>' for p, w in reads)
        m = t["more"]
        href = m[2] if len(m) > 2 else f"/archives/?t={m[0]}"
        n = "" if len(m) > 2 else f'({sum(1 for p in posts if m[0] in p["_topics"])}本)'
        m2 = t.get("more2")
        x2 = f'<a class="pill" href="/archives/?t={m2[0]}">{esc(m2[1])}({sum(1 for p in posts if m2[0] in p["_topics"])}本) →</a>' if m2 else ""
        gm = ""
        if t.get("games"):
            gs = [(g, next((p for p in posts if g["key"] in p["_game_main"] and "ping" in p["_topics"]), None)) for g in G["games"]]
            gm = '<div class="tr-g"><p class="tr-k">ゲームが決まっているなら</p><div>' + "".join(f'<a href="{p["path"]}">{esc(g["name"])}</a>' for g, p in gs if p) + "</div></div>"
        body += (f'<section class="tr" id="{t["key"]}"><div class="tr-h"><p class="tr-no" aria-hidden="true">{i:02d}</p><h2>{esc(t["name"])}</h2><p>{esc(t["lead"])}</p>'
                 f'<a class="pill" href="{href}">{esc(m[1])}{n} →</a>{x2}</div>'
                 f'<div class="tr-b">{gm}{test}<div class="tr-r"><p class="tr-k">この順に読む</p><ol>{lis}</ol></div></div></section>')
    b = head("TROUBLE", "困りごとから探す", "いまの症状を選ぶと、先に測るツールと、読む順番が出ます。どれか分からないときは、上から近いものを。") + toc_ + f'<div class="in tr-all">{body}</div>'
    B.write("/trouble/", B.page("困りごとから探す｜Ping・カクつき・入力遅延・故障・デバイス選び", b,
                                "Pingが高い、fpsが出ない、撃ち負ける、マウスの調子が悪い、足音がわからない。FPSの困りごとから、先に測るツールと読む記事の順番を案内します。", "/trouble/"))


def tools_page():
    n = len(B.TOOLS)
    pick = [("マウスが勝手に二重クリックする", "mouse"), ("別のゲームでも同じ感度にしたい", "turn"), ("240Hzで動いているか知りたい", "mon"), ("手に合うマウスを探したい", "mc"),
            ("PS5とスマホの音を一緒に聞きたい", "hs"), ("CPUとグラボの釣り合いを見たい", "pc")]
    q = '<div class="tp-q"><p>やりたいことから</p><div>' + "".join(f'<a href="{tool(k)["url"]}"><span>{esc(s)}</span><b>{esc(tool(k)["short"])} →</b></a>' for s, k in pick if tool(k)) + "</div></div>"
    b = head("FREE TOOLS", "無料ツール一覧", f"{n}個すべて無料・登録なし・インストールなし。スマホでも開けますが、マウスやキーボードを測るツールは PC で開いてください。", q) + \
        f'<div class="in tp"><div class="recent-tools" hidden></div>{groups()}</div>'
    B.write("/app/", B.page("無料ツール一覧｜マウス・キーボード・モニターの診断、感度計算、デバイス比較", b,
                            f"FPSゲーマー向けの無料ツール{n}個の一覧。マウスやモニターの故障・Hzを調べる診断、振り向き計算とエイムテスト、マウス・キーボード・モニター・ヘッドセットの比較を、目的から選べます。", "/app/"))


def topics_page(posts):
    nav = '<nav class="tr-nav google-anno-skip" aria-label="話題"><div class="in">' + "".join(f'<a href="#{t["key"]}">{esc(t["name"])}</a>' for t in G["topics"]) + "</div></nav>"
    body = ""
    for t in G["topics"]:
        ps = [p for p in posts if t["key"] in p["_topics"]]
        if not ps:
            continue
        ps.sort(key=lambda p: (p["_topics"].index(t["key"]), ), )
        li = "".join(f'<li{" class=mo" if i >= 6 else ""}><a href="{p["path"]}" data-post="{p["id"]}">{esc(p["title"])}</a></li>' for i, p in enumerate(ps))
        more = f'<button type="button" class="tx-more" hidden>残り{len(ps) - 6}本も見る</button>' if len(ps) > 6 else ""
        body += (f'<section class="tx" id="{t["key"]}"><div class="tx-h"><h2>{esc(t["name"])}</h2><a href="/archives/?t={t["key"]}">{len(ps)}本を一覧で見る →</a></div><ul>{li}</ul>{more}</section>')
    tags = Counter(t for p in posts for t in p["tags"])
    dup_ = {t["name"] for t in G["topics"]} | {g["name"] for g in G["games"]}   # 話題・ゲームと同じ名前のタグは、上にもうある
    tg = "".join(f'<a href="/archives/tag/{esc(B.tag_slug(t))}/">#{esc(t)}<span>{c}</span></a>' for t, c in tags.most_common() if t not in dup_)
    b = (head("INDEX", "話題・ゲームから探す", "記事を、ゲームと話題ごとに並べました。1本の記事が2つ以上の話題に出ることがあります。")
         + f'<section class="in tx-games" id="games"><h2 class="tx-gh">ゲーム</h2><div class="gls">{game_links(posts)}</div></section>' + nav + f'<div class="in txs">{body}</div>'
         + f'<section class="in tx-tags"><h2 class="tx-gh">すべてのタグ</h2><div class="tagcloud">{tg}</div></section>')
    B.write("/topics/", B.page("話題・ゲームから探す｜記事の索引", b, "AIM UNIVERSITY の記事を、VALORANT・Apex・CS2 などのゲームと、Ping・fps・入力遅延・マウス・モニターなどの話題ごとに並べた索引です。", "/topics/"))


def saved_page():
    b = head("LIBRARY", "あとで読む・履歴", "記録はこのブラウザの中だけに残ります。ほかの端末とは共有されません。", crumb="あとで読む・履歴") + \
        ('<div class="in sv" id="saved"><noscript><p>このページは JavaScript を使います。</p></noscript></div>')
    h = B.page("あとで読む・履歴", b, "しおりを付けた記事と、最近読んだ記事の一覧です。", "/saved/", extra_head='<meta name="robots" content="noindex">\n')
    B.write("/saved/", h)
